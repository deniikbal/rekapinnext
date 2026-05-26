import { pool } from "@/lib/server/db"

export type NationalHoliday = {
  holiday_date?: string
  holiday_name?: string
  is_national_holiday?: boolean
  date?: string
  name?: string
  localName?: string
  summary?: string
  description?: string
}

export type HolidayInfo = {
  isHoliday: boolean
  isWeekend: boolean
  name: string | null
  date: string
}

const holidayApiUrl = "https://api-hari-libur.vercel.app/api"

const localIndonesianHolidays: Record<string, string> = {
  "2025-06-06": "Hari Raya Idul Adha 1446 H",
  "2026-05-27": "Hari Raya Idul Adha 1447 H",
}

export async function getNationalHolidays(year = new Date().getFullYear()) {
  const [primary, fallback] = await Promise.all([
    fetchHariLiburApi(year),
    fetchNagerHolidays(year),
  ])

  return mergeHolidays([
    ...primary,
    ...fallback,
    ...getLocalIndonesianHolidays(year),
  ])
}

export async function getHolidayInfo(date: string): Promise<HolidayInfo> {
  const isWeekend = getIsWeekend(date)
  const databaseHoliday = await getDatabaseHoliday(date)

  if (databaseHoliday) {
    return {
      isHoliday: true,
      isWeekend,
      name: databaseHoliday.name,
      date,
    }
  }

  const year = Number(date.slice(0, 4)) || new Date().getFullYear()
  const holidays = await getNationalHolidays(year)
  const holiday = holidays.find((item) => {
    const holidayDate = item.holiday_date || item.date
    return holidayDate === date
  })

  return {
    isHoliday: Boolean(holiday) || isWeekend,
    isWeekend,
    name: getHolidayName(holiday) || (isWeekend ? "Akhir Pekan" : null),
    date,
  }
}

async function getDatabaseHoliday(date: string) {
  try {
    const result = await pool.query<{ name: string }>(
      `
        SELECT name
        FROM national_holidays
        WHERE holiday_date = $1::date
          AND is_active = true
          AND deleted_at IS NULL
        LIMIT 1
      `,
      [date]
    )

    return result.rows[0] ?? null
  } catch {
    return null
  }
}

function getHolidayName(holiday?: NationalHoliday) {
  return (
    holiday?.holiday_name ||
    holiday?.localName ||
    holiday?.name ||
    holiday?.summary ||
    holiday?.description ||
    null
  )
}

function getLocalIndonesianHolidays(year: number): NationalHoliday[] {
  return Object.entries(localIndonesianHolidays)
    .filter(([date]) => date.startsWith(`${year}-`))
    .map(([date, name]) => ({
      holiday_date: date,
      holiday_name: name,
      is_national_holiday: true,
    }))
}

function mergeHolidays(holidays: NationalHoliday[]) {
  const holidayMap = new Map<string, NationalHoliday>()

  for (const holiday of holidays) {
    const date = holiday.holiday_date || holiday.date
    if (!date || holidayMap.has(date)) continue

    holidayMap.set(date, holiday)
  }

  return [...holidayMap.values()]
}

async function fetchHariLiburApi(year: number) {
  try {
    const response = await fetch(`${holidayApiUrl}?year=${year}`, {
      next: { revalidate: 60 * 60 * 12 },
    })

    if (!response.ok) return []

    const data = await response.json()
    const holidays = Array.isArray(data) ? data : data?.data

    return Array.isArray(holidays) ? (holidays as NationalHoliday[]) : []
  } catch (error) {
    console.error("Error fetching hari-libur-api:", error)
    return []
  }
}

async function fetchNagerHolidays(year: number) {
  try {
    const response = await fetch(
      `https://date.nager.at/api/v3/PublicHolidays/${year}/ID`,
      { next: { revalidate: 60 * 60 * 12 } }
    )

    if (!response.ok) return []

    const data = await response.json()
    return Array.isArray(data) ? (data as NationalHoliday[]) : []
  } catch (error) {
    console.error("Error fetching fallback holidays:", error)
    return []
  }
}

function getIsWeekend(date: string) {
  const [year, month, dayOfMonth] = date.split("-").map(Number)

  if (!year || !month || !dayOfMonth) return false

  const day = new Date(Date.UTC(year, month - 1, dayOfMonth)).getUTCDay()
  return day === 0 || day === 6
}
