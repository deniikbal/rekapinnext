"use client"

import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import {
  CalendarDaysIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  HeartPulseIcon,
  HistoryIcon,
  MailIcon,
  SearchIcon,
  UserRoundIcon,
  XCircleIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { formatShortDate, statBarClass, statTextClass } from "@/lib/portal-utils"
import type { StatTone, StudentPortal } from "@/types/portal"

// Bentuk lokal mengikuti payload /api/student-captain (attendance_status);
// versi di types/portal.ts & portal-utils.ts masih beda shape.

type Classmate = {
  id: number
  name: string
  nis: string
  attendance_status: string | null
  attendance_time: string | null
}

type CaptainStatus = "hadir" | "sakit" | "izin" | "alfa"
type CaptainFilter = "semua" | "belum" | CaptainStatus

const captainStatusOptions: {
  value: CaptainStatus
  label: string
  short: string
  icon: typeof CheckCircle2Icon
  activeTone: string
  badgeTone: string
  textTone: string
}[] = [
  {
    value: "hadir",
    label: "Hadir",
    short: "H",
    icon: CheckCircle2Icon,
    activeTone:
      "bg-attendance-present text-attendance-present-foreground shadow-attendance-present/30",
    badgeTone: "bg-attendance-present/10 text-attendance-present",
    textTone: "text-attendance-present",
  },
  {
    value: "sakit",
    label: "Sakit",
    short: "S",
    icon: HeartPulseIcon,
    activeTone:
      "bg-attendance-sick text-attendance-sick-foreground shadow-attendance-sick/30",
    badgeTone: "bg-attendance-sick/10 text-attendance-sick",
    textTone: "text-attendance-sick",
  },
  {
    value: "izin",
    label: "Izin",
    short: "I",
    icon: MailIcon,
    activeTone:
      "bg-attendance-permission text-attendance-permission-foreground shadow-attendance-permission/30",
    badgeTone: "bg-attendance-permission/10 text-attendance-permission",
    textTone: "text-attendance-permission",
  },
  {
    value: "alfa",
    label: "Alfa",
    short: "A",
    icon: XCircleIcon,
    activeTone:
      "bg-destructive text-destructive-foreground shadow-destructive/30",
    badgeTone: "bg-destructive/10 text-destructive",
    textTone: "text-destructive",
  },
]

const captainStatusMap = Object.fromEntries(
  captainStatusOptions.map((opt) => [opt.value, opt])
) as Record<CaptainStatus, (typeof captainStatusOptions)[number]>

export function CaptainTab({
  portal,
  onBack,
}: {
  portal: StudentPortal
  onBack: () => void
}) {
  const [selectedDate, setSelectedDate] = useState(portal.today)
  const [classmates, setClassmates] = useState<Classmate[]>([])
  const [statusMap, setStatusMap] = useState<Record<number, CaptainStatus>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<CaptainFilter>("semua")

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setStatusMap({})
      try {
        const res = await fetch(
          `/api/student-captain?student_id=${portal.student.id}&date=${selectedDate}`
        )
        if (cancelled || !res.ok) return
        const data = await res.json()
        setClassmates(data.classmates)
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
  }, [portal.student.id, selectedDate])

  const stats = useMemo(() => {
    const base = { hadir: 0, sakit: 0, izin: 0, alfa: 0, belum: 0 }
    for (const c of classmates) {
      const status = c.attendance_status?.toLowerCase() as
        | CaptainStatus
        | undefined
      if (status && status in base) base[status]++
      else base.belum++
    }
    return base
  }, [classmates])

  const markedCount = Object.keys(statusMap).length

  const filteredClassmates = useMemo(() => {
    return classmates.filter((c) => {
      const status = c.attendance_status?.toLowerCase() as
        | CaptainStatus
        | undefined
      if (filter === "belum" && status) return false
      if (filter !== "semua" && filter !== "belum" && status !== filter)
        return false
      if (search) {
        const q = search.toLowerCase()
        if (
          !c.name.toLowerCase().includes(q) &&
          !c.nis.toLowerCase().includes(q)
        )
          return false
      }
      return true
    })
  }, [classmates, filter, search])

  function setStatus(id: number, status: CaptainStatus) {
    setStatusMap((prev) => {
      if (prev[id] === status) {
        const next = { ...prev }
        delete next[id]
        return next
      }
      return { ...prev, [id]: status }
    })
  }

  function markAllHadir() {
    const map: Record<number, CaptainStatus> = { ...statusMap }
    for (const c of classmates) {
      if (!c.attendance_status) map[c.id] = "hadir"
    }
    setStatusMap(map)
  }

  function clearAll() {
    setStatusMap({})
  }

  async function submit() {
    if (!markedCount) return
    setIsSubmitting(true)

    try {
      const res = await fetch("/api/student-captain-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          captain_id: portal.student.id,
          date: selectedDate,
          entries: Object.entries(statusMap).map(([id, status]) => ({
            student_id: Number(id),
            status,
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      toast.success(`Berhasil menyimpan absensi ${data.count} siswa`)
      setStatusMap({})
      const reload = await fetch(
        `/api/student-captain?student_id=${portal.student.id}&date=${selectedDate}`
      )
      if (reload.ok) {
        const d = await reload.json()
        setClassmates(d.classmates)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setIsSubmitting(false)
    }
  }

  const yesterday = useMemo(() => {
    const d = new Date(portal.today + "T00:00:00")
    d.setDate(d.getDate() - 1)
    return d.toISOString().slice(0, 10)
  }, [portal.today])

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-3 pb-24">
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
          Absen Kelas
        </p>
        <span className="a-mono shrink-0 rounded-md border border-border px-1.5 py-1 text-[10px] font-semibold text-muted-foreground">
          {portal.student.classroom}
        </span>
      </header>

      {/* KARTU REKAP KELAS */}
      <section className="a-card">
        <div className="flex items-start justify-between gap-4 px-5 pt-[15px] pb-4">
          <div className="min-w-0">
            <p className="a-lbl">Tanggal Absensi</p>
            <p className="mt-1.5 text-[15px] font-bold tracking-tight text-foreground">
              {formatShortDate(selectedDate)}
            </p>
            <p className="mt-1.5 text-xs font-medium text-muted-foreground">
              {classmates.length} siswa terdaftar
            </p>
          </div>
          <div className="text-right">
            <p className="a-lbl">Belum Absen</p>
            <p className="a-num mt-1 text-[30px] text-foreground">
              {stats.belum}
            </p>
          </div>
        </div>

        <div className="flex gap-3 px-5 pb-4">
          {captainStatusOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() =>
                setFilter(filter === opt.value ? "semua" : opt.value)
              }
              className="flex-1 text-left"
            >
              <p className="a-mono text-[19px] leading-none font-bold tracking-tight text-foreground">
                {stats[opt.value]}
              </p>
              <p className="a-bar-key mt-0.5">{opt.label}</p>
              <span
                className={cn(
                  "a-bar-track mt-2 block",
                  filter === opt.value && "h-[4px]",
                  stats[opt.value] > 0 && statBarClass[captainToneKey[opt.value]]
                )}
              />
            </button>
          ))}
        </div>

        <div className="a-perf" />

        {/* Pilih tanggal */}
        <div className="flex items-center gap-2 px-5 pt-4 pb-3.5">
          <div className="relative flex-1">
            <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="date"
              value={selectedDate}
              max={portal.today}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="a-mono h-10 w-full rounded-lg border border-border bg-card pr-3 pl-9 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>
          <button
            type="button"
            data-active={selectedDate === portal.today}
            onClick={() => setSelectedDate(portal.today)}
            className="a-chip h-10"
          >
            Hari ini
          </button>
          <button
            type="button"
            data-active={selectedDate === yesterday}
            onClick={() => setSelectedDate(yesterday)}
            className="a-chip h-10"
          >
            Kemarin
          </button>
        </div>
      </section>

      {/* Cari + filter belum */}
      <div className="flex flex-col gap-2.5">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau NIS..."
            className="h-11 w-full rounded-xl border border-border bg-card pr-3 pl-9 text-sm font-medium text-foreground placeholder:text-muted-foreground/70 focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>

        <div className="a-seg grid-cols-3" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={filter === "semua"}
            data-active={filter === "semua"}
            onClick={() => setFilter("semua")}
            className="a-seg-btn"
          >
            <span>Semua</span>
            <span>{classmates.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === "belum"}
            data-active={filter === "belum"}
            onClick={() => setFilter(filter === "belum" ? "semua" : "belum")}
            className="a-seg-btn"
          >
            <span>Belum</span>
            <span>{stats.belum}</span>
          </button>
          {captainStatusOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={filter === opt.value}
              data-active={filter === opt.value}
              onClick={() =>
                setFilter(filter === opt.value ? "semua" : opt.value)
              }
              className="a-seg-btn"
            >
              <span>{opt.label}</span>
              <span>{stats[opt.value]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Aksi cepat */}
      {stats.belum > 0 ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={markAllHadir}
            className="h-10 flex-1 rounded-xl border border-attendance-present/35 bg-attendance-present/8 text-xs font-bold text-attendance-present transition-colors hover:bg-attendance-present/12"
          >
            Tandai Semua Hadir ({stats.belum})
          </button>
          {markedCount > 0 ? (
            <button
              type="button"
              onClick={clearAll}
              className="a-chip h-10"
            >
              Reset
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Daftar siswa — kartu per-baris ala Mockup A */}
      {isLoading ? (
        <SkeletonRows rows={4} />
      ) : filteredClassmates.length === 0 ? (
        <EditorialEmptyState
          icon={UserRoundIcon}
          title={
            search || filter !== "semua"
              ? "Tidak ada siswa"
              : "Belum ada data kelas"
          }
          description={
            search || filter !== "semua"
              ? "Coba ubah kata kunci atau filter."
              : "Data teman sekelas belum tersedia."
          }
        />
      ) : (
        <div className="flex flex-col gap-1.5">
          {filteredClassmates.map((c) => (
            <CaptainStudentCard
              key={c.id}
              classmate={c}
              currentStatus={statusMap[c.id]}
              onSetStatus={(status) => setStatus(c.id, status)}
            />
          ))}
        </div>
      )}

      {/* Bar simpan */}
      {markedCount > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[430px] px-4 pb-[calc(env(safe-area-inset-bottom)+4.5rem)]">
          <button
            type="button"
            onClick={submit}
            disabled={isSubmitting}
            className="a-btn flex w-full items-center justify-center gap-2 transition-transform active:scale-[0.99]"
          >
            {isSubmitting ? (
              <>
                <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Menyimpan…
              </>
            ) : (
              <>
                <CheckCircle2Icon className="size-4" />
                Simpan {markedCount} Perubahan
              </>
            )}
          </button>
        </div>
      ) : null}
    </div>
  )
}

/* peta status kelas → warna garis Mockup A */
const captainToneKey: Record<CaptainStatus, StatTone> = {
  hadir: "present",
  sakit: "sick",
  izin: "permission",
  alfa: "absent",
}

export function CaptainStudentCard({
  classmate,
  currentStatus,
  onSetStatus,
}: {
  classmate: Classmate
  currentStatus: CaptainStatus | undefined
  onSetStatus: (status: CaptainStatus) => void
}) {
  const existing = classmate.attendance_status?.toLowerCase() as
    | CaptainStatus
    | undefined
  const activeStatus = currentStatus ?? existing
  const activeMeta = activeStatus ? captainStatusMap[activeStatus] : null
  const initial = classmate.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
  const isChanged = currentStatus && currentStatus !== existing
  const isNew = currentStatus && !existing

  return (
    <article
      className={cn(
        "a-card relative flex flex-col gap-2 p-2.5 transition-colors",
        (isChanged || isNew) &&
          "ring-2 ring-primary/40 ring-offset-1 ring-offset-background"
      )}
    >
      {/* Header: avatar + nama + status pill */}
      <div className="flex items-center gap-3">
        <span className="a-ico size-10 shrink-0 text-[12px] font-bold">
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-bold text-foreground">
            {classmate.name}
          </p>
          <p className="a-mono mt-0.5 truncate text-[11px] text-muted-foreground">
            {classmate.nis}
            {classmate.attendance_time
              ? ` · absen ${classmate.attendance_time} WIB`
              : " · belum absen"}
          </p>
        </div>
        {activeMeta && activeStatus ? (
          <span
            className={cn(
              "shrink-0 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider",
              `border-attendance-${captainToneKey[activeStatus]}/35`,
              statTextClass[captainToneKey[activeStatus]],
              "bg-attendance-" + captainToneKey[activeStatus] + "/8"
            )}
          >
            <i className="size-1.5 rounded-full bg-current" />
            {activeMeta.label}
          </span>
        ) : (
          <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-dashed border-border bg-muted/40 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            <i className="size-1.5 rounded-full bg-muted-foreground/50" />
            Belum
          </span>
        )}
      </div>

      {/* 4 status buttons — segmented */}
      <div className="grid grid-cols-4 gap-1.5">
        {captainStatusOptions.map((opt) => {
          const isActive = activeStatus === opt.value
          const Icon = opt.icon
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSetStatus(opt.value)}
              data-active={isActive}
              className={cn(
                "flex h-9 items-center justify-center gap-1 rounded-lg border text-[11px] font-bold transition-colors",
                isActive
                  ? cn("!border-transparent", opt.activeTone)
                  : cn("bg-card border-border/70 hover:bg-muted", opt.textTone)
              )}
            >
              <Icon className="size-3.5" />
              {opt.label}
            </button>
          )
        })}
      </div>

      {/* Changed indicator — bottom strip */}
      {(isChanged || isNew) && (
        <span
          className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] font-black text-primary-foreground shadow-sm"
          aria-label="Belum disimpan"
          title="Belum disimpan"
        >
          •
        </span>
      )}
    </article>
  )
}

// Duplikat kecil state kosong/loading (pola sama dengan points-tab.tsx) —
// pindahkan ke file bersama saat ekstraksi berikutnya.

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
