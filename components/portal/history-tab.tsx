"use client"

import { useEffect, useMemo, useState } from "react"
import {
  CalendarDaysIcon,
  CameraOffIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FlameIcon,
  HistoryIcon,
  TrophyIcon,
  ZoomInIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { cn } from "@/lib/utils"
import type {
  HistoryFilter,
  StatTone,
  StudentHistoryEntry,
  StudentHistoryResponse,
  StudentPortal,
} from "@/types/portal"
import {
  addMonths,
  buildDayCells,
  formatMonthLabel,
  getHistoryMeta,
  historyFilters,
  statBarClass,
  statTextClass,
  splitEntryDate,
  summaryItems,
  summaryTone,
  toneToStat,
} from "@/lib/portal-utils"

export function StudentHistoryTab({
  portal,
  onBack,
}: {
  portal: StudentPortal
  onBack: () => void
}) {
  const currentMonth = portal.today.slice(0, 7)
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [historyData, setHistoryData] = useState<StudentHistoryResponse | null>(
    null
  )
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState<HistoryFilter>("semua")
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setError("")
      setHistoryData(null)

      try {
        const response = await fetch(
          `/api/student-history?student_id=${portal.student.id}&month=${selectedMonth}`
        )
        const data = await response.json()

        if (cancelled) return
        if (!response.ok) throw new Error(data.error || "Gagal memuat riwayat")

        setHistoryData(data)
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : "Gagal memuat riwayat")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [
    portal.student.id,
    selectedMonth,
    portal.attendance?.id,
    portal.attendance?.updated_at,
  ])

  const summary =
    historyData?.summary ??
    (selectedMonth === currentMonth
      ? portal.summary
      : { hadir: 0, sakit: 0, izin: 0, alfa: 0 })
  const history = historyData?.history ?? []
  const isCurrentMonth = selectedMonth === currentMonth
  const canGoNext = selectedMonth < currentMonth

  const filteredHistory = useMemo(() => {
    if (filter === "semua") return history
    return history.filter((h) => h.status.toLowerCase() === filter)
  }, [history, filter])

  const totalDays = summary.hadir + summary.sakit + summary.izin + summary.alfa
  const attendanceRate =
    totalDays > 0 ? Math.round((summary.hadir / totalDays) * 100) : 0

  const dayCells = useMemo(
    () => buildDayCells(selectedMonth, history, historyData?.holidays ?? []),
    [selectedMonth, history, historyData?.holidays]
  )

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
          Riwayat Absensi
        </p>
        {!isCurrentMonth ? (
          <button
            type="button"
            onClick={() => setSelectedMonth(currentMonth)}
            className="text-[11px] font-semibold text-primary hover:underline"
          >
            Bulan ini
          </button>
        ) : (
          <span className="size-9" aria-hidden="true" />
        )}
      </header>

      {/* KARTU ABSEN */}
      <section className="a-card">
        <div className="flex items-start justify-between gap-4 px-5 pt-[15px] pb-4">
          <div>
            <p className="a-lbl">Kehadiran</p>
            <p className="a-num mt-1.5 text-[52px] text-foreground">
              {attendanceRate}
              <span className="text-[20px] font-semibold tracking-normal text-muted-foreground">
                %
              </span>
            </p>
            <p className="mt-1.5 text-xs font-medium text-muted-foreground">
              {summary.hadir} dari {totalDays} hari sekolah
            </p>
          </div>
          <div className="text-right">
            <p className="a-lbl">Periode</p>
            <p className="mt-0.5 text-[13px] font-bold text-foreground">
              {formatMonthLabel(selectedMonth)}
            </p>
            <div className="mt-2 inline-flex overflow-hidden rounded-lg border border-border">
              <button
                type="button"
                onClick={() => setSelectedMonth(addMonths(selectedMonth, -1))}
                aria-label="Bulan sebelumnya"
                className="flex h-7 w-[30px] items-center justify-center bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ChevronLeftIcon className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))}
                disabled={!canGoNext}
                aria-label="Bulan berikutnya"
                className="flex h-7 w-[30px] items-center justify-center border-l border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
              >
                <ChevronRightIcon className="size-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* 4 bar statistik = filter */}
        <div className="flex gap-3.5 px-5 pb-4">
          {summaryItems.map((item) => {
            const isActive = filter === item.key
            const count = summary[item.key]
            const isEmpty = count === 0
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setFilter(isActive ? "semua" : (item.key as HistoryFilter))
                }
                aria-pressed={isActive}
                className="flex-1 text-left"
              >
                <p
                  className={cn(
                    "a-mono text-[19px] leading-none font-bold tracking-tight",
                    isEmpty
                      ? "text-muted-foreground"
                      : statTextClass[summaryTone[item.key]]
                  )}
                >
                  {count}
                </p>
                <p className="a-bar-key mt-0.5">{item.label}</p>
                <span
                  className={cn(
                    "a-bar-track mt-2 block",
                    !isEmpty && statBarClass[summaryTone[item.key]],
                    isActive && "h-[5px]"
                  )}
                />
              </button>
            )
          })}
        </div>

        <div className="a-perf" />

        {/* Peta kehadiran harian - kalender mingguan interaktif */}
        <CalendarMap
          dayCells={dayCells}
          filter={filter}
          onPick={setFilter}
          selectedMonth={selectedMonth}
          today={portal.today}
        />

        {/* Streak & ringkasan komposisi */}
        <StreakStrip dayCells={dayCells} summary={summary} />
      </section>

      {/* Daftar catatan */}
      <section>
        <div className="flex items-baseline justify-between gap-2">
          <p className="a-lbl">
            {filter === "semua"
              ? `${history.length} Catatan`
              : `${filteredHistory.length} ${filter}`}
          </p>
          {filter !== "semua" ? (
            <button
              type="button"
              onClick={() => setFilter("semua")}
              className="a-lbl text-primary"
            >
              Reset filter
            </button>
          ) : (
            <p className="a-lbl">Urut terbaru</p>
          )}
        </div>

        <div className="a-seg mt-3 grid-cols-5" role="tablist">
          {historyFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              data-active={filter === f.key ? "true" : "false"}
              className="a-seg-btn"
            >
              <span>{f.label}</span>
              <span>
                {f.key === "semua"
                  ? history.length
                  : summary[f.key as keyof typeof summary]}
              </span>
            </button>
          ))}
        </div>

        {error ? (
          <Alert variant="destructive" className="mt-4 rounded-xl">
            <AlertTitle>Gagal memuat riwayat</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {isLoading ? (
          <SkeletonRows rows={4} />
        ) : filteredHistory.length === 0 ? (
          <EditorialEmptyState
            icon={HistoryIcon}
            title={
              filter === "semua" ? "Belum ada riwayat" : `Tidak ada ${filter}`
            }
            description={
              filter === "semua"
                ? `Tidak ada absensi yang tercatat pada ${formatMonthLabel(selectedMonth)}.`
                : "Coba pilih filter lain."
            }
          />
        ) : (
          <div className="mt-0.5 flex flex-col gap-2.5">
            {filteredHistory.map((entry) => (
              <HistoryCard
                key={entry.id}
                entry={entry}
                onZoom={(url) => setZoomPhoto(url)}
              />
            ))}
          </div>
        )}
      </section>

      {zoomPhoto ? (
        <PhotoViewer url={zoomPhoto} onClose={() => setZoomPhoto(null)} />
      ) : null}
    </div>
  )
}

export function HistoryCard({
  entry,
  onZoom,
}: {
  entry: StudentHistoryEntry
  onZoom: (url: string) => void
}) {
  const meta = getHistoryMeta(entry)
  const stat = toneToStat(meta.tone)
  const { day, month, weekday } = splitEntryDate(entry.date)
  const hasPhoto = Boolean(entry.photo_url)

  const dateBoxClass =
    stat === "present"
      ? "bg-attendance-present/8 text-attendance-present"
      : stat === "sick"
        ? "bg-attendance-sick/8 text-attendance-sick"
        : stat === "permission"
          ? "bg-attendance-permission/8 text-attendance-permission"
          : "bg-destructive/8 text-destructive"

  const photoBorderClass =
    stat === "present"
      ? "border-attendance-present/35"
      : stat === "sick"
        ? "border-attendance-sick/35"
        : stat === "permission"
          ? "border-attendance-permission/35"
          : "border-destructive/35"

  return (
    <article className="a-card overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Tanggal */}
        <div
          className={cn(
            "flex size-11 shrink-0 flex-col items-center justify-center rounded-[10px] leading-none font-black tabular-nums",
            dateBoxClass
          )}
        >
          <span className="text-[15px]">{day}</span>
          <span className="mt-0.5 text-[8.5px] font-semibold tracking-wider uppercase opacity-80">
            {month}
          </span>
        </div>

        {/* Hari & jam */}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-bold text-foreground">
            {weekday}
          </p>
          <p className="a-mono mt-0.5 truncate text-[11px] text-muted-foreground">
            {meta.timeLabel}
            {entry.late_minutes != null && entry.late_minutes > 0
              ? ` · telat ${entry.late_minutes}m`
              : ""}
          </p>
        </div>

        {/* Status chip */}
        <span
          className={cn(
            "shrink-0 rounded-md px-2 py-1 text-[10px] font-bold tracking-wider uppercase",
            statTextClass[stat],
            stat === "present" && "bg-attendance-present/10",
            stat === "sick" && "bg-attendance-sick/10",
            stat === "permission" && "bg-attendance-permission/10",
            stat === "absent" && "bg-destructive/10"
          )}
        >
          {meta.label}
        </span>

        {/* Thumbnail / placeholder — SELALU tampil */}
        {hasPhoto ? (
          <button
            type="button"
            onClick={() => onZoom(entry.photo_url!)}
            aria-label="Lihat foto presensi"
            className={cn(
              "size-12 shrink-0 overflow-hidden rounded-[10px] border bg-secondary transition active:scale-95",
              photoBorderClass
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={entry.photo_url!}
              alt={`Foto presensi ${day} ${month}`}
              loading="lazy"
              className="size-full object-cover"
            />
          </button>
        ) : (
          <div
            className={cn(
              "flex size-12 shrink-0 items-center justify-center rounded-[10px] border bg-muted text-muted-foreground",
              photoBorderClass
            )}
            aria-label="Tanpa foto presensi"
          >
            <CameraOffIcon className="size-4" />
          </div>
        )}
      </div>
    </article>
  )
}

/* Viewer foto layar penuh (dipakai HistoryCard) */
export function PhotoViewer({
  url,
  onClose,
}: {
  url: string
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 px-6 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+24px)]"
      onClick={onClose}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt="Foto presensi diperbesar"
        className="max-h-full max-w-full rounded-xl object-contain"
      />
      <p className="mt-4 text-[11px] font-medium text-white/60">
        Ketuk di mana saja untuk menutup
      </p>
    </div>
  )
}

export function StatusLegend({
  label,
  tone,
}: {
  label: string
  tone: StatTone
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
      <span
        className={cn("size-2 shrink-0 rounded-sm", statBarClass[tone])}
        aria-hidden="true"
      />
      {label}
    </span>
  )
}

// ponytail: duplikat sementara dari app/page.tsx (masih dipakai tab lain di sana);
// pindah ke file bersama saat page.tsx diekstrak penuh.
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

function SkeletonRows({ rows = 3 }: { rows?: number }) {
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

/* Peta kehadiran bergaya kalender mingguan: 7 kolom per minggu, selang-seling weekend */
function CalendarMap({
  dayCells,
  filter,
  onPick,
  selectedMonth,
  today,
}: {
  dayCells: { day: number; tone: StatTone | null; label: string }[]
  filter: HistoryFilter
  onPick: (f: HistoryFilter) => void
  selectedMonth: string
  today: string // YYYY-MM-DD dari portal.today (WIB, dari API)
}) {
  // Hitung offset: hari ke-1 bulan ini jatuh pada kolom ke berapa (Senin=0)
  const [y, m] = selectedMonth.split("-").map(Number)
  const firstWeekday = new Date(Date.UTC(y, (m || 1) - 1, 1)).getUTCDay() // 0=Min..6=Sab
  const colOffset = (firstWeekday + 6) % 7 // ISO: Senin=0

  // Today day-of-month kalau bulan yang dipilih = bulan today
  const todayDay = today.startsWith(selectedMonth)
    ? Number(today.slice(8, 10))
    : null

  const dayHeaders = ["S", "S", "R", "K", "J", "S", "M"]

  const cells: ((typeof dayCells)[number] | null)[] = [
    ...Array.from({ length: colOffset }, () => null),
    ...dayCells,
  ]

  const weeks: (typeof cells)[number][][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))

  function toneToFilter(t: StatTone | null): HistoryFilter {
    if (t === "present") return "hadir"
    if (t === "sick") return "sakit"
    if (t === "permission") return "izin"
    if (t === "absent") return "alfa"
    return "semua"
  }

  const isHolidayCell = (t: StatTone | null) => t === "holiday"

  return (
    <div className="px-5 pt-3.5 pb-4">
      <div className="flex items-center justify-between">
        <p className="a-lbl">Peta Kehadiran Harian</p>
        <p className="a-mono text-[10.5px] font-semibold text-muted-foreground">
          {dayCells.length} hari
        </p>
      </div>

      {/* Header hari */}
      <div className="mt-2.5 grid grid-cols-7 gap-1.5 px-0.5">
        {dayHeaders.map((d, i) => (
          <div
            key={i}
            className="text-center text-[9.5px] font-bold tracking-wider text-muted-foreground uppercase"
          >
            {d}
          </div>
        ))}
      </div>

      {/* Grid minggu */}
      <div className="mt-1 flex flex-col gap-1.5">
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 gap-1.5">
            {week.map((cell, ci) => {
              if (!cell) {
                return <div key={ci} className="aspect-square" />
              }
              const holiday = isHolidayCell(cell.tone)
              const isToday = cell.day === todayDay
              return (
                <button
                  key={ci}
                  type="button"
                  onClick={() => onPick("semua")}
                  title={`${cell.day} — ${cell.label}`}
                  data-active={holiday ? "true" : "false"}
                  className={cn(
                    "relative aspect-square overflow-hidden rounded-md text-[10px] leading-none font-bold transition active:scale-95",
                    // Hari ini: ring primary + border solid, override status border.
                    isToday
                      ? "border-2 border-primary shadow-sm shadow-primary/40"
                      : "border",
                    holiday
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                      : cell.tone === null
                        ? "border-border bg-muted/40 text-muted-foreground/60"
                        : cn(
                            "border-transparent",
                            statBarClass[
                              cell.tone as Exclude<StatTone, "holiday">
                            ],
                            "text-white"
                          )
                  )}
                >
                  <span className="absolute top-0.5 left-0.5 text-[9px] tabular-nums">
                    {cell.day}
                  </span>
                  {isToday ? (
                    <span
                      aria-hidden="true"
                      className="absolute right-0.5 bottom-0.5 size-1.5 rounded-full bg-primary ring-2 ring-card"
                    />
                  ) : null}
                  {holiday && !isToday ? (
                    <CalendarDaysIcon className="absolute right-0.5 bottom-0.5 size-3" />
                  ) : null}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {/* Legend dengan jumlah */}
      <div className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1.5">
        <StatusLegend label="Hadir" tone="present" />
        <StatusLegend label="Sakit" tone="sick" />
        <StatusLegend label="Izin" tone="permission" />
        <StatusLegend label="Alfa" tone="absent" />
        <HolidayLegend />
      </div>
    </div>
  )
}

/* Legend chip untuk hari libur nasional */
function HolidayLegend() {
  return (
    <div className="flex items-center gap-1.5">
      <span className="flex size-3 items-center justify-center rounded-sm border border-primary bg-primary text-primary-foreground">
        <CalendarDaysIcon className="size-2.5" />
      </span>
      <span className="text-[11px] font-semibold text-foreground">Libur</span>
    </div>
  )
}

/* Strip streak + komposisi mini */
function StreakStrip({
  dayCells,
  summary,
}: {
  dayCells: { day: number; tone: StatTone | null; label: string }[]
  summary: { hadir: number; sakit: number; izin: number; alfa: number }
}) {
  // Hitung current streak: dari hari terakhir mundur, hitung "hadir" berturut-turut
  let current = 0
  for (let i = dayCells.length - 1; i >= 0; i--) {
    if (dayCells[i].tone === "present") current++
    else if (dayCells[i].tone === null)
      continue // hari tanpa catatan tidak memutus
    else break
  }

  // Longest streak
  let longest = 0
  let run = 0
  for (const c of dayCells) {
    if (c.tone === "present") {
      run++
      if (run > longest) longest = run
    } else if (c.tone === null) {
      // skip
    } else {
      run = 0
    }
  }

  const totalCatatan =
    summary.hadir + summary.sakit + summary.izin + summary.alfa
  const pct = (n: number) =>
    totalCatatan > 0 ? Math.round((n / totalCatatan) * 100) : 0

  return (
    <div className="border-t border-border/70 px-5 pt-3.5 pb-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-attendance-permission/25 bg-attendance-permission/8 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-attendance-permission uppercase">
            <FlameIcon className="size-3" />
            Streak saat ini
          </div>
          <p className="mt-1 text-[22px] leading-none font-black text-foreground tabular-nums">
            {current}
            <span className="ml-1 text-[11px] font-bold text-muted-foreground">
              hari hadir
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-primary/25 bg-primary/8 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-primary uppercase">
            <TrophyIcon className="size-3" />
            Streak terbaik
          </div>
          <p className="mt-1 text-[22px] leading-none font-black text-foreground tabular-nums">
            {longest}
            <span className="ml-1 text-[11px] font-bold text-muted-foreground">
              hari berturut
            </span>
          </p>
        </div>
      </div>

      {/* Bar komposisi proporsional */}
      <div className="mt-3.5">
        <div className="flex items-center justify-between">
          <p className="a-lbl">Komposisi Bulan Ini</p>
          <p className="a-mono text-[10.5px] font-semibold text-muted-foreground tabular-nums">
            {totalCatatan} catatan
          </p>
        </div>
        <div className="mt-2 flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
          {pct(summary.hadir) > 0 ? (
            <div
              className="h-full bg-attendance-present first:rounded-l-full"
              style={{ width: `${pct(summary.hadir)}%` }}
              title={`Hadir ${pct(summary.hadir)}%`}
            />
          ) : null}
          {pct(summary.sakit) > 0 ? (
            <div
              className="h-full bg-attendance-sick"
              style={{ width: `${pct(summary.sakit)}%` }}
              title={`Sakit ${pct(summary.sakit)}%`}
            />
          ) : null}
          {pct(summary.izin) > 0 ? (
            <div
              className="h-full bg-attendance-permission"
              style={{ width: `${pct(summary.izin)}%` }}
              title={`Izin ${pct(summary.izin)}%`}
            />
          ) : null}
          {pct(summary.alfa) > 0 ? (
            <div
              className="h-full bg-destructive last:rounded-r-full"
              style={{ width: `${pct(summary.alfa)}%` }}
              title={`Alfa ${pct(summary.alfa)}%`}
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}
