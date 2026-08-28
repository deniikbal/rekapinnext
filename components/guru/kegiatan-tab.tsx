"use client"

// ─── Kegiatan tab portal guru ──────
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import {
  ArrowLeftIcon,
  CalendarCheckIcon,
  CameraIcon,
  CameraOffIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  ClockIcon,
  FlagIcon,
  Loader2Icon,
  SearchIcon,
  TimerIcon,
  UsersIcon,
  XCircleIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { TeacherSession } from "@/components/guru/shared"

interface ActivityItem {
  id: number
  name: string
  activity_date: string
  is_all_classes: boolean
  start_time: string | null
  end_time: string | null
  stats: { hadir: number; total: number; belum: number }
}

interface StudentRow {
  id: number
  name: string
  nis: string | null
  status: string | null
  photo_url: string | null
  latitude: number | null
  longitude: number | null
  attendance_time: string | null
}

function formatTanggalLengkap(dateStr: string) {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function formatHariBulan(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00`)
  return {
    hari: d.toLocaleDateString("id-ID", { weekday: "short" }),
    tanggal: d.getDate(),
    bulan: d.toLocaleDateString("id-ID", { month: "short" }),
  }
}

type WindowState = "open" | "upcoming" | "closed"
type AttendanceStatus = "Hadir" | "Tidak Hadir"

function getWindowState(
  activityDate: string,
  startTime: string | null,
  endTime: string | null,
  nowHHMM: string,
): WindowState | null {
  if (!startTime && !endTime) return null
  const today = new Date().toISOString().slice(0, 10)
  if (activityDate > today) return "upcoming"
  if (activityDate < today) return "closed"
  const start = startTime ?? "00:00"
  const end = endTime ?? "23:59"
  if (nowHHMM < start) return "upcoming"
  if (nowHHMM > end) return "closed"
  return "open"
}

function currentJakartaHHMM(): string {
  const now = new Date()
  const utc = now.getTime() + now.getTimezoneOffset() * 60_000
  const wib = new Date(utc + 7 * 3600_000)
  return wib.toTimeString().slice(0, 5)
}

export function TeacherKegiatanTab({ session }: { session: TeacherSession }) {
  const [items, setItems] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(true)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [activeName, setActiveName] = useState("")
  const [detail, setDetail] = useState<StudentRow[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [filter, setFilter] = useState<"all" | "hadir" | "belum">("all")
  const [search, setSearch] = useState("")
  const [imgPreview, setImgPreview] = useState<string | null>(null)
  const [nowHHMM, setNowHHMM] = useState(() => currentJakartaHHMM())
  // Map student_id -> status yang baru disimpan di sesi ini (untuk disable tombol
  // & tampilkan spinner di row yang sedang diproses).
  const [savingIds, setSavingIds] = useState<Set<number>>(new Set())

  useEffect(() => {
    if (!session.classroom_id) {
      setLoading(false)
      return
    }
    fetch(`/api/guru-kegiatan?classroom_id=${session.classroom_id}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((d) => setItems(d.activities || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [session.classroom_id])

  useEffect(() => {
    const id = window.setInterval(() => setNowHHMM(currentJakartaHHMM()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  async function openDetail(aid: number, name: string) {
    setActiveId(aid)
    setActiveName(name)
    setDetailLoading(true)
    setFilter("all")
    setSearch("")
    try {
      const r = await fetch(
        `/api/guru-kegiatan-detail?activity_id=${aid}&classroom_id=${session.classroom_id}`,
        { cache: "no-store" },
      )
      const d = await r.json()
      setDetail(d.students || [])
    } catch {
    } finally {
      setDetailLoading(false)
    }
  }

  function closeDetail() {
    setActiveId(null)
    setDetail([])
    setFilter("all")
    setSearch("")
    setImgPreview(null)
  }

  const totals = useMemo(() => {
    const hadir = items.reduce((acc, a) => acc + a.stats.hadir, 0)
    const total = items.reduce((acc, a) => acc + a.stats.total, 0)
    const belum = total - hadir
    const pct = total > 0 ? Math.round((hadir / total) * 100) : 0
    return { hadir, total, belum, pct }
  }, [items])

  // Refresh list setelah simpan (supaya counter di timeline ikut update).
  async function refreshItems() {
    if (!session.classroom_id) return
    try {
      const r = await fetch(
        `/api/guru-kegiatan?classroom_id=${session.classroom_id}`,
        { cache: "no-store" },
      )
      const d = await r.json()
      setItems(d.activities || [])
    } catch {
      // silent
    }
  }

  /**
   * Simpan kehadiran satu siswa. Update state lokal secara optimistis,
   * lalu POST ke server. Kalau gagal, rollback & tampilkan error.
   */
  async function saveAttendance(student: StudentRow, status: AttendanceStatus) {
    if (!activeId || !session.classroom_id) return
    if (student.status === status) return // tidak ada perubahan

    const prevStatus = student.status
    // Optimistic update
    setDetail((rows) =>
      rows.map((r) =>
        r.id === student.id
          ? { ...r, status, attendance_time: new Date().toISOString() }
          : r,
      ),
    )
    setSavingIds((s) => new Set(s).add(student.id))

    try {
      const res = await fetch("/api/guru-activity-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activity_id: activeId,
          classroom_id: session.classroom_id,
          records: [{ student_id: student.id, status }],
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan")
      }
      toast.success(`${student.name}: ${status}`, { duration: 1500 })
      void refreshItems()
    } catch (err) {
      // Rollback
      setDetail((rows) =>
        rows.map((r) => (r.id === student.id ? { ...r, status: prevStatus } : r)),
      )
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setSavingIds((s) => {
        const next = new Set(s)
        next.delete(student.id)
        return next
      })
    }
  }

  if (imgPreview) {
    return (
      <div
        className="fixed inset-0 z-50 flex flex-col bg-black"
        onClick={() => setImgPreview(null)}
      >
        <div className="flex items-center justify-between px-4 py-3">
          <button
            onClick={() => setImgPreview(null)}
            className="text-sm font-medium text-white"
          >
            Tutup
          </button>
        </div>
        <div className="flex flex-1 items-center justify-center px-4">
          <img
            src={imgPreview}
            alt="Foto kehadiran"
            className="max-h-[80vh] max-w-full rounded-lg object-contain"
          />
        </div>
      </div>
    )
  }

  // ─── Detail view ────────────────────────────────
  if (activeId) {
    const active = items.find((i) => i.id === activeId)
    const winState = active
      ? getWindowState(active.activity_date, active.start_time, active.end_time, nowHHMM)
      : null
    const detailHadir = detail.filter((s) => s.status === "Hadir").length
    const detailBelum = detail.length - detailHadir
    const detailPct =
      detail.length > 0 ? Math.round((detailHadir / detail.length) * 100) : 0

    return (
      <div className="flex flex-col gap-3.5 px-4 pt-3 pb-6">
        <header className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={closeDetail}
            aria-label="Kembali"
            className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ArrowLeftIcon className="size-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="a-lbl">Detail Kegiatan</p>
            <p className="mt-0.5 truncate text-[15px] font-bold tracking-tight text-foreground">
              {activeName}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
              {session.classroom_name}
            </p>
          </div>
        </header>

        <DetailHero
          date={active ? formatTanggalLengkap(active.activity_date) : ""}
          dateShort={active ? formatHariBulan(active.activity_date) : null}
          pct={detailPct}
          hadir={detailHadir}
          belum={detailBelum}
          total={detail.length}
        />

        {active ? (
          <WindowBadge
            startTime={active.start_time}
            endTime={active.end_time}
            state={winState}
          />
        ) : null}

        <div className="flex flex-col gap-2">
          <div className="a-seg grid-cols-3">
            {(["all", "hadir", "belum"] as const).map((f) => {
              const label =
                f === "all" ? "Semua" : f === "hadir" ? "Hadir" : "Belum"
              const count =
                f === "all"
                  ? detail.length
                  : f === "hadir"
                    ? detailHadir
                    : detailBelum
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  data-active={filter === f}
                  className="a-seg-btn"
                >
                  <span>{label}</span>
                  <span>{count}</span>
                </button>
              )
            })}
          </div>

          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama siswa..."
              className="h-9 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-[12.5px] font-medium text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {detailLoading ? (
          <div className="flex flex-col items-center gap-2 py-12">
            <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
            <p className="text-xs text-muted-foreground">Memuat data…</p>
          </div>
        ) : (
          <StudentList
            students={detail}
            filter={filter}
            search={search}
            savingIds={savingIds}
            onPreview={(url) => setImgPreview(url)}
            onSave={saveAttendance}
          />
        )}
      </div>
    )
  }

  // ─── Empty / loading / no classroom ─────────────
  if (!session.classroom_id) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-muted">
          <CalendarCheckIcon className="size-8 text-muted-foreground/50" />
        </div>
        <div>
          <p className="text-sm font-bold text-foreground">Belum ada kelas wali</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Hubungi admin untuk penetapan kelas
          </p>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center gap-2 py-16">
        <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
        <p className="text-xs text-muted-foreground">Memuat data…</p>
      </div>
    )
  }

  if (!items.length) {
    return (
      <div className="flex flex-col gap-3.5 px-4 pt-3 pb-6">
        <DashboardHeader totals={totals} session={session} />
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-14 text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-muted">
            <FlagIcon className="size-7 text-muted-foreground/40" />
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">
              Belum ada kegiatan
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Kegiatan untuk kelas {session.classroom_name} akan muncul di sini
            </p>
          </div>
        </div>
      </div>
    )
  }

  // ─── Main list view ────────────────────────────
  return (
    <div className="flex flex-col gap-3.5 px-4 pt-3 pb-6">
      <DashboardHeader totals={totals} session={session} />

      <div className="flex items-center justify-between px-1">
        <p className="a-lbl">Timeline Kegiatan</p>
        <span className="a-mono text-[10.5px] font-semibold text-muted-foreground tabular-nums">
          {items.length}
        </span>
      </div>

      <ol className="flex flex-col gap-3">
        {items.map((a, idx) => {
          const pct = a.stats.total
            ? Math.round((a.stats.hadir / a.stats.total) * 100)
            : 0
          const date = formatHariBulan(a.activity_date)
          const winState = getWindowState(
            a.activity_date,
            a.start_time,
            a.end_time,
            nowHHMM,
          )
          return (
            <TimelineCard
              key={a.id}
              name={a.name}
              date={date}
              fullDate={formatTanggalLengkap(a.activity_date)}
              isFirst={idx === 0}
              isLast={idx === items.length - 1}
              pct={pct}
              hadir={a.stats.hadir}
              total={a.stats.total}
              belum={a.stats.belum}
              winState={winState}
              startTime={a.start_time}
              endTime={a.end_time}
              onOpen={() => openDetail(a.id, a.name)}
            />
          )
        })}
      </ol>
    </div>
  )
}

// ─── Detail hero (progress + counter) ────────────
function DetailHero({
  date,
  dateShort,
  pct,
  hadir,
  belum,
  total,
}: {
  date: string
  dateShort: { hari: string; tanggal: number; bulan: string } | null
  pct: number
  hadir: number
  belum: number
  total: number
}) {
  const pctColor =
    pct >= 90
      ? "text-attendance-present"
      : pct >= 60
        ? "text-primary"
        : "text-attendance-permission"
  const barColor =
    pct >= 90
      ? "bg-attendance-present"
      : pct >= 60
        ? "bg-primary"
        : "bg-attendance-permission"

  return (
    <section className="a-card relative overflow-hidden">
      <div className="flex items-stretch gap-4 px-4 pt-4 pb-3.5">
        {dateShort ? (
          <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
            <span className="text-[8.5px] font-bold uppercase tracking-wider opacity-80">
              {dateShort.hari}
            </span>
            <span className="text-[20px] leading-none font-black tabular-nums">
              {dateShort.tanggal}
            </span>
            <span className="text-[8.5px] font-bold uppercase tracking-wider opacity-80">
              {dateShort.bulan}
            </span>
          </div>
        ) : null}

        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            Tanggal
          </p>
          <p className="mt-0.5 truncate text-[13px] font-bold text-foreground">
            {date}
          </p>
        </div>

        <div className="shrink-0 text-right">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            Hadir
          </p>
          <p
            className={cn(
              "a-mono mt-0.5 text-[26px] leading-none font-black tabular-nums",
              pctColor,
            )}
          >
            {pct}%
          </p>
        </div>
      </div>

      <div className="px-4 pb-1">
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full transition-all", barColor)}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 divide-x divide-border/70 border-t border-border/70">
        <DetailStat
          label="Hadir"
          value={hadir}
          color="text-attendance-present"
          icon={<CheckCircle2Icon className="size-3.5" />}
        />
        <DetailStat
          label="Belum"
          value={belum}
          color="text-destructive"
          icon={<XCircleIcon className="size-3.5" />}
        />
        <DetailStat
          label="Total"
          value={total}
          color="text-muted-foreground"
          icon={<UsersIcon className="size-3.5" />}
        />
      </div>
    </section>
  )
}

function DetailStat({
  label,
  value,
  color,
  icon,
}: {
  label: string
  value: number
  color: string
  icon: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 py-2.5">
      <div className={cn("flex items-center gap-1", color)}>
        {icon}
        <span className="a-mono text-[16px] font-black tabular-nums">{value}</span>
      </div>
      <p className="text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
    </div>
  )
}

// ─── Student list (dengan search + tombol inline) ─
function StudentList({
  students,
  filter,
  search,
  savingIds,
  onPreview,
  onSave,
}: {
  students: StudentRow[]
  filter: "all" | "hadir" | "belum"
  search: string
  savingIds: Set<number>
  onPreview: (url: string) => void
  onSave: (s: StudentRow, status: AttendanceStatus) => void
}) {
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return students.filter((s) => {
      if (filter === "hadir" && s.status !== "Hadir") return false
      if (filter === "belum" && s.status === "Hadir") return false
      if (q && !s.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [students, filter, search])

  if (filtered.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-11 text-center">
        <UsersIcon className="size-8 text-muted-foreground/50" />
        <p className="text-sm font-bold text-foreground">Tidak ada data</p>
        {search ? (
          <p className="text-xs text-muted-foreground">Coba kata kunci lain</p>
        ) : null}
      </div>
    )
  }

  return (
    <ul className="a-card divide-y divide-border/70">
      {filtered.map((s) => (
        <StudentRowItem
          key={s.id}
          student={s}
          saving={savingIds.has(s.id)}
          onPreview={onPreview}
          onSave={onSave}
        />
      ))}
    </ul>
  )
}

function StudentRowItem({
  student,
  saving,
  onPreview,
  onSave,
}: {
  student: StudentRow
  saving: boolean
  onPreview: (url: string) => void
  onSave: (s: StudentRow, status: AttendanceStatus) => void
}) {
  const isHadir = student.status === "Hadir"
  const time = student.attendance_time
    ? new Date(student.attendance_time).toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-semibold text-foreground">
          {student.name}
        </p>
        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          {isHadir ? (
            <span className="text-attendance-present">
              ✓ Hadir{time ? ` · ${time}` : ""}
            </span>
          ) : student.status ? (
            <span className="text-attendance-sick">
              ✗ {student.status}
              {time ? ` · ${time}` : ""}
            </span>
          ) : (
            <span>Belum diinput</span>
          )}
        </div>
      </div>

      {student.photo_url ? (
        <button
          type="button"
          onClick={() => onPreview(student.photo_url!)}
          aria-label={`Foto absen ${student.name}`}
          className="size-10 shrink-0 overflow-hidden rounded-[10px] border-2 border-attendance-present/40 bg-secondary transition active:scale-95"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={student.photo_url}
            alt={`Absen ${student.name}`}
            className="size-full object-cover"
          />
        </button>
      ) : (
        <div
          aria-label="Belum ada foto absen"
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-dashed bg-muted/40 text-muted-foreground",
            isHadir
              ? "border-attendance-present/40 text-attendance-present/60"
              : "border-border",
          )}
        >
          {isHadir ? (
            <CameraIcon className="size-4" strokeWidth={1.75} />
          ) : (
            <CameraOffIcon className="size-4" strokeWidth={1.75} />
          )}
        </div>
      )}

      {/* Tombol Hadir / Tidak Hadir inline */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          disabled={saving}
          onClick={() => onSave(student, "Hadir")}
          aria-label={`Tandai ${student.name} hadir`}
          className={cn(
            "flex size-9 items-center justify-center rounded-lg border transition active:scale-95 disabled:opacity-50",
            isHadir
              ? "border-attendance-present bg-attendance-present/15 text-attendance-present"
              : "border-border bg-card text-muted-foreground hover:border-attendance-present/40 hover:bg-attendance-present/5 hover:text-attendance-present",
          )}
        >
          {saving ? (
            <Loader2Icon className="size-4 animate-spin" />
          ) : (
            <CheckCircle2Icon className="size-4" />
          )}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => onSave(student, "Tidak Hadir")}
          aria-label={`Tandai ${student.name} tidak hadir`}
          className={cn(
            "flex size-9 items-center justify-center rounded-lg border transition active:scale-95 disabled:opacity-50",
            !isHadir && student.status === "Tidak Hadir"
              ? "border-destructive bg-destructive/15 text-destructive"
              : !isHadir
                ? "border-destructive/40 bg-destructive/10 text-destructive"
                : "border-border bg-card text-muted-foreground hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive",
          )}
        >
          {saving ? (
            <Loader2Icon className="size-4 animate-spin" />
          ) : (
            <XCircleIcon className="size-4" />
          )}
        </button>
      </div>
    </li>
  )
}

// ─── Donut chart hero ─────────────────────────────
function DonutChart({ pct }: { pct: number; hadir: number; belum: number }) {
  const r = 36
  const c = 2 * Math.PI * r
  const offset = c - (pct / 100) * c
  return (
    <div className="relative size-[120px] shrink-0">
      <svg viewBox="0 0 90 90" className="size-full -rotate-90">
        <circle
          cx="45"
          cy="45"
          r={r}
          fill="none"
          strokeWidth="9"
          className="stroke-white/20"
        />
        <circle
          cx="45"
          cy="45"
          r={r}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="stroke-white transition-all"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
        <span className="text-[22px] leading-none font-black tabular-nums">
          {pct}%
        </span>
        <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider opacity-80">
          hadir
        </span>
      </div>
    </div>
  )
}

function DashboardHeader({
  totals,
  session,
}: {
  totals: { hadir: number; total: number; belum: number; pct: number }
  session: TeacherSession
}) {
  return (
    <header className="a-card relative overflow-hidden border-0 bg-gradient-to-br from-primary via-primary to-primary/80 p-0 text-primary-foreground">
      <div className="flex items-center gap-4 px-5 pt-5 pb-4">
        <DonutChart pct={totals.pct} hadir={totals.hadir} belum={totals.belum} />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
            Dashboard Kegiatan
          </p>
          <h1 className="truncate text-[18px] leading-tight font-bold tracking-tight">
            {session.classroom_name}
          </h1>
          <p className="mt-0.5 truncate text-[11px] font-medium opacity-80">
            Wali: {session.name}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-3 border-t border-white/15 bg-black/10">
        <Stat label="Total Siswa" value={String(totals.total)} />
        <Stat
          label="Total Hadir"
          value={String(totals.hadir)}
          sub={`${totals.pct}%`}
        />
        <Stat label="Belum Hadir" value={String(totals.belum)} />
      </div>
    </header>
  )
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string
  value: string
  sub?: string
}) {
  return (
    <div className="border-l border-white/15 px-3 py-3 first:border-l-0">
      <p className="a-mono text-[17px] leading-none font-black tabular-nums">
        {value}
        {sub ? (
          <span className="ml-1 text-[10px] font-semibold opacity-80">
            {sub}
          </span>
        ) : null}
      </p>
      <p className="mt-1 text-[9.5px] font-semibold uppercase tracking-wider opacity-80">
        {label}
      </p>
    </div>
  )
}

function TimelineCard({
  name,
  date,
  fullDate,
  isFirst,
  isLast,
  pct,
  hadir,
  total,
  belum,
  winState,
  startTime,
  endTime,
  onOpen,
}: {
  name: string
  date: { hari: string; tanggal: number; bulan: string }
  fullDate: string
  isFirst: boolean
  isLast: boolean
  pct: number
  hadir: number
  total: number
  belum: number
  winState: WindowState | null
  startTime: string | null
  endTime: string | null
  onOpen: () => void
}) {
  const ringColor =
    pct >= 90
      ? "ring-attendance-present"
      : pct >= 60
        ? "ring-primary"
        : "ring-attendance-permission"
  const barColor =
    pct >= 90
      ? "bg-attendance-present"
      : pct >= 60
        ? "bg-primary"
        : "bg-attendance-permission"

  return (
    <li className="relative flex gap-3 pl-1">
      <div className="relative flex w-12 shrink-0 flex-col items-center pt-2">
        {!isFirst ? <span className="absolute top-0 h-3 w-px bg-border" /> : null}
        <div
          className={cn(
            "flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-card ring-2 tabular-nums",
            ringColor,
          )}
        >
          <span className="text-[8.5px] font-bold uppercase tracking-wider text-muted-foreground">
            {date.hari}
          </span>
          <span className="text-[16px] leading-none font-black text-foreground">
            {date.tanggal}
          </span>
          <span className="text-[8.5px] font-bold uppercase tracking-wider text-muted-foreground">
            {date.bulan}
          </span>
        </div>
        {!isLast ? (
          <span className="absolute top-14 bottom-0 w-px bg-border" />
        ) : null}
      </div>

      <div className="a-card mb-1 flex-1 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-bold text-foreground">
              {name}
            </p>
            <p className="mt-0.5 text-[10.5px] font-medium text-muted-foreground">
              {fullDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpen}
            aria-label="Lihat detail"
            className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition active:scale-95 hover:bg-muted"
          >
            <ChevronRightIcon className="size-4" />
          </button>
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full transition-all", barColor)}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span
            className={cn(
              "a-mono shrink-0 text-[11px] font-bold tabular-nums",
              pct >= 90
                ? "text-attendance-present"
                : pct >= 60
                  ? "text-primary"
                  : "text-attendance-permission",
            )}
          >
            {pct}%
          </span>
        </div>

        <div className="mt-2 flex items-center gap-3 text-[10.5px] font-semibold tabular-nums">
          <span className="flex items-center gap-1 text-attendance-present">
            <CheckCircle2Icon className="size-3" /> {hadir} hadir
          </span>
          <span className="flex items-center gap-1 text-destructive">
            <XCircleIcon className="size-3" /> {belum} belum
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <UsersIcon className="size-3" /> {total} total
          </span>
        </div>

        {winState ? (
          <div className="mt-2.5 flex items-center gap-1.5 text-[10.5px] font-bold">
            <TimerIcon className="size-3 text-muted-foreground" />
            <span className="text-muted-foreground">
              {startTime ?? "—"} – {endTime ?? "—"}
            </span>
            <WindowStateBadge state={winState} />
          </div>
        ) : null}
      </div>
    </li>
  )
}

function WindowStateBadge({ state }: { state: WindowState }) {
  if (state === "open")
    return (
      <span className="rounded bg-attendance-present/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-attendance-present">
        Buka
      </span>
    )
  if (state === "upcoming")
    return (
      <span className="rounded bg-attendance-permission/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-attendance-permission">
        Belum Mulai
      </span>
    )
  return (
    <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-destructive">
      Tutup
    </span>
  )
}

function WindowBadge({
  startTime,
  endTime,
  state,
}: {
  startTime: string | null
  endTime: string | null
  state: WindowState | null
}) {
  if (!state) return null
  return (
    <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2.5">
      <div className="flex items-center gap-2">
        <div className="flex size-8 items-center justify-center rounded-lg bg-muted">
          <ClockIcon className="size-4 text-muted-foreground" />
        </div>
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            Window Absen
          </p>
          <p className="text-[13px] font-bold tabular-nums text-foreground">
            {startTime ?? "—"} – {endTime ?? "—"}
          </p>
        </div>
      </div>
      <WindowStateBadge state={state} />
    </div>
  )
}
