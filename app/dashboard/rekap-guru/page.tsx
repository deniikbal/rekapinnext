"use client"

import { Fragment, useMemo, useState, type ComponentType } from "react"
import {
  AlertTriangleIcon,
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  BookOpenIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  DownloadIcon,
  FilterIcon,
  GitCompareArrowsIcon,
  GraduationCapIcon,
  Grid3x3Icon,
  HistoryIcon,
  Loader2Icon,
  SchoolIcon,
  SearchIcon,
  SendIcon,
  Trash2Icon,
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
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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

const TAB_ITEMS = [
  { value: "jadwal", label: "Jadwal", icon: CalendarDaysIcon },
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
      <div className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-2 py-1">
        <CalendarDaysIcon className="size-3.5 shrink-0 text-muted-foreground" />
        <input
          type="date"
          value={startDate}
          max={endDate}
          onChange={(e) => onStartChange(e.target.value)}
          className="h-7 w-[8.5rem] bg-transparent text-xs font-medium outline-none"
          aria-label="Tanggal mulai"
        />
        <span className="text-xs text-muted-foreground">s/d</span>
        <input
          type="date"
          value={endDate}
          min={startDate}
          max={today}
          onChange={(e) => onEndChange(e.target.value)}
          className="h-7 w-[8.5rem] bg-transparent text-xs font-medium outline-none"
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
        "flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 py-14 text-center",
        className
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-2xl bg-muted">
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
        <Skeleton key={i} className={cn("w-full rounded-xl", height)} />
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
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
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

  const filteredEntryCount = useMemo(
    () =>
      filtered.reduce(
        (sum, dg) =>
          sum + dg.classrooms.reduce((s, c) => s + c.entries.length, 0),
        0
      ),
    [filtered]
  )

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
    }
    arr.sort((a, b) => a.teacher_name.localeCompare(b.teacher_name, "id"))
    return arr
  }, [data])

  const filteredTeachers = useMemo(() => {
    const q = search.toLowerCase().trim()
    if (!q) return teacherStats
    return teacherStats.filter((t) => t.teacher_name.toLowerCase().includes(q))
  }, [teacherStats, search])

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
    try {
      const ExcelJS = await import("exceljs")
      const { saveAs } = await import("file-saver")
      const wb = new ExcelJS.Workbook()
      wb.creator = "RekapIn"
      wb.created = new Date()

      const ws = wb.addWorksheet("Rekap Guru", {
        views: [{ state: "frozen", ySplit: 1 }],
      })

      ws.columns = [
        { header: "Tanggal", key: "date", width: 14 },
        { header: "Kelas", key: "classroom", width: 16 },
        { header: "Guru", key: "teacher", width: 22 },
        { header: "Mapel", key: "subject", width: 18 },
        { header: "Status", key: "status", width: 12 },
        { header: "Diisi Oleh", key: "filled_by", width: 18 },
      ]

      const headerRow = ws.getRow(1)
      headerRow.font = { bold: true, size: 10 }
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF2563EB" },
      }
      headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 }

      for (const dg of data.dates) {
        for (const c of dg.classrooms) {
          for (const e of c.entries) {
            ws.addRow({
              date: String(dg.date).slice(0, 10),
              classroom: c.classroom_name,
              teacher: e.teacher_name,
              subject: e.subject?.trim() || "—",
              status: STATUS[e.status as StatusKey]?.label ?? e.status,
              filled_by: e.filled_by_name || "—",
            })
          }
        }
      }

      ws.eachRow((row) => {
        row.eachCell((cell) => {
          cell.font = { ...cell.font, size: 10 }
          cell.alignment = { vertical: "middle" }
        })
      })

      const buf = await wb.xlsx.writeBuffer()
      saveAs(
        new Blob([buf], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        `Rekap_Guru_${startDate}_${endDate}.xlsx`
      )
      toast.success("Export berhasil")
    } catch {
      toast.error("Gagal export")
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
          className="h-8 rounded-lg text-xs font-medium"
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
        <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
          {/* Header */}
          <section className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/15">
                <GraduationCapIcon className="size-5 text-primary" />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                    Rekap Kehadiran Guru
                  </h1>
                  <Badge
                    variant="secondary"
                    className="rounded-full font-medium"
                  >
                    {classroomLabel}
                  </Badge>
                </div>
                <p className="max-w-2xl text-sm text-muted-foreground">
                  Pantau jadwal mengajar, rekap harian dari sekretaris kelas,
                  serta pola kehadiran guru dalam satu tampilan.
                </p>
                {activeTab !== "jadwal" && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 font-medium">
                      <CalendarCheckIcon className="size-3.5" />
                      {formatDateShort(startDate)} – {formatDateShort(endDate)}
                    </span>
                    {!isLoading && grandTotal > 0 && (
                      <>
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 font-medium">
                          <UsersIcon className="size-3.5" />
                          {formatNumber(teacherCount)} guru
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 font-medium">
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
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5"
                  onClick={handleExport}
                  disabled={!data || isLoading}
                >
                  <DownloadIcon className="size-3.5" />
                  Export Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5"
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
          </section>

          {/* Toolbar: classroom + tabs */}
          <Card size="sm" className="shadow-sm">
            <CardContent className="flex flex-col gap-3 px-4 py-1 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-lg bg-muted">
                  <SchoolIcon className="size-4 text-muted-foreground" />
                </div>
                <div className="w-full min-w-[11rem] sm:w-48">
                  <Select
                    value={selectedClassroom}
                    onValueChange={setSelectedClassroom}
                  >
                    <SelectTrigger className="h-9 text-sm">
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
                <TabsList className="h-auto w-full flex-wrap justify-start gap-0.5 sm:w-auto">
                  {TAB_ITEMS.map((tab) => {
                    const Icon = tab.icon
                    return (
                      <TabsTrigger
                        key={tab.value}
                        value={tab.value}
                        className="gap-1.5 px-3 text-xs sm:text-sm"
                      >
                        <Icon className="size-3.5" />
                        {tab.label}
                      </TabsTrigger>
                    )
                  })}
                </TabsList>
              </Tabs>
            </CardContent>
          </Card>

          {/* ═══ JADWAL TAB ═══ */}
          {activeTab === "jadwal" && (
            <div className="flex flex-col gap-4">
              {/* Compact Status Summary Bar Pembuatan Jadwal Kelas */}
              {!sLoading && sData && sData.all && selectedClassroom === "all" && (
                <Card className="border-border/80 shadow-2xs">
                  <CardContent className="flex flex-col gap-2 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex size-6 items-center justify-center rounded-lg bg-emerald-500/15 text-[11px] font-black text-emerald-600 dark:text-emerald-400">
                          {scheduleSummary.filledClassrooms.length}/{scheduleSummary.totalClassrooms}
                        </span>
                        <span className="font-bold text-foreground">
                          Kelengkapan Jadwal Hari {DAYS[scheduleDay]}
                        </span>
                        <Badge className="bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-extrabold text-[10px] px-2 py-0">
                          {scheduleSummary.totalClassrooms > 0
                            ? Math.round((scheduleSummary.filledClassrooms.length / scheduleSummary.totalClassrooms) * 100)
                            : 0}% Terisi
                        </Badge>
                      </div>

                      {scheduleSummary.emptyClassrooms.length > 0 ? (
                        <span className="font-bold text-amber-600 dark:text-amber-400">
                          {scheduleSummary.emptyClassrooms.length} Kelas Belum Mengisi
                        </span>
                      ) : (
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          Semua Kelas Terisi
                        </span>
                      )}
                    </div>

                    {/* High-density inline list for missing classes */}
                    {scheduleSummary.emptyClassrooms.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/60">
                        <span className="text-[11px] font-extrabold tracking-wider uppercase text-muted-foreground mr-1">
                          Belum Mengisi:
                        </span>
                        {scheduleSummary.emptyClassrooms.map((c) => (
                          <Badge
                            key={c.id}
                            className="bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-bold px-2 py-0.5 hover:bg-amber-500/20 rounded-md"
                          >
                            {c.name}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
              <Card size="sm">
                <CardHeader className="border-b pb-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <CardTitle>Jadwal Mengajar</CardTitle>
                      <CardDescription>
                        Jadwal guru per hari kerja
                        {scheduleTeacherCount > 0
                          ? ` · ${formatNumber(scheduleTeacherCount)} entri`
                          : ""}
                      </CardDescription>
                    </div>
                    <div className="flex w-full gap-1 sm:w-auto">
                      {[1, 2, 3, 4, 5].map((day) => (
                        <Button
                          key={day}
                          variant={scheduleDay === day ? "default" : "outline"}
                          size="sm"
                          className="h-9 flex-1 text-xs font-medium sm:min-w-16 sm:flex-none"
                          onClick={() => setScheduleDay(day)}
                        >
                          {DAYS[day]}
                        </Button>
                      ))}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  {sLoading ? (
                    <LoadingBlocks count={3} height="h-16" />
                  ) : schedules.length === 0 ? (
                    <EmptyState
                      icon={CalendarDaysIcon}
                      title="Belum ada jadwal"
                      description={`Jadwal guru belum diatur untuk hari ${DAYS[scheduleDay]}${selectedClassroom !== "all" ? ` di kelas ${classroomLabel}` : ""}.`}
                    />
                  ) : (
                    <div className="divide-y divide-border/60 rounded-xl border bg-card shadow-2xs overflow-hidden">
                      {schedules.map((cls) => (
                        <div
                          key={cls.id}
                          className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-muted/20 transition-colors"
                        >
                          {/* Nama Kelas */}
                          <div className="flex items-center gap-2 sm:w-36 shrink-0">
                            <span className="font-extrabold text-sm text-foreground">
                              {cls.name}
                            </span>
                            <Badge
                              variant="secondary"
                              className="rounded-md text-[10px] font-bold px-1.5 py-0"
                            >
                              {cls.entries.length} guru
                            </Badge>
                          </div>

                          {/* Chips Guru & Mapel */}
                          <div className="flex flex-wrap items-center gap-1.5 flex-1">
                            {cls.entries.map((e) => (
                              <div
                                key={e.id}
                                className="group flex items-center gap-2 rounded-lg border bg-muted/30 px-2.5 py-1 text-xs hover:border-primary/40 hover:bg-muted/60 transition-all"
                              >
                                <Avatar className="size-5 shrink-0">
                                  <AvatarFallback className="bg-primary/10 text-[9px] font-extrabold text-primary">
                                    {initials(e.teacher_name)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex items-center gap-1 min-w-0">
                                  <span
                                    className="font-semibold text-foreground truncate max-w-[130px]"
                                    title={e.teacher_name}
                                  >
                                    {e.teacher_name}
                                  </span>
                                  <span
                                    className="text-[11px] text-muted-foreground truncate max-w-[110px]"
                                    title={e.subject || "Mapel belum diisi"}
                                  >
                                    ({e.subject || "Mapel -"})
                                  </span>
                                </div>
                                <button
                                  onClick={() => handleDeleteSchedule(e.id)}
                                  className="opacity-50 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity ml-1 p-0.5 rounded hover:bg-destructive/10"
                                  title={`Hapus jadwal ${e.teacher_name}`}
                                  aria-label={`Hapus jadwal ${e.teacher_name}`}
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
                </CardContent>
              </Card>
            </div>
          )}

          {/* ═══ REKAP TAB ═══ */}
          {activeTab === "rekap" && (
            <div className="flex flex-col gap-4">
              {/* Filters */}
              <Card size="sm">
                <CardContent className="flex flex-col gap-3 px-4 py-1">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          placeholder="Cari guru atau kelas..."
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          className="h-9 pl-8 text-sm"
                        />
                      </div>
                      <Button
                        variant={showComparison ? "default" : "outline"}
                        size="sm"
                        className="h-9 gap-1.5"
                        onClick={() => setShowComparison(!showComparison)}
                      >
                        <GitCompareArrowsIcon className="size-3.5" />
                        Bandingkan
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* KPI summary */}
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Card className="relative overflow-hidden">
                  <CardContent className="flex flex-col gap-3 px-4 pt-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">
                          Tingkat Kehadiran
                        </p>
                        {isLoading ? (
                          <Skeleton className="mt-2 h-8 w-16" />
                        ) : (
                          <div className="mt-1 flex items-baseline gap-2">
                            <p
                              className={cn(
                                "text-3xl font-semibold tracking-tight tabular-nums",
                                rateTone(attendanceRate)
                              )}
                            >
                              {attendanceRate}%
                            </p>
                            {showComparison && rateDiff !== 0 && (
                              <span
                                className={cn(
                                  "inline-flex items-center gap-0.5 text-xs font-semibold",
                                  rateDiff > 0
                                    ? "text-attendance-present"
                                    : "text-destructive"
                                )}
                              >
                                {rateDiff > 0 ? (
                                  <ArrowUpRightIcon className="size-3.5" />
                                ) : (
                                  <ArrowDownRightIcon className="size-3.5" />
                                )}
                                {Math.abs(rateDiff)}pp
                              </span>
                            )}
                          </div>
                        )}
                        <p className="mt-1 text-xs text-muted-foreground">
                          dari {formatNumber(grandTotal)} rekam data
                        </p>
                      </div>
                      <div className="rounded-xl bg-attendance-present/10 p-2.5">
                        <CheckCircle2Icon className="size-4 text-attendance-present" />
                      </div>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-attendance-present transition-all"
                        style={{ width: `${attendanceRate}%` }}
                      />
                    </div>
                    {grandTotal > 0 && (
                      <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="bg-attendance-present transition-all"
                          style={{
                            width: `${(totals.hadir / grandTotal) * 100}%`,
                          }}
                        />
                        <div
                          className="bg-primary/70 transition-all"
                          style={{
                            width: `${(totals.tugas / grandTotal) * 100}%`,
                          }}
                        />
                        <div
                          className="bg-destructive/70 transition-all"
                          style={{
                            width: `${(totals.tidak_hadir / grandTotal) * 100}%`,
                          }}
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>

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
                  return (
                    <Card key={key} className="relative overflow-hidden">
                      <CardContent className="flex flex-col gap-3 px-4 pt-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-medium text-muted-foreground">
                              {cfg.label}
                            </p>
                            {isLoading ? (
                              <Skeleton className="mt-2 h-8 w-12" />
                            ) : (
                              <div className="mt-1 flex items-baseline gap-2">
                                <p className="text-3xl font-semibold tracking-tight tabular-nums">
                                  {formatNumber(val)}
                                </p>
                                {showComparison && diff !== 0 && (
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-0.5 text-xs font-semibold",
                                      isImprovement
                                        ? "text-attendance-present"
                                        : "text-destructive"
                                    )}
                                  >
                                    {diff > 0 ? (
                                      <ArrowUpRightIcon className="size-3.5" />
                                    ) : (
                                      <ArrowDownRightIcon className="size-3.5" />
                                    )}
                                    {formatNumber(Math.abs(diff))}
                                  </span>
                                )}
                              </div>
                            )}
                            <p className="mt-1 text-xs text-muted-foreground">
                              {pct}% dari total rekap
                            </p>
                          </div>
                          <div className={cn("rounded-xl p-2.5", cfg.bg)}>
                            <Icon className={cn("size-4", cfg.color)} />
                          </div>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              cfg.solid
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>

              {/* Status filter + table */}
              <Card>
                <CardHeader className="border-b pb-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <CardTitle>Detail Rekap</CardTitle>
                      <CardDescription>
                        {isLoading
                          ? "Memuat data rekap..."
                          : filtered.length === 0
                            ? "Tidak ada data untuk filter saat ini"
                            : `${formatNumber(filteredEntryCount)} entri · ${formatNumber(filtered.length)} hari`}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <FilterIcon className="size-3.5" />
                        Status
                      </span>
                      <Button
                        variant={statusFilter === "all" ? "default" : "outline"}
                        size="sm"
                        className="h-8 rounded-full px-3 text-xs"
                        onClick={() => setStatusFilter("all")}
                      >
                        Semua
                      </Button>
                      {(
                        Object.entries(STATUS) as [
                          StatusKey,
                          (typeof STATUS)[StatusKey],
                        ][]
                      ).map(([key, cfg]) => {
                        const Icon = cfg.icon
                        const active = statusFilter === key
                        return (
                          <Button
                            key={key}
                            variant={active ? "default" : "outline"}
                            size="sm"
                            className={cn(
                              "h-8 gap-1 rounded-full px-3 text-xs",
                              !active && cfg.color
                            )}
                            onClick={() =>
                              setStatusFilter(
                                statusFilter === key ? "all" : key
                              )
                            }
                          >
                            <Icon className="size-3.5" />
                            {"shortLabel" in cfg ? cfg.shortLabel : cfg.label}
                            {!isLoading && (
                              <span
                                className={cn(
                                  "ml-0.5 rounded-full px-1.5 py-0 text-[10px] font-semibold",
                                  active
                                    ? "bg-primary-foreground/15 text-primary-foreground"
                                    : "bg-muted text-muted-foreground"
                                )}
                              >
                                {formatNumber(totals[key])}
                              </span>
                            )}
                          </Button>
                        )
                      })}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="px-0 pb-0">
                  {isLoading ? (
                    <div className="px-4 pb-4">
                      <LoadingBlocks count={5} height="h-11" />
                    </div>
                  ) : !data || filtered.length === 0 ? (
                    <div className="px-4 pb-4">
                      <EmptyState
                        icon={CalendarCheckIcon}
                        title="Belum ada data rekap"
                        description={
                          search || statusFilter !== "all"
                            ? "Tidak ada hasil yang cocok dengan pencarian atau filter status."
                            : "Belum ada rekap kehadiran guru pada rentang tanggal ini."
                        }
                      />
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="w-[72px] pl-4">
                              Kelas
                            </TableHead>
                            <TableHead>Guru</TableHead>
                            <TableHead className="hidden w-[140px] lg:table-cell">
                              Mapel
                            </TableHead>
                            <TableHead className="w-[120px]">Status</TableHead>
                            <TableHead className="hidden w-[140px] md:table-cell">
                              Diisi oleh
                            </TableHead>
                            <TableHead className="w-12 pr-4" />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filtered.map((dg) => {
                            const entryCount = dg.classrooms.reduce(
                              (s, c) => s + c.entries.length,
                              0
                            )
                            const flat = dg.classrooms.flatMap((c) =>
                              c.entries.map((e) => ({
                                ...e,
                                classroom_name: c.classroom_name,
                              }))
                            )

                            return (
                              <Fragment key={String(dg.date).slice(0, 10)}>
                                <TableRow className="border-t bg-muted/40 hover:bg-muted/40">
                                  <TableCell
                                    colSpan={6}
                                    className="py-2.5 pl-4"
                                  >
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                                        <CalendarDaysIcon className="size-3.5 text-primary" />
                                        {formatDate(dg.date)}
                                      </span>
                                      <Badge
                                        variant="secondary"
                                        className="rounded-full text-[10px]"
                                      >
                                        {dg.classrooms.length} kelas ·{" "}
                                        {entryCount} rekap
                                      </Badge>
                                    </div>
                                  </TableCell>
                                </TableRow>
                                {flat.map((e) => {
                                  const cfg =
                                    STATUS[e.status as keyof typeof STATUS] ??
                                    STATUS.tidak_hadir
                                  const Icon = cfg.icon
                                  return (
                                    <TableRow
                                      key={e.attendance_id}
                                      className="group"
                                    >
                                      <TableCell className="pl-4">
                                        <Badge
                                          variant="outline"
                                          className="rounded-md font-medium"
                                        >
                                          {e.classroom_name}
                                        </Badge>
                                      </TableCell>
                                      <TableCell>
                                        <div className="flex items-center gap-2.5">
                                          <Avatar size="sm">
                                            <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">
                                              {initials(e.teacher_name)}
                                            </AvatarFallback>
                                          </Avatar>
                                          <span className="text-sm font-medium">
                                            {e.teacher_name}
                                          </span>
                                        </div>
                                      </TableCell>
                                      <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">
                                        {e.subject?.trim() || "—"}
                                      </TableCell>
                                      <TableCell>
                                        <Badge
                                          className={cn(
                                            "gap-1 rounded-full border-0 px-2.5 py-0.5 text-[11px] font-semibold",
                                            cfg.bg,
                                            cfg.color
                                          )}
                                        >
                                          <Icon className="size-3" />
                                          {cfg.label}
                                        </Badge>
                                      </TableCell>
                                      <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                                        {e.filled_by_name || "—"}
                                      </TableCell>
                                      <TableCell className="pr-4">
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="size-8 text-muted-foreground opacity-70 transition-opacity group-hover:opacity-100 hover:text-destructive"
                                          onClick={() =>
                                            setPendingDelete({
                                              attendance_id: e.attendance_id,
                                              teacher_name: e.teacher_name,
                                              classroom_name: e.classroom_name,
                                            })
                                          }
                                          aria-label={`Hapus rekap ${e.teacher_name}`}
                                        >
                                          <Trash2Icon className="size-3.5" />
                                        </Button>
                                      </TableCell>
                                    </TableRow>
                                  )
                                })}
                              </Fragment>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* ═══ PER GURU TAB ═══ */}
          {activeTab === "guru" && (
            <div className="flex flex-col gap-4">
              <Card size="sm">
                <CardContent className="flex flex-col gap-3 px-4 py-1 sm:flex-row sm:items-center sm:justify-between">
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
                  <div className="relative w-full sm:w-56">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Cari nama guru..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="h-9 pl-8 text-sm"
                    />
                  </div>
                </CardContent>
              </Card>

              {!isLoading && filteredTeachers.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary" className="rounded-full">
                    {formatNumber(filteredTeachers.length)} guru
                  </Badge>
                  <span>
                    Rata-rata kehadiran{" "}
                    <span className="font-semibold text-foreground">
                      {filteredTeachers.length
                        ? Math.round(
                            filteredTeachers.reduce((s, t) => s + t.rate, 0) /
                              filteredTeachers.length
                          )
                        : 0}
                      %
                    </span>
                  </span>
                </div>
              )}

              {isLoading ? (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <Skeleton key={i} className="h-36 w-full rounded-xl" />
                  ))}
                </div>
              ) : filteredTeachers.length === 0 ? (
                <EmptyState
                  icon={UsersIcon}
                  title="Belum ada data guru"
                  description={
                    search
                      ? "Tidak ada guru yang cocok dengan pencarian."
                      : "Belum ada rekap kehadiran pada rentang tanggal ini."
                  }
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredTeachers.map((ts) => (
                    <Card
                      key={ts.teacher_id}
                      className="transition-shadow hover:shadow-md"
                    >
                      <CardContent className="flex flex-col gap-4 px-4 pt-1">
                        <div className="flex items-start gap-3">
                          <Avatar className="size-11">
                            <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                              {initials(ts.teacher_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                              {ts.teacher_name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatNumber(ts.total)} rekam data
                            </p>
                          </div>
                          <Badge
                            className={cn(
                              "rounded-full border-0 font-semibold tabular-nums",
                              ts.rate >= 90
                                ? "bg-attendance-present/15 text-attendance-present"
                                : ts.rate >= 70
                                  ? "bg-primary/10 text-primary"
                                  : "bg-destructive/10 text-destructive"
                            )}
                          >
                            {ts.rate}%
                          </Badge>
                        </div>

                        {(() => {
                          const pctHadir =
                            ts.total > 0
                              ? Math.round((ts.hadir / ts.total) * 100)
                              : 0
                          const pctTugas =
                            ts.total > 0
                              ? Math.round((ts.tugas / ts.total) * 100)
                              : 0
                          const pctTidakHadir =
                            ts.total > 0
                              ? Math.round((ts.tidak_hadir / ts.total) * 100)
                              : 0

                          return (
                            <>
                              <div className="grid grid-cols-3 gap-2">
                                {(
                                  [
                                    ["hadir", ts.hadir, pctHadir],
                                    ["tugas", ts.tugas, pctTugas],
                                    ["tidak_hadir", ts.tidak_hadir, pctTidakHadir],
                                  ] as const
                                ).map(([key, val, pct]) => {
                                  const cfg = STATUS[key]
                                  const Icon = cfg.icon
                                  return (
                                    <div
                                      key={key}
                                      className={cn(
                                        "flex flex-col items-center rounded-xl p-2 text-center transition-all",
                                        cfg.bg
                                      )}
                                    >
                                      <Icon
                                        className={cn("size-3.5", cfg.color)}
                                      />
                                      <p
                                        className={cn(
                                          "mt-1 text-sm font-extrabold tabular-nums",
                                          cfg.color
                                        )}
                                      >
                                        {pct}%
                                      </p>
                                      <p className="text-[10px] font-semibold text-muted-foreground">
                                        {formatNumber(val)}{" "}
                                        {"shortLabel" in cfg
                                          ? cfg.shortLabel
                                          : cfg.label}
                                      </p>
                                    </div>
                                  )
                                })}
                              </div>

                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-[10px] font-medium text-muted-foreground">
                                  <span>Proporsi Kehadiran</span>
                                  <span className="font-bold tabular-nums text-foreground">
                                    Hadir {pctHadir}% · Tugas {pctTugas}% · Tdk Hadir {pctTidakHadir}%
                                  </span>
                                </div>
                                <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                                  <div
                                    className="bg-attendance-present transition-all"
                                    style={{ width: `${pctHadir}%` }}
                                    title={`Hadir: ${pctHadir}%`}
                                  />
                                  <div
                                    className="bg-attendance-sick transition-all"
                                    style={{ width: `${pctTugas}%` }}
                                    title={`Tugas: ${pctTugas}%`}
                                  />
                                  <div
                                    className="bg-destructive transition-all"
                                    style={{ width: `${pctTidakHadir}%` }}
                                    title={`Tidak Hadir: ${pctTidakHadir}%`}
                                  />
                                </div>
                              </div>
                            </>
                          )
                        })()}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ═══ HEATMAP TAB ═══ */}
          {activeTab === "heatmap" && (
            <div className="flex flex-col gap-4">
              <Card size="sm">
                <CardContent className="flex flex-col gap-3 px-4 py-1 sm:flex-row sm:items-center sm:justify-between">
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
                  <p className="text-xs text-muted-foreground">
                    Hover sel untuk rincian multi-kelas
                  </p>
                </CardContent>
              </Card>

              {isLoading ? (
                <LoadingBlocks count={4} height="h-16" />
              ) : heatmapData.dates.length === 0 ? (
                <EmptyState
                  icon={Grid3x3Icon}
                  title="Belum ada data heatmap"
                  description="Belum ada rekap kehadiran pada rentang tanggal ini untuk divisualisasikan."
                />
              ) : (
                <Card>
                  <CardHeader className="border-b pb-4">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <CardTitle>Peta Kehadiran</CardTitle>
                        <CardDescription>
                          {formatNumber(heatmapData.teachers.size)} guru ·{" "}
                          {formatNumber(heatmapData.dates.length)} hari.
                          Multi-kelas ditandai ring; prioritas warna: Tidak
                          Hadir → Tugas → Hadir.
                        </CardDescription>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        {(
                          [
                            ["hadir", "Hadir"],
                            ["tugas", "Tugas"],
                            ["tidak_hadir", "Tidak Hadir"],
                          ] as const
                        ).map(([key, label]) => (
                          <span
                            key={key}
                            className="inline-flex items-center gap-1.5 font-medium"
                          >
                            <span
                              className={cn(
                                "inline-block size-3 rounded-sm",
                                STATUS[key].solid
                              )}
                            />
                            {label}
                          </span>
                        ))}
                        <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                          <span className="inline-block size-3 rounded-sm bg-muted ring-1 ring-border" />
                          Kosong
                        </span>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="overflow-x-auto px-0 pb-0">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="sticky left-0 z-10 w-[200px] min-w-[200px] bg-card pl-4">
                            Guru
                          </TableHead>
                          {heatmapData.dates.map((d) => (
                            <TableHead
                              key={d}
                              className="w-10 min-w-10 px-1 text-center text-[10px] font-medium text-muted-foreground"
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
                                <TableCell className="sticky left-0 z-10 bg-card pl-4">
                                  <div className="flex items-center gap-2.5">
                                    <Avatar size="sm">
                                      <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">
                                        {initials(teacherName)}
                                      </AvatarFallback>
                                    </Avatar>
                                    <span className="truncate text-sm font-medium">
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
                                      className="px-1 py-1.5 text-center"
                                    >
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <div
                                            className={cn(
                                              "mx-auto size-7 cursor-default rounded-md transition-all",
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
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </main>
      </TooltipProvider>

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
    </DashboardShell>
  )
}
