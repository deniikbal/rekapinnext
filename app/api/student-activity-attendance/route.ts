import { NextRequest, NextResponse } from "next/server"
import { mkdir, writeFile } from "fs/promises"
import path from "path"
import { pool } from "@/lib/server/db"
import { ensureActivitiesTables } from "@/lib/server/activities"

type AttendanceSettings = {
  latitude: string | null
  longitude: string | null
  radius: number | null
  is_gps_active: boolean | null
}

export async function POST(request: NextRequest) {
  const client = await pool.connect()
  try {
    await ensureActivitiesTables()

    let studentId: number
    let activityId: number
    let latitude: number
    let longitude: number
    let photoUrl: string | null = null

    const ct = request.headers.get("content-type") || ""
    if (ct.includes("multipart/form-data")) {
      const fd = await request.formData()
      studentId = Number(fd.get("student_id"))
      activityId = Number(fd.get("activity_id"))
      latitude = Number(fd.get("latitude"))
      longitude = Number(fd.get("longitude"))
      const photo = fd.get("photo") as File | null
      if (photo && photo.size > 0) {
        if (photo.size > 5 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Foto maksimal 5MB" },
            { status: 400 }
          )
        }
        const dir = path.join(
          process.cwd(),
          "public",
          "uploads",
          "activity-attendance"
        )
        await mkdir(dir, { recursive: true })
        const ext = photo.name.split(".").pop() || "jpg"
        const fname = `${activityId}_${studentId}_${Date.now()}.${ext}`
        const buf = Buffer.from(await photo.arrayBuffer())
        await writeFile(path.join(dir, fname), buf)
        photoUrl = `/uploads/activity-attendance/${fname}`
      }
    } else {
      const body = await request.json()
      studentId = Number(body.student_id)
      activityId = Number(body.activity_id)
      latitude = Number(body.latitude)
      longitude = Number(body.longitude)
    }

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }
    if (!activityId || Number.isNaN(activityId)) {
      return NextResponse.json(
        { error: "ID kegiatan tidak valid" },
        { status: 400 }
      )
    }
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
      return NextResponse.json(
        { error: "Lokasi GPS wajib diizinkan sebelum absen" },
        { status: 400 }
      )
    }

    const student = await client.query(
      `SELECT id, classroom_id FROM students WHERE id = $1 AND deleted_at IS NULL AND (status = 'aktif' OR status IS NULL) LIMIT 1`,
      [studentId]
    )
    if (!student.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan atau tidak aktif" },
        { status: 404 }
      )
    }
    const classroomId = student.rows[0].classroom_id
    const activity = await client.query(
      `SELECT id, is_all_classes, start_time, end_time FROM activities WHERE id = $1 AND deleted_at IS NULL`,
      [activityId]
    )
    if (!activity.rows[0]) {
      return NextResponse.json(
        { error: "Kegiatan tidak ditemukan" },
        { status: 404 }
      )
    }

    // Validasi window absen (Asia/Jakarta). NULL = full day, skip.
    // activity_date + start_time/end_time (WIB) di-cast ke timestamp WIB, bandingkan dengan now() (UTC) + 7 jam.
    const a = activity.rows[0]
    if (a.start_time || a.end_time) {
      const win = await client.query(
        `SELECT
           to_char(
             (date_trunc('day', (a.activity_date + interval '7 hours'))::date
              + ($1::time)::interval
             ) - interval '7 hours',
             'YYYY-MM-DD"T"HH24:MI:SS'
           ) AS window_start_utc,
           to_char(
             (date_trunc('day', (a.activity_date + interval '7 hours'))::date
              + ($2::time)::interval
             ) - interval '7 hours',
             'YYYY-MM-DD"T"HH24:MI:SS'
           ) AS window_end_utc
         FROM activities a
         WHERE a.id = $3`,
        [a.start_time ?? "00:00", a.end_time ?? "23:59:59", activityId]
      )
      if (win.rows[0]) {
        const startUtc = new Date(win.rows[0].window_start_utc + "Z")
        const endUtc = new Date(win.rows[0].window_end_utc + "Z")
        const now = new Date()
        if (now < startUtc) {
          return NextResponse.json(
            {
              error: `Absen belum dibuka. Mulai pukul ${a.start_time} WIB`,
              code: "WINDOW_NOT_OPEN",
            },
            { status: 403 }
          )
        }
        if (now > endUtc) {
          return NextResponse.json(
            {
              error: `Absen sudah ditutup. Berakhir pukul ${a.end_time} WIB`,
              code: "WINDOW_CLOSED",
            },
            { status: 403 }
          )
        }
      }
    }
    if (!a.is_all_classes) {
      const ca = await client.query(
        `SELECT 1 FROM activity_classrooms WHERE activity_id = $1 AND classroom_id = $2`,
        [activityId, classroomId]
      )
      if (!ca.rows[0]) {
        return NextResponse.json(
          { error: "Kegiatan ini tidak berlaku untuk kelas Anda" },
          { status: 403 }
        )
      }
    }
    const settingsResult = await client.query<AttendanceSettings>(
      `SELECT latitude, longitude, radius, is_gps_active FROM attendance_settings WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1`
    )
    const settings = settingsResult.rows[0]
    const distance = getDistance(settings, latitude, longitude)
    if (
      settings?.is_gps_active &&
      typeof distance === "number" &&
      settings.radius !== null &&
      distance > Number(settings.radius)
    ) {
      return NextResponse.json(
        {
          error: `Lokasi Anda di luar radius sekolah (${Math.round(distance)} m dari titik sekolah)`,
        },
        { status: 400 }
      )
    }

    await client.query("BEGIN")
    const existing = await client.query(
      `SELECT id FROM activity_attendance WHERE activity_id = $1 AND student_id = $2`,
      [activityId, studentId]
    )
    if (existing.rows[0]) {
      await client.query("ROLLBACK")
      return NextResponse.json(
        { error: "Anda sudah mengisi kehadiran untuk kegiatan ini" },
        { status: 400 }
      )
    }
    const result = await client.query(
      `INSERT INTO activity_attendance (activity_id, student_id, status, photo_url, latitude, longitude)
       VALUES ($1,$2,'Hadir',$3,$4,$5) RETURNING id, activity_id, student_id, status, photo_url, created_at`,
      [activityId, studentId, photoUrl, latitude, longitude]
    )
    await client.query("COMMIT")
    return NextResponse.json({
      ok: true,
      attendance: {
        id: Number(result.rows[0].id),
        activity_id: Number(result.rows[0].activity_id),
        student_id: Number(result.rows[0].student_id),
        status: result.rows[0].status,
        photo_url: result.rows[0].photo_url,
        created_at: result.rows[0].created_at,
      },
      distance: typeof distance === "number" ? Math.round(distance) : null,
    })
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error submitting student activity attendance:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan kehadiran kegiatan" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}

function getDistance(
  settings: AttendanceSettings | undefined,
  latitude: number,
  longitude: number
) {
  if (!settings?.latitude || !settings.longitude) return null
  const targetLatitude = Number(settings.latitude)
  const targetLongitude = Number(settings.longitude)
  if (Number.isNaN(targetLatitude) || Number.isNaN(targetLongitude)) return null
  const earthRadius = 6371e3
  const phi1 = (latitude * Math.PI) / 180
  const phi2 = (targetLatitude * Math.PI) / 180
  const deltaPhi = ((targetLatitude - latitude) * Math.PI) / 180
  const deltaLambda = ((targetLongitude - longitude) * Math.PI) / 180
  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) *
      Math.cos(phi2) *
      Math.sin(deltaLambda / 2) *
      Math.sin(deltaLambda / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return earthRadius * c
}
