import { NextRequest, NextResponse } from "next/server"
import { mkdir, writeFile } from "fs/promises"
import path from "path"
import { pool } from "@/lib/server/db"

import { getAttendanceDayStatus } from "@/lib/server/attendance-status"
import { uploadToDrive } from "@/lib/server/google-drive"

type AttendanceSettings = {
  latitude: string | null
  longitude: string | null
  radius: number | null
  is_gps_active: boolean | null
  deadline_time: string | null
  is_holiday_block_enabled: boolean | null
}

export async function POST(request: NextRequest) {
  const client = await pool.connect()

  try {
    // Support FormData (dengan foto) dan JSON (tanpa foto)
    let studentId: number
    let latitude: number
    let longitude: number
    let photoFile: File | null = null

    const contentType = request.headers.get("content-type") || ""
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData()
      studentId = Number(form.get("student_id"))
      latitude = Number(form.get("latitude"))
      longitude = Number(form.get("longitude"))
      const photo = form.get("photo")
      if (photo instanceof File && photo.size > 0) photoFile = photo
    } else {
      const body = await request.json()
      studentId = Number(body.student_id)
      latitude = Number(body.latitude)
      longitude = Number(body.longitude)
    }

    const today = getJakartaDate()

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
      return NextResponse.json(
        { error: "Lokasi GPS wajib diizinkan sebelum absen" },
        { status: 400 }
      )
    }

    if (photoFile && photoFile.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Ukuran foto maksimal 5MB" },
        { status: 400 }
      )
    }

    const student = await client.query(
      `
        SELECT id
        FROM students
        WHERE id = $1
          AND deleted_at IS NULL
          AND (status = 'aktif' OR status IS NULL)
        LIMIT 1
      `,
      [studentId]
    )

    if (!student.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan atau tidak aktif" },
        { status: 404 }
      )
    }

    const settingsResult = await client.query<AttendanceSettings>(
      `
        SELECT
          latitude, longitude, radius, is_gps_active, deadline_time,
          is_holiday_block_enabled
        FROM attendance_settings
        WHERE deleted_at IS NULL
        ORDER BY id ASC
        LIMIT 1
      `
    )
    const settings = settingsResult.rows[0]
    const dayStatus = await getAttendanceDayStatus(today)

    if (!dayStatus.active) {
      const error =
        dayStatus.source === "libur"
          ? `Nikmati Hari Libur${dayStatus.name ? `: ${dayStatus.name}` : ""}. Absensi hari ini dinonaktifkan.`
          : `${dayStatus.reason ?? "Absensi hari ini dinonaktifkan"}.`
      return NextResponse.json(
        { error, attendance_control: dayStatus },
        { status: 400 }
      )
    }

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

    const lateMinutes = getLateMinutes(settings?.deadline_time)

    // Simpan foto selfie (jika ada) SEBELUM transaksi DB
    let photoUrl: string | null = null
    if (photoFile) {
      try {
        const buffer = Buffer.from(await photoFile.arrayBuffer())
        const uploadDir = path.join(
          process.cwd(),
          "public",
          "uploads",
          "student-attendance"
        )
        await mkdir(uploadDir, { recursive: true })
        const fileName = `${studentId}_${Date.now()}.jpg`
        await writeFile(path.join(uploadDir, fileName), buffer)
        photoUrl = `/uploads/student-attendance/${fileName}`

        // Foto absensi PERTAMA siswa → jadikan foto profil (disimpan di Google Drive).
        // Absensi berikutnya hanya disimpan di VPS.
        const prof = await pool.query(
          `SELECT photo FROM students WHERE id = $1 LIMIT 1`,
          [studentId]
        )
        if (prof.rows[0] && !prof.rows[0].photo) {
          try {
            const drive = await uploadToDrive(
              buffer,
              `profil_${studentId}_${Date.now()}.jpg`,
              "image/jpeg"
            )
            // Thumbnail w400 cukup untuk avatar
            const thumbUrl = `https://drive.google.com/thumbnail?id=${drive.fileId}&sz=w400`
            await pool.query(
              `UPDATE students SET photo = $1, updated_at = now() WHERE id = $2`,
              [thumbUrl, studentId]
            )
          } catch (driveErr) {
            console.error("Gagal upload foto profil ke Drive:", driveErr)
            // Gagal Drive → fallback pakai file lokal sebagai foto profil
            await pool
              .query(
                `UPDATE students SET photo = $1, updated_at = now() WHERE id = $2`,
                [photoUrl, studentId]
              )
              .catch(() => {})
          }
        }
      } catch (photoErr) {
        console.error("Gagal simpan foto absensi:", photoErr)
        // Foto gagal → tetap lanjut absen tanpa foto
      }
    }

    await client.query("BEGIN")

    const existing = await client.query(
      `
        SELECT id
        FROM attendance
        WHERE student_id = $1
          AND (date + interval '7 hours')::date = $2::date
          AND deleted_at IS NULL
        ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
        LIMIT 1
      `,
      [studentId, today]
    )

    let result
    if (existing.rows[0]?.id) {
      result = await client.query(
        `
          UPDATE attendance
          SET
            status = 'hadir',
            date = timezone('UTC', now()),
            late_minutes = $1,
            latitude = $2,
            longitude = $3,
            photo_url = COALESCE($6, photo_url),
            updated_at = now()
          WHERE id = $4
          RETURNING
            id,
            status,
            date,
            late_minutes,
            latitude,
            longitude,
            photo_url,
            created_at,
            updated_at,
            to_char(date + interval '7 hours', 'HH24:MI') AS attendance_time
        `,
        [
          lateMinutes,
          String(latitude),
          String(longitude),
          existing.rows[0].id,
          photoUrl,
        ]
      )
    } else {
      try {
        result = await client.query(
          `
            INSERT INTO attendance (student_id, date, status, late_minutes, latitude, longitude, photo_url, created_at, updated_at)
            VALUES ($1, timezone('UTC', now()), 'hadir', $2, $3, $4, $5, now(), now())
            RETURNING
              id,
              status,
              date,
              late_minutes,
              latitude,
              longitude,
              photo_url,
              created_at,
              updated_at,
              to_char(date + interval '7 hours', 'HH24:MI') AS attendance_time
          `,
          [
            studentId,
            lateMinutes,
            String(latitude),
            String(longitude),
            photoUrl,
          ]
        )
      } catch (insertErr) {
        if (
          insertErr instanceof Error &&
          "code" in insertErr &&
          insertErr.code === "23505"
        ) {
          const retry = await client.query(
            `
              SELECT id FROM attendance
              WHERE student_id = $1
                AND (date + interval '7 hours')::date = $2::date
                AND deleted_at IS NULL
              ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
              LIMIT 1
            `,
            [studentId, today]
          )
          if (retry.rows[0]?.id) {
            result = await client.query(
              `
                UPDATE attendance
                SET status = 'hadir', date = timezone('UTC', now()),
                    late_minutes = $1, latitude = $2, longitude = $3, updated_at = now()
                WHERE id = $4
                RETURNING id, status, date, late_minutes, latitude, longitude,
                  created_at, updated_at,
                  to_char(date + interval '7 hours', 'HH24:MI') AS attendance_time
              `,
              [
                lateMinutes,
                String(latitude),
                String(longitude),
                retry.rows[0].id,
              ]
            )
          } else {
            throw insertErr
          }
        } else {
          throw insertErr
        }
      }
    }

    await client.query("COMMIT")

    return NextResponse.json({
      attendance: result.rows[0],
      distance: typeof distance === "number" ? Math.round(distance) : null,
      today,
    })
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error submitting student attendance:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan absensi" },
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

function getLateMinutes(deadlineTime: string | null | undefined) {
  if (!deadlineTime) return null

  const [deadlineHour = 0, deadlineMinute = 0] = deadlineTime
    .split(":")
    .map(Number)

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(new Date())

  let currentHour = 0
  let currentMinute = 0
  for (const p of parts) {
    if (p.type === "hour") currentHour = Number(p.value) % 24
    if (p.type === "minute") currentMinute = Number(p.value)
  }

  const currentTotalMinutes = currentHour * 60 + currentMinute
  const deadlineTotalMinutes = deadlineHour * 60 + deadlineMinute

  return Math.max(0, currentTotalMinutes - deadlineTotalMinutes)
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}
