"use client"

import { Fragment, useMemo, useState, type ComponentType } from "react"
import {
  ArrowDownRightIcon,
  ArrowUpDownIcon,
  ArrowUpRightIcon,
  BookOpenIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardCheckIcon,
  DownloadIcon,
  GitCompareArrowsIcon,
  GraduationCapIcon,
  Grid3x3Icon,
  HistoryIcon,
  Loader2Icon,
  LockIcon,
  MedalIcon,
  PenLineIcon,
  SchoolIcon,
  SearchIcon,
  SendIcon,
  Trash2Icon,
  TrendingDownIcon,
  TrendingUpIcon,
  UsersIcon,
  XCircleIcon,
} from "lucide-react"

import { DashboardShell } from "@/components/dashboard-shell"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogMedia,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

// ── Types ──
type TeacherEntry = {
  attendance_id: number
  teacher_id: string
  teacher_name: string
  status: string
  subject?: string | null
  filled_by_name: string | null
}

type ClassroomGroup = {
  classroom_id: number
  classroom_name: string
  hadir: number
  tugas: number
  tidak_hadir: number
  entries: TeacherEntry[]
}

type DateGroup = {
  date: string
  classrooms: ClassroomGroup[]
}

type ClassroomOption = { id: number; name: string }

type ScheduleEntry = {
  id: number
  teacher_id: string
  teacher_name: string
  subject: string
}

type RekapResponse = {
  start_date: string
  end_date: string
  dates: DateGroup[]
}

type TeacherStat = {
  teacher_id: string
  teacher_name: string
  hadir: number
  tugas: number
  tidak_hadir: number
  total: number
  rate: number
  rateWithTugas: number
}

type StatusCounts = {
  hadir: number
  tugas: number
  tidak_hadir: number
}

type PendingDelete = {
  attendance_id: number
  teacher_name: string
  classroom_name: string
}

type PendingTeacher = {
  teacher_id: string
  teacher_name: string
  subject: string
}

type PendingClassroom = {
  classroom_id: number
  classroom_name: string
  total_scheduled: number
  total_attended: number
  pending: PendingTeacher[]
}

type PendingResponse = {
  date: string
  day_of_week: number
  day_name: string
  classrooms: PendingClassroom[]
}

// ── Constants ──
const DAYS = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat"]

const STATUS = {
  hadir: {
    label: "Hadir",
    icon: CheckCircle2Icon,
    color: "text-attendance-present",
    bg: "bg-attendance-present/10",
    solid: "bg-attendance-present",
    ring: "ring-attendance-present/30",
  },
  tugas: {
    label: "Tugas",
    icon: BookOpenIcon,
    color: "text-primary",
    bg: "bg-primary/10",
    solid: "bg-primary/70",
    ring: "ring-primary/30",
  },
  tidak_hadir: {
    label: "Tidak Hadir",
    shortLabel: "Tdk Hadir",
    icon: XCircleIcon,
    color: "text-destructive",
    bg: "bg-destructive/10",
    solid: "bg-destructive/70",
    ring: "ring-destructive/30",
  },
} as const

type StatusKey = keyof typeof STATUS

const STATUS_PRIORITY: StatusKey[] = ["tidak_hadir", "tugas", "hadir"]

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

const TAB_ITEMS = [
  { value: "jadwal", label: "Jadwal", icon: CalendarDaysIcon },
  { value: "belum", label: "Belum Absen", icon: ClipboardCheckIcon },
  { value: "rekap", label: "Rekap", icon: HistoryIcon },
  { value: "guru", label: "Per Guru", icon: UsersIcon },
  { value: "heatmap", label: "Heatmap", icon: Grid3x3Icon },
] as const

// ── Helpers ──
function jakartaToday() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" })
}

/** Format a Date as YYYY-MM-DD in Asia/Jakarta (avoid UTC shift from toISOString). */
function toJakartaDateString(d: Date) {
  return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" })
}

/** Shift an YYYY-MM-DD string by N days (positive=next, negative=prev). */
function shiftDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() + days)
  const yy = dt.getUTCFullYear()
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0")
  const dd = String(dt.getUTCDate()).padStart(2, "0")
  return `${yy}-${mm}-${dd}`
}

function currentDayIdx() {
  const d = new Date().getDay()
  return d === 0 ? 7 : d
}

function formatDate(dateStr: string) {
  const dateOnly = String(dateStr || "").slice(0, 10)
  const d = new Date(dateOnly + "T00:00:00+07:00")
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  }
  return "—"
}

function formatDateShort(dateStr: string) {
  const dateOnly = String(dateStr || "").slice(0, 10)
  const d = new Date(dateOnly + "T00:00:00+07:00")
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" })
  }
  return "—"
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value)
}

function buildPageRange(current: number, total: number): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const range: (number | "...")[] = [1]
  const left = Math.max(2, current - 1)
  const right = Math.min(total - 1, current + 1)
  if (left > 2) range.push("...")
  for (let page = left; page <= right; page++) range.push(page)
  if (right < total - 1) range.push("...")
  range.push(total)
  return range
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
}

function emptyCounts(): StatusCounts {
  return { hadir: 0, tugas: 0, tidak_hadir: 0 }
}

function bumpCount(counts: StatusCounts, status: string) {
  const s = status.toLowerCase() as StatusKey
  if (s === "hadir" || s === "tugas" || s === "tidak_hadir") counts[s]++
  else counts.tidak_hadir++
}

/** Worst status first so mixed multi-class days surface problems. */
function dominantStatus(counts: StatusCounts): StatusKey | null {
  const total = counts.hadir + counts.tugas + counts.tidak_hadir
  if (total === 0) return null
  for (const key of STATUS_PRIORITY) {
    if (counts[key] > 0) return key
  }
  return null
}

function countsTitle(counts: StatusCounts): string {
  const parts: string[] = []
  if (counts.hadir) parts.push(`Hadir ${counts.hadir}`)
  if (counts.tugas) parts.push(`Tugas ${counts.tugas}`)
  if (counts.tidak_hadir) parts.push(`Tdk Hadir ${counts.tidak_hadir}`)
  return parts.join(" · ") || "Belum ada data"
}

function rateTone(rate: number) {
  if (rate >= 90) return "text-attendance-present"
  if (rate >= 70) return "text-primary"
  return "text-destructive"
}

function DateRangeInputs({
  startDate,
  endDate,
  today,
  onStartChange,
  onEndChange,
}: {
  startDate: string
  endDate: string
  today: string
  onStartChange: (v: string) => void
  onEndChange: (v: string) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex h-8 items-center gap-1.5 rounded-sm border border-border bg-background px-2">
        <CalendarDaysIcon className="size-3.5 shrink-0 text-muted-foreground" />
        <input
          type="date"
          value={startDate}
          max={endDate}
          onChange={(e) => onStartChange(e.target.value)}
          className="h-full w-28 bg-transparent text-xs font-medium outline-none sm:w-[8.5rem]"
          aria-label="Tanggal mulai"
        />
        <span className="text-xs text-muted-foreground">s/d</span>
        <input
          type="date"
          value={endDate}
          min={startDate}
          max={today}
          onChange={(e) => onEndChange(e.target.value)}
          className="h-full w-28 bg-transparent text-xs font-medium outline-none sm:w-[8.5rem]"
          aria-label="Tanggal akhir"
        />
      </div>
    </div>
  )
}

function EmptyState({
  icon: Icon,
  title,
  description,
  className,
}: {
  icon: ComponentType<{ className?: string }>
  title: string
  description: string
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-sm border border-dashed border-border bg-muted/20 py-10 text-center sm:py-14",
        className
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-sm bg-muted">
        <Icon className="size-6 text-muted-foreground" />
      </div>
      <div className="space-y-1 px-4">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mx-auto max-w-sm text-xs text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  )
}

function LoadingBlocks({
  count = 4,
  height = "h-12",
}: {
  count?: number
  height?: string
}) {
  return (
    <div className="space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className={cn("w-full rounded-sm", height)} />
      ))}
    </div>
  )
}

// ── Page ──
export default function RekapGuruPage() {
  const today = jakartaToday()
  const firstOfMonth = today.slice(0, 8) + "01"

  const [activeTab, setActiveTab] = useState("rekap")
  const [selectedClassroom, setSelectedClassroom] = useState("all")
  const [startDate, setStartDate] = useState(firstOfMonth)
  const [endDate, setEndDate] = useState(today)
  const [search, setSearch] = useState("")
  const [scheduleDay, setScheduleDay] = useState(currentDayIdx())
  const [statusFilter, setStatusFilter] = useState<StatusKey | "all">("all")
  const [showComparison, setShowComparison] = useState(false)
  const [sendingReminder, setSendingReminder] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [guruSort, setGuruSort] = useState<
    "rate-asc" | "rate-desc" | "name" | "absen"
  >("rate-asc")
  const [guruPerfFilter, setGuruPerfFilter] = useState<
    "all" | "baik" | "cukup" | "perlu"
  >("all")
  const [guruPage, setGuruPage] = useState(1)
  const [guruPageSize, setGuruPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  // Mode hitung kehadiran: hadir saja (bawaan) atau hadir+tugas
  const [guruRateMode, setGuruRateMode] = useState<"hadir" | "hadir+tugas">(
    "hadir"
  )
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [selectedRekapIds, setSelectedRekapIds] = useState<Set<number>>(
    new Set()
  )
  const [rekapBulkConfirm, setRekapBulkConfirm] = useState(false)
  const [rekapBulkDeleting, setRekapBulkDeleting] = useState(false)
  const [teacherDetail, setTeacherDetail] = useState<{
    teacher: TeacherStat
    status: StatusKey
  } | null>(null)
  const [pendingDate, setPendingDate] = useState(today)
  const [sendingPendingWa, setSendingPendingWa] = useState(false)
  const [sendingSecretaryWa, setSendingSecretaryWa] = useState<number | null>(null)
  const [secretaryConfirm, setSecretaryConfirm] = useState<PendingClassroom | null>(
    null
  )
  // Admin override: input rekap atas nama sekretaris (skip lock check)
  const [adminFillClass, setAdminFillClass] = useState<PendingClassroom | null>(
    null
  )
  const [adminFillStatuses, setAdminFillStatuses] = useState<
    Record<string, "hadir" | "tugas" | "tidak_hadir">
  >({})
  const [adminFilling, setAdminFilling] = useState(false)
  const [adminFillError, setAdminFillError] = useState<string | null>(null)
  const [secretaryList, setSecretaryList] = useState<
    Array<{
      id: number
      name: string
      nis: string | null
      phone: string
      has_phone: boolean
      role: string
    }>
  >([])
  const [secretaryLoading, setSecretaryLoading] = useState(false)
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false)
  const [bulkSending, setBulkSending] = useState(false)
  const [bulkSummary, setBulkSummary] = useState<{
    total_classes: number
    total_messages: number
    total_skipped: number
    classes: Array<{
      classroom_id: number
      classroom_name: string
      pending_count: number
      secretary_count: number
      will_send: boolean
    }>
  } | null>(null)
  const [bulkLoading, setBulkLoading] = useState(false)

  async function openSecretaryConfirm(cls: PendingClassroom) {
    setSecretaryConfirm(cls)
    setSecretaryList([])
    setSecretaryLoading(true)
    try {
      const res = await fetch(
        `/api/guru-rekap/pending/send-secretary/preview?classroom_id=${cls.classroom_id}`
      )
      const data = await res.json()
      if (res.ok && Array.isArray(data.secretaries)) {
        setSecretaryList(data.secretaries)
      }
    } catch {
      // Biarkan kosong — modal akan tampilkan "tidak dapat memuat"
    } finally {
      setSecretaryLoading(false)
    }
  }
  const qc = useQueryClient()

  async function handleDeleteSchedule(scheduleId: number) {
    try {
      const res = await fetch("/api/teacher-schedule", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: scheduleId }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || "Gagal menghapus jadwal")
      toast.success("Jadwal dihapus")
      qc.invalidateQueries({ queryKey: ["teacher-schedule"] })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus jadwal")
    }
  }

  async function handleDeleteConfirm() {
    if (!pendingDelete) return
    setIsDeleting(true)
    try {
      const res = await fetch("/api/teacher-attendance", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pendingDelete.attendance_id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menghapus")
      toast.success("Rekap dihapus")
      setPendingDelete(null)
      qc.invalidateQueries({ queryKey: ["guru-rekap"] })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus")
    } finally {
      setIsDeleting(false)
    }
  }

  // ── Queries ──
  const { data: classrooms = [] } = useQuery<ClassroomOption[]>({
    queryKey: ["classrooms"],
    queryFn: () =>
      fetch("/api/classrooms")
        .then((r) => (r.ok ? r.json() : []))
        .then((rows) => {
          const list = rows.map((r: { id: number; name: string }) => ({
            id: r.id,
            name: r.name,
          }))
          const collator = new Intl.Collator("id", { numeric: true })
          list.sort(
            (
              a: { id: number; name: string },
              b: { id: number; name: string }
            ) => collator.compare(a.name, b.name)
          )
          return list
        }),
    staleTime: 5 * 60 * 1000,
  })

  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
  })
  if (selectedClassroom !== "all") params.set("classroom_id", selectedClassroom)

  const { data, isLoading } = useQuery<RekapResponse | null>({
    queryKey: ["guru-rekap", startDate, endDate, selectedClassroom],
    queryFn: () =>
      fetch(`/api/guru-rekap?${params}`).then((r) => (r.ok ? r.json() : null)),
    enabled:
      activeTab === "rekap" || activeTab === "guru" || activeTab === "heatmap",
  })

  // Comparison: previous period
  const prevParams = useMemo(() => {
    const s = new Date(startDate + "T00:00:00+07:00")
    const e = new Date(endDate + "T00:00:00+07:00")
    const diff = e.getTime() - s.getTime()
    const ps = new Date(s.getTime() - diff)
    const pe = new Date(s.getTime() - 86400000)
    const p = new URLSearchParams({
      start_date: toJakartaDateString(ps),
      end_date: toJakartaDateString(pe),
    })
    if (selectedClassroom !== "all") p.set("classroom_id", selectedClassroom)
    return p
  }, [startDate, endDate, selectedClassroom])

  const { data: prevData } = useQuery<RekapResponse | null>({
    queryKey: ["guru-rekap", "prev", startDate, endDate, selectedClassroom],
    queryFn: () =>
      fetch(`/api/guru-rekap?${prevParams}`).then((r) =>
        r.ok ? r.json() : null
      ),
    enabled: showComparison && (activeTab === "rekap" || activeTab === "guru"),
  })

  const { data: sData, isLoading: sLoading } = useQuery<{
    all?: boolean
    classrooms?: Record<
      number,
      { classroom_name: string; schedule: Record<number, ScheduleEntry[]> }
    >
    schedule?: Record<number, ScheduleEntry[]>
  }>({
    queryKey: ["teacher-schedule", selectedClassroom],
    queryFn: () =>
      fetch(`/api/teacher-schedule?classroom_id=${selectedClassroom}`).then(
        (r) => (r.ok ? r.json() : null)
      ),
    enabled: activeTab === "jadwal",
  })

  const { data: pendingData, isLoading: pendingLoading } =
    useQuery<PendingResponse | null>({
      queryKey: ["guru-rekap-pending", pendingDate],
      queryFn: () =>
        fetch(`/api/guru-rekap/pending?date=${pendingDate}`).then((r) =>
          r.ok ? r.json() : null
        ),
      enabled: activeTab === "belum",
    })

  // ── Derived: totals ──
  function computeTotals(d: RekapResponse | null | undefined) {
    if (!d) return { hadir: 0, tugas: 0, tidak_hadir: 0 }
    let h = 0,
      t = 0,
      th = 0
    for (const dg of d.dates)
      for (const c of dg.classrooms) {
        h += c.hadir
        t += c.tugas
        th += c.tidak_hadir
      }
    return { hadir: h, tugas: t, tidak_hadir: th }
  }

  const totals = useMemo(() => computeTotals(data), [data])
  const prevTotals = useMemo(() => computeTotals(prevData), [prevData])
  const grandTotal = totals.hadir + totals.tugas + totals.tidak_hadir
  const attendanceRate =
    grandTotal > 0 ? Math.round((totals.hadir / grandTotal) * 100) : 0
  const prevGrand = prevTotals.hadir + prevTotals.tugas + prevTotals.tidak_hadir
  const prevRate =
    prevGrand > 0 ? Math.round((prevTotals.hadir / prevGrand) * 100) : 0
  const rateDiff = showComparison ? attendanceRate - prevRate : 0

  // ── Derived: filtered data ──
  const filtered = useMemo(() => {
    if (!data) return []
    const seen = new Set<string>()
    const deduped = data.dates.filter((d) => {
      const key = String(d.date).slice(0, 10)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    const q = search.toLowerCase().trim()
    let result = deduped
    if (q) {
      result = result
        .map((d) => ({
          ...d,
          classrooms: d.classrooms.filter(
            (c) =>
              c.classroom_name.toLowerCase().includes(q) ||
              c.entries.some((e) => e.teacher_name.toLowerCase().includes(q))
          ),
        }))
        .filter((d) => d.classrooms.length > 0)
    }
    if (statusFilter !== "all") {
      result = result
        .map((d) => ({
          ...d,
          classrooms: d.classrooms
            .map((c) => ({
              ...c,
              entries: c.entries.filter((e) => e.status === statusFilter),
            }))
            .filter((c) => c.entries.length > 0),
        }))
        .filter((d) => d.classrooms.length > 0)
    }
    const collator = new Intl.Collator("id", { numeric: true })
    return result.map((d) => ({
      ...d,
      classrooms: [...d.classrooms].sort((a, b) =>
        collator.compare(a.classroom_name, b.classroom_name)
      ),
    }))
  }, [data, search, statusFilter])

  const flatEntries = useMemo(() => {
    return filtered.flatMap((dg) =>
      dg.classrooms.flatMap((c) =>
        c.entries.map((e) => ({
          ...e,
          date: dg.date,
          classroom_name: c.classroom_name,
        }))
      )
    )
  }, [filtered])

  const filteredEntryCount = flatEntries.length
  const totalPages = Math.max(1, Math.ceil(filteredEntryCount / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageRange = buildPageRange(safePage, totalPages)
  const paginatedEntries = useMemo(
    () => flatEntries.slice((safePage - 1) * pageSize, safePage * pageSize),
    [flatEntries, safePage, pageSize]
  )
  const paginationFrom =
    filteredEntryCount === 0 ? 0 : (safePage - 1) * pageSize + 1
  const paginationTo = Math.min(safePage * pageSize, filteredEntryCount)

  const paginatedGroups = useMemo(() => {
    const groups: {
      date: string
      entries: (TeacherEntry & { classroom_name: string })[]
    }[] = []
    for (const entry of paginatedEntries) {
      const key = String(entry.date).slice(0, 10)
      const last = groups[groups.length - 1]
      if (last && String(last.date).slice(0, 10) === key) {
        last.entries.push(entry)
      } else {
        groups.push({ date: entry.date, entries: [entry] })
      }
    }
    return groups
  }, [paginatedEntries])

  // ── Bulk selection & delete untuk tab Rekap ──
  const allRekapSelected =
    paginatedEntries.length > 0 &&
    paginatedEntries.every((e) => selectedRekapIds.has(e.attendance_id))

  function toggleSelectRekapAll() {
    setSelectedRekapIds((prev) => {
      const allIn = paginatedEntries.every((e) => prev.has(e.attendance_id))
      if (allIn) {
        const next = new Set(prev)
        for (const e of paginatedEntries) next.delete(e.attendance_id)
        return next
      }
      const next = new Set(prev)
      for (const e of paginatedEntries) next.add(e.attendance_id)
      return next
    })
  }

  function toggleSelectRekap(id: number) {
    setSelectedRekapIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleBulkDeleteRekap() {
    if (selectedRekapIds.size === 0) return
    setRekapBulkDeleting(true)
    try {
      const res = await fetch("/api/teacher-attendance", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedRekapIds) }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || "Gagal menghapus")
      toast.success(`${d.deleted ?? selectedRekapIds.size} rekap dihapus`)
      setSelectedRekapIds(new Set())
      qc.invalidateQueries({ queryKey: ["guru-rekap"] })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus")
    } finally {
      setRekapBulkDeleting(false)
      setRekapBulkConfirm(false)
    }
  }

  function handleRekapSearchChange(value: string) {
    setSearch(value)
    setPage(1)
  }

  function handleRekapStatusFilter(next: StatusKey | "all") {
    setStatusFilter(next)
    setPage(1)
  }

  function handlePageSizeChange(value: string | null) {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setPage(1)
  }

  function handleRekapPreset(p: "today" | "week" | "month") {
    setPage(1)
    setPreset(p)
  }

  function handleRekapDateChange(kind: "start" | "end", value: string) {
    setPage(1)
    if (kind === "start") setStartDate(value)
    else setEndDate(value)
  }

  // ── Derived: teacher stats ──
  const teacherStats = useMemo((): TeacherStat[] => {
    if (!data) return []
    const map = new Map<string, TeacherStat>()
    for (const dg of data.dates) {
      for (const c of dg.classrooms) {
        for (const e of c.entries) {
          let ts = map.get(e.teacher_id)
          if (!ts) {
            ts = {
              teacher_id: e.teacher_id,
              teacher_name: e.teacher_name,
              hadir: 0,
              tugas: 0,
              tidak_hadir: 0,
              total: 0,
              rate: 0,
              rateWithTugas: 0,
            }
            map.set(e.teacher_id, ts)
          }
          const s = e.status.toLowerCase() as StatusKey
          if (s === "hadir") ts.hadir++
          else if (s === "tugas") ts.tugas++
          else ts.tidak_hadir++
          ts.total++
        }
      }
    }
    const arr = Array.from(map.values())
    for (const ts of arr) {
      ts.rate = ts.total > 0 ? Math.round((ts.hadir / ts.total) * 100) : 0
      ts.rateWithTugas =
        ts.total > 0 ? Math.round(((ts.hadir + ts.tugas) / ts.total) * 100) : 0
    }
    arr.sort((a, b) => a.teacher_name.localeCompare(b.teacher_name, "id"))
    return arr
  }, [data])

  // Mode hitung kehadiran: hadir saja (bawaan) atau hadir+tugas
  const guruActiveRate =
    guruRateMode === "hadir+tugas" ? "rateWithTugas" : "rate"
  const guruRate = (ts: TeacherStat) => ts[guruActiveRate]

  const filteredTeachers = useMemo(() => {
    const q = search.toLowerCase().trim()
    let list = teacherStats
    if (q) {
      list = list.filter((t) => t.teacher_name.toLowerCase().includes(q))
    }
    if (guruPerfFilter === "baik") list = list.filter((t) => guruRate(t) >= 90)
    else if (guruPerfFilter === "cukup")
      list = list.filter((t) => guruRate(t) >= 70 && guruRate(t) < 90)
    else if (guruPerfFilter === "perlu") list = list.filter((t) => guruRate(t) < 70)

    const sorted = [...list]
    if (guruSort === "rate-asc") {
      sorted.sort((a, b) => guruRate(a) - guruRate(b) || b.tidak_hadir - a.tidak_hadir)
    } else if (guruSort === "rate-desc") {
      sorted.sort((a, b) => guruRate(b) - guruRate(a) || a.tidak_hadir - b.tidak_hadir)
    } else if (guruSort === "absen") {
      sorted.sort(
        (a, b) =>
          b.tidak_hadir - a.tidak_hadir ||
          guruRate(a) - guruRate(b) ||
          a.teacher_name.localeCompare(b.teacher_name, "id")
      )
    } else {
      sorted.sort((a, b) => a.teacher_name.localeCompare(b.teacher_name, "id"))
    }
    return sorted
  }, [teacherStats, search, guruSort, guruPerfFilter, guruRateMode])

  const guruTotalPages = Math.max(
    1,
    Math.ceil(filteredTeachers.length / guruPageSize)
  )
  const guruSafePage = Math.min(guruPage, guruTotalPages)
  const guruPageRange = buildPageRange(guruSafePage, guruTotalPages)
  const paginatedTeachers = useMemo(
    () =>
      filteredTeachers.slice(
        (guruSafePage - 1) * guruPageSize,
        guruSafePage * guruPageSize
      ),
    [filteredTeachers, guruSafePage, guruPageSize]
  )
  const guruPaginationFrom =
    filteredTeachers.length === 0 ? 0 : (guruSafePage - 1) * guruPageSize + 1
  const guruPaginationTo = Math.min(
    guruSafePage * guruPageSize,
    filteredTeachers.length
  )

  function handleGuruSearchChange(value: string) {
    setSearch(value)
    setGuruPage(1)
  }

  function handleGuruSortChange(
    value: "rate-asc" | "rate-desc" | "name" | "absen"
  ) {
    setGuruSort(value)
    setGuruPage(1)
  }

  function handleGuruPerfFilter(next: "all" | "baik" | "cukup" | "perlu") {
    setGuruPerfFilter(next)
    setGuruPage(1)
  }

  function handleGuruPageSizeChange(value: string | null) {
    if (!value) return
    setGuruPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setGuruPage(1)
  }

  function handleGuruPreset(p: "today" | "week" | "month") {
    setGuruPage(1)
    setPreset(p)
  }

  function handleGuruDateChange(kind: "start" | "end", value: string) {
    setGuruPage(1)
    if (kind === "start") setStartDate(value)
    else setEndDate(value)
  }

  const guruEvalSummary = useMemo(() => {
    const total = teacherStats.length
    if (total === 0) {
      return {
        total: 0,
        avgRate: 0,
        baik: 0,
        cukup: 0,
        perlu: 0,
        totalAbsen: 0,
        top: null as TeacherStat | null,
        bottom: null as TeacherStat | null,
      }
    }
    const baik = teacherStats.filter((t) => guruRate(t) >= 90).length
    const cukup = teacherStats.filter((t) => guruRate(t) >= 70 && guruRate(t) < 90).length
    const perlu = teacherStats.filter((t) => guruRate(t) < 70).length
    const avgRate = Math.round(
      teacherStats.reduce((s, t) => s + guruRate(t), 0) / total
    )
    const totalAbsen = teacherStats.reduce((s, t) => s + t.tidak_hadir, 0)
    const byRate = [...teacherStats].sort(
      (a, b) =>
        guruRate(b) - guruRate(a) || b.hadir - a.hadir || a.tidak_hadir - b.tidak_hadir
    )
    return {
      total,
      avgRate,
      baik,
      cukup,
      perlu,
      totalAbsen,
      top: byRate[0] ?? null,
      bottom: byRate[byRate.length - 1] ?? null,
    }
  }, [teacherStats, guruRateMode])

  const teacherDetailEntries = useMemo(() => {
    if (!teacherDetail || !data) return []
    const out: (TeacherEntry & { date: string; classroom_name: string })[] = []
    for (const dg of data.dates) {
      for (const c of dg.classrooms) {
        for (const e of c.entries) {
          if (
            e.teacher_id === teacherDetail.teacher.teacher_id &&
            e.status.toLowerCase() === teacherDetail.status
          ) {
            out.push({ ...e, date: dg.date, classroom_name: c.classroom_name })
          }
        }
      }
    }
    out.sort((a, b) => String(a.date).localeCompare(String(b.date)))
    return out
  }, [teacherDetail, data])

  const teacherCount = teacherStats.length
  const dayCount = data?.dates.length ?? 0
  const classroomLabel =
    selectedClassroom === "all"
      ? "Semua kelas"
      : classrooms.find((c) => String(c.id) === selectedClassroom)?.name ||
        "Kelas"

  // ── Derived: heatmap (aggregate multi-class per day) ──
  const heatmapData = useMemo(() => {
    if (!data)
      return {
        dates: [] as string[],
        teachers: new Map<string, Map<string, StatusCounts>>(),
        names: new Map<string, string>(),
      }

    const dateSet = new Set<string>()
    const teacherMap = new Map<string, Map<string, StatusCounts>>()
    const nameMap = new Map<string, string>()

    for (const dg of data.dates) {
      const dateKey = String(dg.date).slice(0, 10)
      dateSet.add(dateKey)
      for (const c of dg.classrooms) {
        for (const e of c.entries) {
          if (!teacherMap.has(e.teacher_id)) {
            teacherMap.set(e.teacher_id, new Map())
          }
          const dayMap = teacherMap.get(e.teacher_id)!
          if (!dayMap.has(dateKey)) dayMap.set(dateKey, emptyCounts())
          bumpCount(dayMap.get(dateKey)!, e.status)
          nameMap.set(e.teacher_id, e.teacher_name)
        }
      }
    }

    return {
      dates: Array.from(dateSet).sort(),
      teachers: teacherMap,
      names: nameMap,
    }
  }, [data])

  // ── Derived: schedules ──
  const schedules = useMemo(() => {
    if (!sData) return []
    if (sData.all && sData.classrooms) {
      return Object.entries(sData.classrooms)
        .map(([cid, c]) => ({
          id: Number(cid),
          name: c.classroom_name,
          entries: c.schedule[scheduleDay] || [],
        }))
        .filter((c) => c.entries.length > 0)
        .sort((a, b) =>
          a.name.localeCompare(b.name, "id", {
            numeric: true,
            sensitivity: "base",
          })
        )
    }
    if (sData.schedule) {
      const id = Number(selectedClassroom)
      return [
        {
          id,
          name: classrooms.find((c) => c.id === id)?.name || "",
          entries: sData.schedule[scheduleDay] || [],
        },
      ]
    }
    return []
  }, [sData, scheduleDay, selectedClassroom, classrooms])

  const scheduleTeacherCount = useMemo(
    () => schedules.reduce((s, c) => s + c.entries.length, 0),
    [schedules]
  )

  const scheduleSummary = useMemo(() => {
    if (!sData || !sData.all || !sData.classrooms) {
      return {
        totalClassrooms: classrooms.length,
        filledClassrooms: [] as ClassroomOption[],
        emptyClassrooms: [] as ClassroomOption[],
      }
    }

    const filled: ClassroomOption[] = []
    const empty: ClassroomOption[] = []

    const sorted = [...classrooms].sort((a, b) =>
      a.name.localeCompare(b.name, "id", { numeric: true, sensitivity: "base" })
    )

    for (const c of sorted) {
      const entries = sData.classrooms[c.id]?.schedule[scheduleDay] || []
      if (entries.length > 0) {
        filled.push(c)
      } else {
        empty.push(c)
      }
    }

    return {
      totalClassrooms: classrooms.length,
      filledClassrooms: filled,
      emptyClassrooms: empty,
    }
  }, [sData, scheduleDay, classrooms])

  // ── Derived: pending absen summary ──
  const pendingSummary = useMemo(() => {
    if (!pendingData) {
      return {
        totalScheduled: 0,
        totalAttended: 0,
        totalPending: 0,
        completionRate: 0,
        pendingClassrooms: [] as PendingClassroom[],
        completedClassrooms: 0,
      }
    }
    const totalScheduled = pendingData.classrooms.reduce(
      (s, c) => s + c.total_scheduled,
      0
    )
    const totalAttended = pendingData.classrooms.reduce(
      (s, c) => s + c.total_attended,
      0
    )
    const totalPending = totalScheduled - totalAttended
    const completionRate =
      totalScheduled > 0
        ? Math.round((totalAttended / totalScheduled) * 100)
        : 0
    const pendingClassrooms = pendingData.classrooms.filter(
      (c) => c.pending.length > 0
    )
    const completedClassrooms = pendingData.classrooms.filter(
      (c) => c.pending.length === 0
    ).length
    return {
      totalScheduled,
      totalAttended,
      totalPending,
      completionRate,
      pendingClassrooms,
      completedClassrooms,
    }
  }, [pendingData])

  // ── Actions ──
  function setPreset(p: "today" | "week" | "month") {
    if (p === "today") {
      setStartDate(today)
      setEndDate(today)
    } else if (p === "week") {
      const d = new Date(today + "T00:00:00+07:00")
      d.setDate(d.getDate() - 6)
      setStartDate(toJakartaDateString(d))
      setEndDate(today)
    } else {
      setStartDate(firstOfMonth)
      setEndDate(today)
    }
  }

  const activePreset = useMemo(() => {
    if (startDate === today && endDate === today) return "today"
    const weekStart = (() => {
      const d = new Date(today + "T00:00:00+07:00")
      d.setDate(d.getDate() - 6)
      return toJakartaDateString(d)
    })()
    if (startDate === weekStart && endDate === today) return "week"
    if (startDate === firstOfMonth && endDate === today) return "month"
    return null
  }, [startDate, endDate, today, firstOfMonth])

  async function handleExport() {
    if (!data) return
    let step = "mulai"
    try {
      step = "import exceljs"
      const { default: ExcelJS } = await import("exceljs")
      const wb = new ExcelJS.Workbook()
      wb.creator = "RekapIn"
      wb.created = new Date()

      const ws = wb.addWorksheet("Rekap Guru", {
        views: [{ state: "frozen", ySplit: 1 }],
      })

      ws.columns = [
        { header: "Nama", key: "nama", width: 30 },
        { header: guruRateMode === "hadir+tugas" ? "Hadir+Tugas" : "Hadir", key: "rate", width: 14 },
        { header: "Hadir", key: "hadir", width: 10 },
        { header: "Tugas", key: "tugas", width: 10 },
        { header: "Absen", key: "absen", width: 10 },
        { header: "Hadir+Tugas", key: "rateWithTugas", width: 14 },
      ]

      const headerRow = ws.getRow(1)
      headerRow.height = 20
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E3A8A" },
      }
      headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 }
      headerRow.alignment = { vertical: "middle", horizontal: "center" }

      step = "isi data"
      // teacherStats = sumber tab "per guru": rate = hadir/total*100
      // urut persentase kecil -> besar (yang perlu perhatian di atas)
      const sorted = [...teacherStats].sort((a, b) => guruRate(a) - guruRate(b))
      for (const ts of sorted) {
        ws.addRow({
          nama: ts.teacher_name,
          rate: ts.total > 0 ? `${guruRate(ts)}%` : "—",
          hadir: ts.hadir,
          tugas: ts.tugas,
          absen: ts.tidak_hadir,
          rateWithTugas: ts.total > 0 ? `${ts.rateWithTugas}%` : "—",
        })
      }

      const thin = {
        top: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
        left: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
        bottom: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
        right: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
      }
      // border tabel penuh (header + semua baris data), tanpa fill per baris
      ws.eachRow((row, rowNum) => {
        row.eachCell((cell) => {
          cell.border = thin
          cell.alignment = { vertical: "middle" }
          cell.font = rowNum === 1 ? cell.font : { ...cell.font, size: 10 }
        })
      })
      // angka rata tengah kecuali nama
      for (let r = 2; r <= ws.rowCount; r++) {
        for (const col of ["B", "C", "D", "E", "F"]) {
          ws.getCell(`${col}${r}`).alignment = {
            vertical: "middle",
            horizontal: "center",
          }
        }
      }

      step = "generate buffer"
      const buf = await wb.xlsx.writeBuffer()

      step = "download file"
      const blob = new Blob([buf], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `Rekap_Guru_${startDate}_${endDate}.xlsx`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)

      toast.success("Export berhasil")
    } catch (err) {
      console.error("Export rekap guru gagal:", err)
      toast.error(
        `Gagal export [${step}]: ` +
          (err instanceof Error ? err.message : "unknown"),
      )
    }
  }

  async function handleSendReminder() {
    setSendingReminder(true)
    try {
      const res = await fetch("/api/teacher-attendance/remind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: today }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || "Gagal mengirim")
      toast.success(d.message || "Pengingat terkirim")
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengirim pengingat"
      )
    } finally {
      setSendingReminder(false)
    }
  }

  async function handleSendPendingWa() {
    setSendingPendingWa(true)
    try {
      const res = await fetch("/api/guru-rekap/pending/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: pendingDate }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || "Gagal mengirim pesan")
      toast.success(d.message || "Pesan terkirim")
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengirim pesan WA"
      )
    } finally {
      setSendingPendingWa(false)
    }
  }

  function openAdminFill(cls: PendingClassroom) {
    setAdminFillClass(cls)
    setAdminFillStatuses({})
    setAdminFillError(null)
  }

  async function handleAdminFillSubmit() {
    if (!adminFillClass) return
    const entries = adminFillClass.pending
      .filter((t) => adminFillStatuses[t.teacher_id])
      .map((t) => ({
        teacher_id: t.teacher_id,
        status: adminFillStatuses[t.teacher_id],
        subject: t.subject,
      }))
    if (entries.length === 0) {
      setAdminFillError("Pilih status untuk minimal 1 guru")
      return
    }
    setAdminFilling(true)
    setAdminFillError(null)
    try {
      const res = await fetch("/api/teacher-attendance/admin-fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroom_id: adminFillClass.classroom_id,
          date: pendingDate,
          filled_by_student_id: 0, // admin fill, tidak pakai sekretaris
          entries,
        }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || "Gagal input rekap")
      toast.success(
        `${d.count} rekap guru ${adminFillClass.classroom_name} (${pendingDate}) tersimpan`
      )
      setAdminFillClass(null)
      qc.invalidateQueries({ queryKey: ["guru-rekap-pending", pendingDate] })
      qc.invalidateQueries({ queryKey: ["guru-rekap"] })
    } catch (err) {
      setAdminFillError(
        err instanceof Error ? err.message : "Gagal input rekap"
      )
    } finally {
      setAdminFilling(false)
    }
  }

  async function handleSendSecretaryWa(cls: PendingClassroom) {
    setSendingSecretaryWa(cls.classroom_id)
    try {
      const res = await fetch("/api/guru-rekap/pending/send-secretary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: pendingDate,
          classroom_id: cls.classroom_id,
        }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || "Gagal mengirim pesan")
      toast.success(d.message)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengirim pesan WA"
      )
    } finally {
      setSendingSecretaryWa(null)
      setSecretaryConfirm(null)
    }
  }

  async function openBulkConfirm() {
    setBulkConfirmOpen(true)
    setBulkSummary(null)
    setBulkLoading(true)
    try {
      const res = await fetch(
        `/api/guru-rekap/pending/send-secretary-all/preview?date=${pendingDate}`
      )
      const data = await res.json()
      if (res.ok) setBulkSummary(data)
    } catch {
      // Biarkan null
    } finally {
      setBulkLoading(false)
    }
  }

  async function handleSendBulk() {
    setBulkSending(true)
    try {
      const res = await fetch("/api/guru-rekap/pending/send-secretary-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: pendingDate }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || "Gagal mengirim pesan")
      toast.success(d.message)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengirim pesan WA"
      )
    } finally {
      setBulkSending(false)
      setBulkConfirmOpen(false)
    }
  }

  const datePresets = (
    <div className="flex flex-wrap items-center gap-1.5">
      {(
        [
          { key: "today", label: "Hari Ini" },
          { key: "week", label: "7 Hari" },
          { key: "month", label: "Bulan Ini" },
        ] as const
      ).map((p) => (
        <Button
          key={p.key}
          size="sm"
          variant={activePreset === p.key ? "default" : "outline"}
          className="h-8 rounded-sm text-xs font-medium"
          onClick={() => setPreset(p.key)}
        >
          {p.label}
        </Button>
      ))}
    </div>
  )

  // ── Render ──
  return (
    <DashboardShell>
      <TooltipProvider>
        <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 md:px-6 lg:px-8">
          {/* ── Header card ── */}
          <div className="flex flex-col gap-3 rounded-lg border bg-card px-4 py-3.5 shadow-sm ring-1 ring-border/40 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                <GraduationCapIcon className="size-5 text-primary" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold tracking-tight md:text-2xl">
                    Rekap Kehadiran Guru
                  </h1>
                  <span className="rounded-sm border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {classroomLabel}
                  </span>
                </div>
                {activeTab !== "jadwal" && (
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarCheckIcon className="size-3.5" />
                      {formatDateShort(startDate)} – {formatDateShort(endDate)}
                    </span>
                    {!isLoading && grandTotal > 0 && (
                      <>
                        <span className="inline-flex items-center gap-1">
                          <UsersIcon className="size-3.5" />
                          {formatNumber(teacherCount)} guru
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <HistoryIcon className="size-3.5" />
                          {formatNumber(grandTotal)} rekam ·{" "}
                          {formatNumber(dayCount)} hari
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
            {(activeTab === "rekap" || activeTab === "guru") && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={handleExport}
                  disabled={!data || isLoading}
                >
                  <DownloadIcon className="size-3.5" />
                  Export
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={handleSendReminder}
                  disabled={sendingReminder}
                >
                  {sendingReminder ? (
                    <Loader2Icon className="size-3.5 animate-spin" />
                  ) : (
                    <SendIcon className="size-3.5" />
                  )}
                  Ingatkan
                </Button>
              </div>
            )}
          </div>

          {/* ── Toolbar: classroom + tabs ── */}
          <div className="flex flex-col gap-3 rounded-lg border bg-card px-3 py-2 shadow-sm ring-1 ring-border/40 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <SchoolIcon className="size-4 shrink-0 text-muted-foreground" />
              <div className="w-full min-w-[11rem] sm:w-44">
                <Select
                  value={selectedClassroom}
                  onValueChange={setSelectedClassroom}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Semua kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua kelas</SelectItem>
                    {classrooms.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="h-8 w-full gap-0.5 sm:w-fit">
                {TAB_ITEMS.map((tab) => {
                  const Icon = tab.icon
                  return (
                    <TabsTrigger
                      key={tab.value}
                      value={tab.value}
                      className="gap-1.5 px-2.5 text-xs"
                    >
                      <Icon className="size-3.5" />
                      <span className="hidden sm:inline">{tab.label}</span>
                    </TabsTrigger>
                  )
                })}
              </TabsList>
            </Tabs>
          </div>

          {/* ═══ JADWAL TAB ═══ */}
          {activeTab === "jadwal" && (
            <section className="flex flex-col gap-4">
              {/* Progress ringkasan */}
              {!sLoading &&
                sData &&
                sData.all &&
                selectedClassroom === "all" && (
                  <div className="rounded-sm border bg-card px-3 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex size-6 items-center justify-center rounded-sm bg-emerald-500/15 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {scheduleSummary.filledClassrooms.length}/
                          {scheduleSummary.totalClassrooms}
                        </span>
                        <span className="font-medium text-foreground">
                          Kelengkapan Jadwal {DAYS[scheduleDay]}
                        </span>
                        <span className="rounded-sm bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {scheduleSummary.totalClassrooms > 0
                            ? Math.round(
                                (scheduleSummary.filledClassrooms.length /
                                  scheduleSummary.totalClassrooms) *
                                  100
                              )
                            : 0}
                          %
                        </span>
                      </div>
                      <span
                        className={cn(
                          "font-medium",
                          scheduleSummary.emptyClassrooms.length > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        )}
                      >
                        {scheduleSummary.emptyClassrooms.length > 0
                          ? `${scheduleSummary.emptyClassrooms.length} kelas belum isi`
                          : "Semua kelas terisi"}
                      </span>
                    </div>
                    {scheduleSummary.emptyClassrooms.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1 border-t pt-2 text-[11px]">
                        <span className="font-medium text-muted-foreground">
                          Belum isi:
                        </span>
                        {scheduleSummary.emptyClassrooms.map((c) => (
                          <span
                            key={c.id}
                            className="rounded-sm bg-amber-500/10 px-1.5 py-0.5 font-medium text-amber-700 dark:text-amber-300"
                          >
                            {c.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Jadwal Mengajar</h2>
                  {scheduleTeacherCount > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {formatNumber(scheduleTeacherCount)} entri
                    </span>
                  )}
                </div>
                <div className="mb-3 flex gap-1">
                  {[1, 2, 3, 4, 5].map((day) => (
                    <Button
                      key={day}
                      variant={scheduleDay === day ? "default" : "outline"}
                      size="sm"
                      className="h-7 flex-1 text-[11px] font-medium sm:flex-none sm:px-3"
                      onClick={() => setScheduleDay(day)}
                    >
                      {DAYS[day]}
                    </Button>
                  ))}
                </div>
                {sLoading ? (
                  <LoadingBlocks count={3} height="h-12" />
                ) : schedules.length === 0 ? (
                  <EmptyState
                    icon={CalendarDaysIcon}
                    title="Belum ada jadwal"
                    description={`Jadwal guru belum diatur untuk hari ${DAYS[scheduleDay]}${selectedClassroom !== "all" ? ` di kelas ${classroomLabel}` : ""}.`}
                  />
                ) : (
                  <div className="divide-y rounded-sm border">
                    {schedules.map((cls) => (
                      <div
                        key={cls.id}
                        className="px-3 py-2.5 hover:bg-muted/30"
                      >
                        <div className="mb-2 flex items-center gap-2">
                          <span className="text-sm font-semibold">
                            {cls.name}
                          </span>
                          <span className="rounded-sm bg-muted px-1.5 py-0 text-[10px] font-medium text-muted-foreground">
                            {cls.entries.length} guru
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {cls.entries.map((e) => (
                            <div
                              key={e.id}
                              className="group flex items-center gap-1.5 rounded-sm border bg-muted/20 px-2 py-1 text-xs"
                            >
                              <span className="font-medium">
                                {e.teacher_name}
                              </span>
                              <span className="text-muted-foreground">
                                {e.subject ? `(${e.subject})` : "(—)"}
                              </span>
                              <button
                                onClick={() => handleDeleteSchedule(e.id)}
                                className="ml-0.5 rounded-sm p-0.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive"
                                title={`Hapus jadwal ${e.teacher_name}`}
                              >
                                <Trash2Icon className="size-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ═══ BELUM ABSEN TAB ═══ */}
          {activeTab === "belum" && (
            <section className="flex flex-col gap-4">

              {/* Date picker + summary */}
              <div className="flex flex-col gap-3 rounded-sm border bg-card px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <CalendarDaysIcon className="size-4 shrink-0 text-muted-foreground" />
                  <button
                    type="button"
                    onClick={() =>
                      setPendingDate(shiftDateString(pendingDate, -1))
                    }
                    className="flex size-7 shrink-0 items-center justify-center rounded-sm border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    aria-label="Tanggal sebelumnya"
                    title="Tanggal sebelumnya"
                  >
                    <ChevronLeftIcon className="size-3.5" />
                  </button>
                  <div className="flex h-8 items-center gap-1.5 rounded-sm border border-border bg-background px-2">
                    <input
                      type="date"
                      value={pendingDate}
                      max={today}
                      onChange={(e) => setPendingDate(e.target.value)}
                      className="h-full w-[8.5rem] bg-transparent text-xs font-medium outline-none"
                      aria-label="Tanggal absen"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = shiftDateString(pendingDate, 1)
                      if (next <= today) setPendingDate(next)
                    }}
                    disabled={shiftDateString(pendingDate, 1) > today}
                    className="flex size-7 shrink-0 items-center justify-center rounded-sm border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-background"
                    aria-label="Tanggal berikutnya"
                    title="Tanggal berikutnya"
                  >
                    <ChevronRightIcon className="size-3.5" />
                  </button>
                  {pendingData && (
                    <span className="rounded-sm bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {pendingData.day_name}
                    </span>
                  )}
                </div>
                {!pendingLoading &&
                  pendingData &&
                  pendingSummary.totalScheduled > 0 && (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-medium text-foreground">
                        {pendingSummary.completionRate}%
                      </span>
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-attendance-present transition-all"
                          style={{ width: `${pendingSummary.completionRate}%` }}
                        />
                      </div>
                      <span className="text-muted-foreground">
                        {formatNumber(pendingSummary.totalAttended)}/
                        {formatNumber(pendingSummary.totalScheduled)} guru
                      </span>
                    </div>
                  )}
                {!pendingLoading &&
                  pendingData &&
                  pendingSummary.totalPending > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 text-xs"
                        onClick={handleSendPendingWa}
                        disabled={sendingPendingWa}
                      >
                        {sendingPendingWa ? (
                          <Loader2Icon className="size-3.5 animate-spin" />
                        ) : (
                          <SendIcon className="size-3.5" />
                        )}
                        Kirim ke grup
                      </Button>
                      <Button
                        size="sm"
                        className="h-8 gap-1.5 text-xs"
                        onClick={openBulkConfirm}
                        disabled={bulkSending}
                      >
                        {bulkSending ? (
                          <Loader2Icon className="size-3.5 animate-spin" />
                        ) : (
                          <UsersIcon className="size-3.5" />
                        )}
                        Kirim ke sekretaris (semua)
                      </Button>
                    </div>
                  )}
              </div>

              {pendingLoading ? (
                <LoadingBlocks count={4} height="h-16" />
              ) : !pendingData || pendingData.classrooms.length === 0 ? (
                <EmptyState
                  icon={ClipboardCheckIcon}
                  title="Tidak ada jadwal mengajar"
                  description={`Tidak ada jadwal guru untuk tanggal ${formatDate(pendingDate)}. Pastikan jadwal mengajar sudah diatur di tab Jadwal.`}
                />
              ) : pendingSummary.totalPending === 0 ? (
                <EmptyState
                  icon={CheckCircle2Icon}
                  title="Semua kelas sudah lengkap"
                  description={`Semua guru sudah diabsen pada ${formatDate(pendingDate)}. Tidak ada yang tertinggal.`}
                />
              ) : (
                <>
                  {/* KPI cards */}
                  <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    <div className="rounded-sm border bg-card px-3 py-3">
                      <div className="flex items-start justify-between">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Total Guru
                          </p>
                          <p className="mt-0.5 text-xl leading-tight sm:text-2xl font-semibold tabular-nums">
                            {formatNumber(pendingSummary.totalScheduled)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {formatNumber(pendingData.classrooms.length)} kelas
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center justify-center rounded-sm bg-primary/10 p-2">
                          <UsersIcon className="size-4 text-primary" />
                        </div>
                      </div>
                    </div>
                    <div className="rounded-sm border bg-card px-3 py-3">
                      <div className="flex items-start justify-between">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Sudah Absen
                          </p>
                          <p className="mt-0.5 text-xl leading-tight sm:text-2xl font-semibold text-attendance-present tabular-nums">
                            {formatNumber(pendingSummary.totalAttended)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {pendingSummary.completionRate}% selesai
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center justify-center rounded-sm bg-attendance-present/10 p-2">
                          <CheckCircle2Icon className="size-4 text-attendance-present" />
                        </div>
                      </div>
                    </div>
                    <div className="rounded-sm border bg-card px-3 py-3">
                      <div className="flex items-start justify-between">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Belum Absen
                          </p>
                          <p className="mt-0.5 text-xl leading-tight sm:text-2xl font-semibold text-destructive tabular-nums">
                            {formatNumber(pendingSummary.totalPending)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {pendingSummary.pendingClassrooms.length} kelas
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center justify-center rounded-sm bg-destructive/10 p-2">
                          <XCircleIcon className="size-4 text-destructive" />
                        </div>
                      </div>
                    </div>
                    <div className="rounded-sm border bg-card px-3 py-3">
                      <div className="flex items-start justify-between">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Kelas Lengkap
                          </p>
                          <p className="mt-0.5 text-xl leading-tight sm:text-2xl font-semibold tabular-nums">
                            {formatNumber(pendingSummary.completedClassrooms)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            dari {formatNumber(pendingData.classrooms.length)}{" "}
                            kelas
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center justify-center rounded-sm bg-primary/10 p-2">
                          <SchoolIcon className="size-4 text-primary" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Detail per kelas */}
                  <div>
                    <div className="mb-3">
                      <h2 className="text-sm font-semibold">
                        Kelas Belum Absen
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {pendingSummary.pendingClassrooms.length} kelas ·{" "}
                        {formatNumber(pendingSummary.totalPending)} guru belum
                        diabsen
                      </p>
                    </div>
                    <div className="space-y-2">
                      {pendingSummary.pendingClassrooms.map((cls) => (
                        <div
                          key={cls.classroom_id}
                          className="rounded-sm border bg-card px-3 py-2.5"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold">
                                {cls.classroom_name}
                              </span>
                              <span className="rounded-sm bg-muted px-1.5 py-0 text-[10px] font-medium text-muted-foreground">
                                {cls.pending.length} belum ·{" "}
                                {cls.total_attended} sudah
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={cn(
                                  "text-[11px] font-medium tabular-nums",
                                  cls.total_attended === 0
                                    ? "text-destructive"
                                    : "text-muted-foreground"
                                )}
                              >
                                {cls.total_scheduled > 0
                                  ? Math.round(
                                      (cls.total_attended /
                                        cls.total_scheduled) *
                                        100
                                    )
                                  : 0}
                                %
                              </span>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 gap-1.5 text-[11px]"
                                onClick={() => openSecretaryConfirm(cls)}
                                disabled={sendingSecretaryWa !== null}
                              >
                                {sendingSecretaryWa === cls.classroom_id ? (
                                  <Loader2Icon className="size-3 animate-spin" />
                                ) : (
                                  <SendIcon className="size-3" />
                                )}
                                Kirim ke sekretaris
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 gap-1.5 text-[11px] border-primary/40 text-primary hover:bg-primary/10"
                                onClick={() => openAdminFill(cls)}
                                title="Isi rekap atas nama sekretaris (admin)"
                              >
                                <PenLineIcon className="size-3" />
                                Isi sebagai admin
                              </Button>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {cls.pending.map((t) => (
                              <div
                                key={t.teacher_id}
                                className="flex items-center gap-1.5 rounded-sm border bg-destructive/5 px-2 py-1 text-xs"
                              >
                                <span className="font-medium">
                                  {t.teacher_name}
                                </span>
                                <span className="text-muted-foreground">
                                  {t.subject ? `(${t.subject})` : "(—)"}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          {/* ═══ REKAP TAB ═══ */}
          {activeTab === "rekap" && (
            <section className="flex flex-col gap-4">
              <Card size="sm" className="rounded-lg border bg-card shadow-sm ring-1 ring-border/40">
                <CardHeader className="border-b border-border/50">
                  <CardTitle>Filter Rekap</CardTitle>
                  <CardDescription>
                    Atur rentang tanggal, pencarian, dan status kehadiran.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 pt-1 lg:flex-row lg:items-end lg:justify-between">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Periode
                      </span>
                      <Select
                        value={activePreset ?? "custom"}
                        onValueChange={(v) => {
                          if (v === "today" || v === "week" || v === "month") {
                            handleRekapPreset(v)
                          }
                        }}
                      >
                        <SelectTrigger className="h-8 w-[140px] bg-background text-xs">
                          <SelectValue placeholder="Pilih periode" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="today">Hari Ini</SelectItem>
                          <SelectItem value="week">7 Hari</SelectItem>
                          <SelectItem value="month">Bulan Ini</SelectItem>
                          <SelectItem value="custom" disabled>
                            Kustom
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <DateRangeInputs
                      startDate={startDate}
                      endDate={endDate}
                      today={today}
                      onStartChange={(v) => handleRekapDateChange("start", v)}
                      onEndChange={(v) => handleRekapDateChange("end", v)}
                    />
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Cari
                      </span>
                      <div className="relative">
                        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          placeholder="Cari guru atau kelas..."
                          value={search}
                          onChange={(e) =>
                            handleRekapSearchChange(e.target.value)
                          }
                          className="h-8 w-full bg-background pl-8 text-xs sm:w-52"
                        />
                      </div>
                    </div>
                    <Button
                      variant={showComparison ? "default" : "outline"}
                      size="sm"
                      className="h-8 gap-1 bg-background text-xs"
                      onClick={() => setShowComparison(!showComparison)}
                    >
                      <GitCompareArrowsIcon className="size-3.5" />
                      Bandingkan
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* KPI cards = status filter */}
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <button
                  type="button"
                  onClick={() => handleRekapStatusFilter("all")}
                  className={cn(
                    "rounded-sm border bg-card px-3 py-3 text-left transition-colors",
                    statusFilter === "all"
                      ? "border-primary/40 bg-primary/5 ring-1 ring-primary/20"
                      : "hover:bg-muted/30"
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Tingkat Kehadiran
                      </p>
                      {isLoading ? (
                        <Skeleton className="mt-1 h-7 w-14" />
                      ) : (
                        <div className="mt-0.5 flex items-baseline gap-1.5">
                          <span
                            className={cn(
                              "text-xl leading-tight sm:text-2xl font-semibold tabular-nums",
                              rateTone(attendanceRate)
                            )}
                          >
                            {attendanceRate}%
                          </span>
                          {showComparison && rateDiff !== 0 && (
                            <span
                              className={cn(
                                "inline-flex items-center gap-0.5 text-[11px] font-medium",
                                rateDiff > 0
                                  ? "text-attendance-present"
                                  : "text-destructive"
                              )}
                            >
                              {rateDiff > 0 ? (
                                <ArrowUpRightIcon className="size-3" />
                              ) : (
                                <ArrowDownRightIcon className="size-3" />
                              )}
                              {Math.abs(rateDiff)}pp
                            </span>
                          )}
                        </div>
                      )}
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {formatNumber(grandTotal)} rekam · semua
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center justify-center rounded-sm bg-attendance-present/10 p-2">
                      <CheckCircle2Icon className="size-4 text-attendance-present" />
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-attendance-present transition-all"
                      style={{ width: `${attendanceRate}%` }}
                    />
                  </div>
                </button>

                {(
                  Object.entries(STATUS) as [
                    StatusKey,
                    (typeof STATUS)[StatusKey],
                  ][]
                ).map(([key, cfg]) => {
                  const Icon = cfg.icon
                  const val = totals[key]
                  const prevVal = prevTotals[key]
                  const diff = showComparison ? val - prevVal : 0
                  const isImprovement =
                    key === "tidak_hadir" ? diff < 0 : diff > 0
                  const pct =
                    grandTotal > 0 ? Math.round((val / grandTotal) * 100) : 0
                  const active = statusFilter === key
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        handleRekapStatusFilter(active ? "all" : key)
                      }
                      className={cn(
                        "rounded-sm border bg-card px-3 py-3 text-left transition-colors",
                        active
                          ? cn("ring-1", cfg.ring, cfg.bg)
                          : "hover:bg-muted/30"
                      )}
                    >
                      <div className="flex items-start justify-between">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            {cfg.label}
                          </p>
                          {isLoading ? (
                            <Skeleton className="mt-1 h-7 w-12" />
                          ) : (
                            <div className="mt-0.5 flex items-baseline gap-1.5">
                              <span
                                className={cn(
                                  "text-xl leading-tight sm:text-2xl font-semibold tabular-nums",
                                  active && cfg.color
                                )}
                              >
                                {formatNumber(val)}
                              </span>
                              {showComparison && diff !== 0 && (
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-0.5 text-[11px] font-medium",
                                    isImprovement
                                      ? "text-attendance-present"
                                      : "text-destructive"
                                  )}
                                >
                                  {diff > 0 ? (
                                    <ArrowUpRightIcon className="size-3" />
                                  ) : (
                                    <ArrowDownRightIcon className="size-3" />
                                  )}
                                  {formatNumber(Math.abs(diff))}
                                </span>
                              )}
                            </div>
                          )}
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {pct}% · klik filter
                          </p>
                        </div>
                        <div
                          className={cn(
                            "flex shrink-0 items-center justify-center rounded-sm p-2",
                            cfg.bg
                          )}
                        >
                          <Icon className={cn("size-4", cfg.color)} />
                        </div>
                      </div>
                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            cfg.solid
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* Detail table */}
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold">Detail Rekap</h2>
                    <p className="text-xs text-muted-foreground">
                      {isLoading
                        ? "Memuat..."
                        : filteredEntryCount === 0
                          ? "Tidak ada data"
                          : `${formatNumber(filteredEntryCount)} entri · ${formatNumber(filtered.length)} hari`}
                    </p>
                  </div>
                  {selectedRekapIds.size > 0 ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 shrink-0 gap-1.5 border-destructive/40 text-xs text-destructive hover:bg-destructive/10"
                      onClick={() => setRekapBulkConfirm(true)}
                    >
                      <Trash2Icon className="size-3.5" />
                      Hapus Terpilih ({selectedRekapIds.size})
                    </Button>
                  ) : null}
                </div>

                {isLoading ? (
                  <LoadingBlocks count={5} height="h-10" />
                ) : !data || filteredEntryCount === 0 ? (
                  <EmptyState
                    icon={CalendarCheckIcon}
                    title="Belum ada data rekap"
                    description={
                      search || statusFilter !== "all"
                        ? "Tidak ada hasil yang cocok."
                        : "Belum ada rekap kehadiran pada rentang tanggal ini."
                    }
                  />
                ) : (
                  <>
                    <div className="overflow-x-auto rounded-lg border bg-card shadow-sm ring-1 ring-border/40">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="w-10 pl-3">
                              <Checkbox
                                checked={allRekapSelected}
                                onCheckedChange={toggleSelectRekapAll}
                                aria-label="Pilih semua"
                                disabled={paginatedEntries.length === 0}
                              />
                            </TableHead>
                            <TableHead className="w-[80px]">
                              Kelas
                            </TableHead>
                            <TableHead>Guru</TableHead>
                            <TableHead className="hidden w-[130px] lg:table-cell">
                              Mapel
                            </TableHead>
                            <TableHead className="w-[110px]">Status</TableHead>
                            <TableHead className="hidden w-[130px] md:table-cell">
                              Diisi
                            </TableHead>
                            <TableHead className="w-10 pr-3" />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {paginatedGroups.map((group) => (
                            <Fragment key={String(group.date).slice(0, 10)}>
                              <TableRow className="border-t bg-muted/40 hover:bg-muted/40">
                                <TableCell colSpan={7} className="py-2 pl-3">
                                  <div className="flex items-center gap-2">
                                    <CalendarDaysIcon className="size-3.5 text-muted-foreground" />
                                    <span className="text-xs font-semibold">
                                      {formatDate(group.date)}
                                    </span>
                                    <span className="rounded-sm bg-muted px-1.5 py-0 text-[10px] text-muted-foreground">
                                      {group.entries.length} entri
                                    </span>
                                  </div>
                                </TableCell>
                              </TableRow>
                              {group.entries.map((e) => {
                                const cfg =
                                  STATUS[e.status as keyof typeof STATUS] ??
                                  STATUS.tidak_hadir
                                const Icon = cfg.icon
                                return (
                                  <TableRow
                                    key={e.attendance_id}
                                    className={cn(
                                      "group",
                                      selectedRekapIds.has(e.attendance_id) &&
                                        "bg-attendance-present/5"
                                    )}
                                  >
                                    <TableCell className="pl-3">
                                      <Checkbox
                                        checked={selectedRekapIds.has(
                                          e.attendance_id
                                        )}
                                        onCheckedChange={() =>
                                          toggleSelectRekap(e.attendance_id)
                                        }
                                        aria-label={`Pilih ${e.teacher_name}`}
                                      />
                                    </TableCell>
                                    <TableCell>
                                      <span className="rounded-sm border px-1.5 py-0.5 text-[11px] font-medium">
                                        {e.classroom_name}
                                      </span>
                                    </TableCell>
                                    <TableCell>
                                      <div className="flex items-center gap-2">
                                        <Avatar size="sm">
                                          <AvatarFallback className="bg-primary/10 text-[9px] font-semibold text-primary">
                                            {initials(e.teacher_name)}
                                          </AvatarFallback>
                                        </Avatar>
                                        <span className="text-sm font-medium">
                                          {e.teacher_name}
                                        </span>
                                      </div>
                                    </TableCell>
                                    <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                                      {e.subject?.trim() || "—"}
                                    </TableCell>
                                    <TableCell>
                                      <span
                                        className={cn(
                                          "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] font-medium",
                                          cfg.bg,
                                          cfg.color
                                        )}
                                      >
                                        <Icon className="size-3" />
                                        {cfg.label}
                                      </span>
                                    </TableCell>
                                    <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                                      {e.filled_by_name || "—"}
                                    </TableCell>
                                    <TableCell className="pr-3">
                                      <button
                                        className="flex size-7 items-center justify-center rounded-sm text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive"
                                        onClick={() =>
                                          setPendingDelete({
                                            attendance_id: e.attendance_id,
                                            teacher_name: e.teacher_name,
                                            classroom_name: e.classroom_name,
                                          })
                                        }
                                        title={`Hapus rekap ${e.teacher_name}`}
                                      >
                                        <Trash2Icon className="size-3.5" />
                                      </button>
                                    </TableCell>
                                  </TableRow>
                                )
                              })}
                            </Fragment>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    <div className="mt-3 flex flex-col items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2 shadow-sm ring-1 ring-border/40 sm:flex-row">
                      <div className="flex flex-col items-center gap-3 sm:flex-row">
                        <p className="text-[11px] text-muted-foreground">
                          Halaman {safePage} dari{" "}
                          {formatNumber(totalPages)} ·{" "}
                          {formatNumber(filteredEntryCount)} entri
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            Per halaman
                          </span>
                          <Select
                            value={String(pageSize)}
                            onValueChange={handlePageSizeChange}
                          >
                            <SelectTrigger className="h-7 w-[72px] text-xs">
                              <span>{pageSize}</span>
                            </SelectTrigger>
                            <SelectContent align="end">
                              {PAGE_SIZE_OPTIONS.map((option) => (
                                <SelectItem
                                  key={option}
                                  value={String(option)}
                                >
                                  {option}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      {totalPages > 1 ? (
                        <Pagination className="mx-0 w-auto">
                            <PaginationContent>
                              <PaginationItem>
                                <PaginationPrevious
                                  href="#"
                                  text="Sebelumnya"
                                  className={
                                    safePage === 1
                                      ? "pointer-events-none opacity-50"
                                      : undefined
                                  }
                                  onClick={(e) => {
                                    e.preventDefault()
                                    setPage((p) => Math.max(1, p - 1))
                                  }}
                                />
                              </PaginationItem>
                              {pageRange.map((p, index) =>
                                p === "..." ? (
                                  <PaginationItem key={`ellipsis-${index}`}>
                                    <PaginationEllipsis />
                                  </PaginationItem>
                                ) : (
                                  <PaginationItem key={p}>
                                    <PaginationLink
                                      href="#"
                                      isActive={p === safePage}
                                      onClick={(e) => {
                                        e.preventDefault()
                                        setPage(p)
                                      }}
                                    >
                                      {p}
                                    </PaginationLink>
                                  </PaginationItem>
                                )
                              )}
                              <PaginationItem>
                                <PaginationNext
                                  href="#"
                                  text="Berikutnya"
                                  className={
                                    safePage === totalPages
                                      ? "pointer-events-none opacity-50"
                                      : undefined
                                  }
                                  onClick={(e) => {
                                    e.preventDefault()
                                    setPage((p) =>
                                      Math.min(totalPages, p + 1)
                                    )
                                  }}
                                />
                              </PaginationItem>
                            </PaginationContent>
                          </Pagination>
                        ) : null}
                      </div>
                  </>
                )}
              </div>
            </section>
          )}

          {/* ═══ PER GURU TAB ═══ */}
          {activeTab === "guru" && (
            <section className="flex flex-col gap-4">
              <Card size="sm" className="rounded-lg border bg-card shadow-sm ring-1 ring-border/40">
                <CardHeader className="border-b border-border/50">
                  <CardTitle>Evaluasi Kehadiran Guru</CardTitle>
                  <CardDescription>
                    Bandingkan performa kehadiran per guru untuk bahan evaluasi.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 pt-1 lg:flex-row lg:items-end lg:justify-between">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Periode
                      </span>
                      <Select
                        value={activePreset ?? "custom"}
                        onValueChange={(v) => {
                          if (v === "today" || v === "week" || v === "month") {
                            handleGuruPreset(v)
                          }
                        }}
                      >
                        <SelectTrigger className="h-8 w-[140px] bg-background text-xs">
                          <SelectValue placeholder="Pilih periode" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="today">Hari Ini</SelectItem>
                          <SelectItem value="week">7 Hari</SelectItem>
                          <SelectItem value="month">Bulan Ini</SelectItem>
                          <SelectItem value="custom" disabled>
                            Kustom
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <DateRangeInputs
                      startDate={startDate}
                      endDate={endDate}
                      today={today}
                      onStartChange={(v) => handleGuruDateChange("start", v)}
                      onEndChange={(v) => handleGuruDateChange("end", v)}
                    />
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Urutkan
                      </span>
                      <Select
                        value={guruSort}
                        onValueChange={(v) =>
                          handleGuruSortChange(
                            (v as
                              | "rate-asc"
                              | "rate-desc"
                              | "name"
                              | "absen") || "rate-asc"
                          )
                        }
                      >
                        <SelectTrigger className="h-8 w-[180px] bg-background text-xs">
                          <SelectValue placeholder="Urutkan" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="rate-asc">
                            Kehadiran terendah
                          </SelectItem>
                          <SelectItem value="rate-desc">
                            Kehadiran tertinggi
                          </SelectItem>
                          <SelectItem value="absen">
                            Paling sering absen
                          </SelectItem>
                          <SelectItem value="name">Nama A–Z</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Mode Kehadiran
                      </span>
                      <div className="inline-flex h-8 rounded-sm border bg-muted p-0.5 text-xs">
                        {(["hadir", "hadir+tugas"] as const).map((m) => {
                          const active = guruRateMode === m
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setGuruRateMode(m)}
                              className={cn(
                                "inline-flex h-7 items-center justify-center gap-1 rounded-sm px-2.5 font-medium transition-colors",
                                active
                                  ? "bg-card text-foreground shadow-sm"
                                  : "text-muted-foreground hover:text-foreground"
                              )}
                            >
                              {m === "hadir" ? "Hadir" : "Hadir + Tugas"}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Cari
                      </span>
                      <div className="relative">
                        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          placeholder="Cari nama guru..."
                          value={search}
                          onChange={(e) =>
                            handleGuruSearchChange(e.target.value)
                          }
                          className="h-8 w-full bg-background pl-8 text-xs sm:w-52"
                        />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <button
                  type="button"
                  onClick={() => handleGuruPerfFilter("all")}
                  className={cn(
                    "rounded-sm border bg-card px-3 py-3 text-left transition-colors",
                    guruPerfFilter === "all"
                      ? "border-primary/40 bg-primary/5 ring-1 ring-primary/20"
                      : "hover:bg-muted/30"
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Rata-rata Kehadiran
                      </p>
                      {isLoading ? (
                        <Skeleton className="mt-1 h-7 w-14" />
                      ) : (
                        <p
                          className={cn(
                            "mt-0.5 text-xl leading-tight sm:text-2xl font-semibold tabular-nums",
                            rateTone(guruEvalSummary.avgRate)
                          )}
                        >
                          {guruEvalSummary.avgRate}%
                        </p>
                      )}
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {formatNumber(guruEvalSummary.total)} guru dievaluasi
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center justify-center rounded-sm bg-primary/10 p-2">
                      <UsersIcon className="size-4 text-primary" />
                    </div>
                  </div>
                </button>

                {[
                  {
                    key: "baik" as const,
                    label: "Baik (≥90%)",
                    value: guruEvalSummary.baik,
                    icon: TrendingUpIcon,
                    color: "text-attendance-present",
                    bg: "bg-attendance-present/10",
                    ring: "ring-attendance-present/30",
                  },
                  {
                    key: "cukup" as const,
                    label: "Cukup (70–89%)",
                    value: guruEvalSummary.cukup,
                    icon: ArrowUpDownIcon,
                    color: "text-primary",
                    bg: "bg-primary/10",
                    ring: "ring-primary/30",
                  },
                  {
                    key: "perlu" as const,
                    label: "Perlu perhatian (<70%)",
                    value: guruEvalSummary.perlu,
                    icon: TrendingDownIcon,
                    color: "text-destructive",
                    bg: "bg-destructive/10",
                    ring: "ring-destructive/30",
                  },
                ].map((item) => {
                  const Icon = item.icon
                  const active = guruPerfFilter === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        handleGuruPerfFilter(active ? "all" : item.key)
                      }
                      className={cn(
                        "rounded-sm border bg-card px-3 py-3 text-left transition-colors",
                        active
                          ? cn("ring-1", item.ring, item.bg)
                          : "hover:bg-muted/30"
                      )}
                    >
                      <div className="flex items-start justify-between">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            {item.label}
                          </p>
                          {isLoading ? (
                            <Skeleton className="mt-1 h-7 w-10" />
                          ) : (
                            <p
                              className={cn(
                                "mt-0.5 text-xl leading-tight sm:text-2xl font-semibold tabular-nums",
                                active && item.color
                              )}
                            >
                              {formatNumber(item.value)}
                            </p>
                          )}
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {guruEvalSummary.total > 0
                              ? `${Math.round((item.value / guruEvalSummary.total) * 100)}% guru · klik filter`
                              : "klik filter"}
                          </p>
                        </div>
                        <div
                          className={cn(
                            "flex shrink-0 items-center justify-center rounded-sm p-2",
                            item.bg
                          )}
                        >
                          <Icon className={cn("size-4", item.color)} />
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>

              {!isLoading && guruEvalSummary.total > 0 && (
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-sm border bg-card px-3 py-3">
                    <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <MedalIcon className="size-3.5 text-attendance-present" />
                      Kehadiran terbaik
                    </div>
                    {guruEvalSummary.top ? (
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9">
                          <AvatarFallback className="bg-attendance-present/15 text-[10px] font-semibold text-attendance-present">
                            {initials(guruEvalSummary.top.teacher_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">
                            {guruEvalSummary.top.teacher_name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatNumber(guruEvalSummary.top.hadir)} hadir ·{" "}
                            {formatNumber(guruEvalSummary.top.tidak_hadir)}{" "}
                            absen · {formatNumber(guruEvalSummary.top.total)}{" "}
                            rekam
                          </p>
                        </div>
                        <span className="rounded-sm bg-attendance-present/15 px-2 py-0.5 text-sm font-semibold text-attendance-present tabular-nums">
                          {guruEvalSummary.top ? `${guruRate(guruEvalSummary.top)}%` : "—"}
                        </span>
                      </div>
                    ) : null}
                  </div>
                  <div className="rounded-sm border bg-card px-3 py-3">
                    <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <TrendingDownIcon className="size-3.5 text-destructive" />
                      Perlu perhatian
                    </div>
                    {guruEvalSummary.bottom ? (
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9">
                          <AvatarFallback className="bg-destructive/10 text-[10px] font-semibold text-destructive">
                            {initials(guruEvalSummary.bottom.teacher_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">
                            {guruEvalSummary.bottom.teacher_name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatNumber(guruEvalSummary.bottom.hadir)} hadir ·{" "}
                            {formatNumber(guruEvalSummary.bottom.tidak_hadir)}{" "}
                            absen · {formatNumber(guruEvalSummary.bottom.total)}{" "}
                            rekam
                          </p>
                        </div>
                        <span className="rounded-sm bg-destructive/10 px-2 py-0.5 text-sm font-semibold text-destructive tabular-nums">
                          {guruEvalSummary.bottom ? `${guruRate(guruEvalSummary.bottom)}%` : "—"}
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold">
                      Peringkat Evaluasi
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {isLoading
                        ? "Memuat..."
                        : filteredTeachers.length === 0
                          ? "Tidak ada data"
                          : `${formatNumber(filteredTeachers.length)} guru · total absen ${formatNumber(guruEvalSummary.totalAbsen)} · halaman ${guruSafePage}/${guruTotalPages}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <span className="size-2 rounded-sm bg-attendance-present" />{" "}
                      Baik ≥90%
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="size-2 rounded-sm bg-primary/70" /> Cukup
                      70–89%
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="size-2 rounded-sm bg-destructive/70" />{" "}
                      Perlu &lt;70%
                    </span>
                  </div>
                </div>

                {isLoading ? (
                  <LoadingBlocks count={6} height="h-12" />
                ) : filteredTeachers.length === 0 ? (
                  <EmptyState
                    icon={UsersIcon}
                    title="Belum ada data guru"
                    description={
                      search || guruPerfFilter !== "all"
                        ? "Tidak ada guru yang cocok dengan filter."
                        : "Belum ada rekap kehadiran pada rentang tanggal ini."
                    }
                  />
                ) : (
                  <>
                    <div className="overflow-x-auto rounded-lg border bg-card shadow-sm ring-1 ring-border/40">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="w-12 pl-3 text-center">
                              #
                            </TableHead>
                            <TableHead>Guru</TableHead>
                            <TableHead className="w-[100px] text-center">
                              {guruRateMode === "hadir+tugas" ? "Hadir+Tugas" : "Hadir"}
                            </TableHead>
                            <TableHead className="hidden w-[100px] text-center sm:table-cell">
                              {guruRateMode === "hadir+tugas" ? "Hadir" : "Hadir+Tugas"}
                            </TableHead>
                            <TableHead className="hidden w-[80px] text-center sm:table-cell">
                              Hadir
                            </TableHead>
                            <TableHead className="hidden w-[80px] text-center sm:table-cell">
                              Tugas
                            </TableHead>
                            <TableHead className="hidden w-[80px] text-center sm:table-cell">
                              Absen
                            </TableHead>
                            <TableHead className="hidden min-w-[160px] md:table-cell">
                              Komposisi
                            </TableHead>
                            <TableHead className="w-[100px] pr-3 text-center">
                              Kategori
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {paginatedTeachers.map((ts, idx) => {
                            const rank =
                              (guruSafePage - 1) * guruPageSize + idx + 1
                            const pctHadir =
                              ts.total > 0
                                ? Math.round((ts.hadir / ts.total) * 100)
                                : 0
                            const pctTugas =
                              ts.total > 0
                                ? Math.round((ts.tugas / ts.total) * 100)
                                : 0
                            const pctTidak =
                              ts.total > 0
                                ? Math.round((ts.tidak_hadir / ts.total) * 100)
                                : 0
                            const category =
                              guruRate(ts) >= 90
                                ? {
                                    label: "Baik",
                                    color: "text-attendance-present",
                                    bg: "bg-attendance-present/15",
                                  }
                                : guruRate(ts) >= 70
                                  ? {
                                      label: "Cukup",
                                      color: "text-primary",
                                      bg: "bg-primary/10",
                                    }
                                  : {
                                      label: "Perlu",
                                      color: "text-destructive",
                                      bg: "bg-destructive/10",
                                    }
                            return (
                              <TableRow key={ts.teacher_id} className="group">
                                <TableCell className="pl-3 text-center text-xs text-muted-foreground tabular-nums">
                                  {rank}
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2.5">
                                    <Avatar size="sm">
                                      <AvatarFallback className="bg-primary/10 text-[9px] font-semibold text-primary">
                                        {initials(ts.teacher_name)}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-medium">
                                        {ts.teacher_name}
                                      </p>
                                      <p className="text-[11px] text-muted-foreground">
                                        {formatNumber(ts.total)} rekam
                                      </p>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="text-center">
                                  <span
                                    className={cn(
                                      "inline-flex min-w-12 justify-center rounded-sm px-2 py-0.5 text-sm font-semibold tabular-nums",
                                      category.bg,
                                      category.color
                                    )}
                                  >
                                    {guruRate(ts)}%
                                  </span>
                                </TableCell>
                                <TableCell className="hidden text-center sm:table-cell">
                                  <span
                                    className={cn(
                                      "inline-flex min-w-12 justify-center rounded-sm px-2 py-0.5 text-sm font-semibold tabular-nums",
                                      guruRateMode === "hadir+tugas"
                                        ? "bg-attendance-present/15 text-attendance-present"
                                        : "bg-primary/10 text-primary"
                                    )}
                                  >
                                    {guruRateMode === "hadir+tugas"
                                      ? ts.rate
                                      : ts.rateWithTugas}%
                                  </span>
                                </TableCell>
                                <TableCell className="hidden text-center sm:table-cell">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTeacherDetail({
                                        teacher: ts,
                                        status: "hadir",
                                      })
                                    }
                                    className={cn(
                                      "rounded-sm px-1.5 py-0.5 text-sm font-semibold tabular-nums transition-colors",
                                      ts.hadir > 0
                                        ? "text-attendance-present hover:bg-attendance-present/10"
                                        : "text-muted-foreground/50 hover:bg-attendance-present/10 hover:text-attendance-present"
                                    )}
                                    title={`Lihat detail ${ts.hadir} hadir`}
                                  >
                                    {formatNumber(ts.hadir)}
                                  </button>
                                </TableCell>
                                <TableCell className="hidden text-center sm:table-cell">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTeacherDetail({
                                        teacher: ts,
                                        status: "tugas",
                                      })
                                    }
                                    className={cn(
                                      "rounded-sm px-1.5 py-0.5 text-sm font-semibold tabular-nums transition-colors",
                                      ts.tugas > 0
                                        ? "text-primary hover:bg-primary/10"
                                        : "text-muted-foreground/50 hover:bg-primary/10 hover:text-primary"
                                    )}
                                    title={`Lihat detail ${ts.tugas} tugas`}
                                  >
                                    {formatNumber(ts.tugas)}
                                  </button>
                                </TableCell>
                                <TableCell className="hidden text-center sm:table-cell">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTeacherDetail({
                                        teacher: ts,
                                        status: "tidak_hadir",
                                      })
                                    }
                                    className={cn(
                                      "rounded-sm px-1.5 py-0.5 text-sm font-semibold tabular-nums transition-colors",
                                      ts.tidak_hadir > 0
                                        ? "text-destructive hover:bg-destructive/10"
                                        : "text-muted-foreground/50 hover:bg-destructive/10 hover:text-destructive"
                                    )}
                                    title={`Lihat detail ${ts.tidak_hadir} tidak hadir`}
                                  >
                                    {formatNumber(ts.tidak_hadir)}
                                  </button>
                                </TableCell>
                                <TableCell className="hidden md:table-cell">
                                  <div className="flex h-2 overflow-hidden rounded-sm bg-muted">
                                    <div
                                      className="bg-attendance-present transition-all"
                                      style={{ width: `${pctHadir}%` }}
                                      title={`Hadir ${pctHadir}%`}
                                    />
                                    <div
                                      className="bg-primary/70 transition-all"
                                      style={{ width: `${pctTugas}%` }}
                                      title={`Tugas ${pctTugas}%`}
                                    />
                                    <div
                                      className="bg-destructive/70 transition-all"
                                      style={{ width: `${pctTidak}%` }}
                                      title={`Absen ${pctTidak}%`}
                                    />
                                  </div>
                                  <p className="mt-1 text-[10px] text-muted-foreground">
                                    {pctHadir}% · {pctTugas}% · {pctTidak}%
                                  </p>
                                </TableCell>
                                <TableCell className="pr-3 text-center">
                                  <span
                                    className={cn(
                                      "inline-flex rounded-sm px-2 py-0.5 text-[11px] font-medium",
                                      category.bg,
                                      category.color
                                    )}
                                  >
                                    {category.label}
                                  </span>
                                </TableCell>
                              </TableRow>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </div>
                    <div className="mt-3 flex flex-col items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2 shadow-sm ring-1 ring-border/40 sm:flex-row">
                      <div className="flex flex-col items-center gap-3 sm:flex-row">
                        <p className="text-[11px] text-muted-foreground">
                          Halaman {guruSafePage} dari{" "}
                          {formatNumber(guruTotalPages)} ·{" "}
                          {formatNumber(filteredTeachers.length)} guru
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            Per halaman
                          </span>
                          <Select
                            value={String(guruPageSize)}
                            onValueChange={handleGuruPageSizeChange}
                          >
                            <SelectTrigger className="h-7 w-[72px] text-xs">
                              <span>{guruPageSize}</span>
                            </SelectTrigger>
                            <SelectContent align="end">
                              {PAGE_SIZE_OPTIONS.map((option) => (
                                <SelectItem
                                  key={option}
                                  value={String(option)}
                                >
                                  {option}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      {guruTotalPages > 1 ? (
                        <Pagination className="mx-0 w-auto">
                          <PaginationContent>
                            <PaginationItem>
                              <PaginationPrevious
                                href="#"
                                text="Sebelumnya"
                                className={
                                  guruSafePage === 1
                                    ? "pointer-events-none opacity-50"
                                    : undefined
                                }
                                onClick={(e) => {
                                  e.preventDefault()
                                  setGuruPage((p) => Math.max(1, p - 1))
                                }}
                              />
                            </PaginationItem>
                            {guruPageRange.map((p, index) =>
                              p === "..." ? (
                                <PaginationItem key={`guru-ellipsis-${index}`}>
                                  <PaginationEllipsis />
                                </PaginationItem>
                              ) : (
                                <PaginationItem key={p}>
                                  <PaginationLink
                                    href="#"
                                    isActive={p === guruSafePage}
                                    onClick={(e) => {
                                      e.preventDefault()
                                      setGuruPage(p)
                                    }}
                                  >
                                    {p}
                                  </PaginationLink>
                                </PaginationItem>
                              )
                            )}
                            <PaginationItem>
                              <PaginationNext
                                href="#"
                                text="Berikutnya"
                                className={
                                  guruSafePage === guruTotalPages
                                    ? "pointer-events-none opacity-50"
                                    : undefined
                                }
                                onClick={(e) => {
                                  e.preventDefault()
                                  setGuruPage((p) =>
                                    Math.min(guruTotalPages, p + 1)
                                  )
                                }}
                              />
                            </PaginationItem>
                          </PaginationContent>
                          </Pagination>
                          ) : null}
                          </div>
                          </>
                )}
              </div>
            </section>
          )}

          {/* ═══ HEATMAP TAB ═══ */}
          {activeTab === "heatmap" && (
            <section className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 rounded-sm border bg-card px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  {datePresets}
                  <DateRangeInputs
                    startDate={startDate}
                    endDate={endDate}
                    today={today}
                    onStartChange={setStartDate}
                    onEndChange={setEndDate}
                  />
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Hover sel untuk detail
                </span>
              </div>

              {isLoading ? (
                <LoadingBlocks count={4} height="h-12" />
              ) : heatmapData.dates.length === 0 ? (
                <EmptyState
                  icon={Grid3x3Icon}
                  title="Belum ada data heatmap"
                  description="Belum ada rekap kehadiran pada rentang tanggal ini."
                />
              ) : (
                <div className="rounded-sm border bg-card">
                  {/* Legend + info */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-medium text-foreground">
                        Peta Kehadiran
                      </span>
                      <span className="text-muted-foreground">
                        {formatNumber(heatmapData.teachers.size)} guru ·{" "}
                        {formatNumber(heatmapData.dates.length)} hari
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
                      {(
                        [
                          ["hadir", "Hadir"],
                          ["tugas", "Tugas"],
                          ["tidak_hadir", "Tdk Hadir"],
                        ] as const
                      ).map(([key, label]) => (
                        <span
                          key={key}
                          className="inline-flex items-center gap-1.5 font-medium"
                        >
                          <span
                            className={cn(
                              "inline-block size-2.5 rounded-sm",
                              STATUS[key].solid
                            )}
                          />
                          {label}
                        </span>
                      ))}
                      <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                        <span className="inline-block size-2.5 rounded-sm bg-muted ring-1 ring-border" />
                        Kosong
                      </span>
                    </div>
                  </div>
                  {/* Matrix */}
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="sticky left-0 z-10 w-[180px] min-w-[180px] bg-card pl-3">
                            Guru
                          </TableHead>
                          {heatmapData.dates.map((d) => (
                            <TableHead
                              key={d}
                              className="w-8 min-w-8 px-0.5 text-center text-[10px] font-medium text-muted-foreground"
                            >
                              {formatDateShort(d)}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {Array.from(heatmapData.teachers.entries())
                          .sort((a, b) => {
                            const na = heatmapData.names.get(a[0]) || a[0]
                            const nb = heatmapData.names.get(b[0]) || b[0]
                            return na.localeCompare(nb, "id")
                          })
                          .map(([tid, dateMap]) => {
                            const teacherName =
                              heatmapData.names.get(tid) || tid
                            return (
                              <TableRow key={tid}>
                                <TableCell className="sticky left-0 z-10 bg-card pl-3">
                                  <div className="flex items-center gap-2">
                                    <Avatar size="sm">
                                      <AvatarFallback className="bg-primary/10 text-[9px] font-semibold text-primary">
                                        {initials(teacherName)}
                                      </AvatarFallback>
                                    </Avatar>
                                    <span className="truncate text-xs font-medium">
                                      {teacherName}
                                    </span>
                                  </div>
                                </TableCell>
                                {heatmapData.dates.map((d) => {
                                  const counts = dateMap.get(d)
                                  const dominant = counts
                                    ? dominantStatus(counts)
                                    : null
                                  const cfg = dominant ? STATUS[dominant] : null
                                  const multi =
                                    counts &&
                                    [
                                      counts.hadir,
                                      counts.tugas,
                                      counts.tidak_hadir,
                                    ].filter((n) => n > 0).length > 1
                                  const tip = `${teacherName} · ${formatDateShort(d)}: ${counts ? countsTitle(counts) : "Belum ada data"}`
                                  return (
                                    <TableCell
                                      key={d}
                                      className="px-0.5 py-1 text-center"
                                    >
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <div
                                            className={cn(
                                              "mx-auto size-6 cursor-default rounded-sm transition-all",
                                              cfg
                                                ? cfg.solid
                                                : "bg-muted/60 ring-1 ring-border",
                                              multi &&
                                                "ring-2 ring-foreground/25 ring-offset-1 ring-offset-card"
                                            )}
                                            aria-label={tip}
                                          />
                                        </TooltipTrigger>
                                        <TooltipContent
                                          side="top"
                                          className="text-xs"
                                        >
                                          {tip}
                                        </TooltipContent>
                                      </Tooltip>
                                    </TableCell>
                                  )
                                })}
                              </TableRow>
                            )
                          })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </section>
          )}
        </main>

        <AlertDialog
          open={secretaryConfirm !== null}
          onOpenChange={(open) => {
            if (!open && sendingSecretaryWa === null) {
              setSecretaryConfirm(null)
              setSecretaryList([])
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogMedia className="bg-attendance-present/10 text-attendance-present">
                <SendIcon className="size-5" />
              </AlertDialogMedia>
              <AlertDialogTitle>
                Kirim ke sekretaris {secretaryConfirm?.classroom_name}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Pesan WhatsApp akan dikirim ke{" "}
                {secretaryList.length > 0
                  ? `${secretaryList.length} siswa sekretaris`
                  : "siswa sekretaris"}{" "}
                untuk mengingatkan pelaporan kehadiran{" "}
                {secretaryConfirm?.pending.length ?? 0} guru pada{" "}
                {formatDate(pendingDate)}.
              </AlertDialogDescription>
            </AlertDialogHeader>

            {secretaryLoading ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2Icon className="size-3.5 animate-spin" />
                Memuat daftar sekretaris…
              </div>
            ) : secretaryList.length > 0 ? (
              <div className="rounded-sm border bg-muted/40 px-3 py-2 text-xs">
                <p className="mb-1.5 font-medium text-foreground">
                  Target ({secretaryList.length}):
                </p>
                <ul className="space-y-1">
                  {secretaryList.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        • {s.name}
                        {s.role === "osis,sekretaris" ? (
                          <span className="ml-1 text-[10px] text-muted-foreground">
                            (OSIS+Sekretaris)
                          </span>
                        ) : null}
                      </span>
                      {s.has_phone ? (
                        <span className="shrink-0 text-[10px] font-mono text-muted-foreground tabular-nums">
                          {s.phone}
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-sm bg-destructive/10 px-1.5 text-[10px] font-medium text-destructive">
                          tanpa nomor
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {secretaryConfirm && (
              <div className="rounded-sm border bg-muted/40 px-3 py-2 text-xs">
                <p className="mb-1 font-medium text-foreground">
                  Yang akan dilaporkan ({secretaryConfirm.pending.length} guru):
                </p>
                <ul className="space-y-0.5 text-muted-foreground">
                  {secretaryConfirm.pending.map((t) => (
                    <li key={t.teacher_id}>
                      • {t.teacher_name}
                      {t.subject ? ` (${t.subject})` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <AlertDialogFooter>
              <AlertDialogCancel disabled={sendingSecretaryWa !== null}>
                Batal
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={
                  sendingSecretaryWa !== null ||
                  secretaryList.length === 0 ||
                  secretaryList.every((s) => !s.has_phone)
                }
                onClick={() =>
                  secretaryConfirm && handleSendSecretaryWa(secretaryConfirm)
                }
              >
                {sendingSecretaryWa !== null ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" />
                    Mengirim…
                  </>
                ) : (
                  `Kirim ke ${secretaryList.filter((s) => s.has_phone).length} sekretaris`
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog
          open={adminFillClass !== null}
          onOpenChange={(open) => {
            if (!open && !adminFilling) {
              setAdminFillClass(null)
              setAdminFillStatuses({})
              setAdminFillError(null)
            }
          }}
        >
          <AlertDialogContent className="max-w-lg">
            <AlertDialogHeader>
              <AlertDialogMedia className="bg-primary/10 text-primary">
                <PenLineIcon className="size-5" />
              </AlertDialogMedia>
              <AlertDialogTitle>
                Isi rekap atas nama sekretaris
              </AlertDialogTitle>
              <AlertDialogDescription>
                Kelas <b>{adminFillClass?.classroom_name}</b> · Tanggal{" "}
                <b>{pendingDate}</b>
                <br />
                Pilih status untuk setiap guru. Kosongkan yang tidak perlu.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="max-h-[50vh] space-y-2 overflow-auto pr-1">
              {adminFillClass?.pending.map((t) => (
                <div
                  key={t.teacher_id}
                  className="flex items-center gap-2 rounded-sm border bg-card px-2.5 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">
                      {t.teacher_name}
                    </p>
                    <p className="truncate text-[10.5px] text-muted-foreground">
                      {t.subject || "(tanpa mapel)"}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    {(
                      [
                        ["hadir", "Hadir"],
                        ["tugas", "Tugas"],
                        ["tidak_hadir", "Tdk"],
                      ] as const
                    ).map(([val, label]) => {
                      const active =
                        adminFillStatuses[t.teacher_id] === val
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            setAdminFillStatuses((prev) => {
                              const next = { ...prev }
                              if (active) delete next[t.teacher_id]
                              else next[t.teacher_id] = val
                              return next
                            })
                          }
                          className={cn(
                            "h-7 rounded-sm border px-2 text-[11px] font-semibold transition-colors",
                            active
                              ? val === "hadir"
                                ? "border-attendance-present/60 bg-attendance-present/15 text-attendance-present"
                                : val === "tugas"
                                  ? "border-primary/60 bg-primary/15 text-primary"
                                  : "border-destructive/60 bg-destructive/15 text-destructive"
                              : "border-border text-muted-foreground hover:bg-muted"
                          )}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
            {adminFillError ? (
              <p className="text-xs text-destructive">{adminFillError}</p>
            ) : null}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={adminFilling}>
                Batal
              </AlertDialogCancel>
              <AlertDialogAction
                className="bg-primary text-primary-foreground hover:bg-primary/90"
                disabled={adminFilling}
                onClick={handleAdminFillSubmit}
              >
                {adminFilling ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" />
                    Menyimpan…
                  </>
                ) : (
                  `Simpan ${Object.keys(adminFillStatuses).length} rekap`
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog
          open={bulkConfirmOpen}
          onOpenChange={(open) => {
            if (!open && !bulkSending) {
              setBulkConfirmOpen(false)
              setBulkSummary(null)
            }
          }}
        >
          <AlertDialogContent className="max-w-lg">
            <AlertDialogHeader>
              <AlertDialogMedia className="bg-attendance-present/10 text-attendance-present">
                <UsersIcon className="size-5" />
              </AlertDialogMedia>
              <AlertDialogTitle>
                Kirim pengingat ke semua sekretaris?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Pesan akan dikirim ke nomor WhatsApp siswa sekretaris di
                setiap kelas yang memiliki guru belum diabsen pada{" "}
                {formatDate(pendingDate)}.
              </AlertDialogDescription>
            </AlertDialogHeader>

            {bulkLoading ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2Icon className="size-3.5 animate-spin" />
                Menghitung target…
              </div>
            ) : bulkSummary ? (
              bulkSummary.total_classes === 0 ? (
                <div className="rounded-sm border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  Tidak ada kelas yang perlu dikirimi pengingat pada tanggal
                  ini.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-sm border bg-muted/40 px-2 py-1.5 text-center">
                      <p className="text-[10px] font-medium text-muted-foreground">
                        Kelas
                      </p>
                      <p className="text-lg font-semibold tabular-nums">
                        {bulkSummary.total_classes}
                      </p>
                    </div>
                    <div className="rounded-sm border bg-attendance-present/10 px-2 py-1.5 text-center">
                      <p className="text-[10px] font-medium text-muted-foreground">
                        Akan dikirim
                      </p>
                      <p className="text-lg font-semibold text-attendance-present tabular-nums">
                        {bulkSummary.total_messages}
                      </p>
                    </div>
                    <div
                      className={cn(
                        "rounded-sm border px-2 py-1.5 text-center",
                        bulkSummary.total_skipped > 0
                          ? "bg-destructive/10"
                          : "bg-muted/40"
                      )}
                    >
                      <p className="text-[10px] font-medium text-muted-foreground">
                        Dilewati
                      </p>
                      <p
                        className={cn(
                          "text-lg font-semibold tabular-nums",
                          bulkSummary.total_skipped > 0 && "text-destructive"
                        )}
                      >
                        {bulkSummary.total_skipped}
                      </p>
                    </div>
                  </div>
                  <div className="max-h-48 overflow-y-auto rounded-sm border bg-muted/30 px-3 py-2 text-xs">
                    <p className="mb-1.5 sticky top-0 bg-muted/30 font-medium text-foreground">
                      Rincian per kelas:
                    </p>
                    <ul className="space-y-0.5 text-muted-foreground">
                      {bulkSummary.classes.map((c) => (
                        <li
                          key={c.classroom_id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate">
                            • {c.classroom_name}{" "}
                            <span className="text-[10px]">
                              ({c.pending_count} guru)
                            </span>
                          </span>
                          {c.will_send ? (
                            <span className="shrink-0 rounded-sm bg-attendance-present/10 px-1.5 text-[10px] font-medium text-attendance-present">
                              {c.secretary_count} sekretaris
                            </span>
                          ) : (
                            <span className="shrink-0 rounded-sm bg-destructive/10 px-1.5 text-[10px] font-medium text-destructive">
                              tanpa sekretaris
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )
            ) : (
              <div className="rounded-sm border bg-destructive/5 px-3 py-2 text-xs text-destructive">
                Gagal memuat ringkasan. Coba lagi.
              </div>
            )}

            <AlertDialogFooter>
              <AlertDialogCancel disabled={bulkSending}>Batal</AlertDialogCancel>
              <AlertDialogAction
                disabled={
                  bulkSending ||
                  bulkLoading ||
                  !bulkSummary ||
                  bulkSummary.total_messages === 0
                }
                onClick={handleSendBulk}
              >
                {bulkSending ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" />
                    Mengirim…
                  </>
                ) : (
                  `Kirim ke ${bulkSummary?.total_messages ?? 0} sekretaris`
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </TooltipProvider>

      <AlertDialog
        open={rekapBulkConfirm}
        onOpenChange={(open) => {
          if (!open && !rekapBulkDeleting) {
            setRekapBulkConfirm(false)
            setSelectedRekapIds(new Set())
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2Icon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>
              Hapus {selectedRekapIds.size} rekap guru?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Semua rekap kehadiran guru yang dipilih akan dihapus dari
              daftar. Tindakan ini tidak bisa dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={rekapBulkDeleting}>
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive/10 text-destructive hover:bg-destructive/20"
              disabled={rekapBulkDeleting}
              onClick={handleBulkDeleteRekap}
            >
              {rekapBulkDeleting ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Menghapus…
                </>
              ) : (
                "Hapus"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setPendingDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus rekap kehadiran?</AlertDialogTitle>
            <AlertDialogDescription>
              Rekap{" "}
              <span className="font-medium text-foreground">
                {pendingDelete?.teacher_name}
              </span>{" "}
              di kelas{" "}
              <span className="font-medium text-foreground">
                {pendingDelete?.classroom_name}
              </span>{" "}
              akan dihapus. Tindakan ini tidak bisa dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault()
                void handleDeleteConfirm()
              }}
            >
              {isDeleting ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Menghapus…
                </>
              ) : (
                "Hapus"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={!!teacherDetail}
        onOpenChange={(open) => {
          if (!open) setTeacherDetail(null)
        }}
      >
        <DialogContent className="flex max-h-[calc(100%-2rem)] flex-col gap-3 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {teacherDetail
                ? `Detail ${STATUS[teacherDetail.status].label} · ${teacherDetail.teacher.teacher_name}`
                : "Detail"}
            </DialogTitle>
            <DialogDescription>
              {teacherDetailEntries.length > 0
                ? `${formatNumber(teacherDetailEntries.length)} rekaman pada rentang tanggal terpilih.`
                : "Tidak ada rekaman pada rentang tanggal terpilih."}
            </DialogDescription>
          </DialogHeader>
          {teacherDetailEntries.length > 0 ? (
            <div className="max-h-[55vh] overflow-auto rounded-sm border">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-popover">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[120px] pl-3">Tanggal</TableHead>
                    <TableHead>Kelas</TableHead>
                    <TableHead className="hidden w-[140px] lg:table-cell">
                      Mapel
                    </TableHead>
                    <TableHead className="hidden w-[130px] md:table-cell">
                      Diisi
                    </TableHead>
                    <TableHead className="w-10 pr-3" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teacherDetailEntries.map((e) => {
                    const cfg =
                      STATUS[e.status as StatusKey] ?? STATUS.tidak_hadir
                    const Icon = cfg.icon
                    return (
                      <TableRow key={e.attendance_id} className="group">
                        <TableCell className="pl-3 text-xs whitespace-nowrap">
                          {formatDateShort(e.date)}
                        </TableCell>
                        <TableCell>
                          <span className="rounded-sm border px-1.5 py-0.5 text-[11px] font-medium">
                            {e.classroom_name}
                          </span>
                        </TableCell>
                        <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                          {e.subject?.trim() || "—"}
                        </TableCell>
                        <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                          {e.filled_by_name || "—"}
                        </TableCell>
                        <TableCell className="pr-3">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] font-medium",
                              cfg.bg,
                              cfg.color
                            )}
                          >
                            <Icon className="size-3" />
                            {cfg.label}
                          </span>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          ) : null}
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>
    </DashboardShell>
  )
}
