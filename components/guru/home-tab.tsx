"use client"

// ─── Home tab portal guru ──────
import { useEffect, useMemo, useState } from "react"
import {
  BellIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  EditIcon,
  FolderOpenIcon,
  HandIcon,
  HeartPulseIcon,
  Loader2Icon,
  MailIcon,
  PlusIcon,
  SearchIcon,
  UsersIcon,
  XCircleIcon,
} from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { TeacherSession, StudentStatus } from "@/components/guru/shared"
import { statusConfig } from "@/components/guru/shared"
import { toast } from "sonner"
import {
  type Status,
  statusBarColor,
  splitClock,
  getJakartaDate,
  formatShortDate,
} from "@/components/guru/shared"

export function TeacherHomeTab({
  session,
  onOpenHealth,
  onOpenBerkas,
}: {
  session: TeacherSession
  onOpenHealth?: () => void
  onOpenBerkas?: () => void
}) {
  const [students, setStudents] = useState<StudentStatus[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<number | null>(null)
  const [date, setDate] = useState(getJakartaDate)
  const [filter, setFilter] = useState<Status | "belum" | "all">("all")
  const [query, setQuery] = useState("")

  useEffect(() => {
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.classroom_id, date])

  async function loadData() {
    if (!session.classroom_id) return
    setIsLoading(true)
    try {
      const res = await fetch(
        `/api/guru-attendance?classroom_id=${session.classroom_id}&date=${date}`
      )
      if (res.ok) setStudents(await res.json())
    } catch {
      // silent
    } finally {
      setIsLoading(false)
    }
  }

  async function markStatus(studentId: number, status: Status) {
    setActionLoading(studentId)
    try {
      const res = await fetch("/api/guru-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student_id: studentId, status, date }),
      })
      if (!res.ok) throw new Error("Gagal")
      toast.success("Status diupdate")
      await loadData()
    } catch {
      toast.error("Gagal update status")
    } finally {
      setActionLoading(null)
    }
  }

  const stats = useMemo(() => {
    const s = {
      hadir: 0,
      sakit: 0,
      izin: 0,
      alfa: 0,
      belum: 0,
      total: students.length,
    }
    for (const st of students) {
      const key = st.status?.toLowerCase() as Status | undefined
      if (key && key in s) s[key]++
      else s.belum++
    }
    return s
  }, [students])

  const progress =
    stats.total > 0
      ? Math.round(((stats.total - stats.belum) / stats.total) * 100)
      : 0

  const filteredStudents = useMemo(() => {
    if (filter === "all") return students
    if (filter === "belum") return students.filter((s) => !s.status)
    let list = students.filter((s) => s.status?.toLowerCase() === filter)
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
    return list
  }, [students, filter, query])

  const initials = session.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()

  const homeSegments =
    stats.total > 0
      ? (["hadir", "sakit", "izin", "alfa"] as const).map((k) => ({
          key: k,
          color: statusBarColor(k),
          width: (stats[k] / stats.total) * 100,
        }))
      : []

  const allDone = stats.belum === 0 && stats.total > 0
  const statusPill = allDone
    ? { label: "Semua siswa sudah absen", icon: CheckCircle2Icon }
    : stats.total > 0
      ? { label: `${progress}% sudah absen`, icon: CheckCircle2Icon }
      : { label: "Belum ada absensi", icon: ClockIcon }

  const statusIcons: Record<Status, typeof CheckCircle2Icon> = {
    hadir: CheckCircle2Icon,
    sakit: HeartPulseIcon,
    izin: MailIcon,
    alfa: XCircleIcon,
  }

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-4 pb-6">
      {/* Header — banner biru dengan tanggal & jam */}
      <header className="a-card overflow-hidden">
        <div className="flex items-center gap-4 px-5 pt-[15px] pb-3.5">
          <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border-2 border-primary bg-secondary text-base font-bold text-primary">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-primary/70">
              Selamat bertugas,
            </p>
            <h1 className="text-[19px] leading-tight font-bold tracking-tight text-foreground">
              {session.name}
            </h1>
            <p className="mt-0.5 truncate text-[11px] font-medium text-muted-foreground">
              {session.classroom_name
                ? `Wali Kelas ${session.classroom_name}`
                : "Guru"}
              {" · "}
              {formatShortDate(getJakartaDate())}
            </p>
          </div>
        </div>
        <div className="a-perf" />
        {/* Status absensi hari ini — ringkasan satu baris */}
        <button
          type="button"
          onClick={() => setFilter("all")}
          className="flex w-full items-center justify-between px-5 py-2.5 text-left transition-colors hover:bg-muted/30"
        >
          <span className="flex items-center gap-2 text-xs font-bold text-foreground">
            <CheckCircle2Icon
              className={cn(
                "size-4",
                allDone ? "text-attendance-present" : "text-primary"
              )}
            />
            {statusPill.label}
          </span>
          <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
            {stats.total - stats.belum}/{stats.total} tercatat
          </span>
        </button>
      </header>

      {/* Hero: ring progres + bar komposisi */}
      {stats.total > 0 ? (
        <section className="a-card p-4">
          <div className="flex items-center gap-4">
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
                  strokeDasharray={`${(progress / 100) * 103.7} 103.7`}
                  className={
                    allDone ? "stroke-attendance-present" : "stroke-primary"
                  }
                  style={{ transition: "stroke-dasharray 0.5s ease" }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[17px] leading-none font-black tracking-tight text-foreground tabular-nums">
                  {progress}%
                </span>
                <span className="mt-0.5 text-[8px] font-semibold tracking-wider text-muted-foreground uppercase">
                  tercatat
                </span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
                Absensi · {formatShortDate(date)}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-foreground">
                <CheckCircle2Icon
                  className={cn(
                    "size-4 shrink-0",
                    allDone ? "text-attendance-present" : "text-primary"
                  )}
                />
                {statusPill.label}
              </p>
              <p className="mt-1 text-[11px] font-medium text-muted-foreground tabular-nums">
                {stats.total - stats.belum} dari {stats.total} siswa
              </p>
            </div>
          </div>
          <div className="mt-3 flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
            {homeSegments.map((seg) => (
              <div
                key={seg.key}
                className="h-full transition-all first:rounded-l-full last:rounded-r-full"
                style={{ width: `${seg.width}%`, backgroundColor: seg.color }}
                title={seg.key}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* Kartu data BB & LP — wali kelas saja */}
      {session.classroom_id && onOpenHealth ? (
        <button
          type="button"
          onClick={onOpenHealth}
          className="a-card flex w-full items-center gap-3 p-4 text-left transition-transform active:scale-[0.98]"
        >
          <span className="a-ico a-ico-lime size-11 shrink-0">
            <HeartPulseIcon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-bold tracking-tight text-foreground">
              Data BB &amp; Lingkar Perut
            </span>
            <span className="block truncate text-[11px] font-medium text-muted-foreground">
              Rekap penimbangan siswi kelas {session.classroom_name}
            </span>
          </span>
          <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
        </button>
      ) : null}

      {/* Kartu pantau berkas siswa — wali kelas saja */}
      {session.classroom_id && onOpenBerkas ? (
        <button
          type="button"
          onClick={onOpenBerkas}
          className="a-card flex w-full items-center gap-3 p-4 text-left transition-transform active:scale-[0.98]"
        >
          <span className="a-ico a-ico-blue size-11 shrink-0">
            <FolderOpenIcon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-bold tracking-tight text-foreground">
              Berkas Siswa
            </span>
            <span className="block truncate text-[11px] font-medium text-muted-foreground">
              Pantau unggahan berkas kelas {session.classroom_name}
            </span>
          </span>
          <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
        </button>
      ) : null}

      {/* Stats strip — kartu 4 status */}
      <section className="a-card grid grid-cols-4 divide-x divide-border/70">
        {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
          const cfg = statusConfig[k]
          const isActive = filter === k
          const pct =
            stats.total > 0 ? Math.round((stats[k] / stats.total) * 100) : 0
          return (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(isActive ? "all" : k)}
              aria-pressed={isActive}
              className={cn(
                "px-2 py-3 text-center transition-colors",
                isActive ? "bg-muted/50" : "hover:bg-muted/20"
              )}
            >
              <p
                className={cn(
                  "text-[21px] leading-none font-black tracking-tight tabular-nums",
                  isActive || stats[k] > 0
                    ? cfg.text
                    : "text-muted-foreground/60"
                )}
              >
                {stats[k]}
              </p>
              <p
                className={cn(
                  "mt-1 text-[9.5px] font-semibold tracking-wide uppercase",
                  isActive ? cfg.text : "text-muted-foreground"
                )}
              >
                {cfg.label}
              </p>
            </button>
          )
        })}
      </section>

      {/* Date bar + search */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="date"
              value={date}
              max={getJakartaDate()}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 w-full rounded-xl border border-border/60 bg-card pr-3 pl-9 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              "h-11 rounded-xl border-border/60 px-3 text-xs font-semibold",
              date === getJakartaDate()
                ? "border-primary/40 text-primary hover:bg-primary/5"
                : "text-muted-foreground hover:text-foreground"
            )}
            onClick={() => setDate(getJakartaDate())}
          >
            Hari ini
          </Button>
        </div>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama / NIS"
            className="h-11 w-full rounded-xl border border-border/70 bg-card pr-3 pl-9 text-xs font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-primary/50 focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>
      </section>

      {/* Belum absen — kartu aksi */}
      {stats.belum > 0 ? (
        <button
          type="button"
          onClick={() => setFilter(filter === "belum" ? "all" : "belum")}
          aria-pressed={filter === "belum"}
          className={cn(
            "a-card flex items-center justify-between px-4 py-3 text-left active:scale-[0.99]",
            filter === "belum" && "!border-primary ring-1 ring-primary/40"
          )}
        >
          <span className="flex items-center gap-2.5 text-xs font-bold text-foreground">
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-[9px]",
                filter === "belum"
                  ? "bg-primary text-primary-foreground"
                  : "bg-destructive/10 text-destructive"
              )}
            >
              <ClockIcon className="size-3.5" />
            </span>
            Belum absen hari ini
          </span>
          <span className="text-base leading-none font-black text-destructive tabular-nums">
            {stats.belum}
          </span>
        </button>
      ) : null}

      {filter !== "all" || query ? (
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {filteredStudents.length} siswa · {filter}
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter("all")
              setQuery("")
            }}
            className="text-[11px] font-semibold text-primary hover:underline"
          >
            Reset
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="flex flex-col items-center gap-2 py-12">
          <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
          <p className="text-xs text-muted-foreground">Memuat data…</p>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="flex flex-col items-center gap-3 border-y border-dashed border-border/60 py-10 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <UsersIcon className="size-5" />
          </div>
          <p className="text-sm font-bold text-foreground">Tidak ada siswa</p>
        </div>
      ) : (
        <div>
          <div className="mb-3 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted text-[9px]">
              <HandIcon className="size-2.5" />
            </span>
            Tap salah satu status untuk menandai absensi siswa
          </div>

          <ul className="a-card divide-y divide-border/70 px-4">
            {filteredStudents.map((s) => {
              const currentStatus = s.status?.toLowerCase() as
                | Status
                | undefined
              const cfg = currentStatus ? statusConfig[currentStatus] : null
              return (
                <li key={s.id} className="py-2.5">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                        cfg
                          ? cfg.bg + " " + cfg.text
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
                      <p className="truncate text-[11px] font-medium text-muted-foreground">
                        {s.nis}
                        {s.attendance_time ? ` · ${s.attendance_time} WIB` : ""}
                      </p>
                    </div>
                    {cfg ? (
                      <span
                        className={cn(
                          "shrink-0 text-[11px] font-bold tracking-wide uppercase",
                          cfg.text
                        )}
                      >
                        {s.status}
                      </span>
                    ) : (
                      <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                        —
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                    {(["hadir", "sakit", "izin", "alfa"] as const).map(
                      (status) => {
                        const isActive = currentStatus === status
                        const sCfg = statusConfig[status]
                        const StatusIcon = statusIcons[status]
                        return (
                          <button
                            key={status}
                            type="button"
                            disabled={actionLoading === s.id}
                            onClick={() => markStatus(s.id, status)}
                            aria-pressed={isActive}
                            className={cn(
                              "flex h-10 flex-col items-center justify-center gap-0.5 rounded-lg border text-[10px] font-semibold transition-all active:scale-[0.97]",
                              isActive
                                ? cn(sCfg.solid, "border-transparent shadow-sm")
                                : cn(
                                    sCfg.text,
                                    sCfg.bg,
                                    "border-current/30 hover:border-current hover:brightness-95"
                                  )
                            )}
                          >
                            {actionLoading === s.id ? (
                              <Loader2Icon className="size-3.5 animate-spin" />
                            ) : (
                              <>
                                <StatusIcon className="size-3.5" />
                                {sCfg.label}
                              </>
                            )}
                          </button>
                        )
                      }
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
