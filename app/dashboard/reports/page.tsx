"use client"

import { useEffect, useMemo, useState } from "react"
import {
  AwardIcon,
  CalendarCheckIcon,
  CheckIcon,
  DownloadIcon,
  FileTextIcon,
  GiftIcon,
  InfoIcon,
  Loader2Icon,
  MessageCircleIcon,
  PhoneIcon,
  RotateCcwIcon,
  SearchIcon,
  SendIcon,
  ShieldAlertIcon,
  SparklesIcon,
  UserRoundIcon,
  UsersIcon,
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
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

import { DashboardShell } from "@/components/dashboard-shell"
import { logExportActivity } from "@/lib/activity-log-client"
import { exportAttendanceToExcel } from "@/lib/excel-utils"
import { generateViolationPDF } from "@/lib/pdf-utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { Tabs, TabsContent } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

const allClassrooms = "all"
const allMonths = "all"
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

const MONTH_OPTIONS = [
  { value: "01", label: "Januari" },
  { value: "02", label: "Februari" },
  { value: "03", label: "Maret" },
  { value: "04", label: "April" },
  { value: "05", label: "Mei" },
  { value: "06", label: "Juni" },
  { value: "07", label: "Juli" },
  { value: "08", label: "Agustus" },
  { value: "09", label: "September" },
  { value: "10", label: "Oktober" },
  { value: "11", label: "November" },
  { value: "12", label: "Desember" },
]

function getTodayDateInJakarta() {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).format(new Date())
}

function getMonthStart() {
  const today = getTodayDateInJakarta()
  return `${today.slice(0, 8)}01`
}

type Classroom = {
  id: string
  name: string
}

type PointReport = {
  id: string
  name: string
  nis: string | null
  classroom_id: string | null
  classroom: string | null
  violation_points: number
  reward_points: number
  total_points: number
}

type AttendanceReport = {
  id: string
  name: string
  nis: string | null
  classroom_id: string | null
  classroom: string | null
  hadir: number
  sakit: number
  izin: number
  alfa: number
  total: number
  daily: Record<string, string>
}

type MissingAttendanceRow = {
  id: string
  name: string
  nis: string | null
  classroom_id: string | null
  classroom: string | null
  expected: number
  present: number
  missing: number
  missing_dates: string[]
}

type PointDetail = {
  id: string
  date: string
  name: string
  points: number
  type: "pelanggaran" | "reward"
  level: string | null
  category_name: string | null
}

function formatDate(value: string) {
  if (!value) return "-"
  const dateStr = value.slice(0, 10)
  const [year, month, day] = dateStr.split("-").map(Number)
  if (!year || !month || !day) return value
  const d = new Date(Date.UTC(year, month - 1, day))
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d)
}

// Baris utama: 3 tombol, 1 baris, 3 kolom.
const TAB_ITEMS = [
  { value: "attendance", label: "Absensi", icon: CalendarCheckIcon },
  { value: "missing-attendance", label: "Belum Absen", icon: ShieldAlertIcon },
  { value: "points", label: "Poin", icon: AwardIcon },
  { value: "monthly-report", label: "Bulanan", icon: MessageCircleIcon },
] as const

// Sub-tampilan di dalam "Absensi" — 1 baris, 3 kolom.
const ATTENDANCE_TABS = [
  { value: "attendance", label: "Semua", icon: UsersIcon },
  { value: "low-attendance", label: "Rendah", icon: ShieldAlertIcon },
  { value: "perfect-attendance", label: "100%", icon: SparklesIcon },
  { value: "most-alfa", label: "Terbanyak Alfa", icon: ShieldAlertIcon },
] as const

const ATTENDANCE_VALUES: ReportTab[] = [
  "attendance",
  "low-attendance",
  "perfect-attendance",
  "most-alfa",
]

type ReportTab =
  | (typeof TAB_ITEMS)[number]["value"]
  | (typeof ATTENDANCE_TABS)[number]["value"]

export default function ReportsPage() {
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [pointReports, setPointReports] = useState<PointReport[]>([])
  const [attendanceReports, setAttendanceReports] = useState<
    AttendanceReport[]
  >([])
  const [selectedClassroom, setSelectedClassroom] = useState(allClassrooms)
  const [selectedMonth, setSelectedMonth] = useState(allMonths)
  const [startDate, setStartDate] = useState(getMonthStart())
  const [endDate, setEndDate] = useState(getTodayDateInJakarta())
  const [query, setQuery] = useState("")
  const [activeTab, setActiveTab] = useState<ReportTab>("attendance")
  const [attendancePage, setAttendancePage] = useState(1)
  const [lowAttendancePage, setLowAttendancePage] = useState(1)
  const [perfectAttendancePage, setPerfectAttendancePage] = useState(1)
  const [mostAlfaPage, setMostAlfaPage] = useState(1)
  // Reward "Kehadiran 100% 2 bulan" — reward_type id=31, 20 poin
  const PERFECT_REWARD_TYPE_ID = 31
  const PERFECT_REWARD_POINTS = 20
  const [perfectRewardedIds, setPerfectRewardedIds] = useState<Set<number>>(
    new Set()
  )
  const [perfectRewardTarget, setPerfectRewardTarget] =
    useState<AttendanceReport | null>(null)
  const [perfectRewardLoading, setPerfectRewardLoading] = useState(false)
  const [perfectRewardSending, setPerfectRewardSending] = useState(false)
  const [pointsPage, setPointsPage] = useState(1)

  // Laporan Bulanan state (tab monthly-report)
  // Default: bulan sebelumnya dalam zona Asia/Jakarta, supaya konsisten dengan cron.
  const todayJakartaForState = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
  const tjYearS = Number(todayJakartaForState.slice(0, 4))
  const tjMonthS = Number(todayJakartaForState.slice(5, 7))
  const defaultMrMonth = tjMonthS === 1 ? 12 : tjMonthS - 1
  const defaultMrYear = tjMonthS === 1 ? tjYearS - 1 : tjYearS
  const [mrClassroomId, setMrClassroomId] = useState<string>("")
  const [mrMonth, setMrMonth] = useState(defaultMrMonth)
  const [mrYear, setMrYear] = useState(defaultMrYear)
  const [mrLoading, setMrLoading] = useState(false)
  const [mrSending, setMrSending] = useState(false)
  const [mrPreview, setMrPreview] = useState<{
    period: string
    range: { start: string; end: string }
    classroom: {
      id: number
      name: string
      wali: string | null
      wa: string | null
    }
    summary: {
      total_siswa: number
      total_hadir: number
      total_sakit: number
      total_izin: number
      total_alfa: number
    }
    rows: {
      studentId: number
      nis: string
      name: string
      hadir: number
      sakit: number
      izin: number
      alfa: number
    }[]
  } | null>(null)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  // Tab "Belum Absen" — siswa tanpa record absensi pada hari efektif kelasnya.
  const [missingRows, setMissingRows] = useState<MissingAttendanceRow[]>([])
  const [missingLoading, setMissingLoading] = useState(false)
  const [missingLoaded, setMissingLoaded] = useState(false)
  const [missingPage, setMissingPage] = useState(1)
  const [missingSummary, setMissingSummary] = useState<{
    total_students: number
    incomplete_students: number
  } | null>(null)
  const [selectedStudent, setSelectedStudent] = useState<PointReport | null>(
    null
  )
  const [pointDetails, setPointDetails] = useState<PointDetail[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [pdfLoadingStudentId, setPdfLoadingStudentId] = useState<string | null>(
    null
  )
  const [excelLoading, setExcelLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)

  const loadViolationDetails = async (student: PointReport) => {
    setSelectedStudent(student)
    setDetailLoading(true)
    try {
      const response = await fetch(
        `/api/reports/student-detail?student_id=${student.id}`
      )
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memuat detail poin")
        return
      }

      const details: PointDetail[] = [
        ...(data.violations ?? []).map(
          (v: {
            id: string
            date: string
            name: string
            points: number
            level: string | null
            category_name?: string | null
          }) => ({
            id: `v-${v.id}`,
            date: v.date,
            name: v.name,
            points: Math.abs(Number(v.points) || 0) * -1,
            type: "pelanggaran" as const,
            level: v.level ?? null,
            category_name: v.category_name ?? null,
          })
        ),
        ...(data.rewards ?? []).map(
          (r: {
            id: string
            date: string
            name: string
            points: number
            level?: string | null
            category_name?: string | null
          }) => ({
            id: `r-${r.id}`,
            date: r.date,
            name: r.name,
            points: Math.abs(Number(r.points) || 0),
            type: "reward" as const,
            level: r.level ?? null,
            category_name: r.category_name ?? null,
          })
        ),
      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

      setPointDetails(details)
    } catch (error) {
      console.error("Error loading point details:", error)
      toast.error("Terjadi kesalahan saat memuat detail poin")
    } finally {
      setDetailLoading(false)
    }
  }

  const downloadViolationPdf = async (student: { id: string }) => {
    setPdfLoadingStudentId(student.id)
    try {
      const response = await fetch(
        `/api/reports/student-detail?student_id=${student.id}`
      )
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memuat data PDF")
        return
      }

      await generateViolationPDF(data)
      await logExportActivity({
        description: `Mengunduh PDF laporan pelanggaran ${data.student?.name || "siswa"}`,
        entity: "reports",
        entityId: student.id,
        metadata: {
          type: "pdf",
          report: "student_violation",
          student_id: student.id,
          student_name: data.student?.name,
          classroom: data.student?.className,
          active_tab: activeTab,
        },
      })
      toast.success("PDF laporan berhasil diunduh")
    } catch (error) {
      console.error("Error generating violation PDF:", error)
      toast.error("Terjadi kesalahan saat membuat PDF")
    } finally {
      setPdfLoadingStudentId(null)
    }
  }

  const loadData = async () => {
    setSyncing(true)
    try {
      const pointParams = new URLSearchParams()
      const attendanceParams = new URLSearchParams({
        start_date: startDate,
        end_date: endDate,
      })

      if (selectedClassroom !== allClassrooms) {
        pointParams.set("classroom_id", selectedClassroom)
        attendanceParams.set("classroom_id", selectedClassroom)
      }

      const [classroomsResponse, pointsResponse, attendanceResponse] =
        await Promise.all([
          fetch("/api/classrooms"),
          fetch(`/api/reports/points?${pointParams.toString()}`),
          fetch(`/api/reports/attendance?${attendanceParams.toString()}`),
        ])

      const [classroomsData, pointsData, attendanceData] = await Promise.all([
        classroomsResponse.json(),
        pointsResponse.json(),
        attendanceResponse.json(),
      ])

      if (!classroomsResponse.ok)
        throw new Error(classroomsData.error || "Gagal memuat kelas")
      if (!pointsResponse.ok)
        throw new Error(pointsData.error || "Gagal memuat laporan poin")
      if (!attendanceResponse.ok)
        throw new Error(attendanceData.error || "Gagal memuat laporan absensi")

      setClassrooms(classroomsData)
      setPointReports(pointsData)
      setAttendanceReports(attendanceData)
    } catch (error) {
      console.error("Error loading reports:", error)
      toast.error(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat memuat laporan"
      )
    } finally {
      setLoading(false)
      setSyncing(false)
    }
  }

  useEffect(() => {
    // Laporan perlu disinkronkan ulang saat filter server berubah.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClassroom, startDate, endDate])

  const loadMissingAttendance = async () => {
    setMissingLoading(true)
    try {
      const params = new URLSearchParams({
        start_date: startDate,
        end_date: endDate,
      })
      if (selectedClassroom !== allClassrooms) {
        params.set("classroom_id", selectedClassroom)
      }

      const response = await fetch(
        `/api/reports/missing-attendance?${params.toString()}`
      )
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Gagal memuat data siswa belum absen")
      }

      setMissingRows(data.rows || [])
      setMissingSummary({
        total_students: data.total_students || 0,
        incomplete_students: data.incomplete_students || 0,
      })
      setMissingLoaded(true)
      setMissingPage(1)
    } catch (error) {
      console.error("Error loading missing attendance:", error)
      toast.error(
        error instanceof Error
          ? error.message
          : "Gagal memuat data siswa belum absen"
      )
    } finally {
      setMissingLoading(false)
    }
  }

  const sortedClassrooms = useMemo(
    () =>
      [...classrooms].sort((a, b) =>
        a.name.localeCompare(b.name, "id", {
          numeric: true,
          sensitivity: "base",
        })
      ),
    [classrooms]
  )

  const filteredPoints = useMemo(() => {
    const keyword = query.toLowerCase()
    return pointReports.filter((item) =>
      `${item.name} ${item.nis ?? ""} ${item.classroom ?? ""}`
        .toLowerCase()
        .includes(keyword)
    )
  }, [pointReports, query])

  const filteredAttendance = useMemo(() => {
    const keyword = query.toLowerCase()
    return attendanceReports.filter((item) =>
      `${item.name} ${item.nis ?? ""} ${item.classroom ?? ""}`
        .toLowerCase()
        .includes(keyword)
    )
  }, [attendanceReports, query])

  const lowAttendance = useMemo(() => {
    const keyword = query.toLowerCase()
    return attendanceReports
      .filter((item) => {
        if (item.total === 0) return false
        const persentase =
          ((item.hadir + item.sakit + item.izin) / item.total) * 100
        return persentase < 75
      })
      .filter((item) =>
        `${item.name} ${item.nis ?? ""} ${item.classroom ?? ""}`
          .toLowerCase()
          .includes(keyword)
      )
      .sort((a, b) => {
        const pa = ((a.hadir + a.sakit + a.izin) / a.total) * 100
        const pb = ((b.hadir + b.sakit + b.izin) / b.total) * 100
        return pa - pb
      })
  }, [attendanceReports, query])

  // Kehadiran 100%: siswa tanpa alfa sama sekali pada periode aktif.
  const perfectAttendance = useMemo(() => {
    const keyword = query.toLowerCase()
    return attendanceReports
      .filter((item) => item.total > 0 && item.hadir === item.total)
      .filter((item) =>
        `${item.name} ${item.nis ?? ""} ${item.classroom ?? ""}`
          .toLowerCase()
          .includes(keyword)
      )
      .sort(
        (a, b) =>
          (a.classroom ?? "").localeCompare(b.classroom ?? "", "id", {
            numeric: true,
            sensitivity: "base",
          }) || a.name.localeCompare(b.name, "id", { sensitivity: "base" })
      )
  }, [attendanceReports, query])

  // Terbanyak Alfa: siswa dengan jumlah alfa > 0, diurutkan dari terbanyak ke tersedikit.
  const mostAlfa = useMemo(() => {
    const keyword = query.toLowerCase()
    return attendanceReports
      .filter((item) => item.alfa > 0)
      .filter((item) =>
        `${item.name} ${item.nis ?? ""} ${item.classroom ?? ""}`
          .toLowerCase()
          .includes(keyword)
      )
      .sort(
        (a, b) =>
          b.alfa - a.alfa ||
          (a.classroom ?? "").localeCompare(b.classroom ?? "", "id", {
            numeric: true,
            sensitivity: "base",
          }) ||
          a.name.localeCompare(b.name, "id", { sensitivity: "base" })
      )
  }, [attendanceReports, query])

  // Cek siswa mana saja yang sudah pernah dikasih reward "Kehadiran 100% 2 bulan" 
  useEffect(() => {
    if (perfectAttendance.length === 0) {
      setPerfectRewardedIds(new Set())
      return
    }
    const ids = perfectAttendance.map((s) => s.id)
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(
          `/api/reports/perfect-attendance-reward?student_ids=${ids.join(",")}&reward_type_id=${PERFECT_REWARD_TYPE_ID}`,
          { cache: "no-store" }
        )
        const data = await res.json()
        if (cancelled) return
        if (res.ok && Array.isArray(data.rewarded)) {
          setPerfectRewardedIds(new Set(data.rewarded.map(Number)))
        }
      } catch {
        // silent — tombol tetap tampil, user bisa coba manual
      }
    })()
    return () => {
      cancelled = true
    }
  }, [perfectAttendance, PERFECT_REWARD_TYPE_ID])

  // Beri penghargaan kehadiran 100% ke 1 siswa
  const givePerfectReward = async () => {
    if (!perfectRewardTarget) return
    setPerfectRewardSending(true)
    try {
      const todayJakarta = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date())
      const res = await fetch("/api/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_ids: [perfectRewardTarget.id],
          reward_type_id: PERFECT_REWARD_TYPE_ID,
          date: todayJakarta,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menambah penghargaan")
      // Tandai siswa sebagai sudah dikasih reward
      setPerfectRewardedIds((prev) => {
        const next = new Set(prev)
        next.add(Number(perfectRewardTarget.id))
        return next
      })
      toast.success(
        `Penghargaan +${PERFECT_REWARD_POINTS} poin untuk ${perfectRewardTarget.name}`
      )
      setPerfectRewardTarget(null)
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Gagal"
      toast.error(reason)
    } finally {
      setPerfectRewardSending(false)
    }
  }

  const handleExportAttendanceExcel = async () => {
    if (!filteredAttendance.length) {
      toast.error("Tidak ada data absensi untuk diekspor")
      return
    }

    setExcelLoading(true)
    try {
      const selectedClassroomName =
        selectedClassroom === allClassrooms
          ? "Semua Kelas"
          : classrooms.find((item) => String(item.id) === selectedClassroom)
              ?.name || "Kelas terpilih"

      await exportAttendanceToExcel(filteredAttendance, {
        startDate,
        endDate,
        classroomName: selectedClassroomName,
        dateRangeDisplay: `${formatDate(startDate)} s/d ${formatDate(endDate)}`,
      })
      await logExportActivity({
        description: "Mengunduh Excel laporan absensi",
        entity: "reports",
        metadata: {
          type: "excel",
          report: "attendance",
          start_date: startDate,
          end_date: endDate,
          classroom_id: selectedClassroom,
          classroom_name: selectedClassroomName,
          search: query || null,
          exported_rows: filteredAttendance.length,
          active_tab: activeTab,
        },
      })
      toast.success("Laporan absensi Excel berhasil diunduh")
    } catch (error) {
      console.error("Error exporting attendance Excel:", error)
      toast.error("Gagal mengekspor laporan absensi")
    } finally {
      setExcelLoading(false)
    }
  }

  const attendanceTotalPages = Math.max(
    1,
    Math.ceil(filteredAttendance.length / pageSize)
  )
  const lowAttendanceTotalPages = Math.max(
    1,
    Math.ceil(lowAttendance.length / pageSize)
  )
  const perfectAttendanceTotalPages = Math.max(
    1,
    Math.ceil(perfectAttendance.length / pageSize)
  )
  const mostAlfaTotalPages = Math.max(
    1,
    Math.ceil(mostAlfa.length / pageSize)
  )
  const pointsTotalPages = Math.max(
    1,
    Math.ceil(filteredPoints.length / pageSize)
  )
  // Tab "Belum Absen": filter pencarian lokal + pagination.
  const filteredMissing = useMemo(() => {
    const keyword = query.toLowerCase().trim()
    if (!keyword) return missingRows
    return missingRows.filter((item) =>
      `${item.name} ${item.nis ?? ""} ${item.classroom ?? ""}`
        .toLowerCase()
        .includes(keyword)
    )
  }, [missingRows, query])
  const missingTotalPages = Math.max(
    1,
    Math.ceil(filteredMissing.length / pageSize)
  )
  const safeMissingPage = Math.min(missingPage, missingTotalPages)
  const paginatedMissing = filteredMissing.slice(
    (safeMissingPage - 1) * pageSize,
    safeMissingPage * pageSize
  )
  const missingFrom =
    filteredMissing.length === 0 ? 0 : (safeMissingPage - 1) * pageSize + 1
  const missingTo = Math.min(safeMissingPage * pageSize, filteredMissing.length)
  const missingPageRange = buildPageRange(safeMissingPage, missingTotalPages)
  const safeAttendancePage = Math.min(attendancePage, attendanceTotalPages)
  const safeLowAttendancePage = Math.min(
    lowAttendancePage,
    lowAttendanceTotalPages
  )
  const safePerfectAttendancePage = Math.min(
    perfectAttendancePage,
    perfectAttendanceTotalPages
  )
  const safePointsPage = Math.min(pointsPage, pointsTotalPages)
  const paginatedAttendance = filteredAttendance.slice(
    (safeAttendancePage - 1) * pageSize,
    safeAttendancePage * pageSize
  )
  const paginatedLowAttendance = lowAttendance.slice(
    (safeLowAttendancePage - 1) * pageSize,
    safeLowAttendancePage * pageSize
  )
  const paginatedPerfectAttendance = perfectAttendance.slice(
    (safePerfectAttendancePage - 1) * pageSize,
    safePerfectAttendancePage * pageSize
  )
  const safeMostAlfaPage = Math.min(mostAlfaPage, mostAlfaTotalPages)
  const paginatedMostAlfa = mostAlfa.slice(
    (safeMostAlfaPage - 1) * pageSize,
    safeMostAlfaPage * pageSize
  )
  const mostAlfaPageRange = buildPageRange(safeMostAlfaPage, mostAlfaTotalPages)
  const mostAlfaFrom =
    mostAlfa.length === 0 ? 0 : (safeMostAlfaPage - 1) * pageSize + 1
  const mostAlfaTo = Math.min(safeMostAlfaPage * pageSize, mostAlfa.length)
  const attendancePageRange = buildPageRange(
    safeAttendancePage,
    attendanceTotalPages
  )
  const lowAttendancePageRange = buildPageRange(
    safeLowAttendancePage,
    lowAttendanceTotalPages
  )
  const perfectAttendancePageRange = buildPageRange(
    safePerfectAttendancePage,
    perfectAttendanceTotalPages
  )
  const pointsPageRange = buildPageRange(safePointsPage, pointsTotalPages)
  const paginatedPoints = filteredPoints.slice(
    (safePointsPage - 1) * pageSize,
    safePointsPage * pageSize
  )
  const attendanceFrom =
    filteredAttendance.length === 0
      ? 0
      : (safeAttendancePage - 1) * pageSize + 1
  const attendanceTo = Math.min(
    safeAttendancePage * pageSize,
    filteredAttendance.length
  )
  const lowAttendanceFrom =
    lowAttendance.length === 0 ? 0 : (safeLowAttendancePage - 1) * pageSize + 1
  const lowAttendanceTo = Math.min(
    safeLowAttendancePage * pageSize,
    lowAttendance.length
  )
  const perfectAttendanceFrom =
    perfectAttendance.length === 0
      ? 0
      : (safePerfectAttendancePage - 1) * pageSize + 1
  const perfectAttendanceTo = Math.min(
    safePerfectAttendancePage * pageSize,
    perfectAttendance.length
  )
  const pointsFrom =
    filteredPoints.length === 0 ? 0 : (safePointsPage - 1) * pageSize + 1
  const pointsTo = Math.min(safePointsPage * pageSize, filteredPoints.length)
  const hasActiveFilter =
    query.trim() !== "" ||
    selectedClassroom !== allClassrooms ||
    selectedMonth !== allMonths

  const handleMonthChange = (value: string) => {
    setSelectedMonth(value)
    setAttendancePage(1)
    setLowAttendancePage(1)
    setPerfectAttendancePage(1)
    setMostAlfaPage(1)
    setPointsPage(1)
    setMissingPage(1)
    if (value === allMonths) return
    const year = new Date().getFullYear()
    const lastDay = new Date(year, Number(value), 0).getDate()
    setStartDate(`${year}-${value}-01`)
    setEndDate(`${year}-${value}-${String(lastDay).padStart(2, "0")}`)
  }

  const handlePageSizeChange = (value: string | null) => {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setAttendancePage(1)
    setLowAttendancePage(1)
    setPerfectAttendancePage(1)
    setPointsPage(1)
    setMissingPage(1)
  }

  // Laporan Bulanan: fetch preview rekap dari API
  const loadMonthlyPreview = async () => {
    if (!mrClassroomId) {
      toast.error("Pilih kelas dulu")
      return
    }
    setMrLoading(true)
    try {
      const res = await fetch(
        `/api/reports/monthly-attendance?classroom_id=${mrClassroomId}&month=${mrMonth}&year=${mrYear}&action=preview`,
        { cache: "no-store" }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal memuat rekap")
      setMrPreview(data)
      toast.success("Rekap dimuat")
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Gagal"
      toast.error(reason)
    } finally {
      setMrLoading(false)
    }
  }

  // Laporan Bulanan: download PDF manual
  const downloadMonthlyPdf = async () => {
    if (!mrClassroomId) {
      toast.error("Pilih kelas dulu")
      return
    }
    setMrLoading(true)
    try {
      const res = await fetch(
        `/api/reports/monthly-attendance?classroom_id=${mrClassroomId}&month=${mrMonth}&year=${mrYear}&action=download`,
        { cache: "no-store" }
      )
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Gagal download")
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      const dispo = res.headers.get("Content-Disposition") || ""
      const match = dispo.match(/filename="?([^"]+)"?/)
      a.download = match?.[1] || `rekap-${mrClassroomId}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success("PDF didownload")
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Gagal"
      toast.error(reason)
    } finally {
      setMrLoading(false)
    }
  }

  // Laporan Bulanan: kirim ke SEMUA wali kelas — buka modal konfirmasi.
  const sendMonthlyToAll = async () => {
    setMrConfirmSend({ mode: "all" })
  }

  // Laporan Bulanan: state modal konfirmasi kirim (single/all) + eksekusi.
  const [mrConfirmSend, setMrConfirmSend] = useState<null | {
    mode: "single" | "all"
  }>(null)

  const executeSendMonthly = async (mode: "single" | "all") => {
    setMrSending(true)
    try {
      const target = mode === "all" ? "all" : mrClassroomId
      const res = await fetch(
        `/api/reports/monthly-attendance?classroom_id=${target}&month=${mrMonth}&year=${mrYear}&action=send`,
        { method: "GET", cache: "no-store" }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal kirim")
      if (mode === "all") {
        const skipCount = (data.skipped || []).length
        const errCount = (data.errors || []).length
        toast.success(
          `Selesai: ${data.sent} terkirim, ${skipCount} skip, ${errCount} gagal (periode ${data.period})`,
          { duration: 8000 }
        )
      } else {
        toast.success(`Terkirim ke ${data.sentTo || "wali kelas"}`)
      }
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Gagal"
      toast.error(reason)
    } finally {
      setMrSending(false)
      setMrConfirmSend(null)
    }
  }

  // Laporan Bulanan: trigger kirim ke WA wali kelas
  const sendMonthlyToWali = async () => {
    if (!mrClassroomId) {
      toast.error("Pilih kelas dulu")
      return
    }
    if (!window.confirm("Kirim laporan PDF ke WhatsApp wali kelas sekarang?")) {
      return
    }
    setMrSending(true)
    try {
      const res = await fetch(
        `/api/reports/monthly-attendance?classroom_id=${mrClassroomId}&month=${mrMonth}&year=${mrYear}&action=send`,
        { method: "GET", cache: "no-store" }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal kirim")
      toast.success(`Terkirim ke ${data.sentTo || "wali kelas"}`)
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Gagal"
      toast.error(reason)
    } finally {
      setMrSending(false)
    }
  }

  const resetFilters = () => {
    setQuery("")
    setSelectedClassroom(allClassrooms)
    setSelectedMonth(allMonths)
    setStartDate(getMonthStart())
    setEndDate(getTodayDateInJakarta())
    setAttendancePage(1)
    setLowAttendancePage(1)
    setPerfectAttendancePage(1)
    setMostAlfaPage(1)
    setPointsPage(1)
    setMissingPage(1)
  }

  const pointSummary = useMemo(
    () => ({
      violation: pointReports.reduce(
        (total, item) => total + Number(item.violation_points || 0),
        0
      ),
      reward: pointReports.reduce(
        (total, item) => total + Number(item.reward_points || 0),
        0
      ),
      total: pointReports.reduce(
        (total, item) => total + Number(item.total_points || 0),
        0
      ),
    }),
    [pointReports]
  )

  const attendanceSummary = useMemo(
    () => ({
      hadir: attendanceReports.reduce(
        (total, item) => total + Number(item.hadir || 0),
        0
      ),
      sakit: attendanceReports.reduce(
        (total, item) => total + Number(item.sakit || 0),
        0
      ),
      izin: attendanceReports.reduce(
        (total, item) => total + Number(item.izin || 0),
        0
      ),
      alfa: attendanceReports.reduce(
        (total, item) => total + Number(item.alfa || 0),
        0
      ),
    }),
    [attendanceReports]
  )

  if (loading) {
    return (
      <DashboardShell>
        <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
          <Skeleton className="h-28" />
          <Skeleton className="h-32" />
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
            Laporan Siswa
          </h1>
          <p className="text-sm text-muted-foreground">
            Pantau rekap poin pelanggaran, poin penghargaan, dan absensi siswa
            berdasarkan kelas serta rentang tanggal.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Hadir"
            value={attendanceSummary.hadir}
            description="Total hadir periode aktif"
            icon={CalendarCheckIcon}
            accent="from-primary/15 to-primary/0 text-primary"
            ringClass="ring-primary/25"
            tone="primary"
          />
          <StatCard
            label="Alfa"
            value={attendanceSummary.alfa}
            description="Total tanpa keterangan"
            icon={ShieldAlertIcon}
            accent="from-destructive/15 to-destructive/0 text-destructive"
            ringClass="ring-destructive/30"
            tone="destructive"
          />
          <StatCard
            label="Reward"
            value={pointSummary.reward}
            description="Akumulasi poin penghargaan"
            icon={AwardIcon}
            accent="from-attendance-present/15 to-attendance-present/0 text-attendance-present"
            ringClass="ring-attendance-present/30"
            tone="success"
          />
          <StatCard
            label="Pelanggaran"
            value={-pointSummary.violation}
            description="Akumulasi poin pelanggaran (negatif)"
            icon={FileTextIcon}
            accent="from-attendance-sick/15 to-attendance-sick/0 text-attendance-sick"
            ringClass="ring-attendance-sick/30"
            tone="warning"
          />
        </section>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as ReportTab)}
          className="flex-col !gap-5"
        >
          {/* Bar navigasi tabs: utama + sub absensi */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Tab utama: segmented control */}
            <div className="flex w-full gap-1 overflow-x-auto rounded-sm bg-muted/60 p-1 sm:w-auto lg:overflow-visible">
              {TAB_ITEMS.map((tab) => {
                const Icon = tab.icon
                const isActive =
                  activeTab === tab.value ||
                  (tab.value === "attendance" &&
                    ATTENDANCE_VALUES.includes(activeTab))
                return (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveTab(tab.value)}
                    className={cn(
                      "inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-sm px-3 text-xs font-semibold whitespace-nowrap transition-colors sm:flex-none sm:px-4",
                      "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring",
                      isActive
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                )
              })}
            </div>

            {/* Sub-tab absensi: hanya saat tab Absensi aktif */}
            {ATTENDANCE_VALUES.includes(activeTab) ? (
              <div className="flex items-center gap-2">
                <span className="hidden text-[11px] font-medium text-muted-foreground lg:inline">
                  Tampilkan:
                </span>
                <div className="flex items-center gap-1 overflow-x-auto rounded-sm border border-border/70 bg-card p-1 lg:overflow-visible">
                  {ATTENDANCE_TABS.map((tab) => {
                    const Icon = tab.icon
                    const isActive = activeTab === tab.value
                    return (
                      <button
                        key={tab.value}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setActiveTab(tab.value)}
                        className={cn(
                          "inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-sm px-2.5 text-xs font-medium whitespace-nowrap transition-colors sm:flex-none",
                          "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring",
                          isActive
                            ? "bg-primary/10 text-primary ring-1 ring-primary/30 ring-inset"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        <Icon className="size-3.5 shrink-0" />
                        <span>{tab.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <Card className="mt-1">
            <CardHeader className="border-b">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <CardTitle>Filter Laporan</CardTitle>
                    {syncing ? (
                      <Badge variant="outline" className="w-fit">
                        <Loader2Icon className="size-3.5 animate-spin" />
                        Memuat ulang
                      </Badge>
                    ) : null}
                  </div>
                  <CardDescription>
                    Pilih kelas dan rentang tanggal untuk laporan siswa.
                  </CardDescription>
                </div>
                <Button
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
            <CardContent className="grid gap-4 md:grid-cols-[1fr_150px_150px_150px_200px]">
              <div className="space-y-2">
                <Label>Pencarian</Label>
                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Cari siswa, NIS, atau kelas..."
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value)
                      setAttendancePage(1)
                      setLowAttendancePage(1)
                      setPerfectAttendancePage(1)
                      setMostAlfaPage(1)
                      setPointsPage(1)
                    }}
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Bulan</Label>
                <Select value={selectedMonth} onValueChange={handleMonthChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Semua" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={allMonths}>Semua Bulan</SelectItem>
                    {MONTH_OPTIONS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Tanggal Awal</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(event) => {
                    setStartDate(event.target.value)
                    setAttendancePage(1)
                    setLowAttendancePage(1)
                    setPerfectAttendancePage(1)
                    setMostAlfaPage(1)
                    setPointsPage(1)
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label>Tanggal Akhir</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(event) => {
                    setEndDate(event.target.value)
                    setAttendancePage(1)
                    setLowAttendancePage(1)
                    setPerfectAttendancePage(1)
                    setMostAlfaPage(1)
                    setPointsPage(1)
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label>Kelas</Label>
                <Select
                  value={selectedClassroom}
                  onValueChange={(value) => {
                    setSelectedClassroom(value)
                    setAttendancePage(1)
                    setLowAttendancePage(1)
                    setPerfectAttendancePage(1)
                    setMostAlfaPage(1)
                    setPointsPage(1)
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={allClassrooms}>Semua Kelas</SelectItem>
                    {sortedClassrooms.map((item) => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <TabsContent value="attendance" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <CardTitle>Laporan Rekap Absensi</CardTitle>
                    <Badge variant="secondary" className="font-normal">
                      {filteredAttendance.length} hasil
                    </Badge>
                  </div>
                  <CardDescription>
                    Rekap status kehadiran siswa pada periode aktif.
                  </CardDescription>
                </div>
                <Button
                  className="w-fit"
                  onClick={handleExportAttendanceExcel}
                  disabled={excelLoading || !filteredAttendance.length}
                >
                  {excelLoading ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <DownloadIcon className="size-4" />
                  )}
                  Export Excel
                </Button>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-sm border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableHead className="w-12 text-center">#</TableHead>
                        <TableHead>Siswa</TableHead>
                        <TableHead>Kelas</TableHead>
                        <TableHead className="text-center">H</TableHead>
                        <TableHead className="text-center">S</TableHead>
                        <TableHead className="text-center">I</TableHead>
                        <TableHead className="text-center">A</TableHead>
                        <TableHead className="text-center">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedAttendance.length ? (
                        paginatedAttendance.map((item, index) => (
                          <TableRow
                            key={item.id}
                            className="transition-colors hover:bg-muted/40"
                          >
                            <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                              {(safeAttendancePage - 1) * pageSize + index + 1}
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">{item.name}</div>
                              <div className="text-xs text-muted-foreground">
                                NIS {item.nis || "-"}
                              </div>
                            </TableCell>
                            <TableCell>{item.classroom || "-"}</TableCell>
                            <TableCell className="text-center">
                              {item.hadir}
                            </TableCell>
                            <TableCell className="text-center">
                              {item.sakit}
                            </TableCell>
                            <TableCell className="text-center">
                              {item.izin}
                            </TableCell>
                            <TableCell className="text-center">
                              {item.alfa}
                            </TableCell>
                            <TableCell className="text-center font-semibold">
                              {item.total}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow className="hover:bg-transparent">
                          <TableCell
                            colSpan={8}
                            className="h-32 text-center text-muted-foreground"
                          >
                            Tidak ada data absensi.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
              <CardFooter>
                <ReportPagination
                  from={attendanceFrom}
                  to={attendanceTo}
                  total={filteredAttendance.length}
                  pageSize={pageSize}
                  totalPages={attendanceTotalPages}
                  currentPage={safeAttendancePage}
                  pageRange={attendancePageRange}
                  onPageSizeChange={handlePageSizeChange}
                  onPageChange={setAttendancePage}
                />
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="low-attendance" className="space-y-4">
            <Card>
              <CardHeader className="border-b">
                <div className="flex items-center gap-2">
                  <CardTitle>Siswa Kehadiran Rendah</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {lowAttendance.length} siswa
                  </Badge>
                </div>
                <CardDescription>
                  Siswa dengan persentase kehadiran (Hadir + Sakit + Izin) di
                  bawah 75%.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-sm border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableHead className="w-12 text-center">#</TableHead>
                        <TableHead>Siswa</TableHead>
                        <TableHead>Kelas</TableHead>
                        <TableHead className="text-center">H</TableHead>
                        <TableHead className="text-center">S</TableHead>
                        <TableHead className="text-center">I</TableHead>
                        <TableHead className="text-center">A</TableHead>
                        <TableHead className="text-center">Total</TableHead>
                        <TableHead className="text-center">Kehadiran</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedLowAttendance.length ? (
                        paginatedLowAttendance.map((item, index) => {
                          const persentase =
                            item.total > 0
                              ? ((item.hadir + item.sakit + item.izin) /
                                  item.total) *
                                100
                              : 0
                          return (
                            <TableRow
                              key={item.id}
                              className="transition-colors hover:bg-muted/40"
                            >
                              <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                                {(safeLowAttendancePage - 1) * pageSize +
                                  index +
                                  1}
                              </TableCell>
                              <TableCell>
                                <div className="font-medium">{item.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  NIS {item.nis || "-"}
                                </div>
                              </TableCell>
                              <TableCell>{item.classroom || "-"}</TableCell>
                              <TableCell className="text-center">
                                {item.hadir}
                              </TableCell>
                              <TableCell className="text-center">
                                {item.sakit}
                              </TableCell>
                              <TableCell className="text-center">
                                {item.izin}
                              </TableCell>
                              <TableCell className="text-center">
                                {item.alfa}
                              </TableCell>
                              <TableCell className="text-center font-semibold">
                                {item.total}
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge
                                  className={cn(
                                    "font-semibold",
                                    persentase < 50
                                      ? "bg-destructive/10 text-destructive"
                                      : "bg-attendance-sick/10 text-attendance-sick"
                                  )}
                                >
                                  {persentase.toFixed(1)}%
                                </Badge>
                              </TableCell>
                            </TableRow>
                          )
                        })
                      ) : (
                        <TableRow className="hover:bg-transparent">
                          <TableCell
                            colSpan={9}
                            className="h-32 text-center text-muted-foreground"
                          >
                            Tidak ada siswa dengan kehadiran di bawah 75%.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
              <CardFooter>
                <ReportPagination
                  from={lowAttendanceFrom}
                  to={lowAttendanceTo}
                  total={lowAttendance.length}
                  pageSize={pageSize}
                  totalPages={lowAttendanceTotalPages}
                  currentPage={safeLowAttendancePage}
                  pageRange={lowAttendancePageRange}
                  onPageSizeChange={handlePageSizeChange}
                  onPageChange={setLowAttendancePage}
                />
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="most-alfa" className="space-y-4">
            <Card>
              <CardHeader className="border-b">
                <div className="flex items-center gap-2">
                  <CardTitle>Rekap Alfa Terbanyak</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {mostAlfa.length} siswa
                  </Badge>
                </div>
                <CardDescription>
                  Siswa diurutkan dari jumlah alfa (tanpa keterangan) terbanyak
                  ke tersedikit, pada periode tanggal yang dipilih.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-sm border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableHead className="w-12 text-center">#</TableHead>
                        <TableHead>Siswa</TableHead>
                        <TableHead>Kelas</TableHead>
                        <TableHead className="text-center">Alfa</TableHead>
                        <TableHead className="text-center">H</TableHead>
                        <TableHead className="text-center">S</TableHead>
                        <TableHead className="text-center">I</TableHead>
                        <TableHead className="text-center">Total</TableHead>
                        <TableHead className="text-center">Kehadiran</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedMostAlfa.length ? (
                        paginatedMostAlfa.map((item, index) => {
                          const persentase =
                            item.total > 0
                              ? ((item.hadir + item.sakit + item.izin) /
                                  item.total) *
                                100
                              : 0
                          return (
                            <TableRow
                              key={item.id}
                              className="transition-colors hover:bg-muted/40"
                            >
                              <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                                {(safeMostAlfaPage - 1) * pageSize + index + 1}
                              </TableCell>
                              <TableCell>
                                <div className="font-medium">{item.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  NIS {item.nis || "-"}
                                </div>
                              </TableCell>
                              <TableCell>{item.classroom || "-"}</TableCell>
                              <TableCell className="text-center">
                                <Badge
                                  variant="destructive"
                                  className="font-bold tabular-nums"
                                >
                                  {item.alfa}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-center">
                                {item.hadir}
                              </TableCell>
                              <TableCell className="text-center">
                                {item.sakit}
                              </TableCell>
                              <TableCell className="text-center">
                                {item.izin}
                              </TableCell>
                              <TableCell className="text-center font-semibold">
                                {item.total}
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge
                                  className={cn(
                                    "font-semibold",
                                    persentase < 50
                                      ? "bg-destructive/10 text-destructive"
                                      : "bg-attendance-sick/10 text-attendance-sick"
                                  )}
                                >
                                  {persentase.toFixed(1)}%
                                </Badge>
                              </TableCell>
                            </TableRow>
                          )
                        })
                      ) : (
                        <TableRow className="hover:bg-transparent">
                          <TableCell
                            colSpan={9}
                            className="h-32 text-center text-muted-foreground"
                          >
                            Tidak ada siswa dengan alfa pada periode ini.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
              <CardFooter>
                <ReportPagination
                  from={mostAlfaFrom}
                  to={mostAlfaTo}
                  total={mostAlfa.length}
                  pageSize={pageSize}
                  totalPages={mostAlfaTotalPages}
                  currentPage={safeMostAlfaPage}
                  pageRange={mostAlfaPageRange}
                  onPageSizeChange={handlePageSizeChange}
                  onPageChange={setMostAlfaPage}
                />
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="perfect-attendance" className="space-y-4">
            <Card>
              <CardHeader className="border-b">
                <div className="flex items-center gap-2">
                  <CardTitle>Kehadiran 100%</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {perfectAttendance.length} siswa
                  </Badge>
                </div>
                <CardDescription>
                  Siswa yang hadir penuh tanpa alfa pada periode ini (Hadir =
                  Total hari absen).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-sm border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableHead className="w-12 text-center">#</TableHead>
                        <TableHead>Siswa</TableHead>
                        <TableHead>Kelas</TableHead>
                        <TableHead className="text-center">H</TableHead>
                        <TableHead className="text-center">S</TableHead>
                        <TableHead className="text-center">I</TableHead>
                        <TableHead className="text-center">A</TableHead>
                        <TableHead className="text-center">Total</TableHead>
                        <TableHead className="text-center">Kehadiran</TableHead>
                        <TableHead className="w-[120px] text-center">
                          Aksi
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedPerfectAttendance.length ? (
                        paginatedPerfectAttendance.map((item, index) => {
                          const alreadyRewarded = perfectRewardedIds.has(
                            Number(item.id)
                          )
                          return (
                            <TableRow
                              key={item.id}
                              className="transition-colors hover:bg-muted/40"
                            >
                              <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                                {(safePerfectAttendancePage - 1) * pageSize +
                                  index +
                                  1}
                              </TableCell>
                              <TableCell>
                                <div className="font-medium">{item.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  NIS {item.nis || "-"}
                                </div>
                              </TableCell>
                              <TableCell>{item.classroom || "-"}</TableCell>
                              <TableCell className="text-center">
                                {item.hadir}
                              </TableCell>
                              <TableCell className="text-center">
                                {item.sakit}
                              </TableCell>
                              <TableCell className="text-center">
                                {item.izin}
                              </TableCell>
                              <TableCell className="text-center">
                                {item.alfa}
                              </TableCell>
                              <TableCell className="text-center">
                                {item.total}
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge className="border-transparent bg-attendance-present/15 font-semibold text-attendance-present">
                                  100%
                                </Badge>
                              </TableCell>
                              <TableCell className="text-center">
                                <Button
                                  size="sm"
                                  variant={
                                    alreadyRewarded ? "secondary" : "outline"
                                  }
                                  className="gap-1.5"
                                  disabled={
                                    alreadyRewarded || perfectRewardSending
                                  }
                                  onClick={() => setPerfectRewardTarget(item)}
                                >
                                  {alreadyRewarded ? (
                                    <>
                                      <CheckIcon className="size-3.5" />
                                      <span className="text-xs">Sudah</span>
                                    </>
                                  ) : (
                                    <>
                                      <GiftIcon className="size-3.5" />
                                      <span className="text-xs">Beri</span>
                                    </>
                                  )}
                                </Button>
                              </TableCell>
                            </TableRow>
                          )
                        })
                      ) : (
                        <TableRow>
                          <TableCell
                            colSpan={10}
                            className="h-28 text-center text-muted-foreground"
                          >
                            Belum ada siswa dengan kehadiran 100% pada periode
                            ini.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
              <CardFooter>
                <ReportPagination
                  from={perfectAttendanceFrom}
                  to={perfectAttendanceTo}
                  total={perfectAttendance.length}
                  pageSize={pageSize}
                  totalPages={perfectAttendanceTotalPages}
                  currentPage={safePerfectAttendancePage}
                  pageRange={perfectAttendancePageRange}
                  onPageSizeChange={handlePageSizeChange}
                  onPageChange={setPerfectAttendancePage}
                />
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="missing-attendance" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <CardTitle>Siswa Belum Absen</CardTitle>
                    {missingSummary ? (
                      <Badge variant="secondary" className="font-normal">
                        {missingSummary.incomplete_students} dari{" "}
                        {missingSummary.total_students} siswa
                      </Badge>
                    ) : null}
                  </div>
                  <CardDescription>
                    Siswa tanpa record absensi pada hari efektif kelasnya di
                    periode terpilih. Hari efektif = hari kerja (Senin–Jumat)
                    yang bukan libur nasional dan punya record absensi di kelas
                    tersebut.
                  </CardDescription>
                </div>
                <Button
                  className="w-fit"
                  onClick={loadMissingAttendance}
                  disabled={missingLoading}
                  variant={missingLoaded ? "outline" : "default"}
                >
                  {missingLoading ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <RotateCcwIcon className="size-4" />
                  )}
                  {missingLoaded ? "Muat Ulang" : "Muat Data"}
                </Button>
              </CardHeader>
              <CardContent>
                {missingLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : !missingLoaded ? (
                  <div className="flex h-32 flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                    <ShieldAlertIcon className="size-6" />
                    <p>
                      Klik &quot;Muat Data&quot; untuk mengecek siswa yang belum
                      absen pada periode {formatDate(startDate)} –{" "}
                      {formatDate(endDate)}.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-sm border">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/40 hover:bg-muted/40">
                          <TableHead className="w-12 text-center">#</TableHead>
                          <TableHead>Siswa</TableHead>
                          <TableHead>Kelas</TableHead>
                          <TableHead className="text-center">
                            Hari Efektif
                          </TableHead>
                          <TableHead className="text-center">Ada</TableHead>
                          <TableHead className="text-center">Belum</TableHead>
                          <TableHead>Tanggal Belum Absen</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedMissing.length ? (
                          paginatedMissing.map((item, index) => (
                            <TableRow
                              key={item.id}
                              className="transition-colors hover:bg-muted/40"
                            >
                              <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                                {(safeMissingPage - 1) * pageSize + index + 1}
                              </TableCell>
                              <TableCell>
                                <div className="font-medium">{item.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  NIS {item.nis || "-"}
                                </div>
                              </TableCell>
                              <TableCell>{item.classroom || "-"}</TableCell>
                              <TableCell className="text-center tabular-nums">
                                {item.expected}
                              </TableCell>
                              <TableCell className="text-center tabular-nums">
                                {item.present}
                              </TableCell>
                              <TableCell className="text-center font-semibold text-attendance-sick tabular-nums">
                                {item.missing}
                              </TableCell>
                              <TableCell className="max-w-[420px]">
                                <div className="flex flex-wrap gap-1">
                                  {item.missing_dates.map((d) => (
                                    <span
                                      key={d}
                                      className="rounded-sm bg-attendance-sick/10 px-1.5 py-0.5 text-[11px] font-medium text-attendance-sick tabular-nums"
                                    >
                                      {d.slice(8, 10)}/{d.slice(5, 7)}
                                    </span>
                                  ))}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow className="hover:bg-transparent">
                            <TableCell
                              colSpan={7}
                              className="h-32 text-center text-muted-foreground"
                            >
                              Semua siswa punya record absensi lengkap pada
                              periode ini.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
              {missingLoaded && filteredMissing.length ? (
                <CardFooter>
                  <ReportPagination
                    from={missingFrom}
                    to={missingTo}
                    total={filteredMissing.length}
                    pageSize={pageSize}
                    totalPages={missingTotalPages}
                    currentPage={safeMissingPage}
                    pageRange={missingPageRange}
                    onPageSizeChange={handlePageSizeChange}
                    onPageChange={setMissingPage}
                  />
                </CardFooter>
              ) : null}
            </Card>
          </TabsContent>

          <TabsContent value="points" className="space-y-4">
            <Card>
              <CardHeader className="border-b">
                <div className="flex items-center gap-2">
                  <CardTitle>Laporan Poin & Pelanggaran</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredPoints.length} hasil
                  </Badge>
                </div>
                <CardDescription>
                  Rekap poin pelanggaran, penghargaan, dan total bersih siswa.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-sm border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableHead className="w-12 text-center">#</TableHead>
                        <TableHead>Siswa</TableHead>
                        <TableHead>Kelas</TableHead>
                        <TableHead className="text-right">
                          Pelanggaran
                        </TableHead>
                        <TableHead className="text-right">
                          Penghargaan
                        </TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Export</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedPoints.length ? (
                        paginatedPoints.map((item, index) => (
                          <TableRow
                            key={item.id}
                            className="transition-colors hover:bg-muted/40"
                          >
                            <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                              {(safePointsPage - 1) * pageSize + index + 1}
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">{item.name}</div>
                              <div className="text-xs text-muted-foreground">
                                NIS {item.nis || "-"}
                              </div>
                            </TableCell>
                            <TableCell>{item.classroom || "-"}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              <span className="font-medium text-destructive">
                                −{Math.abs(Number(item.violation_points || 0))}
                              </span>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              <span className="inline-flex items-center gap-1 font-medium text-attendance-present">
                                <AwardIcon className="size-3.5" />+
                                {Math.abs(Number(item.reward_points || 0))}
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="link"
                                className={cn(
                                  "h-auto p-0 font-semibold tabular-nums",
                                  Number(item.total_points) < 0
                                    ? "text-destructive"
                                    : Number(item.total_points) > 0
                                      ? "text-attendance-present"
                                      : "text-muted-foreground"
                                )}
                                onClick={() => loadViolationDetails(item)}
                              >
                                {Number(item.total_points || 0) > 0 ? "+" : ""}
                                {item.total_points}
                              </Button>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => downloadViolationPdf(item)}
                                disabled={Boolean(pdfLoadingStudentId)}
                              >
                                {pdfLoadingStudentId === item.id ? (
                                  <Loader2Icon className="size-4 animate-spin" />
                                ) : (
                                  <DownloadIcon className="size-4" />
                                )}
                                PDF
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow className="hover:bg-transparent">
                          <TableCell
                            colSpan={7}
                            className="h-32 text-center text-muted-foreground"
                          >
                            Tidak ada data poin.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
              <CardFooter>
                <ReportPagination
                  from={pointsFrom}
                  to={pointsTo}
                  total={filteredPoints.length}
                  pageSize={pageSize}
                  totalPages={pointsTotalPages}
                  currentPage={safePointsPage}
                  pageRange={pointsPageRange}
                  onPageSizeChange={handlePageSizeChange}
                  onPageChange={setPointsPage}
                />
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="monthly-report" className="space-y-4">
            <Card>
              <CardHeader className="border-b">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <div className="flex size-8 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <MessageCircleIcon className="size-4" />
                      </div>
                      <CardTitle className="text-base">
                        Laporan Bulanan untuk Wali Kelas
                      </CardTitle>
                    </div>
                    <CardDescription>
                      Generate PDF rekap kehadiran per kelas lalu kirim ke
                      WhatsApp wali kelas.
                    </CardDescription>
                  </div>
                  <Badge
                    variant="outline"
                    className="w-fit shrink-0 gap-1 font-normal tabular-nums"
                  >
                    <CalendarCheckIcon className="size-3.5" />
                    {MONTH_OPTIONS.find((m) => Number(m.value) === mrMonth)
                      ?.label ?? mrMonth}{" "}
                    {mrYear}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Konfigurasi periode & kelas */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Periode Laporan
                    </span>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                      <Label htmlFor="mr-class">Kelas</Label>
                      <Select
                        value={mrClassroomId}
                        onValueChange={(v) => setMrClassroomId(v)}
                      >
                        <SelectTrigger id="mr-class" className="w-full">
                          <SelectValue placeholder="Pilih kelas" />
                        </SelectTrigger>
                        <SelectContent>
                          {classrooms.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="mr-month">Bulan</Label>
                      <Select
                        value={String(mrMonth).padStart(2, "0")}
                        onValueChange={(v) => setMrMonth(Number(v))}
                      >
                        <SelectTrigger id="mr-month">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {MONTH_OPTIONS.map((m) => (
                            <SelectItem key={m.value} value={m.value}>
                              {m.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="mr-year">Tahun</Label>
                      <Input
                        id="mr-year"
                        type="number"
                        min={2024}
                        max={2100}
                        value={mrYear}
                        onChange={(e) => setMrYear(Number(e.target.value))}
                      />
                    </div>
                  </div>
                </div>

                {/* Aksi */}
                <div className="flex flex-col gap-3 rounded-lg border border-border/70 bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex items-start gap-2 text-xs text-muted-foreground">
                    <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
                    <span>
                      Pratinjau & unduh PDF untuk periode terpilih, atau kirim
                      langsung ke WhatsApp wali kelas.
                    </span>
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-none sm:flex-wrap sm:justify-end">
                    <Button
                      onClick={loadMonthlyPreview}
                      disabled={!mrClassroomId || mrLoading}
                      variant="outline"
                      size="sm"
                      className="gap-2"
                    >
                      {mrLoading ? (
                        <Loader2Icon className="size-4 shrink-0 animate-spin" />
                      ) : (
                        <FileTextIcon className="size-4 shrink-0" />
                      )}
                      Pratinjau
                    </Button>
                    <Button
                      onClick={downloadMonthlyPdf}
                      disabled={!mrClassroomId || mrLoading}
                      variant="outline"
                      size="sm"
                      className="gap-2"
                    >
                      <DownloadIcon className="size-4 shrink-0" />
                      Unduh PDF
                    </Button>
                    <Button
                      onClick={() => setMrConfirmSend({ mode: "single" })}
                      disabled={!mrClassroomId || mrSending}
                      size="sm"
                      className="gap-2"
                    >
                      {mrSending ? (
                        <Loader2Icon className="size-4 shrink-0 animate-spin" />
                      ) : (
                        <SendIcon className="size-4 shrink-0" />
                      )}
                      Kirim WA
                    </Button>
                    <Button
                      onClick={sendMonthlyToAll}
                      disabled={mrSending || classrooms.length === 0}
                      variant="secondary"
                      size="sm"
                      className="gap-2"
                    >
                      {mrSending ? (
                        <Loader2Icon className="size-4 shrink-0 animate-spin" />
                      ) : (
                        <UsersIcon className="size-4 shrink-0" />
                      )}
                      Kirim Semua
                      <Badge
                        variant="outline"
                        className="ml-0.5 px-1.5 font-normal tabular-nums"
                      >
                        {classrooms.length}
                      </Badge>
                    </Button>
                  </div>
                </div>

                {mrPreview ? (
                  <div className="space-y-4">
                    {/* Info kelas & wali */}
                    <div className="flex flex-col gap-3 rounded-lg border border-border/70 bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-sm font-bold text-primary">
                          {mrPreview.classroom.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {mrPreview.classroom.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {mrPreview.period}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5 text-xs sm:items-end">
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <UserRoundIcon className="size-3.5 shrink-0" />
                          <span className="truncate">
                            {mrPreview.classroom.wali || "Wali belum diatur"}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <PhoneIcon className="size-3.5 shrink-0" />
                          <span className="truncate tabular-nums">
                            {mrPreview.classroom.wa || "WA belum diatur"}
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Ringkasan kehadiran */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                      <MonthlyStat
                        label="Siswa"
                        value={mrPreview.summary.total_siswa}
                        tone="muted"
                      />
                      <MonthlyStat
                        label="Hadir"
                        value={mrPreview.summary.total_hadir}
                        tone="present"
                      />
                      <MonthlyStat
                        label="Sakit"
                        value={mrPreview.summary.total_sakit}
                        tone="sick"
                      />
                      <MonthlyStat
                        label="Izin"
                        value={mrPreview.summary.total_izin}
                        tone="permission"
                      />
                      <MonthlyStat
                        label="Alfa"
                        value={mrPreview.summary.total_alfa}
                        tone="destructive"
                      />
                    </div>

                    {/* Tabel detail */}
                    <div className="overflow-hidden rounded-lg border border-border/70">
                      <div className="max-h-[420px] overflow-auto">
                        <Table>
                          <TableHeader className="sticky top-0 z-10 bg-muted/60 backdrop-blur">
                            <TableRow className="bg-muted/60 hover:bg-muted/60">
                              <TableHead className="w-12 text-center">
                                No
                              </TableHead>
                              <TableHead className="min-w-[180px]">
                                Nama
                              </TableHead>
                              <TableHead className="w-24">NIS</TableHead>
                              <TableHead className="w-16 text-right">
                                Hadir
                              </TableHead>
                              <TableHead className="w-16 text-right">
                                Sakit
                              </TableHead>
                              <TableHead className="w-16 text-right">
                                Izin
                              </TableHead>
                              <TableHead className="w-16 text-right">
                                Alfa
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {mrPreview.rows.map((r, i) => (
                              <TableRow key={r.studentId}>
                                <TableCell className="text-center text-muted-foreground tabular-nums">
                                  {i + 1}
                                </TableCell>
                                <TableCell className="font-medium">
                                  {r.name}
                                </TableCell>
                                <TableCell className="text-muted-foreground tabular-nums">
                                  {r.nis || "-"}
                                </TableCell>
                                <TableCell className="text-right font-medium text-attendance-present tabular-nums">
                                  {r.hadir}
                                </TableCell>
                                <TableCell className="text-right text-attendance-sick tabular-nums">
                                  {r.sakit}
                                </TableCell>
                                <TableCell className="text-right text-attendance-permission tabular-nums">
                                  {r.izin}
                                </TableCell>
                                <TableCell className="text-right text-destructive tabular-nums">
                                  {r.alfa}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      <div className="border-t border-border/70 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                        {mrPreview.rows.length.toLocaleString("id-ID")} siswa ·
                        rekap kehadiran periode ini
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border py-12 text-center">
                    <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <FileTextIcon className="size-5" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold">
                        Belum ada pratinjau
                      </p>
                      <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
                        Pilih kelas dan periode, lalu klik Pratinjau untuk
                        melihat rekap kehadiran sebelum mengirim ke wali kelas.
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Dialog
          open={Boolean(selectedStudent)}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedStudent(null)
              setPointDetails([])
            }
          }}
        >
          <DialogContent className="flex max-h-[85vh] flex-col overflow-hidden sm:max-w-4xl">
            <DialogHeader className="shrink-0">
              <DialogTitle>Detail Poin</DialogTitle>
              <DialogDescription>
                Riwayat pelanggaran dan penghargaan {selectedStudent?.name}.
              </DialogDescription>
            </DialogHeader>

            {/* Ringkasan poin */}
            <div className="grid shrink-0 grid-cols-1 divide-y divide-border/70 rounded-md border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="px-3 py-2.5 text-center">
                <p className="text-base leading-none font-bold text-destructive tabular-nums">
                  −{Math.abs(Number(selectedStudent?.violation_points || 0))}
                </p>
                <p className="mt-1 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                  Pelanggaran
                </p>
              </div>
              <div className="px-3 py-2.5 text-center">
                <p className="text-base leading-none font-bold text-attendance-present tabular-nums">
                  +{Math.abs(Number(selectedStudent?.reward_points || 0))}
                </p>
                <p className="mt-1 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                  Penghargaan
                </p>
              </div>
              <div className="px-3 py-2.5 text-center">
                <p className="text-base leading-none font-bold tabular-nums">
                  {Number(selectedStudent?.total_points || 0) > 0 ? "+" : ""}
                  {selectedStudent?.total_points ?? 0}
                </p>
                <p className="mt-1 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                  Total
                </p>
              </div>
            </div>

            <div className="min-h-0 overflow-auto rounded-sm border">
              <Table className="w-full">
                <TableHeader className="sticky top-0 z-10 bg-background">
                  <TableRow>
                    <TableHead className="w-[88px] whitespace-nowrap">
                      Tanggal
                    </TableHead>
                    <TableHead className="min-w-[240px]">Keterangan</TableHead>
                    <TableHead className="w-[104px] whitespace-nowrap">
                      Jenis
                    </TableHead>
                    <TableHead className="w-[140px] whitespace-nowrap">
                      Kategori
                    </TableHead>
                    <TableHead className="w-[60px] text-right whitespace-nowrap">
                      Poin
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detailLoading ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="h-28 text-center text-muted-foreground"
                      >
                        <Loader2Icon className="mx-auto size-5 animate-spin" />
                      </TableCell>
                    </TableRow>
                  ) : pointDetails.length ? (
                    pointDetails.map((item) => (
                      <TableRow key={item.id} className="align-top">
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                          {formatDate(item.date)}
                        </TableCell>
                        <TableCell className="font-medium">
                          <p className="text-sm leading-snug break-words whitespace-normal">
                            {item.name}
                          </p>
                        </TableCell>
                        <TableCell>
                          {item.type === "pelanggaran" ? (
                            <Badge className="rounded-sm bg-destructive/10 text-destructive">
                              Pelanggaran
                            </Badge>
                          ) : (
                            <Badge className="rounded-sm bg-attendance-present/10 text-attendance-present">
                              Penghargaan
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs break-words whitespace-normal text-muted-foreground">
                          {item.category_name || "-"}
                        </TableCell>
                        <TableCell className="text-right align-top font-semibold whitespace-nowrap tabular-nums">
                          <span
                            className={
                              item.points < 0
                                ? "text-destructive"
                                : "text-attendance-present"
                            }
                          >
                            {item.points > 0 ? "+" : "−"}
                            {Math.abs(item.points)}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="h-28 text-center text-muted-foreground"
                      >
                        Belum ada pelanggaran maupun penghargaan untuk siswa
                        ini.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </DialogContent>
        </Dialog>
      </main>

      {/* Modal konfirmasi: beri penghargaan kehadiran 100% (per siswa) */}
      <AlertDialog
        open={Boolean(perfectRewardTarget)}
        onOpenChange={(open) => {
          if (!open) setPerfectRewardTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-attendance-present/10 text-attendance-present">
              <GiftIcon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>
              Beri penghargaan kehadiran 100%?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Siswa ini akan mendapat penghargaan karena hadir penuh tanpa alfa
              pada periode aktif.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {perfectRewardTarget ? (
            <div className="space-y-3 py-1">
              <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Siswa</span>
                  <span className="font-semibold">
                    {perfectRewardTarget.name}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Kelas</span>
                  <span className="font-medium">
                    {perfectRewardTarget.classroom || "-"}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">NIS</span>
                  <span className="font-medium tabular-nums">
                    {perfectRewardTarget.nis || "-"}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-attendance-present/30 bg-attendance-present/5 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <AwardIcon className="size-4 text-attendance-present" />
                  <span className="text-sm font-medium">
                    Kehadiran di kelas 100% selama 2 bulan
                  </span>
                </div>
                <Badge className="border-transparent bg-attendance-present/15 font-semibold text-attendance-present">
                  +{PERFECT_REWARD_POINTS} poin
                </Badge>
              </div>

              <p className="text-xs text-muted-foreground">
                Penghargaan ini dicatat tanggal hari ini dan langsung
                berpengaruh ke total poin siswa di tab Poin & Pelanggaran.
              </p>
            </div>
          ) : null}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={perfectRewardSending}>
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={perfectRewardSending}
              onClick={(e) => {
                e.preventDefault()
                givePerfectReward()
              }}
              className="bg-attendance-present text-attendance-present-foreground hover:bg-attendance-present/90"
            >
              {perfectRewardSending ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Menyimpan…
                </>
              ) : (
                <>
                  <GiftIcon className="size-4" />
                  Beri penghargaan
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal konfirmasi kirim WA laporan bulanan (per kelas / semua) */}
      <AlertDialog
        open={Boolean(mrConfirmSend)}
        onOpenChange={(open) => {
          if (!open) setMrConfirmSend(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-primary/10 text-primary">
              <SendIcon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>
              {mrConfirmSend?.mode === "all"
                ? "Kirim ke SEMUA wali kelas?"
                : "Kirim ke wali kelas?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {mrConfirmSend?.mode === "all" ? (
                <>
                  Laporan periode {mrMonth}/{mrYear} akan dikirim ke WhatsApp
                  SEMUA wali kelas ({classrooms.length} pesan real).
                </>
              ) : (
                <>
                  Laporan kelas{" "}
                  <span className="font-medium text-foreground">
                    {classrooms.find((c) => String(c.id) === mrClassroomId)
                      ?.name || "-"}
                  </span>{" "}
                  periode {mrMonth}/{mrYear} akan dikirim ke WhatsApp wali
                  kelas.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mrSending}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={mrSending}
              onClick={(e) => {
                e.preventDefault()
                executeSendMonthly(mrConfirmSend?.mode ?? "single")
              }}
            >
              {mrSending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              {mrSending ? "Mengirim..." : "Kirim sekarang"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}

function ReportPagination({
  from,
  to,
  total,
  pageSize,
  totalPages,
  currentPage,
  pageRange,
  onPageSizeChange,
  onPageChange,
}: {
  from: number
  to: number
  total: number
  pageSize: number
  totalPages: number
  currentPage: number
  pageRange: (number | "...")[]
  onPageSizeChange: (value: string | null) => void
  onPageChange: React.Dispatch<React.SetStateAction<number>>
}) {
  return (
    <div className="flex w-full flex-col items-center justify-between gap-3 md:flex-row">
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <p className="text-sm text-muted-foreground">
          Menampilkan{" "}
          <span className="font-medium text-foreground">{from}</span>–
          <span className="font-medium text-foreground">{to}</span> dari{" "}
          <span className="font-medium text-foreground">{total}</span> entri
        </p>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Per halaman</span>
          <Select value={String(pageSize)} onValueChange={onPageSizeChange}>
            <SelectTrigger className="h-8 w-[80px]">
              <span>{pageSize}</span>
            </SelectTrigger>
            <SelectContent align="end">
              {PAGE_SIZE_OPTIONS.map((option) => (
                <SelectItem key={option} value={String(option)}>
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
                  currentPage === 1
                    ? "pointer-events-none opacity-50"
                    : undefined
                }
                onClick={(event) => {
                  event.preventDefault()
                  onPageChange((page) => Math.max(1, page - 1))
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
                    isActive={page === currentPage}
                    onClick={(event) => {
                      event.preventDefault()
                      onPageChange(page)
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
                  currentPage === totalPages
                    ? "pointer-events-none opacity-50"
                    : undefined
                }
                onClick={(event) => {
                  event.preventDefault()
                  onPageChange((page) => Math.min(totalPages, page + 1))
                }}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      ) : null}
    </div>
  )
}

function MonthlyStat({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone: "muted" | "present" | "sick" | "permission" | "destructive"
}) {
  const toneClass = {
    muted: "text-foreground",
    present: "text-attendance-present",
    sick: "text-attendance-sick",
    permission: "text-attendance-permission",
    destructive: "text-destructive",
  }[tone]

  const barClass = {
    muted: "bg-muted-foreground/40",
    present: "bg-attendance-present",
    sick: "bg-attendance-sick",
    permission: "bg-attendance-permission",
    destructive: "bg-destructive",
  }[tone]

  return (
    <div className="relative overflow-hidden rounded-lg border border-border/70 bg-card p-2.5 pl-3">
      <span
        className={cn("absolute inset-y-0 left-0 w-1 rounded-r-full", barClass)}
      />
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <p className={cn("text-xl font-bold tabular-nums", toneClass)}>
        {value.toLocaleString("id-ID")}
      </p>
    </div>
  )
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  accent,
  ringClass,
  tone,
}: {
  label: string
  value: number
  description: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  ringClass: string
  tone: "primary" | "destructive" | "success" | "warning"
}) {
  const labelClass =
    tone === "destructive"
      ? "text-destructive"
      : tone === "success"
        ? "text-attendance-present"
        : tone === "warning"
          ? "text-attendance-sick"
          : "text-primary"
  return (
    <Card
      className={cn(
        "relative overflow-hidden border-l-4 transition-shadow hover:shadow-md",
        ringClass
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br",
          accent
        )}
      />
      <CardHeader className="relative">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p
              className={cn(
                "text-xs font-semibold tracking-wide uppercase",
                labelClass
              )}
            >
              {label}
            </p>
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums md:text-3xl">
              {value.toLocaleString("id-ID")}
            </p>
          </div>
          <div
            className={cn(
              "flex size-9 items-center justify-center rounded-sm bg-card ring-1 ring-foreground/5",
              labelClass
            )}
          >
            <Icon className="size-4" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="relative">
        <p className="text-xs text-muted-foreground">{description}</p>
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
