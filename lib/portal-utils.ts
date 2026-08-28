// Helper fungsi portal siswa — konstanta, format, geo, date
import type {
  StatTone,
  HistoryTone,
  StudentHistoryEntry,
  Attendance,
} from "@/types/portal"

export const storageKey = "rekapin_student_session"

export const SCHOOL_INFO = {
  name: "SMAN 1 BANTARUJEG",
  address: "Jl. Siliwangi No. 119",
}

export const summaryItems = [
  { key: "hadir", label: "Hadir" },
  { key: "sakit", label: "Sakit" },
  { key: "izin", label: "Izin" },
  { key: "alfa", label: "Alfa" },
] as const

export const summaryTone: Record<
  (typeof summaryItems)[number]["key"],
  StatTone
> = {
  hadir: "present",
  sakit: "sick",
  izin: "permission",
  alfa: "absent",
}

export const statBarClass: Record<StatTone, string> = {
  present: "bg-attendance-present",
  sick: "bg-attendance-sick",
  permission: "bg-attendance-permission",
  absent: "bg-destructive",
  holiday: "bg-primary",
}

export const statTextClass: Record<StatTone, string> = {
  present: "text-attendance-present",
  sick: "text-attendance-sick",
  permission: "text-attendance-permission",
  absent: "text-destructive",
  holiday: "text-primary",
}

export const historyFilters = [
  { key: "semua" as const, label: "Semua" },
  { key: "hadir" as const, label: "Hadir" },
  { key: "sakit" as const, label: "Sakit" },
  { key: "izin" as const, label: "Izin" },
  { key: "alfa" as const, label: "Alfa" },
]

export const captainStatusOptions = [
  { key: "all" as const, label: "Semua" },
  { key: "hadir" as const, label: "Hadir" },
  { key: "sakit" as const, label: "Sakit" },
  { key: "izin" as const, label: "Izin" },
  { key: "alfa" as const, label: "Alfa" },
  { key: "belum" as const, label: "Belum" },
]

export const captainStatusMap: Record<string, string> = {
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alfa: "Alfa",
  belum: "Belum Absen",
}

export function toneToStat(tone: StatTone | null): StatTone {
  return tone ?? "absent"
}

export function getHistoryMeta(entry: StudentHistoryEntry): HistoryTone {
  const status = entry.status.toLowerCase()
  const tone: StatTone | null =
    status === "hadir"
      ? "present"
      : status === "sakit"
        ? "sick"
        : status === "izin"
          ? "permission"
          : status === "alfa"
            ? "absent"
            : null
  const label = entry.status
  const timeLabel = entry.attendance_time
    ? entry.late_minutes != null && entry.late_minutes > 0
      ? `${entry.attendance_time} · telat ${entry.late_minutes}m`
      : entry.attendance_time
    : "—"
  return { label, tone, timeLabel }
}

export function buildDayCells(
  month: string,
  history: StudentHistoryEntry[],
  holidays: { date: string; name: string }[] = []
) {
  const [year, mon] = month.split("-").map(Number)
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate()
  const byDay = new Map<number, StudentHistoryEntry>()
  for (const entry of history) {
    const day = Number(String(entry.date).slice(8, 10))
    if (day) byDay.set(day, entry)
  }
  const holidayByDay = new Map<number, string>()
  for (const h of holidays) {
    const day = Number(String(h.date).slice(8, 10))
    if (day) holidayByDay.set(day, h.name)
  }
  return Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1
    const entry = byDay.get(day)
    const weekday = new Date(Date.UTC(year, mon - 1, day)).getUTCDay()
    const isWeekend = weekday === 0 || weekday === 6
    const holidayName = holidayByDay.get(day)
    if (holidayName) {
      return { day, tone: "holiday" as StatTone, label: holidayName }
    }
    if (!entry) {
      return {
        day,
        tone: null as StatTone | null,
        label: isWeekend ? "Akhir pekan" : "Tidak ada catatan",
      }
    }
    const status = entry.status.toLowerCase()
    const tone: StatTone | null =
      status === "hadir"
        ? "present"
        : status === "sakit"
          ? "sick"
          : status === "izin"
            ? "permission"
            : status === "alfa"
              ? "absent"
              : null
    return { day, tone, label: entry.status }
  })
}

/* Pisah tanggal ISO jadi 21 / AGU / Jumat — tanpa Date UTC shift */
export function splitEntryDate(value: string) {
  const raw = String(value).slice(0, 10)
  const [y, m, d] = raw.split("-").map(Number)
  const base = new Date(`${raw}T00:00:00+07:00`)
  return {
    day: String(d).padStart(2, "0"),
    month: new Intl.DateTimeFormat("id-ID", {
      month: "short",
      timeZone: "Asia/Jakarta",
    })
      .format(base)
      .replace(".", ""),
    weekday: new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      timeZone: "Asia/Jakarta",
    }).format(base),
    year: y,
    monthNum: m,
  }
}

export function getTodayAttendanceTime(
  attendance: Attendance | null
): string | null {
  if (!attendance?.attendance_time) return null
  return attendance.attendance_time
}

export function formatAttendanceTime(dateStr: string | null): string {
  if (!dateStr) return "—"
  return dateStr
}

export function formatMonthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number)
  const d = new Date(y, m - 1, 1)
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(d)
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number)
  const base = new Date(Date.UTC(y, m - 1, d))
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(base)
}

export function parseJakartaDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0))
}

export function splitClock(date: Date): {
  hour: string
  minute: string
  second: string
} {
  const h = String(date.getHours()).padStart(2, "0")
  const m = String(date.getMinutes()).padStart(2, "0")
  const s = String(date.getSeconds()).padStart(2, "0")
  return { hour: h, minute: m, second: s }
}

export function formatTimeInJakarta(date: Date): string {
  return date.toLocaleString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Jakarta",
  })
}

export function isMidnightInJakarta(date: Date): boolean {
  return (
    date.getHours() === 0 && date.getMinutes() === 0 && date.getSeconds() === 0
  )
}

export function addHours(date: Date, hours: number): Date {
  const d = new Date(date)
  d.setHours(d.getHours() + hours)
  return d
}

export function addMonths(month: string, delta: number): string {
  const [yearStr, monthStr] = month.split("-")
  const year = Number(yearStr)
  const m = Number(monthStr)
  if (!year || !m) return month
  const date = new Date(year, m - 1 + delta, 1)
  const nextYear = date.getFullYear()
  const nextMonth = String(date.getMonth() + 1).padStart(2, "0")
  return `${nextYear}-${nextMonth}`
}

export function getCurrentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 60000,
    })
  })
}

export function getGeoErrorMessage(error: GeolocationPositionError): string {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return "Akses lokasi ditolak. Izinkan akses lokasi di pengaturan browser."
    case error.POSITION_UNAVAILABLE:
      return "Lokasi tidak tersedia. Coba di luar ruangan."
    case error.TIMEOUT:
      return "Waktu permintaan lokasi habis. Coba lagi."
    default:
      return "Gagal mendapatkan lokasi."
  }
}

export function calcDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function getJakartaDate(): Date {
  const now = new Date()
  return new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }))
}

export function getTodayDateInJakarta(): string {
  return getJakartaDate().toISOString().slice(0, 10)
}
