"use client"

import { CSSProperties, useEffect, useMemo, useState } from "react"
import {
  CalendarCheckIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  DownloadIcon,
  FilterIcon,
  Loader2Icon,
  MapPinIcon,
  MessageCircleIcon,
  MoreHorizontalIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  SendIcon,
  SettingsIcon,
  ShieldAlertIcon,
  Trash2Icon,
  TriangleAlertIcon,
  UserRoundIcon,
  UsersIcon,
} from "lucide-react"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

type AttendanceStatus = "Hadir" | "Sakit" | "Izin" | "Alfa" | "Belum Absen"

type MissingSeverity = "not_started" | "partial" | "almost_done"

type MissingClassroom = {
  classroom: string
  missing: number
  total: number
  done: number
  percentDone: number
  severity: MissingSeverity
}

type AttendanceRow = {
  id: string | null
  student_id: number
  nis: string | null
  name: string
  classroom_id: number | null
  classroom: string | null
  homeroom: string | null
  status: AttendanceStatus
  date: string | null
  attendance_time: string | null
  created_at: string | null
  updated_at: string | null
  late_minutes: number | null
  latitude: string | null
  longitude: string | null
  photo_url: string | null
  operator_id: string | null
  operator_name: string | null
}

const statusOptions: AttendanceStatus[] = [
  "Hadir",
  "Sakit",
  "Izin",
  "Alfa",
  "Belum Absen",
]
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100, "all"] as const

function getTodayDateInJakarta() {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).format(new Date())
}

export default function AttendancePage() {
  const [rows, setRows] = useState<AttendanceRow[]>([])
  const [query, setQuery] = useState("")
  const [classroom, setClassroom] = useState("Semua Kelas")
  const [status, setStatus] = useState<"Semua Status" | AttendanceStatus>(
    "Semua Status"
  )
  const [selectedRows, setSelectedRows] = useState<number[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [sendingAlfaNotification, setSendingAlfaNotification] = useState(false)
  const [sendingDailyReport, setSendingDailyReport] = useState(false)
  const [sendingReminder, setSendingReminder] = useState(false)
  const [sendingMissingNotification, setSendingMissingNotification] =
    useState(false)
  // Kirim daftar siswa belum absen ke nomor sekretaris (modal preview 2-langkah)
  type SecPreview = {
    date: string
    total_classes: number
    total_students: number
    total_recipients: number
    per_class: Array<{
      classroom_id: number
      classroom: string
      missing: number
      secretaries: Array<{ name: string; phone: string; role: string }>
    }>
    skipped: Array<{ classroom: string; reason: string; count: number }>
  }
  const [secPreviewOpen, setSecPreviewOpen] = useState(false)
  const [secPreview, setSecPreview] = useState<SecPreview | null>(null)
  const [secPreviewLoading, setSecPreviewLoading] = useState(false)
  const [secSending, setSecSending] = useState(false)
  const [testMode, setTestMode] = useState(false)
  const [savingStudentId, setSavingStudentId] = useState<number | null>(null)
  const [date, setDate] = useState(getTodayDateInJakarta)

  const loadAttendance = async (showToast = false) => {
    const startedAt = Date.now()
    setSyncing(true)
    try {
      const response = await fetch(`/api/attendance?date=${date}`)
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memuat data absensi")
        return
      }

      setRows(data)
      setSelectedRows([])
      if (showToast) toast.success("Data absensi diperbarui")
    } catch (error) {
      console.error("Error loading attendance:", error)
      toast.error("Terjadi kesalahan saat memuat absensi")
    } finally {
      const elapsed = Date.now() - startedAt
      if (elapsed < 600) {
        await new Promise((resolve) => setTimeout(resolve, 600 - elapsed))
      }
      setLoading(false)
      setSyncing(false)
    }
  }

  const navigateDate = (offset: number) => {
    setDate((current) => {
      const [y, m, d] = current.split("-").map(Number)
      const dt = new Date(y, m - 1, d)
      dt.setDate(dt.getDate() + offset)
      const year = dt.getFullYear()
      const month = String(dt.getMonth() + 1).padStart(2, "0")
      const day = String(dt.getDate()).padStart(2, "0")
      return `${year}-${month}-${day}`
    })
    setCurrentPage(1)
  }

  useEffect(() => {
    // Data absensi harus disinkronkan ulang saat tanggal berubah.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAttendance()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  const classrooms = useMemo(
    () => [
      "Semua Kelas",
      ...Array.from(
        new Set(
          rows
            .map((row) => row.classroom)
            .filter((item): item is string => Boolean(item))
        )
      ).sort((a, b) => a.localeCompare(b, "id", { numeric: true })),
    ],
    [rows]
  )

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const matchesQuery = `${row.name} ${row.nis ?? ""}`
        .toLowerCase()
        .includes(query.toLowerCase())
      const matchesClassroom =
        classroom === "Semua Kelas" || row.classroom === classroom
      const matchesStatus = status === "Semua Status" || row.status === status

      return matchesQuery && matchesClassroom && matchesStatus
    })
  }, [classroom, query, rows, status])

  const effectivePageSize =
    pageSize === "all" ? filteredRows.length || 1 : pageSize
  const totalPages = Math.max(
    1,
    Math.ceil(filteredRows.length / effectivePageSize)
  )
  const safeCurrentPage =
    pageSize === "all" ? 1 : Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedRows = filteredRows.slice(
    (safeCurrentPage - 1) * effectivePageSize,
    safeCurrentPage * effectivePageSize
  )
  const paginationFrom =
    filteredRows.length === 0
      ? 0
      : (safeCurrentPage - 1) * effectivePageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * effectivePageSize,
    filteredRows.length
  )
  const hasActiveFilter =
    query.trim() !== "" ||
    classroom !== "Semua Kelas" ||
    status !== "Semua Status" ||
    date !== getTodayDateInJakarta()

  const stats = useMemo(() => {
    const scoped =
      classroom === "Semua Kelas"
        ? rows
        : rows.filter((row) => row.classroom === classroom)
    const total = scoped.length
    const count = (target: AttendanceStatus) =>
      scoped.filter((row) => row.status === target).length
    const present = count("Hadir")

    return {
      total,
      present,
      percent: total ? Math.round((present / total) * 100) : 0,
      sick: count("Sakit"),
      permission: count("Izin"),
      absent: count("Alfa"),
      missing: count("Belum Absen"),
    }
  }, [rows, classroom])

  const handleStatFilter = (nextStatus: AttendanceStatus) => {
    setStatus((current) =>
      current === nextStatus ? "Semua Status" : nextStatus
    )
    setCurrentPage(1)
  }

  const handlePageSizeChange = (value: string | null) => {
    if (!value) return
    setPageSize(
      value === "all"
        ? "all"
        : (Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    )
    setCurrentPage(1)
  }

  const resetFilters = () => {
    setQuery("")
    setClassroom("Semua Kelas")
    setStatus("Semua Status")
    setDate(getTodayDateInJakarta())
    setCurrentPage(1)
  }

  const missingClassrooms = useMemo(() => {
    const grouped = new Map<
      string,
      { classroom: string; missing: number; total: number }
    >()

    for (const row of rows) {
      const key = row.classroom || "Belum ada kelas"
      const current = grouped.get(key) || {
        classroom: key,
        missing: 0,
        total: 0,
      }

      current.total += 1
      if (row.status === "Belum Absen") current.missing += 1
      grouped.set(key, current)
    }

    return Array.from(grouped.values())
      .filter((item) => item.missing > 0)
      .map((item): MissingClassroom => {
        const done = item.total - item.missing
        return {
          classroom: item.classroom,
          missing: item.missing,
          total: item.total,
          done,
          percentDone: item.total ? Math.round((done / item.total) * 100) : 0,
          severity: getMissingSeverity(item.missing, item.total),
        }
      })
      .sort((a, b) => {
        if (b.missing !== a.missing) return b.missing - a.missing
        if (a.percentDone !== b.percentDone)
          return a.percentDone - b.percentDone
        return a.classroom.localeCompare(b.classroom, "id", { numeric: true })
      })
  }, [rows])

  const missingClassroomSummary = useMemo(() => {
    const totalMissingStudents = missingClassrooms.reduce(
      (sum, item) => sum + item.missing,
      0
    )
    const notStartedCount = missingClassrooms.filter(
      (item) => item.severity === "not_started"
    ).length
    const almostDoneCount = missingClassrooms.filter(
      (item) => item.severity === "almost_done"
    ).length
    const mostCritical = missingClassrooms[0] ?? null

    return {
      totalMissingStudents,
      notStartedCount,
      almostDoneCount,
      mostCritical,
    }
  }, [missingClassrooms])

  const allVisibleSelected =
    paginatedRows.length > 0 &&
    paginatedRows.every((row) => selectedRows.includes(row.student_id))

  const saveAttendance = async (
    row: AttendanceRow,
    nextStatus: AttendanceStatus
  ) => {
    if (nextStatus === "Belum Absen") {
      if (row.id) {
        await deleteAttendance(row)
      }
      return
    }

    setSavingStudentId(row.student_id)
    try {
      const response = await fetch("/api/attendance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: row.student_id,
          date,
          status: nextStatus,
          latitude: row.latitude,
          longitude: row.longitude,
          late_minutes: row.late_minutes,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal menyimpan absensi")
        return
      }

      setRows((current) =>
        current.map((item) =>
          item.student_id === row.student_id
            ? {
                ...item,
                id: data.id ?? item.id,
                status: nextStatus,
                attendance_time: data.attendance_time ?? item.attendance_time,
                updated_at: data.updated_at,
              }
            : item
        )
      )
      toast.success(`Absensi ${row.name} disimpan`)
    } catch (error) {
      console.error("Error saving attendance:", error)
      toast.error("Terjadi kesalahan saat menyimpan absensi")
    } finally {
      setSavingStudentId(null)
    }
  }

  const deleteAttendance = async (row: AttendanceRow) => {
    try {
      const response = await fetch("/api/attendance", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, student_id: row.student_id, date }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal menghapus absensi")
        return
      }

      setRows((current) =>
        current.map((item) =>
          item.student_id === row.student_id
            ? {
                ...item,
                id: null,
                status: "Belum Absen",
                late_minutes: null,
                latitude: null,
                longitude: null,
                attendance_time: null,
                updated_at: null,
              }
            : item
        )
      )
      toast.success("Data absensi berhasil dihapus")
    } catch (error) {
      console.error("Error deleting attendance:", error)
      toast.error("Terjadi kesalahan saat menghapus absensi")
    }
  }

  const bulkDeleteAttendance = async () => {
    const selected = rows.filter(
      (row) => selectedRows.includes(row.student_id) && row.id
    )
    await Promise.all(selected.map((row) => deleteAttendance(row)))
    setSelectedRows([])
  }

  const sendDailyReport = async () => {
    setSendingDailyReport(true)

    try {
      const response = await fetch("/api/attendance/daily-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, test_mode: testMode }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal mengirim laporan harian")
        if (data.skipped?.length) {
          data.skipped.forEach(
            (item: { classroom: string; reason: string }) => {
              toast.error(`${item.classroom}: ${item.reason}`)
            }
          )
        }
        return
      }

      const totalSent = data.sent?.length || 0
      const totalSkipped = data.skipped?.length || 0
      const modeLabel = data.test_mode ? " (Mode Test)" : ""
      toast.success(
        `Laporan harian${modeLabel} terkirim ke ${totalSent} kelas${
          totalSkipped ? `, ${totalSkipped} kelas dilewati` : ""
        }`
      )
    } catch (error) {
      console.error("Error sending daily report:", error)
      toast.error("Terjadi kesalahan saat mengirim laporan harian")
    } finally {
      setSendingDailyReport(false)
    }
  }

  const sendReminder = async () => {
    setSendingReminder(true)
    try {
      const response = await fetch("/api/attendance/remind-missing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal mengirim pengingat")
        return
      }

      toast.success(
        `Pengingat terkirim: ${data.total_missing_classes} kelas, ${data.total_missing_students} siswa belum absen`
      )
    } catch (error) {
      console.error("Error sending reminder:", error)
      toast.error("Terjadi kesalahan saat mengirim pengingat")
    } finally {
      setSendingReminder(false)
    }
  }

  const sendMissingNotification = async () => {
    setSendingMissingNotification(true)

    try {
      const response = await fetch("/api/attendance/notify-missing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, test_mode: testMode }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal mengirim daftar siswa belum absen")
        if (data.skipped?.length) {
          data.skipped.forEach(
            (item: { classroom: string; reason: string }) => {
              toast.error(`${item.classroom}: ${item.reason}`)
            }
          )
        }
        return
      }

      const totalSent = data.sent?.length || 0
      const totalSkipped = data.skipped?.length || 0
      const modeLabel = testMode ? " (Mode Test)" : ""
      toast.success(
        `Notifikasi siswa belum absen${modeLabel} terkirim ke ${totalSent} kelas${
          totalSkipped ? `, ${totalSkipped} kelas dilewati` : ""
        }`
      )
    } catch (error) {
      console.error("Error sending missing notification:", error)
      toast.error(
        "Terjadi kesalahan saat mengirim notifikasi siswa belum absen"
      )
    } finally {
      setSendingMissingNotification(false)
    }
  }

  const openSecretaryPreview = async () => {
    setSecPreviewOpen(true)
    setSecPreview(null)
    setSecPreviewLoading(true)
    try {
      const response = await fetch(`/api/attendance/notify-missing-secretary?date=${date}`)
      const data = await response.json()
      if (!response.ok) {
        toast.error(data.error || "Gagal memuat preview sekretaris")
        setSecPreviewOpen(false)
        return
      }
      setSecPreview(data)
    } catch (error) {
      console.error("Error loading secretary preview:", error)
      toast.error("Terjadi kesalahan saat memuat preview")
      setSecPreviewOpen(false)
    } finally {
      setSecPreviewLoading(false)
    }
  }

  const sendToSecretaries = async () => {
    setSecSending(true)
    try {
      const response = await fetch("/api/attendance/notify-missing-secretary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, send: true, test_mode: testMode }),
      })
      const data = await response.json()
      if (!response.ok) {
        toast.error(data.error || "Gagal mengirim ke sekretaris")
        return
      }
      const modeLabel = data.test_mode ? " (Mode Test)" : ""
      toast.success(
        `Terkirim${modeLabel}: ${data.sent} pesan ke sekretaris di ${data.classes} kelas` +
          (data.failed ? `, ${data.failed} gagal` : "") +
          (data.skipped_classes ? `, ${data.skipped_classes} kelas dilewati` : ""),
      )
      setSecPreviewOpen(false)
    } catch (error) {
      console.error("Error sending to secretaries:", error)
      toast.error("Terjadi kesalahan saat mengirim notifikasi sekretaris")
    } finally {
      setSecSending(false)
    }
  }

  const sendGlobalAlfaNotification = async () => {
    setSendingAlfaNotification(true)

    try {
      const response = await fetch("/api/attendance/notify-alfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal mengirim notifikasi alfa global")
        return
      }

      const skippedCount = Array.isArray(data.skipped) ? data.skipped.length : 0
      toast.success(
        `Notifikasi alfa terkirim untuk ${data.count} siswa${
          skippedCount ? `, ${skippedCount} kelas dilewati` : ""
        }`
      )
    } catch (error) {
      console.error("Error sending global alfa notification:", error)
      toast.error("Terjadi kesalahan saat mengirim notifikasi alfa global")
    } finally {
      setSendingAlfaNotification(false)
    }
  }

  const toggleAll = (checked: boolean) => {
    setSelectedRows(checked ? paginatedRows.map((row) => row.student_id) : [])
  }

  const toggleRow = (id: number, checked: boolean) => {
    setSelectedRows((current) =>
      checked ? [...current, id] : current.filter((item) => item !== id)
    )
  }

  if (loading) {
    return (
      <DashboardShell>
        <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
          <Skeleton className="h-28 w-full" />
          <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
          <Skeleton className="h-[520px]" />
        </main>
      </DashboardShell>
    )
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Rekap Absensi
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola input dan rekap absensi harian siswa pada tanggal {date}.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Siswa"
            value={stats.total}
            description="Siswa pada rekap tanggal ini"
            icon={UsersIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
            active={status === "Semua Status"}
            onClick={() => {
              setStatus("Semua Status")
              setCurrentPage(1)
            }}
          />
          <StatCard
            label="Hadir"
            value={stats.present}
            description={`${stats.percent}% dari total siswa`}
            icon={CheckCircle2Icon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
            active={status === "Hadir"}
            onClick={() => handleStatFilter("Hadir")}
          />
          <StatCard
            label="Alfa"
            value={stats.absent}
            description="Siswa tanpa keterangan"
            icon={TriangleAlertIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
            active={status === "Alfa"}
            onClick={() => handleStatFilter("Alfa")}
          />
          <StatCard
            label="Belum Absen"
            value={stats.missing}
            description="Perlu ditindaklanjuti"
            icon={ClockIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
            active={status === "Belum Absen"}
            onClick={() => handleStatFilter("Belum Absen")}
          />
        </section>

        <section className="grid gap-3 xl:grid-cols-[1.1fr_0.9fr_0.8fr]">
          <Card className="shadow-sm">
            <CardHeader className="p-3 pb-1">
              <CardTitle className="text-sm">Statistik Rekap</CardTitle>
              <CardDescription className="flex flex-wrap items-center gap-2 text-xs">
                Klik statistik untuk memfilter data tanggal {date}.
                {syncing ? (
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <Loader2Icon className="size-3.5 animate-spin" />
                    Memuat data...
                  </span>
                ) : null}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 px-3 pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Persentase hadir
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-semibold tracking-tight sm:text-4xl">
                      {stats.percent}%
                    </span>
                    <Badge variant="outline">
                      {stats.present}/{stats.total} siswa
                    </Badge>
                  </div>
                </div>
                <Badge variant="secondary" className="w-fit">
                  <ClockIcon className="size-3.5" />
                  Sinkron database
                </Badge>
              </div>
              <Progress value={stats.percent} />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <StatPill
                  label="Hadir"
                  value={stats.present}
                  tone="present"
                  statusValue="Hadir"
                  active={status === "Hadir"}
                  onSelect={handleStatFilter}
                />
                <StatPill
                  label="Sakit"
                  value={stats.sick}
                  tone="sick"
                  statusValue="Sakit"
                  active={status === "Sakit"}
                  onSelect={handleStatFilter}
                />
                <StatPill
                  label="Izin"
                  value={stats.permission}
                  tone="permission"
                  statusValue="Izin"
                  active={status === "Izin"}
                  onSelect={handleStatFilter}
                />
                <StatPill
                  label="Alfa"
                  value={stats.absent}
                  tone="alpha"
                  statusValue="Alfa"
                  active={status === "Alfa"}
                  onSelect={handleStatFilter}
                />
                <StatPill
                  label="Belum"
                  value={stats.missing}
                  statusValue="Belum Absen"
                  active={status === "Belum Absen"}
                  onSelect={handleStatFilter}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm">
            <CardHeader className="p-3 pb-1">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <CardTitle className="text-sm">Kelas Belum Absen</CardTitle>
                  <CardDescription className="text-xs">
                    Diurutkan dari yang paling banyak belum absen. Klik baris
                    untuk memfilter daftar siswa.
                  </CardDescription>
                </div>
                <Badge
                  variant={
                    missingClassrooms.length ? "destructive" : "secondary"
                  }
                >
                  {missingClassrooms.length} kelas
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5 px-3 pb-3">
              {missingClassrooms.length === 0 ? (
                <div className="flex min-h-24 items-center justify-center rounded-sm border bg-muted/40 p-3 text-center">
                  <div className="space-y-2">
                    <CheckCircle2Icon className="mx-auto size-8 text-primary" />
                    <p className="font-medium">Semua kelas sudah absen</p>
                    <p className="text-sm text-muted-foreground">
                      Tidak ada siswa berstatus belum absen pada tanggal ini.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5 rounded-sm border bg-muted/30 p-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="destructive" className="tabular-nums">
                        {missingClassroomSummary.totalMissingStudents} siswa
                        belum
                      </Badge>
                      {missingClassroomSummary.notStartedCount > 0 ? (
                        <Badge variant="outline" className="tabular-nums">
                          {missingClassroomSummary.notStartedCount} belum mulai
                        </Badge>
                      ) : null}
                      {missingClassroomSummary.almostDoneCount > 0 ? (
                        <Badge variant="secondary" className="tabular-nums">
                          {missingClassroomSummary.almostDoneCount} sisa sedikit
                        </Badge>
                      ) : null}
                    </div>
                    {missingClassroomSummary.mostCritical ? (
                      <p className="text-[11px] text-muted-foreground">
                        Paling kritis:{" "}
                        <span className="font-medium text-foreground">
                          {missingClassroomSummary.mostCritical.classroom}
                        </span>
                        {" · "}
                        <span className="tabular-nums">
                          {missingClassroomSummary.mostCritical.missing} belum
                        </span>
                      </p>
                    ) : null}
                  </div>

                  <div className="max-h-64 space-y-1.5 overflow-x-hidden overflow-y-auto overscroll-contain pr-5">
                    {missingClassrooms.map((item) => {
                      const isActive =
                        classroom === item.classroom && status === "Belum Absen"

                      return (
                        <button
                          key={item.classroom}
                          type="button"
                          className={cn(
                            "box-border w-full max-w-full min-w-0 space-y-1.5 rounded-sm border bg-card px-2.5 py-2 text-left transition-colors hover:bg-muted/60",
                            isActive &&
                              "border-primary bg-primary/5 shadow-[inset_0_0_0_1px] shadow-primary"
                          )}
                          onClick={() => {
                            if (isActive) {
                              setClassroom("Semua Kelas")
                              setStatus("Semua Status")
                            } else {
                              setClassroom(item.classroom)
                              setStatus("Belum Absen")
                            }
                            setCurrentPage(1)
                          }}
                        >
                          <div className="flex min-w-0 items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <p className="min-w-0 truncate text-xs font-medium">
                                  {item.classroom}
                                </p>
                                <Badge
                                  variant={getSeverityBadgeVariant(
                                    item.severity
                                  )}
                                  className="shrink-0 text-[10px]"
                                >
                                  {getSeverityLabel(item.severity)}
                                </Badge>
                              </div>
                              <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                                <span className="font-semibold text-foreground">
                                  {item.missing} belum
                                </span>
                                {" · "}
                                {item.done}/{item.total} sudah (
                                {item.percentDone}%)
                              </p>
                            </div>
                            <span className="shrink-0 text-sm font-semibold text-destructive tabular-nums">
                              {item.missing}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                item.severity === "not_started"
                                  ? "bg-destructive"
                                  : item.severity === "almost_done"
                                    ? "bg-primary"
                                    : "bg-primary/70"
                              )}
                              style={{ width: `${item.percentDone}%` }}
                            />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-sm">
            <CardHeader className="p-3 pb-1">
              <CardTitle className="text-sm">Aksi Cepat WhatsApp</CardTitle>
              <CardDescription className="text-xs">
                Kirim notifikasi dan pengingat ke grup kelas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 px-3 pb-3">
              <div className="flex items-center justify-between rounded-sm border bg-muted/30 px-3 py-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-medium">Mode Test</p>
                  <p className="text-[10px] text-muted-foreground">
                    Kirim ke nomor admin, bukan ke walikelas
                  </p>
                </div>
                <Switch
                  checked={testMode}
                  onCheckedChange={setTestMode}
                  disabled={sendingDailyReport}
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                disabled={sendingAlfaNotification || stats.absent === 0}
                onClick={sendGlobalAlfaNotification}
              >
                {sendingAlfaNotification ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <MessageCircleIcon className="size-3.5" />
                )}
                {sendingAlfaNotification
                  ? "Mengirim notifikasi..."
                  : "Kirim Notifikasi Alfa ke Wali Kelas"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                disabled={sendingDailyReport}
                onClick={sendDailyReport}
              >
                {sendingDailyReport ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <SendIcon className="size-3.5" />
                )}
                {sendingDailyReport
                  ? "Mengirim laporan..."
                  : "Kirim Laporan Harian"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                disabled={sendingMissingNotification || stats.missing === 0}
                onClick={sendMissingNotification}
              >
                {sendingMissingNotification ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <TriangleAlertIcon className="size-3.5" />
                )}
                {sendingMissingNotification
                  ? "Mengirim daftar..."
                  : "Kirim Daftar Siswa Belum Absen"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                disabled={sendingReminder || missingClassrooms.length === 0}
                onClick={sendReminder}
              >
                {sendingReminder ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <UsersIcon className="size-3.5" />
                )}
                {sendingReminder
                  ? "Mengirim pengingat..."
                  : "Ingatkan Kelas Belum Absen"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                disabled={sendingMissingNotification || stats.missing === 0}
                onClick={openSecretaryPreview}
              >
                {secPreviewLoading ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <UserRoundIcon className="size-3.5" />
                )}
                {secPreviewLoading
                  ? "Memuat daftar..."
                  : "Kirim Siswa Belum Absen ke Sekretaris"}
              </Button>
            </CardContent>
          </Card>
        </section>

        <Card className="shadow-sm">
          <CardHeader className="border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle>Daftar Absensi Siswa</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredRows.length} hasil
                  </Badge>
                </div>
                <CardDescription>
                  Filter data berdasarkan nama, NIS, kelas, tanggal, atau status
                  kehadiran.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2 md:shrink-0">
                <BulkAttendanceDialog
                  currentDate={date}
                  rows={rows}
                  onSaved={() => loadAttendance(true)}
                />
                <ReportDialog />
                <SettingsDialog />
                <Button variant="outline" disabled={selectedRows.length === 0}>
                  <DownloadIcon className="size-4" />
                  Export Terpilih
                </Button>
                <BulkDeleteDialog
                  selectedCount={selectedRows.length}
                  onConfirm={bulkDeleteAttendance}
                />
              </div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_160px_160px_auto_auto_auto]">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setCurrentPage(1)
                  }}
                  placeholder="Cari nama siswa atau NIS..."
                  className="pl-9"
                />
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => navigateDate(-1)}
                  aria-label="Tanggal sebelumnya"
                >
                  <ChevronLeftIcon className="size-4" />
                </Button>
                <Input
                  id="attendance-date-filter"
                  type="date"
                  value={date}
                  onChange={(event) => {
                    setDate(event.target.value)
                    setCurrentPage(1)
                  }}
                  aria-label="Filter tanggal rekap"
                />
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => navigateDate(1)}
                  aria-label="Tanggal berikutnya"
                >
                  <ChevronRightIcon className="size-4" />
                </Button>
              </div>
              <Select
                value={classroom}
                onValueChange={(value) => {
                  setClassroom(value)
                  setCurrentPage(1)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih kelas" />
                </SelectTrigger>
                <SelectContent>
                  {classrooms.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={status}
                onValueChange={(value) => {
                  setStatus(value as "Semua Status" | AttendanceStatus)
                  setCurrentPage(1)
                }}
              >
                <SelectTrigger>
                  <FilterIcon className="size-4" />
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Semua Status">Semua Status</SelectItem>
                  {statusOptions.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDate(getTodayDateInJakarta())
                  setCurrentPage(1)
                }}
              >
                Hari Ini
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => loadAttendance(true)}
                disabled={syncing}
                aria-label="Refresh data"
              >
                <RefreshCwIcon
                  className={cn("size-4", syncing && "animate-spin")}
                />
              </Button>
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                onClick={resetFilters}
                disabled={!hasActiveFilter}
              >
                <RotateCcwIcon className="size-4" />
                Reset
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="relative overflow-x-auto overflow-y-hidden rounded-sm border">
              {syncing ? (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70 backdrop-blur-sm">
                  <div className="flex items-center gap-2 rounded-sm border bg-card px-4 py-2 text-sm shadow-sm">
                    <Loader2Icon className="size-4 animate-spin text-primary" />
                    Memuat rekap tanggal terpilih...
                  </div>
                </div>
              ) : null}
              <Table className={cn(syncing && "opacity-50")}>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allVisibleSelected}
                        onCheckedChange={(checked) =>
                          toggleAll(Boolean(checked))
                        }
                        aria-label="Pilih semua baris"
                      />
                    </TableHead>
                    <TableHead>Nama Siswa</TableHead>
                    <TableHead>Kelas</TableHead>
                    <TableHead className="w-20">Foto Absen</TableHead>
                    <TableHead>Input Absensi</TableHead>
                    <TableHead>Jam Absen</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRows.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={7} className="h-48 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                          <div className="rounded-full bg-muted p-4">
                            <CalendarCheckIcon className="size-7" />
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium text-foreground">
                              {hasActiveFilter
                                ? "Tidak ada hasil yang cocok"
                                : "Belum ada data absensi"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau atur ulang filter."
                                : "Data absensi akan tampil setelah dimuat."}
                            </p>
                          </div>
                          {hasActiveFilter ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={resetFilters}
                            >
                              <RotateCcwIcon className="size-4" />
                              Reset filter
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedRows.map((row) => (
                      <TableRow
                        key={row.student_id}
                        className="transition-colors hover:bg-muted/40"
                        data-state={
                          selectedRows.includes(row.student_id)
                            ? "selected"
                            : undefined
                        }
                      >
                        <TableCell>
                          <Checkbox
                            checked={selectedRows.includes(row.student_id)}
                            onCheckedChange={(checked) =>
                              toggleRow(row.student_id, Boolean(checked))
                            }
                            aria-label={`Pilih ${row.name}`}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{row.name}</div>
                          <div className="text-sm text-muted-foreground">
                            NIS {row.nis || "-"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>{row.classroom || "Belum ada kelas"}</div>
                          <div className="text-sm text-muted-foreground">
                            {row.homeroom || "-"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <AttendancePhotoCell
                            photoUrl={row.photo_url}
                            name={row.name}
                            date={date}
                          />
                        </TableCell>
                        <TableCell>
                          <AttendanceButtons
                            row={row}
                            isSaving={savingStudentId === row.student_id}
                            onSave={saveAttendance}
                          />
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {getAttendanceTime(row)}
                        </TableCell>
                        <TableCell className="text-right">
                          <RowActions
                            row={row}
                            date={date}
                            onSave={saveAttendance}
                            onDelete={deleteAttendance}
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col items-center justify-between gap-3 md:flex-row">
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <p className="text-sm text-muted-foreground">
                Menampilkan{" "}
                <span className="font-medium text-foreground">
                  {paginationFrom}
                </span>
                –
                <span className="font-medium text-foreground">
                  {paginationTo}
                </span>{" "}
                dari{" "}
                <span className="font-medium text-foreground">
                  {filteredRows.length}
                </span>{" "}
                entri. {selectedRows.length} dipilih.
              </p>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  Per halaman
                </span>
                <Select
                  value={String(pageSize)}
                  onValueChange={handlePageSizeChange}
                >
                  <SelectTrigger
                    className="h-8 w-[90px]"
                    aria-label="Jumlah data per halaman"
                  >
                    <SelectValue
                      placeholder={
                        pageSize === "all" ? "All" : String(pageSize)
                      }
                    />
                  </SelectTrigger>
                  <SelectContent align="end" position="popper">
                    {PAGE_SIZE_OPTIONS.map((option) => (
                      <SelectItem key={option} value={String(option)}>
                        {option === "all" ? "All" : option}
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
                        safeCurrentPage === 1
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                      onClick={(event) => {
                        event.preventDefault()
                        setCurrentPage((page) => Math.max(1, page - 1))
                      }}
                    />
                  </PaginationItem>
                  {pageRange.map((page, index) =>
                    page === "..." ? (
                      <PaginationItem key={`ellipsis-${index}`}>
                        <PaginationEllipsis />
                      </PaginationItem>
                    ) : (
                      <PaginationItem key={page}>
                        <PaginationLink
                          href="#"
                          isActive={page === safeCurrentPage}
                          onClick={(event) => {
                            event.preventDefault()
                            setCurrentPage(page)
                          }}
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    )
                  )}
                  <PaginationItem>
                    <PaginationNext
                      href="#"
                      text="Berikutnya"
                      className={
                        safeCurrentPage === totalPages
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                      onClick={(event) => {
                        event.preventDefault()
                        setCurrentPage((page) => Math.min(totalPages, page + 1))
                      }}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            ) : null}
          </CardFooter>
        </Card>

        {/* Preview + konfirmasi kirim WA sekretaris (2-langkah, tidak auto-fire) */}
        <AlertDialog open={secPreviewOpen} onOpenChange={(open) => {
          if (!open && !secSending) {
            setSecPreviewOpen(false)
            setSecPreview(null)
          }
        }}>
          <AlertDialogContent className="max-h-[85vh] overflow-y-auto">
            <AlertDialogHeader>
              <AlertDialogTitle>Kirim daftar siswa belum absen ke sekretaris?</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-2">
                  {secPreviewLoading ? (
                    <p className="flex items-center gap-2">
                      <Loader2Icon className="size-4 animate-spin" />
                      Memuat daftar sekretaris…
                    </p>
                  ) : secPreview ? (
                    <>
                      <p>
                        Tanggal <b>{secPreview.date}</b> —{" "}
                        <b>{secPreview.total_students}</b> siswa belum absen di{" "}
                        <b>{secPreview.total_classes}</b> kelas. Pesan terkirim ke{" "}
                        <b>{secPreview.total_recipients}</b> nomor sekretaris
                        {testMode ? " (MODE TEST: semua ke nomor admin)" : ""}.
                      </p>
                      <div className="max-h-60 space-y-1.5 overflow-y-auto rounded-sm border p-2 text-left">
                        {secPreview.per_class.map((c) => (
                          <div key={c.classroom_id} className="text-xs">
                            <span className="font-semibold">{c.classroom}</span>{" "}
                            <span className="text-muted-foreground">
                              ({c.missing} belum absen →{" "}
                              {c.secretaries.map((s) => `${s.name} ${s.phone}`).join(", ")})
                            </span>
                          </div>
                        ))}
                        {secPreview.skipped.length ? (
                          <p className="border-t pt-1.5 text-[11px] text-muted-foreground">
                            Dilewati: {secPreview.skipped.map((s) => s.classroom).join(", ")}
                          </p>
                        ) : null}
                      </div>
                    </>
                  ) : null}
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={secSending}>Batal</AlertDialogCancel>
              <AlertDialogAction
                disabled={secPreviewLoading || !secPreview?.total_recipients || secSending}
                onClick={(e) => {
                  e.preventDefault()
                  sendToSecretaries()
                }}
              >
                {secSending ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <SendIcon className="size-4" />
                )}
                {secSending
                  ? "Mengirim…"
                  : `Kirim ke ${secPreview?.total_recipients ?? 0} sekretaris`}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </DashboardShell>
  )
}

function getMissingSeverity(missing: number, total: number): MissingSeverity {
  if (total > 0 && missing === total) return "not_started"
  if (missing <= 3) return "almost_done"
  return "partial"
}

function getSeverityLabel(severity: MissingSeverity) {
  if (severity === "not_started") return "Belum mulai"
  if (severity === "almost_done") return "Sisa sedikit"
  return "Sebagian"
}

function getSeverityBadgeVariant(
  severity: MissingSeverity
): "destructive" | "secondary" | "outline" {
  if (severity === "not_started") return "destructive"
  if (severity === "almost_done") return "secondary"
  return "outline"
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  accent,
  ringClass,
  active,
  onClick,
}: {
  label: string
  value: number
  description: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  ringClass: string
  active?: boolean
  onClick?: () => void
}) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden shadow-sm transition-shadow",
        onClick && "cursor-pointer hover:shadow-md",
        active && "ring-2 ring-ring/40",
        !active && ringClass
      )}
      onClick={onClick}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-100",
          accent
        )}
      />
      <CardHeader className="relative p-3 pb-1">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
              {label}
            </p>
            <p className="text-xl font-semibold tracking-tight tabular-nums md:text-2xl">
              {value.toLocaleString("id-ID")}
            </p>
          </div>
          <div
            className={cn(
              "flex size-7 items-center justify-center rounded-sm bg-background/80 ring-1 ring-foreground/5 backdrop-blur",
              accent
                .split(" ")
                .find((className) => className.startsWith("text-")) ?? ""
            )}
          >
            <Icon className="size-3.5" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="relative px-3 pt-0 pb-3">
        <p className="text-[10px] text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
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

function StatPill({
  label,
  value,
  tone,
  statusValue,
  active,
  onSelect,
}: {
  label: string
  value: number
  tone?: "present" | "sick" | "permission" | "alpha"
  statusValue: AttendanceStatus
  active: boolean
  onSelect: (status: AttendanceStatus) => void
}) {
  const borderColor =
    tone === "present"
      ? "var(--attendance-present)"
      : tone === "sick"
        ? "var(--attendance-sick)"
        : tone === "permission"
          ? "var(--attendance-permission)"
          : tone === "alpha"
            ? "var(--destructive)"
            : undefined

  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={active}
      className={cn(
        "h-auto flex-col gap-1 rounded-sm border-2 bg-card p-3 text-center hover:bg-muted/60",
        active && "bg-muted ring-2 ring-ring/30"
      )}
      style={borderColor ? { borderColor } : undefined}
      onClick={() => onSelect(statusValue)}
    >
      <span className="text-sm font-normal text-muted-foreground">{label}</span>
      <span
        className={cn(
          "text-2xl font-semibold tracking-tight text-foreground",
          tone === "alpha" && "text-destructive"
        )}
      >
        {value}
      </span>
    </Button>
  )
}

function AttendancePhotoCell({
  photoUrl,
  name,
  date,
}: {
  photoUrl: string | null
  name: string
  date: string
}) {
  if (!photoUrl) {
    return <span className="text-muted-foreground">-</span>
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="relative inline-block size-10 overflow-hidden rounded-sm border bg-muted ring-1 ring-foreground/10 transition-colors hover:ring-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={`Lihat foto absen ${name}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoUrl}
            alt={`Foto absen ${name}`}
            className="size-full object-cover"
            loading="lazy"
          />
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Foto Absen · {name}</DialogTitle>
          <DialogDescription>
            Bukti foto yang terekam saat siswa melakukan absensi pada tanggal{" "}
            {date}.
          </DialogDescription>
        </DialogHeader>
        <div className="overflow-hidden rounded-sm border bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoUrl}
            alt={`Foto absen ${name}`}
            className="mx-auto max-h-[70vh] w-auto object-contain"
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

function AttendanceButtons({
  row,
  isSaving,
  onSave,
}: {
  row: AttendanceRow
  isSaving: boolean
  onSave: (row: AttendanceRow, status: AttendanceStatus) => void
}) {
  const buttons: Array<{ label: string; status: AttendanceStatus }> = [
    { label: "H", status: "Hadir" },
    { label: "S", status: "Sakit" },
    { label: "I", status: "Izin" },
    { label: "A", status: "Alfa" },
  ]

  return (
    <ButtonGroup>
      {buttons.map((item) => {
        const isActive = row.status === item.status

        return (
          <Button
            key={item.status}
            type="button"
            size="sm"
            variant="outline"
            disabled={isSaving}
            aria-pressed={isActive}
            data-active={isActive}
            title={item.status}
            style={getAttendanceButtonStyle(item.status, isActive)}
            onClick={() => onSave(row, item.status)}
          >
            {isSaving && isActive ? (
              <Loader2Icon className="size-3.5 animate-spin" />
            ) : null}
            {item.label}
          </Button>
        )
      })}
    </ButtonGroup>
  )
}

function getAttendanceButtonStyle(
  status: AttendanceStatus,
  isActive: boolean
): CSSProperties {
  const token = getAttendanceColorToken(status)
  const foreground = getAttendanceForegroundToken(status)

  return {
    borderColor: `var(${token})`,
    backgroundColor: isActive
      ? `var(${token})`
      : `color-mix(in oklch, var(${token}) 14%, transparent)`,
    color: isActive ? `var(${foreground})` : `var(${token})`,
  }
}

function getAttendanceColorToken(status: AttendanceStatus) {
  if (status === "Hadir") return "--attendance-present"
  if (status === "Sakit") return "--attendance-sick"
  if (status === "Izin") return "--attendance-permission"
  return "--destructive"
}

function getAttendanceForegroundToken(status: AttendanceStatus) {
  if (status === "Hadir") return "--attendance-present-foreground"
  if (status === "Sakit") return "--attendance-sick-foreground"
  if (status === "Izin") return "--attendance-permission-foreground"
  return "--background"
}

function getAttendanceTime(row: AttendanceRow) {
  if (row.status === "Belum Absen") return "-"

  return row.attendance_time || "-"
}

function RowActions({
  row,
  date,
  onSave,
  onDelete,
}: {
  row: AttendanceRow
  date: string
  onSave: (row: AttendanceRow, status: AttendanceStatus) => void
  onDelete: (row: AttendanceRow) => void
}) {
  const [mapOpen, setMapOpen] = useState(false)
  const [violationOpen, setViolationOpen] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm">
            <MoreHorizontalIcon className="size-4" />
            <span className="sr-only">Buka aksi</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Aksi Absensi</DropdownMenuLabel>
          <DropdownMenuItem
            onClick={() => {
              if (row.latitude && row.longitude) {
                setMapOpen(true)
              } else {
                toast.info("Koordinat belum tersedia")
              }
            }}
          >
            <MapPinIcon className="size-4" />
            Detail koordinat
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onSave(row, "Hadir")}>
            <CheckCircle2Icon className="size-4" />
            Tandai hadir
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setViolationOpen(true)}>
            <ShieldAlertIcon className="size-4" />
            Input pelanggaran
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive"
            onClick={() => onDelete(row)}
            disabled={!row.id}
          >
            <Trash2Icon className="size-4" />
            Hapus absensi
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ViolationInputDialog
        open={violationOpen}
        onOpenChange={setViolationOpen}
        student={{ id: row.student_id, name: row.name, nis: row.nis }}
        date={date}
      />
      <Dialog open={mapOpen} onOpenChange={setMapOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Lokasi Absensi</DialogTitle>
            <DialogDescription>
              {row.name}, {row.classroom} — {row.latitude}, {row.longitude}
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-hidden rounded-sm border">
            <iframe
              src={
                "https://www.google.com/maps?q=" +
                row.latitude +
                "," +
                row.longitude +
                "&t=k&z=18&output=embed"
              }
              width="100%"
              height="400"
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="block"
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

type ViolationTypeOption = {
  id: string
  name: string
  points: number
  level: string | null
  category_name: string | null
}

const ALFA_VIOLATION_TYPE: ViolationTypeOption = {
  id: "2",
  name: "Siswa tidak masuk tanpa keterangan",
  points: 7,
  level: null,
  category_name: null,
}

function ViolationInputDialog({
  open,
  onOpenChange,
  student,
  date,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  student: { id: number; name: string; nis: string | null }
  date: string
}) {
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    setSaving(true)
    try {
      const response = await fetch("/api/violations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_ids: [student.id],
          violation_type_id: Number(ALFA_VIOLATION_TYPE.id),
          date,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal menyimpan pelanggaran")
        return
      }

      toast.success(`Pelanggaran ${ALFA_VIOLATION_TYPE.name} dicatat`, {
        description: `${student.name} · ${date}`,
      })
      onOpenChange(false)
    } catch (error) {
      console.error("Error creating violation:", error)
      toast.error("Terjadi kesalahan saat menyimpan pelanggaran")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Input Pelanggaran</DialogTitle>
          <DialogDescription>
            Catat pelanggaran untuk {student.name} (NIS {student.nis || "-"})
            pada tanggal {date}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="flex items-center justify-between rounded-sm border bg-muted/40 px-3 py-2.5">
            <div className="space-y-0.5">
              <p className="text-sm font-medium">{ALFA_VIOLATION_TYPE.name}</p>
              <p className="text-xs text-muted-foreground">
                Siswa tidak masuk tanpa keterangan
              </p>
            </div>
            <Badge variant="outline">{ALFA_VIOLATION_TYPE.points} poin</Badge>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : null}
            Simpan Pelanggaran
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function BulkAttendanceDialog({
  currentDate,
  rows,
  onSaved,
}: {
  currentDate: string
  rows: AttendanceRow[]
  onSaved: () => void
}) {
  const [open, setOpen] = useState(false)
  const [bulkDate, setBulkDate] = useState(currentDate)
  const [classroomId, setClassroomId] = useState("")
  const [bulkRows, setBulkRows] = useState<AttendanceRow[]>(rows)
  const [bulkStatuses, setBulkStatuses] = useState<
    Record<number, AttendanceStatus>
  >({})
  const [loadingRows, setLoadingRows] = useState(false)
  const [saving, setSaving] = useState(false)

  const classroomOptions = useMemo(
    () =>
      Array.from(
        new Map(
          bulkRows
            .filter((row) => row.classroom_id && row.classroom)
            .map((row) => [
              String(row.classroom_id),
              {
                id: String(row.classroom_id),
                name: row.classroom || "Tanpa Kelas",
              },
            ])
        ).values()
      ).sort((a, b) => a.name.localeCompare(b.name, "id", { numeric: true })),
    [bulkRows]
  )

  const selectedStudents = useMemo(
    () =>
      bulkRows.filter((row) => String(row.classroom_id || "") === classroomId),
    [bulkRows, classroomId]
  )

  const loadBulkRows = async (targetDate: string) => {
    setLoadingRows(true)
    try {
      const response = await fetch(`/api/attendance?date=${targetDate}`)
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memuat data kelas")
        return
      }

      setBulkRows(data)
      setBulkStatuses({})
    } catch (error) {
      console.error("Error loading bulk attendance:", error)
      toast.error("Terjadi kesalahan saat memuat data kelas")
    } finally {
      setLoadingRows(false)
    }
  }

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) {
      setBulkDate(currentDate)
      setBulkRows(rows)
      setBulkStatuses({})
    }
  }

  const applyStatusToAll = (nextStatus: AttendanceStatus) => {
    setBulkStatuses(
      Object.fromEntries(
        selectedStudents.map((student) => [student.student_id, nextStatus])
      )
    )
  }

  const saveBulkAttendance = async () => {
    if (!classroomId) {
      toast.error("Pilih kelas terlebih dahulu")
      return
    }

    if (selectedStudents.length === 0) {
      toast.error("Tidak ada siswa pada kelas terpilih")
      return
    }

    setSaving(true)
    try {
      const response = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroom_id: Number(classroomId),
          date: bulkDate,
          entries: selectedStudents.map((student) => ({
            student_id: student.student_id,
            status:
              bulkStatuses[student.student_id] || student.status || "Hadir",
          })),
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal menyimpan bulk absensi")
        return
      }

      toast.success("Bulk absensi berhasil disimpan")
      setOpen(false)
      onSaved()
    } catch (error) {
      console.error("Error saving bulk attendance:", error)
      toast.error("Terjadi kesalahan saat menyimpan bulk absensi")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <UsersIcon className="size-4" />
          Bulk Absensi
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-4xl">
        <DialogHeader className="shrink-0">
          <DialogTitle>Bulk Absensi Kelas</DialogTitle>
          <DialogDescription>
            Pilih kelas dan tanggal, tandai semua hadir, lalu ubah status siswa
            tertentu bila diperlukan.
          </DialogDescription>
        </DialogHeader>
        <div className="grid shrink-0 gap-4 md:grid-cols-[180px_1fr]">
          <div className="space-y-2">
            <Label htmlFor="bulk-date">Tanggal</Label>
            <Input
              id="bulk-date"
              type="date"
              value={bulkDate}
              onChange={(event) => {
                const nextDate = event.target.value
                setBulkDate(nextDate)
                loadBulkRows(nextDate)
              }}
            />
          </div>
          <div className="space-y-2">
            <Label>Kelas</Label>
            <Select
              value={classroomId}
              onValueChange={(value) => {
                setClassroomId(value)
                const students = bulkRows.filter(
                  (row) => String(row.classroom_id || "") === value
                )
                setBulkStatuses(
                  Object.fromEntries(
                    students.map((student) => [student.student_id, "Hadir"])
                  )
                )
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Pilih kelas" />
              </SelectTrigger>
              <SelectContent>
                {classroomOptions.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-sm border bg-card p-3">
          <span className="text-sm text-muted-foreground">Pilih cepat:</span>
          {(["Hadir", "Sakit", "Izin", "Alfa"] as AttendanceStatus[]).map(
            (item) => (
              <Button
                key={item}
                type="button"
                size="sm"
                variant={item === "Hadir" ? "default" : "outline"}
                disabled={!classroomId || loadingRows}
                onClick={() => applyStatusToAll(item)}
              >
                {item === "Hadir" ? "Hadir Semua" : item}
              </Button>
            )
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-auto rounded-sm border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama Siswa</TableHead>
                <TableHead>Status Saat Ini</TableHead>
                <TableHead className="w-56">Status Baru</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingRows ? (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="h-28 text-center text-muted-foreground"
                  >
                    Memuat data kelas...
                  </TableCell>
                </TableRow>
              ) : selectedStudents.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="h-28 text-center text-muted-foreground"
                  >
                    Pilih kelas untuk menampilkan daftar siswa.
                  </TableCell>
                </TableRow>
              ) : (
                selectedStudents.map((student) => (
                  <TableRow key={student.student_id}>
                    <TableCell>
                      <div className="font-medium">{student.name}</div>
                      <div className="text-sm text-muted-foreground">
                        NIS {student.nis || "-"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{student.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <ButtonGroup>
                        {(
                          [
                            "Hadir",
                            "Sakit",
                            "Izin",
                            "Alfa",
                          ] as AttendanceStatus[]
                        ).map((item) => {
                          const selectedStatus =
                            bulkStatuses[student.student_id] || student.status
                          const isActive = selectedStatus === item

                          return (
                            <Button
                              key={item}
                              type="button"
                              size="sm"
                              variant="outline"
                              aria-pressed={isActive}
                              data-active={isActive}
                              title={item}
                              style={getAttendanceButtonStyle(item, isActive)}
                              onClick={() =>
                                setBulkStatuses((current) => ({
                                  ...current,
                                  [student.student_id]: item,
                                }))
                              }
                            >
                              {item.charAt(0)}
                            </Button>
                          )
                        })}
                      </ButtonGroup>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <DialogFooter className="shrink-0">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Batal
          </Button>
          <Button
            onClick={saveBulkAttendance}
            disabled={saving || loadingRows || !classroomId}
          >
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : null}
            Simpan Bulk Absensi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function SettingsDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <SettingsIcon className="size-4" />
          Pengaturan
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Pengaturan Kebijakan Absensi</DialogTitle>
          <DialogDescription>
            Atur lokasi sekolah, radius GPS, blokir libur nasional, dan jam
            operasional.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="flex min-h-56 items-center justify-center rounded-sm border bg-muted/40 text-center">
            <div className="space-y-2 px-4 sm:px-6">
              <MapPinIcon className="mx-auto size-8 text-muted-foreground" />
              <p className="font-medium">
                Map picker tersedia di halaman konfigurasi.
              </p>
              <p className="text-sm text-muted-foreground">
                Gunakan halaman Konfigurasi Presensi untuk memilih titik GPS
                secara detail.
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="start-time">Jam Mulai</Label>
              <Input id="start-time" type="time" defaultValue="06:30" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deadline-time">Deadline</Label>
              <Input id="deadline-time" type="time" defaultValue="07:00" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="radius">Radius (meter)</Label>
              <Input id="radius" type="number" defaultValue="100" />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-sm border p-4">
            <div>
              <Label>Validasi GPS aktif</Label>
              <p className="text-sm text-muted-foreground">
                Presensi hanya sah di dalam radius sekolah.
              </p>
            </div>
            <Switch defaultChecked />
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={() =>
              toast.success(
                "Gunakan halaman Konfigurasi Presensi untuk menyimpan permanen"
              )
            }
          >
            Simpan Pengaturan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ReportDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <MessageCircleIcon className="size-4" />
          Laporan WA
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Kirim Laporan Belum Absen</DialogTitle>
          <DialogDescription>
            Sistem akan mengirim rekap kelas yang belum melakukan absensi ke
            grup WhatsApp terkait.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-sm border bg-card p-4">
          <div className="flex items-start gap-3">
            <div className="rounded-sm bg-secondary p-2 text-secondary-foreground">
              <TriangleAlertIcon className="size-5" />
            </div>
            <div>
              <p className="font-medium">Konfirmasi pengiriman laporan</p>
              <p className="text-sm text-muted-foreground">
                Pastikan pengaturan WhatsApp dan group ID kelas sudah lengkap.
              </p>
            </div>
          </div>
        </div>
        <Textarea placeholder="Tambahkan pesan opsional untuk wali kelas..." />
        <DialogFooter>
          <Button
            onClick={() =>
              toast.info(
                "Integrasi WA endpoint belum disambungkan di halaman ini"
              )
            }
          >
            <SendIcon className="size-4" />
            Kirim Sekarang
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function BulkDeleteDialog({
  selectedCount,
  onConfirm,
}: {
  selectedCount: number
  onConfirm: () => void
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" disabled={selectedCount === 0}>
          <Trash2Icon className="size-4" />
          Hapus Terpilih
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <Trash2Icon className="size-5" />
          </AlertDialogMedia>
          <AlertDialogTitle>Hapus data absensi terpilih?</AlertDialogTitle>
          <AlertDialogDescription>
            {selectedCount} data akan dihapus dari rekap tanggal terpilih.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Separator />
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive/10 text-destructive hover:bg-destructive/20"
            onClick={onConfirm}
          >
            Hapus
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
