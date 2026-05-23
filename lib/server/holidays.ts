export type NationalHoliday = {
  holiday_date?: string
  holiday_name?: string
  is_national_holiday?: boolean
  date?: string
  name?: string
  localName?: string
  summary?: string
}

export type HolidayInfo = {
  isHoliday: boolean
  isWeekend: boolean
  name: string | null
  date: string
}

const holidayApiUrl = "https://hari-libur-api.vercel.app/api"

export async function getNationalHolidays(year = new Date().getFullYear()) {
  const primary = await fetchHariLiburApi()
  if (primary.length > 0) return primary

  return fetchNagerHolidays(year)
}

export async function getHolidayInfo(date: string): Promise<HolidayInfo> {
  const isWeekend = getIsWeekend(date)
  const year = Number(date.slice(0, 4)) || new Date().getFullYear()
  const holidays = await getNationalHolidays(year)
  const holiday = holidays.find((item) => {
    const holidayDate = item.holiday_date || item.date
    return holidayDate === date
  })

  return {
    isHoliday: Boolean(holiday) || isWeekend,
    isWeekend,
    name:
      holiday?.holiday_name ||
      holiday?.localName ||
      holiday?.name ||
      holiday?.summary ||
      (isWeekend ? "Akhir Pekan" : null),
    date,
  }
}

async function fetchHariLiburApi() {
  try {
    const response = await fetch(holidayApiUrl, {
      next: { revalidate: 60 * 60 * 12 },
    })

    if (!response.ok) return []

    const data = await response.json()
    return Array.isArray(data) ? (data as NationalHoliday[]) : []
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
