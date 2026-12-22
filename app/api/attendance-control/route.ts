import { NextRequest, NextResponse } from "next/server"
import { headers } from "next/headers"

import { pool } from "@/lib/server/db"
import { auth } from "@/lib/auth"
import {
  ensureAttendanceControlTables,
  getAttendanceDayStatus,
} from "@/lib/server/attendance-status"
import { writeActivityLog } from "@/lib/server/activity-log"

export const dynamic = "force-dynamic"

async function requireAdmin() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user?.id) return null
  const role = (
    await pool.query(`SELECT role FROM "user" WHERE id = $1`, [session.user.id])
  ).rows[0]?.role
  return role?.toLowerCase() === "admin" ? session.user : null
}

const datePattern = /^\d{4}-\d{2}-\d{2}$/

/** GET — pengaturan kontrol absensi + daftar tanggal tanpa absen + status hari ini. */
export async function GET() {
  try {
    const admin = await requireAdmin()
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await ensureAttendanceControlTables()

    const settingsResult = await pool.query(
      `SELECT is_attendance_active, attendance_inactive_note, updated_at
       FROM attendance_settings
       WHERE deleted_at IS NULL
       ORDER BY id ASC
       LIMIT 1`
    )
    const settings = settingsResult.rows[0] as
      | {
          is_attendance_active: boolean
          attendance_inactive_note: string
          updated_at: string
        }
      | undefined

    const offDays = await pool.query(
      `SELECT to_char(off_date, 'YYYY-MM-DD') AS off_date, note, created_by_name,
              created_at
       FROM attendance_off_days
       WHERE deleted_at IS NULL
       ORDER BY off_date DESC`
    )

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date())
    const todayStatus = await getAttendanceDayStatus(today)

    return NextResponse.json({
      is_active: settings ? settings.is_attendance_active : true,
      inactive_note: settings?.attendance_inactive_note ?? "",
      updated_at: settings?.updated_at ?? null,
      off_days: offDays.rows,
      today,
      today_status: todayStatus,
    })
  } catch (error) {
    console.error("GET /api/attendance-control", error)
    return NextResponse.json(
      { error: "Gagal memuat kontrol absensi" },
      { status: 500 }
    )
  }
}

/** PATCH — saklar global aktif/nonaktif + keterangan. */
export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireAdmin()
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await ensureAttendanceControlTables()

    const body = (await request.json().catch(() => null)) as {
      is_active?: boolean
      note?: string
    } | null
    if (typeof body?.is_active !== "boolean") {
      return NextResponse.json(
        { error: "is_active wajib boolean" },
        { status: 400 }
      )
    }

    // Pastikan baris settings ada (seed ringan bila kosong).
    const existing = await pool.query(
      `SELECT id FROM attendance_settings WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1`
    )
    if (!existing.rowCount) {
      await pool.query(
        `INSERT INTO attendance_settings (latitude, longitude, radius, is_gps_active,
           start_time, end_time, deadline_time, is_holiday_block_enabled)
         VALUES ('-6.917464', '107.619123', 100, true, '06:30', '15:00', '07:00', true)`
      )
    }

    const updated = await pool.query(
      `UPDATE attendance_settings
       SET is_attendance_active = $1,
           attendance_inactive_note = $2,
           updated_at = now()
       WHERE id = (
         SELECT id FROM attendance_settings
         WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1
       )
       RETURNING is_attendance_active, attendance_inactive_note`,
      [
        body.is_active,
        (body.note ?? "").trim().slice(0, 200),
      ]
    )

    void writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "attendance_control",
      description: body.is_active
        ? "Aktifkan kembali form absensi"
        : `Nonaktifkan form absensi${(body.note ?? "").trim() ? `: ${(body.note ?? "").trim()}` : ""}`,
      after: updated.rows[0],
    })

    return NextResponse.json({
      ok: true,
      is_active: updated.rows[0]?.is_attendance_active ?? body.is_active,
      inactive_note: updated.rows[0]?.attendance_inactive_note ?? "",
    })
  } catch (error) {
    console.error("PATCH /api/attendance-control", error)
    return NextResponse.json(
      { error: "Gagal menyimpan kontrol absensi" },
      { status: 500 }
    )
  }
}

/** POST — tambah tanggal tanpa absen (bukan libur). */
export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin()
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await ensureAttendanceControlTables()

    const body = (await request.json().catch(() => null)) as {
      date?: string
      note?: string
    } | null
    const date = String(body?.date ?? "").trim()
    if (!datePattern.test(date)) {
      return NextResponse.json(
        { error: "Format tanggal harus YYYY-MM-DD" },
        { status: 400 }
      )
    }

    const note = (body?.note ?? "").trim().slice(0, 200)

    const inserted = await pool.query(
      `INSERT INTO attendance_off_days (off_date, note, created_by_name)
       VALUES ($1::date, $2, $3)
       ON CONFLICT (off_date)
       DO UPDATE SET note = EXCLUDED.note, deleted_at = NULL, updated_at = now()
       RETURNING to_char(off_date, 'YYYY-MM-DD') AS off_date, note`,
      [date, note, admin.name ?? admin.email ?? null]
    )

    void writeActivityLog({
      pool,
      request,
      action: "create",
      entity: "attendance_control",
      entityId: date,
      description: `Tanggal tanpa absen: ${date}${note ? ` — ${note}` : ""}`,
      after: inserted.rows[0],
    })

    return NextResponse.json({ ok: true, ...inserted.rows[0] }, { status: 201 })
  } catch (error) {
    console.error("POST /api/attendance-control", error)
    return NextResponse.json(
      { error: "Gagal menambah tanggal tanpa absen" },
      { status: 500 }
    )
  }
}

/** DELETE — hapus tanggal tanpa absen (?date=YYYY-MM-DD). */
export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireAdmin()
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await ensureAttendanceControlTables()

    const date = String(
      request.nextUrl.searchParams.get("date") ?? ""
    ).trim()
    if (!datePattern.test(date)) {
      return NextResponse.json(
        { error: "Format tanggal harus YYYY-MM-DD" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `UPDATE attendance_off_days
       SET deleted_at = now(), updated_at = now()
       WHERE off_date = $1::date AND deleted_at IS NULL
       RETURNING id`,
      [date]
    )
    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Tanggal tidak ditemukan" },
        { status: 404 }
      )
    }

    void writeActivityLog({
      pool,
      request,
      action: "delete",
      entity: "attendance_control",
      entityId: date,
      description: `Hapus tanggal tanpa absen: ${date}`,
    })

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("DELETE /api/attendance-control", error)
    return NextResponse.json(
      { error: "Gagal menghapus tanggal tanpa absen" },
      { status: 500 }
    )
  }
}
