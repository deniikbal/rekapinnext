"use client"

import {
  CalendarCheckIcon,
  HistoryIcon,
  HomeIcon,
  SparklesIcon,
  UserRoundIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import type { StudentTab } from "@/types/portal"

const studentTabs = [
  { value: "home", label: "Beranda", icon: HomeIcon },
  { value: "history", label: "Riwayat", icon: HistoryIcon },
  { value: "kegiatan", label: "Kegiatan", icon: CalendarCheckIcon },
  { value: "points", label: "Poin", icon: SparklesIcon },
  { value: "profile", label: "Profil", icon: UserRoundIcon },
] as const

export function StudentBottomNav({
  activeTab,
  onTabChange,
}: {
  activeTab: StudentTab
  onTabChange: (tab: StudentTab) => void
}) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 mx-auto grid w-full max-w-[430px] grid-cols-5 border-t border-border bg-card/92 pt-[9px] pb-[calc(env(safe-area-inset-bottom)+9px)] backdrop-blur-xl">
      {studentTabs.map((tab) => {
        const Icon = tab.icon
        const isActive = activeTab === tab.value

        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onTabChange(tab.value)}
            aria-pressed={isActive}
            className={cn(
              "relative flex flex-col items-center gap-1 text-[9.5px] transition-colors active:scale-95",
              isActive
                ? "font-bold text-c-navy"
                : "font-medium text-muted-foreground"
            )}
          >
            <span className="a-tab-ind relative" data-active={isActive}>
              <Icon className="size-[17px]" />
            </span>
            <span className="leading-none tracking-tight">{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}

// === Reusable editorial empty/loading states ===

export function EditorialEmptyState({
  icon: Icon,
  title,
  description,
  tone = "muted",
}: {
  icon: typeof HistoryIcon
  title: string
  description: string
  tone?: "muted" | "present" | "sick" | "permission" | "destructive"
}) {
  const toneClass =
    tone === "muted"
      ? "text-muted-foreground"
      : tone === "destructive"
        ? "text-destructive"
        : tone === "present"
          ? "text-attendance-present"
          : tone === "sick"
            ? "text-attendance-sick"
            : "text-attendance-permission"

  return (
    <div className="mt-2 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-11 text-center">
      <div
        className={cn(
          "a-ico size-12 rounded-xl",
          tone === "muted" ? "" : cn("bg-transparent", toneClass)
        )}
      >
        <Icon className="size-5" />
      </div>
      <div>
        <p className="text-sm font-bold text-foreground">{title}</p>
        <p className="mt-1 max-w-60 text-xs leading-relaxed font-medium text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  )
}

export function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="mt-1.5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="a-row animate-pulse">
          <div className="mx-auto h-8 w-8 rounded bg-muted" />
          <div className="space-y-2">
            <div className="h-3.5 w-1/2 rounded bg-muted" />
            <div className="h-3 w-1/3 rounded bg-muted" />
          </div>
          <div className="h-3.5 w-12 rounded bg-muted" />
        </div>
      ))}
    </div>
  )
}
