"use client"

import { useEffect, useMemo, useState } from "react"
import {
  AwardIcon,
  ChevronLeftIcon,
  GiftIcon,
  HistoryIcon,
  InfoIcon,
  SparklesIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  TriangleAlertIcon,
  TrophyIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { splitEntryDate } from "@/lib/portal-utils"
import type {
  PointEntry,
  PointFilter,
  PointsDetail,
  StudentPortal,
} from "@/types/portal"

export function PointsDetailTab({
  portal,
  onBack,
}: {
  portal: StudentPortal
  onBack: () => void
}) {
  const [data, setData] = useState<PointsDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [filter, setFilter] = useState<PointFilter>("semua")

  useEffect(() => {
    let cancelled = false
    async function load() {
      setIsLoading(true)
      try {
        const res = await fetch(
          `/api/reports/student-detail?student_id=${portal.student.id}`
        )
        if (cancelled || !res.ok) return
        const json = await res.json()
        setData({ violations: json.violations, rewards: json.rewards })
      } catch {
        // silent
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [portal.student.id])

  const totalViolation = data?.violations.reduce((s, v) => s + v.points, 0) ?? 0
  const totalReward = data?.rewards.reduce((s, r) => s + r.points, 0) ?? 0
  // Pelanggaran negatif, reward positif; total = reward - violation
  const totalPoints = totalReward - totalViolation
  const totalEntries =
    (data?.violations.length ?? 0) + (data?.rewards.length ?? 0)
  const compliance =
    totalEntries > 0
      ? Math.round((data!.rewards.length / totalEntries) * 100)
      : 0

  const combinedEntries = useMemo(() => {
    const items: {
      id: string
      name: string
      points: number
      date: string
      type: "pelanggaran" | "reward"
    }[] = []
    for (const v of data?.violations ?? []) {
      items.push({
        id: `v-${v.id}`,
        name: v.name,
        points: v.points * -1,
        date: v.date,
        type: "pelanggaran",
      })
    }
    for (const r of data?.rewards ?? []) {
      items.push({
        id: `r-${r.id}`,
        name: r.name,
        points: r.points,
        date: r.date,
        type: "reward",
      })
    }
    items.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    )
    return items
  }, [data])

  const filteredEntries = useMemo(() => {
    if (filter === "semua") return combinedEntries
    return combinedEntries.filter((e) => e.type === filter)
  }, [combinedEntries, filter])

  // Verdict
  const verdict =
    totalEntries === 0
      ? { label: "Belum ada catatan", tone: "muted" as const }
      : totalPoints > 0
        ? { label: "Kerja bagus!", tone: "good" as const }
        : totalPoints < 0
          ? { label: "Perlu diperbaiki", tone: "warn" as const }
          : { label: "Seimbang", tone: "neutral" as const }

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-3 pb-6">
      {/* Topbar */}
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke beranda"
          className="flex size-9 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <p className="text-[15px] font-bold tracking-tight text-foreground">
          Detail Poin
        </p>
        <span className="size-9" aria-hidden="true" />
      </header>

      {/* Hero: total poin + donut ring reward/violation */}
      <PointsHero
        totalPoints={totalPoints}
        totalReward={totalReward}
        totalViolation={totalViolation}
        totalEntries={totalEntries}
        compliance={compliance}
        verdict={verdict}
      />

      {/* Filter segmented */}
      <div className="a-seg grid-cols-3" role="tablist">
        <PointFilterPill
          label="Semua"
          count={combinedEntries.length}
          active={filter === "semua"}
          onClick={() => setFilter("semua")}
        />
        <PointFilterPill
          label="Pelanggaran"
          count={data?.violations.length ?? 0}
          active={filter === "pelanggaran"}
          onClick={() => setFilter("pelanggaran")}
        />
        <PointFilterPill
          label="Reward"
          count={data?.rewards.length ?? 0}
          active={filter === "reward"}
          onClick={() => setFilter("reward")}
        />
      </div>

      {/* Daftar */}
      {isLoading ? (
        <SkeletonRows rows={4} />
      ) : filteredEntries.length === 0 ? (
        <EditorialEmptyState
          icon={
            filter === "reward"
              ? TrophyIcon
              : filter === "pelanggaran"
                ? TriangleAlertIcon
                : SparklesIcon
          }
          title={
            filter === "pelanggaran"
              ? "Tidak ada pelanggaran"
              : filter === "reward"
                ? "Belum ada reward"
                : "Belum ada data"
          }
          description={
            filter === "pelanggaran"
              ? "Pertahankan ya, jangan sampai ada pelanggaran."
              : filter === "reward"
                ? "Terus berprestasi untuk dapat reward!"
                : "Riwayat poin akan muncul di sini."
          }
          tone={filter === "pelanggaran" ? "destructive" : "muted"}
        />
      ) : (
        <div className="a-card divide-y divide-border/70">
          {filteredEntries.map((entry) => (
            <PointEntryRow key={entry.id} entry={entry} />
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Hero: ring + total poin + komposisi ────────────────────────
function PointsHero({
  totalPoints,
  totalReward,
  totalViolation,
  totalEntries,
  compliance,
  verdict,
}: {
  totalPoints: number
  totalReward: number
  totalViolation: number
  totalEntries: number
  compliance: number
  verdict: { label: string; tone: "good" | "warn" | "neutral" | "muted" }
}) {
  // Donut: 2 segmen reward (hijau) & violation (merah) proporsional thd totalEntries
  const r = 36
  const c = 2 * Math.PI * r
  const rewardLen =
    totalEntries > 0
      ? totalReward > 0
        ? (totalReward / totalEntries) * c
        : 0
      : 0
  // violation points direpresentasikan sebagai proporsi dari sum reward+violation
  const sum = totalReward + totalViolation
  const violationLen =
    totalEntries > 0 && sum > 0 ? (totalViolation / sum) * c : 0

  const verdictClass =
    verdict.tone === "good"
      ? "text-attendance-present"
      : verdict.tone === "warn"
        ? "text-destructive"
        : "text-muted-foreground"

  return (
    <section className="a-card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="a-lbl">Poin Total</p>
        <span
          className={cn(
            "flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase",
            verdictClass
          )}
        >
          {verdict.tone === "good" ? (
            <TrendingUpIcon className="size-2.5" />
          ) : verdict.tone === "warn" ? (
            <TrendingDownIcon className="size-2.5" />
          ) : (
            <InfoIcon className="size-2.5" />
          )}
          {verdict.label}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-5">
        {/* Donut */}
        <div className="relative size-[120px] shrink-0">
          {totalEntries > 0 ? (
            <svg viewBox="0 0 90 90" className="size-full -rotate-90">
              <circle
                cx="45"
                cy="45"
                r={r}
                fill="none"
                strokeWidth="10"
                className="stroke-muted"
              />
              {rewardLen > 0 ? (
                <circle
                  cx="45"
                  cy="45"
                  r={r}
                  fill="none"
                  strokeWidth="10"
                  strokeDasharray={`${rewardLen} ${c - rewardLen}`}
                  stroke="#10b981"
                  className="transition-all"
                />
              ) : null}
              {violationLen > 0 ? (
                <circle
                  cx="45"
                  cy="45"
                  r={r}
                  fill="none"
                  strokeWidth="10"
                  strokeDasharray={`${violationLen} ${c - violationLen}`}
                  strokeDashoffset={-rewardLen}
                  stroke="#ef4444"
                  className="transition-all"
                />
              ) : null}
            </svg>
          ) : null}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={cn(
                "text-[26px] leading-none font-black tracking-tight tabular-nums",
                totalPoints > 0
                  ? "text-attendance-present"
                  : totalPoints < 0
                    ? "text-destructive"
                    : "text-foreground"
              )}
            >
              {totalPoints > 0 ? "+" : ""}
              {totalPoints}
            </span>
            <span className="mt-1 text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
              total
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="grid flex-1 grid-cols-2 gap-x-2 gap-y-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-attendance-present" />
              <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Reward
              </span>
            </div>
            <p className="mt-0.5 text-[16px] leading-none font-black text-attendance-present tabular-nums">
              +{totalReward}
            </p>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-destructive" />
              <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Pelanggaran
              </span>
            </div>
            <p className="mt-0.5 text-[16px] leading-none font-black text-destructive tabular-nums">
              −{totalViolation}
            </p>
          </div>
          <div className="col-span-2 min-w-0 border-t border-border/70 pt-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Catatan
              </span>
              <span className="text-[12px] font-bold text-foreground tabular-nums">
                {totalEntries}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Rasio reward
              </span>
              <span className="text-[12px] font-bold text-attendance-present tabular-nums">
                {compliance}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ─── Filter pill (pakai kelas a-seg-btn yang sudah ada di globals) ─
export function PointFilterPill({
  label,
  count,
  active,
  onClick,
}: {
  label: string
  count: number
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      data-active={active}
      className="a-seg-btn"
    >
      <span>{label}</span>
      <span>{count}</span>
    </button>
  )
}

// ─── Row: baris catatan poin ───────────────────────────────────
function PointEntryRow({
  entry,
}: {
  entry: {
    id: string
    name: string
    points: number
    date: string
    type: "pelanggaran" | "reward"
  }
}) {
  const isViolation = entry.type === "pelanggaran"
  const { day, month } = splitEntryDate(entry.date)
  const Icon = isViolation ? TriangleAlertIcon : AwardIcon
  const sign = isViolation ? "−" : "+"
  const toneClass = isViolation ? "text-destructive" : "text-attendance-present"
  const iconBg = isViolation
    ? "bg-destructive/10 text-destructive"
    : "bg-attendance-present/10 text-attendance-present"

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      {/* Icon */}
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-[10px]",
          iconBg
        )}
      >
        <Icon className="size-4" />
      </span>

      {/* Date block */}
      <div className="flex shrink-0 flex-col items-center leading-none">
        <span className="text-[15px] font-black text-foreground tabular-nums">
          {day}
        </span>
        <span className="mt-0.5 text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
          {month}
        </span>
      </div>

      {/* Name */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-bold text-foreground">
          {entry.name}
        </p>
        <span
          className={cn(
            "text-[10px] font-semibold tracking-wider uppercase",
            toneClass
          )}
        >
          {isViolation ? "Pelanggaran" : "Reward"}
        </span>
      </div>

      {/* Points */}
      <span
        className={cn(
          "shrink-0 text-[15px] font-black tabular-nums",
          toneClass
        )}
      >
        {sign}
        {Math.abs(entry.points)}
      </span>
    </div>
  )
}

// ─── Empty & skeleton ──────────────────────────────────────────
function EditorialEmptyState({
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
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-11 text-center">
      <div
        className={cn(
          "flex size-12 items-center justify-center rounded-xl bg-muted",
          tone !== "muted" && toneClass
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

function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="a-card animate-pulse divide-y divide-border/70">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <div className="size-9 rounded-[10px] bg-muted" />
          <div className="flex flex-col gap-1">
            <div className="h-3 w-6 rounded bg-muted" />
            <div className="h-2 w-8 rounded bg-muted" />
          </div>
          <div className="ml-2 flex-1 space-y-2">
            <div className="h-3 w-3/4 rounded bg-muted" />
            <div className="h-2 w-1/2 rounded bg-muted" />
          </div>
          <div className="h-3.5 w-12 rounded bg-muted" />
        </div>
      ))}
    </div>
  )
}
