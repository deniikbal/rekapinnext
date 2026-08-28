"use client"

// ─── Rekap tab portal guru ──────
import { useEffect, useMemo, useState } from "react"
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  CalendarDaysIcon,
  CalendarCheckIcon,
  ChevronLeftIcon,
  ClockIcon,
  HistoryIcon,
  Loader2Icon,
  SearchIcon,
  SparklesIcon,
  UsersIcon,
  XCircleIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { TeacherSession } from "@/components/guru/shared"
import {
  statusConfig,
  statusBarColor,
  barWidth,
  isPerfect,
  hasRemark,
  formatShortDate,
  getJakartaDate,
} from "@/components/guru/shared"

export function TeacherRekapTab({ session }: { session: TeacherSession }) {
  const today = getJakartaDate()
  const firstOfMonth = today.slice(0, 8) + "01"
  const [startDate, setStartDate] = useState(firstOfMonth)
  const [endDate, setEndDate] = useState(today)
  const [data, setData] = useState<
    {
      id: number
      name: string
      nis: string
      hadir: number
      sakit: number
      izin: number
      alfa: number
    }[]
  >([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!session.classroom_id) return

    let cancelled = false

    async function loadRekap() {
      setIsLoading(true)
      try {
        const res = await fetch(
          `/api/admin/rekap?classroom_id=${session.classroom_id}&start_date=${startDate}&end_date=${endDate}`
        )
        const json = res.ok ? await res.json() : { classrooms: [] }
        if (!cancelled) {
          const students =
            json.classrooms?.[0]?.students?.map(
              (s: Record<string, unknown>) => ({
                id: s.student_id as number,
                name: s.student_name as string,
                nis: (s.nis as string) ?? "",
                hadir: s.hadir as number,
                sakit: s.sakit as number,
                izin: s.izin as number,
                alfa: s.alfa as number,
              })
            ) ?? []
          setData(students)
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void loadRekap()

    return () => {
      cancelled = true
    }
  }, [session.classroom_id, startDate, endDate])

  const totals = useMemo(() => {
    return data.reduce(
      (acc, s) => ({
        hadir: acc.hadir + s.hadir,
        sakit: acc.sakit + s.sakit,
        izin: acc.izin + s.izin,
        alfa: acc.alfa + s.alfa,
      }),
      { hadir: 0, sakit: 0, izin: 0, alfa: 0 }
    )
  }, [data])

  const totalDays = totals.hadir + totals.sakit + totals.izin + totals.alfa
  const attendanceRate =
    totalDays > 0 ? Math.round((totals.hadir / totalDays) * 100) : 0

  const streakLabel =
    attendanceRate >= 90
      ? "Rajin banget!"
      : attendanceRate >= 75
        ? "Lumayan rajin"
        : attendanceRate >= 50
          ? "Harus semangat"
          : "Ayo lebih rajin"
  const StreakIcon =
    attendanceRate >= 75
      ? SparklesIcon
      : attendanceRate >= 50
        ? ClockIcon
        : XCircleIcon

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<"all" | "perfect" | "izin" | "alfa">(
    "all"
  )
  const [sortOrder, setSortOrder] = useState<"best" | "worst" | "name">("best")

  const counts = useMemo(() => {
    return {
      perfect: data.filter(isPerfect).length,
      izin: data.filter(hasRemark).length,
      alfa: data.filter((s) => s.alfa > 0).length,
    }
  }, [data])

  const filtered = useMemo(() => {
    let list = data
    if (filter === "perfect") list = list.filter(isPerfect)
    else if (filter === "izin") list = list.filter(hasRemark)
    else if (filter === "alfa") list = list.filter((s) => s.alfa > 0)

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
      sorted.sort((a, b) => {
        const ap = a.hadir + a.sakit + a.izin + a.alfa
        const bp = b.hadir + b.sakit + b.izin + b.alfa
        const ar = ap > 0 ? (a.hadir / ap) * 100 : 0
        const br = bp > 0 ? (b.hadir / bp) * 100 : 0
        return br - ar || ap - bp
      })
    } else if (sortOrder === "worst") {
      sorted.sort((a, b) => {
        const ap = a.hadir + a.sakit + a.izin + a.alfa
        const bp = b.hadir + b.sakit + b.izin + b.alfa
        const ar = ap > 0 ? (a.hadir / ap) * 100 : 0
        const br = bp > 0 ? (b.hadir / bp) * 100 : 0
        return ar - br
      })
    } else {
      sorted.sort((a, b) => a.name.localeCompare(b.name))
    }
    return sorted
  }, [data, filter, query, sortOrder])

  const statusSegments =
    totalDays > 0
      ? (["hadir", "sakit", "izin", "alfa"] as const).map((k) => ({
          key: k,
          cfg: statusConfig[k],
          color: statusBarColor(k),
          width: ((totals[k] as number) / totalDays) * 100,
        }))
      : []

  function setPreset(preset: "today" | "week" | "month") {
    const now = new Date(today + "T00:00:00+07:00")
    if (preset === "today") {
      setStartDate(today)
      setEndDate(today)
    } else if (preset === "week") {
      const d = new Date(now)
      d.setDate(d.getDate() - 6)
      setStartDate(d.toISOString().slice(0, 10))
      setEndDate(today)
    } else {
      setStartDate(firstOfMonth)
      setEndDate(today)
    }
  }

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-4 pb-6">
      {/* Header — banner biru informatif */}
      <header className="a-card overflow-hidden">
        <div className="flex items-center gap-4 px-5 pt-[15px] pb-3.5">
          <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border-2 border-primary bg-secondary text-primary">
            <HistoryIcon className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-primary/70">
              Rekap Absensi
            </p>
            <h1 className="truncate text-[19px] leading-tight font-bold tracking-tight text-foreground">
              {session.classroom_name || "Kelas"}
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <CalendarDaysIcon className="size-3" />
              {formatShortDate(startDate)} — {formatShortDate(endDate)}
            </p>
          </div>
        </div>
        <div className="a-perf" />
        <div className="flex divide-x divide-border/70">
          <div className="flex-1 px-5 py-3">
            <p className="a-mono text-[17px] leading-none font-bold tracking-tight text-foreground tabular-nums">
              {data.length}
            </p>
            <p className="a-bar-key mt-1">Siswa</p>
          </div>
          <div className="flex-1 px-4 py-3">
            <p className="a-mono text-[17px] leading-none font-bold tracking-tight text-foreground tabular-nums">
              {totalDays}
            </p>
            <p className="a-bar-key mt-1">Catatan</p>
          </div>
          <div className="min-w-0 flex-1 px-4 py-3">
            <p
              className={cn(
                "a-mono truncate text-[17px] leading-none font-bold tracking-tight",
                attendanceRate >= 90
                  ? "text-attendance-present"
                  : attendanceRate >= 75
                    ? "text-primary"
                    : attendanceRate >= 50
                      ? "text-attendance-sick"
                      : "text-destructive"
              )}
            >
              {streakLabel}
            </p>
            <p className="a-bar-key mt-1">Kesan</p>
          </div>
        </div>
      </header>

      {/* Hero summary — ring kehadiran + komposisi status */}
      <section className="a-card">
        <div className="flex items-center gap-4 p-4 pb-3.5">
          {/* Donut ring */}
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
              <circle
                cx="20"
                cy="20"
                r="16.5"
                fill="none"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={`${(attendanceRate / 100) * 103.7} 103.7`}
                className={
                  attendanceRate >= 75
                    ? "stroke-attendance-present"
                    : attendanceRate >= 50
                      ? "stroke-primary"
                      : "stroke-destructive"
                }
                style={{ transition: "stroke-dasharray 0.5s ease" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[17px] leading-none font-black tracking-tight text-foreground tabular-nums">
                {attendanceRate}%
              </span>
              <span className="mt-0.5 text-[8px] font-semibold tracking-wider text-muted-foreground uppercase">
                hadir
              </span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
              Tingkat Kehadiran
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-foreground">
              <StreakIcon className="size-4 shrink-0 text-muted-foreground" />
              {streakLabel}
            </p>
            <p className="mt-1 text-[11px] font-medium text-muted-foreground tabular-nums">
              {totalDays} catatan · {data.length} siswa
            </p>
          </div>
        </div>

        {/* Komposisi status: bar bertumpuk + legenda angka */}
        <div className="a-perf" />
        <div className="px-4 pt-3.5 pb-4">
          <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
            {statusSegments.map((seg) => (
              <div
                key={seg.key}
                className="h-full transition-all first:rounded-l-full last:rounded-r-full"
                style={{
                  width: `${seg.width}%`,
                  backgroundColor: seg.color,
                }}
                title={`${seg.cfg.label}: ${totals[seg.key as keyof typeof totals]} hari`}
              />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
              const cfg = statusConfig[k]
              return (
                <div
                  key={k}
                  className="rounded-lg border border-border/60 bg-secondary/50 px-2 py-1.5"
                >
                  <p
                    className={cn(
                      "text-[15px] leading-none font-black tabular-nums",
                      cfg.text
                    )}
                  >
                    {totals[k]}
                  </p>
                  <p
                    className={cn(
                      "mt-1 text-[9px] font-semibold uppercase",
                      cfg.text
                    )}
                  >
                    {cfg.label}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Date control */}
      <section className="a-card p-3">
        <div className="grid grid-cols-3 gap-1.5">
          {(["today", "week", "month"] as const).map((p) => {
            const isActive =
              startDate ===
              (p === "today"
                ? today
                : p === "week"
                  ? (() => {
                      const d = new Date(today + "T00:00:00+07:00")
                      d.setDate(d.getDate() - 6)
                      return d.toISOString().slice(0, 10)
                    })()
                  : firstOfMonth)
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPreset(p)}
                className={cn(
                  "h-9 rounded-xl text-[11px] font-bold transition-colors active:scale-[0.98]",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:bg-muted"
                )}
              >
                {p === "today"
                  ? "Hari Ini"
                  : p === "week"
                    ? "7 Hari"
                    : "Bulan Ini"}
              </button>
            )
          })}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <div className="relative flex-1">
            <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="date"
              value={startDate}
              max={endDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-border/60 bg-background pr-3 pl-9 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>
          <span className="text-xs font-semibold text-muted-foreground">—</span>
          <div className="relative flex-1">
            <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="date"
              value={endDate}
              min={startDate}
              max={today}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-border/60 bg-background pr-3 pl-9 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Filter status — segmented control */}
      <section>
        <p className="a-lbl">Filter Siswa</p>
        <div
          className="a-seg mt-2 grid-cols-4"
          role="group"
          aria-label="Filter status siswa"
        >
          {(
            [
              { key: "all", label: "Semua", value: data.length, dot: null },
              {
                key: "perfect",
                label: "Sempurna",
                value: counts.perfect,
                dot: "bg-attendance-present",
              },
              {
                key: "izin",
                label: "Izin/Skt",
                value: counts.izin,
                dot: "bg-primary",
              },
              {
                key: "alfa",
                label: "Alfa",
                value: counts.alfa,
                dot: "bg-destructive",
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
        <div className="flex items-center justify-center py-12">
          <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : data.length === 0 ? (
        <div className="flex flex-col items-center gap-3 border-y border-dashed border-border/60 py-10 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <UsersIcon className="size-5" />
          </div>
          <p className="text-sm font-bold text-foreground">Belum ada data</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 border-y border-dashed border-border/60 py-10 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <SearchIcon className="size-5" />
          </div>
          <p className="text-sm font-bold text-foreground">Tidak ada siswa</p>
          <button
            type="button"
            onClick={() => {
              setQuery("")
              setFilter("all")
            }}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Reset filter
          </button>
        </div>
      ) : (
        <ul className="a-card divide-y divide-border/70 px-4">
          {filtered.map((s, i) => {
            const psum = s.hadir + s.sakit + s.izin + s.alfa
            const pct = psum > 0 ? (s.hadir / psum) * 100 : 0
            const tone =
              pct >= 90
                ? "text-attendance-present"
                : pct >= 75
                  ? "text-primary"
                  : pct >= 50
                    ? "text-attendance-sick"
                    : "text-destructive"
            return (
              <li key={s.id} className="py-2.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                      tone.replace("text-", "bg-") + "/10 " + tone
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
                    <p className="truncate text-[11px] font-medium text-muted-foreground">
                      NIS {s.nis}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-xl px-2.5 py-1.5 text-sm font-black tabular-nums",
                      tone.replace("text-", "bg-") + "/10 " + tone
                    )}
                  >
                    {pct.toFixed(2)}%
                  </span>
                </div>
                <div className="mt-2.5 flex h-1.5 w-full gap-0.5 overflow-hidden">
                  {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
                    return (
                      <div
                        key={k}
                        className="h-full rounded-full"
                        style={{
                          width: `${barWidth(s, k, psum)}%`,
                          backgroundColor: statusBarColor(k),
                        }}
                      />
                    )
                  })}
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1">
                  {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
                    const cfg = statusConfig[k]
                    return (
                      <div
                        key={k}
                        className={cn(
                          "flex items-center justify-between rounded-lg px-2 py-1",
                          cfg.bg
                        )}
                      >
                        <span
                          className={cn(
                            "text-[10px] font-semibold uppercase",
                            cfg.text
                          )}
                        >
                          {cfg.short}
                        </span>
                        <span
                          className={cn(
                            "text-xs font-bold tabular-nums",
                            cfg.text
                          )}
                        >
                          {s[k]}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
