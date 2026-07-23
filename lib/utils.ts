import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Get day-of-week (1=Monday … 7=Sunday) from a YYYY-MM-DD date string,
 *  safely avoiding timezone shift from +07:00 offset. */
export function getDayOfWeekFromDate(dateStr: string): number {
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number)
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return jsDay === 0 ? 7 : jsDay
}
