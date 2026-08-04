"use client"

import { useEffect, useMemo, useState } from "react"
import {
  AwardIcon,
  CalendarCheckIcon,
  DownloadIcon,
  FileTextIcon,
  Loader2Icon,
  RotateCcwIcon,
  SearchIcon,
  ShieldAlertIcon,
} from "lucide-react"
import { toast } from "sonner"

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
  const [activeTab, setActiveTab] = useState("attendance")
  const [attendancePage, setAttendancePage] = useState(1)
  const [lowAttendancePage, setLowAttendancePage] = useState(1)
  const [pointsPage, setPointsPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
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
      ].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      )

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
        const persentase = ((item.hadir + item.sakit + item.izin) / item.total) * 100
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
  const pointsTotalPages = Math.max(
    1,
    Math.ceil(filteredPoints.length / pageSize)
  )
  const safeAttendancePage = Math.min(attendancePage, attendanceTotalPages)
  const safeLowAttendancePage = Math.min(lowAttendancePage, lowAttendanceTotalPages)
  const safePointsPage = Math.min(pointsPage, pointsTotalPages)
  const paginatedAttendance = filteredAttendance.slice(
    (safeAttendancePage - 1) * pageSize,
    safeAttendancePage * pageSize
  )
  const paginatedLowAttendance = lowAttendance.slice(
    (safeLowAttendancePage - 1) * pageSize,
    safeLowAttendancePage * pageSize
  )
  const attendancePageRange = buildPageRange(
    safeAttendancePage,
    attendanceTotalPages
  )
  const lowAttendancePageRange = buildPageRange(
    safeLowAttendancePage,
    lowAttendanceTotalPages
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
    lowAttendance.length === 0
      ? 0
      : (safeLowAttendancePage - 1) * pageSize + 1
  const lowAttendanceTo = Math.min(
    safeLowAttendancePage * pageSize,
    lowAttendance.length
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
    setPointsPage(1)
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
    setPointsPage(1)
  }

  const resetFilters = () => {
    setQuery("")
    setSelectedClassroom(allClassrooms)
    setSelectedMonth(allMonths)
    setStartDate(getMonthStart())
    setEndDate(getTodayDateInJakarta())
    setAttendancePage(1)
    setLowAttendancePage(1)
    setPointsPage(1)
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
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Alfa"
            value={attendanceSummary.alfa}
            description="Total tanpa keterangan"
            icon={ShieldAlertIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Reward"
            value={pointSummary.reward}
            description="Akumulasi poin penghargaan"
            icon={AwardIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Pelanggaran"
            value={-pointSummary.violation}
            description="Akumulasi poin pelanggaran (negatif)"
            icon={FileTextIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
        </section>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="space-y-6"
        >
          <TabsList>
            <TabsTrigger value="attendance">
              <CalendarCheckIcon className="size-4" />
              Rekap Absensi
            </TabsTrigger>
            <TabsTrigger value="low-attendance">
              <ShieldAlertIcon className="size-4" />
              Kehadiran Rendah
            </TabsTrigger>
            <TabsTrigger value="points">
              <ShieldAlertIcon className="size-4" />
              Poin & Pelanggaran
            </TabsTrigger>
          </TabsList>

          <Card>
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
                      setPointsPage(1)
                    }}
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Bulan</Label>
                <Select
                  value={selectedMonth}
                  onValueChange={handleMonthChange}
                >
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
                <div className="overflow-hidden rounded-sm border">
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
                <div className="overflow-hidden rounded-sm border">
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
                <div className="overflow-hidden rounded-sm border">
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
                                <AwardIcon className="size-3.5" />
                                +{Math.abs(Number(item.reward_points || 0))}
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
          <DialogContent className="flex max-h-[85vh] flex-col overflow-hidden sm:max-w-3xl">
            <DialogHeader className="shrink-0">
              <DialogTitle>Detail Poin</DialogTitle>
              <DialogDescription>
                Riwayat pelanggaran dan penghargaan {selectedStudent?.name}.
              </DialogDescription>
            </DialogHeader>

            {/* Ringkasan poin */}
            <div className="grid shrink-0 grid-cols-3 divide-x divide-border/70 rounded-md border">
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
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-background">
                  <TableRow>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Keterangan</TableHead>
                    <TableHead>Jenis</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead className="text-right">Poin</TableHead>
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
                      <TableRow key={item.id}>
                        <TableCell className="whitespace-nowrap">
                          {formatDate(item.date)}
                        </TableCell>
                        <TableCell className="min-w-56 font-medium break-words whitespace-normal">
                          {item.name}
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
                        <TableCell>{item.category_name || "-"}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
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

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  accent,
  ringClass,
}: {
  label: string
  value: number
  description: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  ringClass: string
}) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden transition-shadow hover:shadow-md",
        ringClass
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-100",
          accent
        )}
      />
      <CardHeader className="relative">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {label}
            </p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">
              {value.toLocaleString("id-ID")}
            </p>
          </div>
          <div
            className={cn(
              "flex size-9 items-center justify-center rounded-sm bg-background/80 ring-1 ring-foreground/5 backdrop-blur",
              accent
                .split(" ")
                .find((className) => className.startsWith("text-")) ?? ""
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
