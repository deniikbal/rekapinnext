import { pool } from "@/lib/server/db"
import { getHolidayInfo } from "@/lib/server/holidays"

let ensurePromise: Promise<void> | null = null

export function ensureAttendanceControlTables(): Promise<void> {
  ensurePromise ??= (async () => {
    await pool.query(`
      ALTER TABLE attendance_settings
        ADD COLUMN IF NOT EXISTS is_attendance_active BOOLEAN NOT NULL DEFAULT TRUE
    `)
    await pool.query(`
      ALTER TABLE attendance_settings
        ADD COLUMN IF NOT EXISTS attendance_inactive_note TEXT NOT NULL DEFAULT ''
    `)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS attendance_off_days (
        id BIGSERIAL PRIMARY KEY,
        off_date DATE NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        created_by_name TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('Asia/Jakarta', now()),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('Asia/Jakarta', now()),
        deleted_at TIMESTAMPTZ NULL,
        CONSTRAINT attendance_off_days_unique_date UNIQUE (off_date)
      )
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_attendance_off_days_date
      ON attendance_off_days (off_date)
    `)
  })().catch((err) => {
    ensurePromise = null
    throw err
  })

  return ensurePromise
}

export type AttendanceControlSource =
  | "global"
  | "tanggal"
  | "libur"
  | "akhir_pekan"
  | null

export type AttendanceDayStatus = {
  /** false = form absen ditutup untuk tanggal tersebut. */
  active: boolean
  /** Alasan manusiawi untuk ditampilkan ke pengguna. */
  reason: string | null
  /** Dari mana statusnya berasal. */
  source: AttendanceControlSource
  /** Nama hari libur bila sumbernya libur. */
  name: string | null
}

const ACTIVE: AttendanceDayStatus = {
  active: true,
  reason: null,
  source: null,
  name: null,
}

/**
 * Status absensi untuk satu tanggal:
 *   1. Saklar global (admin mematikan absensi sepenuhnya)
 *   2. Tanggal tanpa absen (bukan libur — form memang tidak dibuka)
 *   3. Hari libur nasional (menghormati is_holiday_block_enabled)
 *   4. Akhir pekan (opsional, dipakai cron pengingat)
 */
export async function getAttendanceDayStatus(
  date: string,
  options?: {
    includeWeekend?: boolean
    /** Info libur yang sudah dihitung pemanggil — hindari fetch ulang. */
    holidayInfo?: Awaited<ReturnType<typeof getHolidayInfo>>
  }
): Promise<AttendanceDayStatus> {
  await ensureAttendanceControlTables()

  const settingsResult = await pool.query(
    `SELECT is_attendance_active, attendance_inactive_note, is_holiday_block_enabled
     FROM attendance_settings
     WHERE deleted_at IS NULL
     ORDER BY id ASC
     LIMIT 1`
  )
  const settings = settingsResult.rows[0] as
    | {
        is_attendance_active: boolean
        attendance_inactive_note: string | null
        is_holiday_block_enabled: boolean | null
      }
    | undefined

  // 1. Saklar global dimatikan admin.
  if (settings && settings.is_attendance_active === false) {
    const note = settings.attendance_inactive_note?.trim()
    return {
      active: false,
      reason: note || "Absensi sedang dinonaktifkan oleh admin",
      source: "global",
      name: null,
    }
  }

  // 2. Tanggal tanpa absen (bukan libur).
  const offDay = await pool.query(
    `SELECT note
     FROM attendance_off_days
     WHERE off_date = $1::date AND deleted_at IS NULL
     LIMIT 1`,
    [date]
  )
  if (offDay.rowCount) {
    const note = (offDay.rows[0] as { note: string | null }).note?.trim()
    return {
      active: false,
      reason: note
        ? `Tidak ada form absen: ${note}`
        : "Tidak ada form absen pada tanggal ini",
      source: "tanggal",
      name: null,
    }
  }

  // 3. Hari libur (perilaku lama tetap dipertahankan).
  const holidayInfo = options?.holidayInfo ?? (await getHolidayInfo(date))
  if (settings?.is_holiday_block_enabled !== false && holidayInfo.isHoliday) {
    return {
      active: false,
      reason: holidayInfo.name
        ? `Hari libur: ${holidayInfo.name}`
        : "Hari libur",
      source: "libur",
      name: holidayInfo.name ?? null,
    }
  }

  // 4. Akhir pekan (hanya bila diminta, mis. cron pengingat).
  if (options?.includeWeekend && holidayInfo.isWeekend) {
    return {
      active: false,
      reason: "Akhir pekan",
      source: "akhir_pekan",
      name: null,
    }
  }

  return ACTIVE
}
