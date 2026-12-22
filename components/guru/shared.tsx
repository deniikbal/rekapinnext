"use client"

// ─── Shared types, constants, helpers for portal guru ──────
// Extracted from app/guru/page.tsx

import { useEffect, useState } from "react"

// ─── Storage ───
export const storageKey = "rekapin-teacher-session"

export const SCHOOL_INFO = { name: "SMAN 1 BANTARUJEG" }

// ─── Types ───
export type TeacherSession = {
  id: string
  name: string
  nip: string
  classroom_id: number | null
  classroom_name: string | null
}

export type StudentStatus = {
  id: number
  name: string
  nis: string | null
  status: string | null
  attendance_time: string | null
}

export type Status = "hadir" | "sakit" | "izin" | "alfa"

export type TeacherTab =
  | "home"
  | "rekap"
  | "kegiatan"
  | "poin"
  | "profile"
  | "health"
  | "berkas"

// ─── Status config ───
export const statusConfig: Record<
  Status,
  {
    label: string
    short: string
    text: string
    bg: string
    ring: string
    solid: string
  }
> = {
  hadir: {
    label: "Hadir",
    short: "H",
    text: "text-attendance-present",
    bg: "bg-attendance-present/10",
    ring: "ring-attendance-present/20",
    solid: "bg-attendance-present text-attendance-present-foreground",
  },
  sakit: {
    label: "Sakit",
    short: "S",
    text: "text-attendance-sick",
    bg: "bg-attendance-sick/10",
    ring: "ring-attendance-sick/20",
    solid: "bg-attendance-sick text-attendance-sick-foreground",
  },
  izin: {
    label: "Izin",
    short: "I",
    text: "text-attendance-permission",
    bg: "bg-attendance-permission/10",
    ring: "ring-attendance-permission/20",
    solid: "bg-attendance-permission text-attendance-permission-foreground",
  },
  alfa: {
    label: "Alfa",
    short: "A",
    text: "text-destructive",
    bg: "bg-destructive/10",
    ring: "ring-destructive/20",
    solid: "bg-destructive text-destructive-foreground",
  },
}

// ─── Helpers ───
export function statusBarColor(k: "hadir" | "sakit" | "izin" | "alfa") {
  const map = {
    hadir: "var(--attendance-present)",
    sakit: "var(--attendance-sick)",
    izin: "var(--attendance-permission)",
    alfa: "var(--destructive)",
  } as const
  return map[k]
}

// ─── POIN TAB (with detail drawer) ───────────────────────
export type PointRow = {
  id: number
  name: string
  nis: string
  classroom: string
  violation_points: number
  reward_points: number
  total_points: number
}

export type DetailEntry = {
  id: number
  name: string
  points: number
  date: string
}

export type RewardType = {
  id: number
  name: string
  points: number
  category_id: number | null
  category_name: string | null
}

export type Category = { id: number; name: string }

export function barWidth(
  s: { hadir: number; sakit: number; izin: number; alfa: number },
  k: "hadir" | "sakit" | "izin" | "alfa",
  total: number
) {
  return total > 0 ? (s[k] / total) * 100 : 0
}

export const isPerfect = (s: {
  hadir: number
  sakit: number
  izin: number
  alfa: number
}) => s.alfa === 0 && s.izin === 0 && s.sakit === 0

export const hasRemark = (s: {
  hadir: number
  sakit: number
  izin: number
  alfa: number
}) => s.izin > 0 || s.sakit > 0

export function pointLabel(value: number) {
  return value > 0 ? `+${value}` : `${value}`
}

export function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

export function formatDateID(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value))
}

export function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(parseJakartaDate(value))
}

export function splitClock(value: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(value)

  const find = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "00"

  return {
    hour: find("hour"),
    minute: find("minute"),
    second: find("second"),
  }
}

export function parseJakartaDate(value: string) {
  const dateOnly = String(value || "").slice(0, 10)
  const date = new Date(`${dateOnly}T00:00:00+07:00`)

  if (!Number.isNaN(date.getTime())) return date

  return new Date()
}

// ─── Clock hook ───
export function useClockTime() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  const parts = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now)
  const hour = parts.find((p) => p.type === "hour")?.value ?? "00"
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00"
  const second = parts.find((p) => p.type === "second")?.value ?? "00"
  return `${hour}:${minute}:${second}`
}

/** Versi mobile — standalone pill dengan icon */

// ─── Bottom nav ───────────────────────────────────────
import {
  CalendarCheckIcon,
  HistoryIcon,
  HomeIcon,
  ClipboardCheckIcon,
  TrophyIcon,
  GraduationCapIcon,
} from "lucide-react"

const NAV_ITEMS: { key: TeacherTab; label: string; icon: typeof HomeIcon }[] = [
  { key: "home", label: "Beranda", icon: HomeIcon },
  { key: "rekap", label: "Rekap", icon: HistoryIcon },
  { key: "kegiatan", label: "Kegiatan", icon: CalendarCheckIcon },
  { key: "poin", label: "Poin", icon: TrophyIcon },
  { key: "profile", label: "Profil", icon: GraduationCapIcon },
]

export function TeacherBottomNav({
  activeTab,
  onTabChange,
}: {
  activeTab: TeacherTab
  onTabChange: (tab: TeacherTab) => void
}) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto grid max-w-[430px] grid-cols-5 pt-[7px] pb-[max(7px,env(safe-area-inset-bottom))]">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = activeTab === item.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onTabChange(item.key)}
              aria-pressed={isActive}
              className="a-tab-ind relative flex flex-col items-center gap-[3px] py-[3px]"
              data-active={isActive}
            >
              <Icon
                className="size-[18px]"
                strokeWidth={isActive ? 2.2 : 1.8}
              />
              <span className="text-[10px] font-semibold">{item.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
