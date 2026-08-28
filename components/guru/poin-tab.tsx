"use client"

// ─── Poin tab portal guru ──────
import { useEffect, useMemo, useState } from "react"
import {
  AlertCircleIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CalendarDaysIcon,
  ChevronLeftIcon,
  ClockIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  Trash2Icon,
  TrophyIcon,
  UsersIcon,
  XCircleIcon,
} from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { TeacherSession } from "@/components/guru/shared"
import {
  pointLabel,
  getJakartaDate,
  formatDateID,
  type PointRow,
  type DetailEntry,
  type RewardType,
  type Category,
} from "@/components/guru/shared"

export function TeacherPoinTab({ session }: { session: TeacherSession }) {
  const [data, setData] = useState<PointRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [detailStudent, setDetailStudent] = useState<PointRow | null>(null)
  const [detail, setDetail] = useState<{
    violations: DetailEntry[]
    rewards: DetailEntry[]
  } | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  useEffect(() => {
    if (!session.classroom_id) return
    fetch(`/api/reports/points?classroom_id=${session.classroom_id}`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setData)
      .finally(() => setIsLoading(false))
  }, [session.classroom_id])

  const totals = useMemo(() => {
    return data.reduce(
      (acc, s) => ({
        violation: acc.violation + s.violation_points,
        reward: acc.reward + s.reward_points,
        total: acc.total + s.total_points,
      }),
      { violation: 0, reward: 0, total: 0 }
    )
  }, [data])

  const counts = useMemo(() => {
    return {
      pos: data.filter((s) => s.total_points > 0).length,
      neg: data.filter((s) => s.total_points < 0).length,
      zero: data.filter((s) => s.total_points === 0).length,
    }
  }, [data])

  const activity = totals.violation + totals.reward
  const rewardShare = activity > 0 ? (totals.reward / activity) * 100 : 0
  const violationShare = activity > 0 ? 100 - rewardShare : 0

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<"all" | "pos" | "neg" | "zero">("all")
  const [sortOrder, setSortOrder] = useState<"best" | "worst" | "name">("best")

  const filtered = useMemo(() => {
    let list = data
    if (filter === "pos") list = list.filter((s) => s.total_points > 0)
    else if (filter === "neg") list = list.filter((s) => s.total_points < 0)
    else if (filter === "zero") list = list.filter((s) => s.total_points === 0)

    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          String(s.nis ?? "")
            .toLowerCase()
            .includes(q)
      )
    }

    const sorted = [...list]
    if (sortOrder === "best") {
      sorted.sort((a, b) => b.total_points - a.total_points)
    } else if (sortOrder === "worst") {
      sorted.sort((a, b) => a.total_points - b.total_points)
    } else {
      sorted.sort((a, b) => a.name.localeCompare(b.name))
    }
    return sorted
  }, [data, filter, query, sortOrder])

  async function openDetail(student: PointRow) {
    setDetailStudent(student)
    setLoadingDetail(true)
    setDetail(null)
    try {
      const res = await fetch(
        `/api/reports/student-detail?student_id=${student.id}`
      )
      if (res.ok) {
        const d = await res.json()
        setDetail({
          violations: [...d.violations].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          ),
          rewards: [...d.rewards].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          ),
        })
      }
    } catch {
      // silent
    } finally {
      setLoadingDetail(false)
    }
  }

  // ─── Beri Reward ───
  const [awardStudent, setAwardStudent] = useState<PointRow | null>(null)
  const [rewardTypes, setRewardTypes] = useState<RewardType[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [awardCategoryId, setAwardCategoryId] = useState<string>("all")
  const [awardTypeId, setAwardTypeId] = useState<string>("")
  const [awardDate, setAwardDate] = useState(getJakartaDate())
  const [loadingTypes, setLoadingTypes] = useState(false)
  const [submittingAward, setSubmittingAward] = useState(false)

  async function openAward(student: PointRow) {
    setAwardStudent(student)
    setAwardCategoryId("all")
    setAwardTypeId("")
    setAwardDate(getJakartaDate())
    if (rewardTypes.length === 0) {
      setLoadingTypes(true)
      try {
        const [typeRes, catRes] = await Promise.all([
          fetch("/api/reward-types"),
          fetch("/api/categories"),
        ])
        if (typeRes.ok) setRewardTypes(await typeRes.json())
        if (catRes.ok) setCategories(await catRes.json())
      } catch {
        // silent
      } finally {
        setLoadingTypes(false)
      }
    }
  }

  const filteredTypes = useMemo(() => {
    if (awardCategoryId === "all") return rewardTypes
    return rewardTypes.filter((t) => String(t.category_id) === awardCategoryId)
  }, [rewardTypes, awardCategoryId])

  const rewardCategories = useMemo(
    () =>
      categories.filter((c) =>
        ["Kegiatan", "Penghargaan Di Kelas", "Penghargaan Sekolah"].includes(
          c.name
        )
      ),
    [categories]
  )

  const selectedType = rewardTypes.find((t) => String(t.id) === awardTypeId)

  async function submitAward() {
    if (!awardStudent || !awardTypeId || !awardDate) return
    setSubmittingAward(true)
    try {
      const res = await fetch("/api/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reward_type_id: Number(awardTypeId),
          date: awardDate,
          student_ids: [awardStudent.id],
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal memberi reward")

      if (!data.inserted) {
        toast.error("Reward sudah diberikan untuk tanggal ini")
      } else {
        toast.success(
          `+${selectedType?.points ?? 0} poin untuk ${awardStudent.name}`
        )
      }
      setAwardStudent(null)

      // Refresh data + detail
      const [pointsRes, detailRes] = await Promise.all([
        fetch(`/api/reports/points?classroom_id=${session.classroom_id}`),
        detailStudent
          ? fetch(`/api/reports/student-detail?student_id=${detailStudent.id}`)
          : Promise.resolve(null),
      ])
      if (pointsRes.ok) setData(await pointsRes.json())
      if (detailRes && detailRes.ok) {
        const d = await detailRes.json()
        setDetail({
          violations: [...d.violations].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          ),
          rewards: [...d.rewards].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          ),
        })
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memberi reward")
    } finally {
      setSubmittingAward(false)
    }
  }

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-4 pb-6">
      {/* Header — compact, tidak overflow */}
      <header className="a-card overflow-hidden">
        <div className="flex items-center gap-3 px-4 pt-3.5 pb-3">
          <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border-2 border-primary bg-secondary text-primary">
            <TrophyIcon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-primary/70">
              Poin Kelas
            </p>
            <h1 className="truncate text-[17px] leading-tight font-bold tracking-tight text-foreground">
              {session.classroom_name || "Kelas"}
            </h1>
            <p className="mt-0.5 truncate text-[10.5px] font-medium text-muted-foreground">
              Wali: {session.name}
            </p>
          </div>
        </div>
        <div className="a-perf" />
        <div className="grid grid-cols-4 divide-x divide-border/70">
          <div className="px-2 py-2.5 text-center">
            <p className="a-mono text-[15px] leading-none font-bold tracking-tight text-foreground tabular-nums">
              {data.length}
            </p>
            <p className="a-bar-key mt-1">Siswa</p>
          </div>
          <div className="px-2 py-2.5 text-center">
            <p className="a-mono text-[15px] leading-none font-bold tracking-tight text-attendance-present tabular-nums">
              +{totals.reward}
            </p>
            <p className="a-bar-key mt-1">Reward</p>
          </div>
          <div className="px-2 py-2.5 text-center">
            <p className="a-mono text-[15px] leading-none font-bold tracking-tight text-destructive tabular-nums">
              -{totals.violation}
            </p>
            <p className="a-bar-key mt-1">Vio</p>
          </div>
          <div className="min-w-0 px-2 py-2.5 text-center">
            <p
              className={cn(
                "a-mono truncate text-[15px] leading-none font-bold tracking-tight tabular-nums",
                totals.total > 0
                  ? "text-attendance-present"
                  : totals.total < 0
                    ? "text-destructive"
                    : "text-foreground"
              )}
            >
              {pointLabel(totals.total)}
            </p>
            <p className="a-bar-key mt-1">Net</p>
          </div>
        </div>
      </header>

      {/* Hero summary — ring reward/violation + komposisi */}
      <section className="a-card">
        <div className="flex items-center gap-4 p-4 pb-3.5">
          {/* Donut ring: reward vs pelanggaran */}
          <div className="relative flex size-[74px] shrink-0 items-center justify-center">
            <svg viewBox="0 0 40 40" className="size-full -rotate-90">
              <circle
                cx="20"
                cy="20"
                r="16.5"
                fill="none"
                strokeWidth="4"
                className="stroke-border/70"
              />
              {rewardShare > 0 && (
                <circle
                  cx="20"
                  cy="20"
                  r="16.5"
                  fill="none"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={`${(rewardShare / 100) * 103.7} 103.7`}
                  className="stroke-attendance-present"
                  style={{ transition: "stroke-dasharray 0.5s ease" }}
                />
              )}
              {violationShare > 0 && (
                <circle
                  cx="20"
                  cy="20"
                  r="16.5"
                  fill="none"
                  strokeWidth="4"
                  strokeDasharray={`${(violationShare / 100) * 103.7} 103.7`}
                  strokeDashoffset={`${-(rewardShare / 100) * 103.7}`}
                  className="stroke-destructive"
                  style={{ transition: "stroke-dasharray 0.5s ease" }}
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={cn(
                  "text-[17px] leading-none font-black tracking-tight tabular-nums",
                  totals.total > 0
                    ? "text-attendance-present"
                    : totals.total < 0
                      ? "text-destructive"
                      : "text-foreground"
                )}
              >
                {pointLabel(totals.total)}
              </span>
              <span className="mt-0.5 text-[8px] font-semibold tracking-wider text-muted-foreground uppercase">
                net
              </span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
              Komposisi Poin
            </p>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className="flex items-center gap-1 text-sm font-bold text-attendance-present">
                <i className="size-1.5 rounded-full bg-attendance-present" />
                Reward
              </span>
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {rewardShare.toFixed(0)}%
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="flex items-center gap-1 text-sm font-bold text-destructive">
                <i className="size-1.5 rounded-full bg-destructive" />
                Pelanggaran
              </span>
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {violationShare.toFixed(0)}%
              </span>
            </div>
          </div>
        </div>
        <div className="a-perf" />
        {/* Jumlah siswa per kategori */}
        <div className="grid grid-cols-3 gap-2 px-4 pt-3.5 pb-4">
          <div className="rounded-lg border border-attendance-present/20 bg-attendance-present/10 px-2 py-2 text-center">
            <p className="text-[17px] leading-none font-bold text-attendance-present tabular-nums">
              {counts.pos}
            </p>
            <p className="mt-1 text-[10px] font-semibold text-attendance-present/80">
              Positif
            </p>
          </div>
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 px-2 py-2 text-center">
            <p className="text-[17px] leading-none font-bold text-destructive tabular-nums">
              {counts.neg}
            </p>
            <p className="mt-1 text-[10px] font-semibold text-destructive/80">
              Negatif
            </p>
          </div>
          <div className="rounded-lg border border-border bg-secondary/50 px-2 py-2 text-center">
            <p className="text-[17px] leading-none font-bold text-foreground tabular-nums">
              {counts.zero}
            </p>
            <p className="mt-1 text-[10px] font-semibold text-muted-foreground">
              Netral
            </p>
          </div>
        </div>
      </section>

      {/* Filter poin — segmented control */}
      <section>
        <p className="a-lbl">Filter Poin</p>
        <div
          className="a-seg mt-2 grid-cols-4"
          role="group"
          aria-label="Filter poin siswa"
        >
          {(
            [
              { key: "all", label: "Semua", value: data.length, dot: null },
              {
                key: "pos",
                label: "Positif",
                value: counts.pos,
                dot: "bg-attendance-present",
              },
              {
                key: "neg",
                label: "Negatif",
                value: counts.neg,
                dot: "bg-destructive",
              },
              {
                key: "zero",
                label: "Netral",
                value: counts.zero,
                dot: "bg-muted-foreground",
              },
            ] as const
          ).map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setFilter(c.key)}
              aria-pressed={filter === c.key}
              data-active={filter === c.key}
              className="a-seg-btn"
            >
              <span className="flex items-center justify-center gap-1">
                {c.dot ? (
                  <i className={cn("size-1.5 rounded-full", c.dot)} />
                ) : null}
                {c.label}
              </span>
              <span>{c.value}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Search + urutkan */}
      <section className="flex flex-col gap-2">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama / NIS"
            className="h-10 w-full rounded-xl border border-border bg-card pr-3 pl-9 text-xs font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-primary/50 focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="a-bar-key shrink-0">Urutkan</span>
          <div className="flex flex-1 gap-1.5">
            {(
              [
                { key: "best", label: "Up", icon: ArrowUpIcon },
                { key: "worst", label: "Down", icon: ArrowDownIcon },
                { key: "name", label: "Name", icon: null },
              ] as const
            ).map((s) => {
              const Icon = s.icon
              const isActive = sortOrder === s.key
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSortOrder(s.key)}
                  aria-pressed={isActive}
                  data-active={isActive}
                  className={cn(
                    "a-chip flex h-8 shrink-0 items-center justify-center gap-1 !rounded-lg transition-colors",
                    isActive &&
                      "!border-transparent !bg-primary !text-primary-foreground shadow-sm"
                  )}
                >
                  {Icon ? <Icon className="size-3" /> : null}
                  {s.label}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {isLoading ? (
        <div className="flex flex-col items-center gap-2 py-12">
          <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
          <p className="text-xs text-muted-foreground">Memuat data…</p>
        </div>
      ) : data.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-12 text-center">
          <TrophyIcon className="size-9 text-muted-foreground/40" />
          <div>
            <p className="text-sm font-bold text-foreground">Belum ada data</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Poin pelanggaran & penghargaan akan muncul di sini
            </p>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-12 text-center">
          <SearchIcon className="size-8 text-muted-foreground/50" />
          <div>
            <p className="text-sm font-bold text-foreground">Tidak ada siswa</p>
            <button
              type="button"
              onClick={() => {
                setQuery("")
                setFilter("all")
              }}
              className="mt-2 text-xs font-semibold text-primary hover:underline"
            >
              Reset filter
            </button>
          </div>
        </div>
      ) : (
        <ul className="a-card divide-y divide-border/70 px-4">
          {filtered.map((s, i) => {
            const total = s.total_points
            const badge =
              total > 0
                ? "bg-attendance-present/10 text-attendance-present"
                : total < 0
                  ? "bg-destructive/10 text-destructive"
                  : "bg-muted text-muted-foreground"
            return (
              <li key={s.id}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => openDetail(s)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") openDetail(s)
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 py-2.5 text-left transition-colors hover:bg-muted/30 active:scale-[0.99]"
                >
                  <div
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                      total > 0
                        ? "bg-attendance-present/10 text-attendance-present"
                        : total < 0
                          ? "bg-destructive/10 text-destructive"
                          : "bg-muted text-muted-foreground"
                    )}
                  >
                    {s.name
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-foreground">
                      {s.name}
                    </p>
                    <div className="flex items-center gap-1.5 truncate">
                      <p className="truncate text-[11px] font-medium text-muted-foreground">
                        NIS {s.nis}
                      </p>
                      {s.violation_points > 0 ? (
                        <span className="text-[10px] font-bold text-destructive tabular-nums">
                          -{s.violation_points}
                        </span>
                      ) : null}
                      {s.reward_points > 0 ? (
                        <span className="text-[10px] font-bold text-attendance-present tabular-nums">
                          +{s.reward_points}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-xl px-2.5 py-1.5 text-sm font-black tabular-nums",
                      badge
                    )}
                  >
                    {pointLabel(total)}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      openAward(s)
                    }}
                    aria-label={`Beri reward untuk ${s.name}`}
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-attendance-present/30 bg-attendance-present/10 text-attendance-present transition-colors hover:bg-attendance-present hover:text-attendance-present-foreground active:scale-95"
                  >
                    <PlusIcon className="size-4" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {/* Detail drawer */}
      <Drawer
        open={!!detailStudent}
        onOpenChange={(open) => !open && setDetailStudent(null)}
      >
        <DrawerContent className="max-h-[85vh]">
          <DrawerHeader>
            <DrawerTitle className="text-base font-black tracking-tight">
              {detailStudent?.name}
            </DrawerTitle>
            <p className="text-[11px] font-bold text-muted-foreground">
              NIS {detailStudent?.nis} · {detailStudent?.classroom}
            </p>
          </DrawerHeader>
          <div className="flex flex-col gap-3 overflow-y-auto px-4 pb-6">
            {loadingDetail ? (
              <div className="flex items-center justify-center py-8">
                <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {/* Total summary */}
                <div className="grid grid-cols-3 divide-x divide-border/70 rounded-lg border border-border/70 bg-card">
                  <div className="px-2 py-2.5 text-center">
                    <p className="text-sm leading-none font-black text-destructive tabular-nums">
                      -{detailStudent?.violation_points ?? 0}
                    </p>
                    <p className="mt-1 text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Pelanggaran
                    </p>
                  </div>
                  <div className="px-2 py-2.5 text-center">
                    <p className="text-sm leading-none font-black text-attendance-present tabular-nums">
                      +{detailStudent?.reward_points ?? 0}
                    </p>
                    <p className="mt-1 text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Penghargaan
                    </p>
                  </div>
                  <div className="px-2 py-2.5 text-center">
                    <p
                      className={cn(
                        "text-sm leading-none font-black tabular-nums",
                        (detailStudent?.total_points ?? 0) > 0
                          ? "text-attendance-present"
                          : (detailStudent?.total_points ?? 0) < 0
                            ? "text-destructive"
                            : "text-foreground"
                      )}
                    >
                      {pointLabel(detailStudent?.total_points ?? 0)}
                    </p>
                    <p className="mt-1 text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Total Poin
                    </p>
                  </div>
                </div>

                {/* Violations */}
                <div>
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex size-6 items-center justify-center rounded-sm bg-destructive/10 text-destructive">
                      <XCircleIcon className="size-3.5" />
                    </div>
                    <p className="text-[11px] font-black tracking-wider text-muted-foreground uppercase">
                      Pelanggaran ({detail?.violations.length ?? 0})
                    </p>
                  </div>
                  {detail?.violations.length ? (
                    <ul className="flex flex-col gap-1.5">
                      {detail.violations.map((v) => (
                        <li
                          key={v.id}
                          className="flex items-center gap-3 rounded-sm border bg-card px-3 py-2 shadow-sm"
                        >
                          <AlertCircleIcon className="size-4 shrink-0 text-destructive" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold">
                              {v.name}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {formatDateID(v.date)}
                            </p>
                          </div>
                          <Badge className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-black text-destructive tabular-nums">
                            -{v.points}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-sm border border-dashed bg-muted/30 py-3 text-center text-[11px] font-bold text-muted-foreground">
                      Tidak ada pelanggaran
                    </p>
                  )}
                </div>

                {/* Rewards */}
                <div>
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex size-6 items-center justify-center rounded-sm bg-attendance-present/10 text-attendance-present">
                      <TrophyIcon className="size-3.5" />
                    </div>
                    <p className="text-[11px] font-black tracking-wider text-muted-foreground uppercase">
                      Penghargaan ({detail?.rewards.length ?? 0})
                    </p>
                  </div>
                  {detail?.rewards.length ? (
                    <ul className="flex flex-col gap-1.5">
                      {detail.rewards.map((r) => (
                        <li
                          key={r.id}
                          className="flex items-center gap-3 rounded-sm border bg-card px-3 py-2 shadow-sm"
                        >
                          <TrophyIcon className="size-4 shrink-0 text-attendance-present" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold">
                              {r.name}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {formatDateID(r.date)}
                            </p>
                          </div>
                          <Badge className="rounded-full bg-attendance-present/10 px-2 py-0.5 text-[10px] font-black text-attendance-present tabular-nums">
                            +{r.points}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-sm border border-dashed bg-muted/30 py-3 text-center text-[11px] font-bold text-muted-foreground">
                      Tidak ada reward
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Award reward drawer */}
      <Drawer
        open={!!awardStudent}
        onOpenChange={(open) => !open && setAwardStudent(null)}
      >
        <DrawerContent className="max-h-[85vh]">
          <DrawerHeader>
            <DrawerTitle className="text-base font-black tracking-tight">
              Beri Reward
            </DrawerTitle>
            <p className="text-[11px] font-bold text-muted-foreground">
              {awardStudent?.name} · NIS {awardStudent?.nis}
            </p>
          </DrawerHeader>

          <div className="flex flex-col gap-3 overflow-y-auto px-4 pb-6">
            {loadingTypes ? (
              <div className="flex items-center justify-center py-8">
                <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {/* Kategori */}
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                    Kategori (opsional)
                  </Label>
                  <Select
                    value={awardCategoryId}
                    onValueChange={(value) => {
                      setAwardCategoryId(value)
                      setAwardTypeId("")
                    }}
                  >
                    <SelectTrigger className="h-10 w-full rounded-lg text-xs font-semibold">
                      <SelectValue placeholder="Semua kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua kategori</SelectItem>
                      {rewardCategories.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Jenis reward */}
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                    Jenis Reward
                  </Label>
                  <Select
                    value={awardTypeId}
                    onValueChange={(value) => setAwardTypeId(value)}
                  >
                    <SelectTrigger className="h-10 w-full rounded-lg text-xs font-semibold">
                      <SelectValue placeholder="Pilih reward..." />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredTypes.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          {t.name} · {t.points} poin
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Tanggal */}
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                    Tanggal
                  </Label>
                  <input
                    type="date"
                    value={awardDate}
                    onChange={(e) => setAwardDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border/60 bg-card px-3 text-xs font-semibold text-foreground focus:border-primary/50 focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </div>

                {/* Preview */}
                {selectedType ? (
                  <div className="rounded-xl border border-attendance-present/30 bg-attendance-present/10 px-4 py-3 text-center">
                    <p className="text-xs font-bold text-attendance-present">
                      +{selectedType.points} poin
                    </p>
                    <p className="mt-0.5 text-[10px] font-semibold text-muted-foreground">
                      {selectedType.name}
                    </p>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed bg-muted/30 py-3 text-center text-[11px] font-bold text-muted-foreground">
                    Pilih jenis reward untuk melihat poin
                  </p>
                )}

                <Button
                  type="button"
                  onClick={submitAward}
                  disabled={!awardTypeId || !awardDate || submittingAward}
                  className="mt-1 h-11 w-full gap-2 rounded-lg text-sm font-semibold"
                >
                  {submittingAward ? (
                    <>
                      <Loader2Icon className="size-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <TrophyIcon className="size-4" />
                      Simpan Reward
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
