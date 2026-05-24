"use client"

import { useEffect, useState } from "react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import {
  ActivityIcon,
  CalendarCheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  DownloadIcon,
  Loader2Icon,
  SchoolIcon,
  SparklesIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react"

import { toast } from "sonner"

import { AttendanceByGrade } from "@/components/attendance-by-grade"
import { DashboardShell } from "@/components/dashboard-shell"
import { logExportActivity } from "@/lib/activity-log-client"
import { generateViolationPDF } from "@/lib/pdf-utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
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
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { NativeSelect } from "@/components/ui/native-select"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type DashboardStats = {
  totalStudents: number
  newStudentsThisMonth: number
  todayPresent: number
  todayTotal: number
  todayAttendancePercent: number
  completedClassrooms: number
  totalClassrooms: number
  completedClassroomsPercent: number
  monthAttendanceRecords: number
  todayAttendanceRecords: number
}

type WeeklyAttendanceTrend = {
  day: string
  date: string
  hadir: number
  izin: number
  alfa: number
}

const months = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
]

const chartConfig = {
  hadir: {
    label: "Hadir",
    color: "var(--primary)",
  },
  izin: {
    label: "Izin/Sakit",
    color: "var(--muted-foreground)",
  },
  alfa: {
    label: "Alfa",
    color: "var(--destructive)",
  },
} satisfies ChartConfig

type LateDailyDetail = {
  id: number
  studentName: string
  nis: string | null
  classroom: string | null
}

type LateDaily = {
  date: string
  day: string
  lateCount: number
  studentsCount: number
  details: LateDailyDetail[]
}

type LateClassroomDetail = {
  id: number
  studentName: string
  nis: string | null
  date: string
}

type LateClassroom = {
  classroomId: number
  classroom: string
  homeroom: string
  lateCount: number
  studentsCount: number
  details: LateClassroomDetail[]
}

type TopPointStudent = {
  id: number
  name: string
  nis: string | null
  classroom: string | null
  violationPoints: number
  rewardPoints: number
  totalPoints: number
}

type TopPointResponse = {
  page: number
  pageSize: number
  total: number
  totalPages: number
  data: TopPointStudent[]
}

type ViolationDetail = {
  id: string
  date: string
  violation_name: string
  points: number
  level: string | null
  category_name: string | null
}

function getDashboardStatCards(stats: DashboardStats | null) {
  const totalStudents = stats?.totalStudents ?? 0
  const todayPresent = stats?.todayPresent ?? 0
  const todayTotal = stats?.todayTotal ?? 0
  const completedClassrooms = stats?.completedClassrooms ?? 0
  const totalClassrooms = stats?.totalClassrooms ?? 0
  const todayAttendanceRecords = stats?.todayAttendanceRecords ?? 0

  return [
    {
      title: "Total Siswa",
      value: formatNumber(totalStudents),
      description: `${formatNumber(stats?.newStudentsThisMonth ?? 0)} siswa baru bulan ini`,
      icon: UsersIcon,
      trend: "Aktif",
    },
    {
      title: "Kehadiran Hari Ini",
      value: `${formatPercent(stats?.todayAttendancePercent ?? 0)}%`,
      description: `${formatNumber(todayPresent)} hadir dari ${formatNumber(todayTotal)}`,
      icon: CalendarCheckIcon,
      trend: `${formatNumber(todayAttendanceRecords)} tercatat`,
    },
    {
      title: "Rekap Selesai",
      value: formatNumber(completedClassrooms),
      description: `Dari ${formatNumber(totalClassrooms)} rombel aktif`,
      icon: ClipboardListIcon,
      trend: `${formatNumber(stats?.completedClassroomsPercent ?? 0)}%`,
    },
    {
      title: "Data Bulan Ini",
      value: formatNumber(stats?.monthAttendanceRecords ?? 0),
      description: "Total data absensi bulan berjalan",
      icon: ActivityIcon,
      trend: "Database",
    },
  ]
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value)
}

function formatPercent(value: number) {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 1,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 1,
  }).format(value)
}

function parseDateValue(value: string) {
  const normalized = String(value || "").trim()
  if (!normalized) return null

  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(normalized)
      ? `${normalized}T00:00:00+07:00`
      : normalized
  )

  return Number.isNaN(date.getTime()) ? null : date
}

function formatDateID(value: string) {
  const date = parseDateValue(value)
  if (!date) return "-"

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date)
}

function formatShortDateID(value: string) {
  const date = parseDateValue(value)
  if (!date) return "-"

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
  }).format(date)
}

export default function DashboardPage() {
  const now = new Date()
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(
    null
  )
  const [attendanceData, setAttendanceData] = useState<WeeklyAttendanceTrend[]>(
    []
  )
  const [lateDailyData, setLateDailyData] = useState<LateDaily[]>([])
  const [lateClassrooms, setLateClassrooms] = useState<LateClassroom[]>([])
  const [topPointData, setTopPointData] = useState<TopPointResponse | null>(
    null
  )
  const [selectedTopPointStudent, setSelectedTopPointStudent] =
    useState<TopPointStudent | null>(null)
  const [topPointDetails, setTopPointDetails] = useState<ViolationDetail[]>([])
  const [pointsPage, setPointsPage] = useState(1)
  const [selectedLateDay, setSelectedLateDay] = useState<LateDaily | null>(null)
  const [selectedLateClassroom, setSelectedLateClassroom] =
    useState<LateClassroom | null>(null)
  const [lateMonth, setLateMonth] = useState(now.getMonth() + 1)
  const [lateYear] = useState(now.getFullYear())
  const [isStatsLoading, setIsStatsLoading] = useState(true)
  const [isTrendLoading, setIsTrendLoading] = useState(true)
  const [isLateDailyLoading, setIsLateDailyLoading] = useState(true)
  const [isLateClassroomsLoading, setIsLateClassroomsLoading] = useState(true)
  const [isTopPointsLoading, setIsTopPointsLoading] = useState(true)
  const [isTopPointDetailLoading, setIsTopPointDetailLoading] = useState(false)
  const [pdfLoadingStudentId, setPdfLoadingStudentId] = useState<number | null>(
    null
  )

  async function openTopPointDetail(student: TopPointStudent) {
    setSelectedTopPointStudent(student)
    setTopPointDetails([])
    setIsTopPointDetailLoading(true)

    try {
      const res = await fetch(
        `/api/reports/violations?student_id=${student.id}`
      )
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal memuat detail")
      setTopPointDetails(json)
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Gagal memuat rincian pelanggaran"
      )
    } finally {
      setIsTopPointDetailLoading(false)
    }
  }

  async function downloadTopPointPdf(student: TopPointStudent) {
    setPdfLoadingStudentId(student.id)
    try {
      const res = await fetch(
        `/api/reports/student-detail?student_id=${student.id}`
      )
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal memuat data PDF")
      await generateViolationPDF(json)
      await logExportActivity({
        description: `Mengunduh PDF laporan pelanggaran ${json.student?.name || student.name}`,
        entity: "reports",
        entityId: student.id,
        metadata: {
          type: "pdf",
          report: "dashboard_top_point_student",
          student_id: student.id,
          student_name: json.student?.name || student.name,
          classroom: json.student?.className,
        },
      })
      toast.success("PDF laporan berhasil diunduh")
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Terjadi kesalahan membuat PDF"
      )
    } finally {
      setPdfLoadingStudentId(null)
    }
  }

  useEffect(() => {
    let cancelled = false

    async function loadDashboardStats() {
      setIsStatsLoading(true)
      try {
        const res = await fetch("/api/dashboard/stats")
        const json = res.ok ? await res.json() : null
        if (!cancelled) setDashboardStats(json)
      } catch {
        if (!cancelled) setDashboardStats(null)
      } finally {
        if (!cancelled) setIsStatsLoading(false)
      }
    }

    void Promise.resolve().then(loadDashboardStats)

    return () => {
      cancelled = true
    }
  }, [])

  const stats = getDashboardStatCards(dashboardStats)
  const maxLateCount = Math.max(
    ...lateDailyData.map((item) => item.lateCount),
    1
  )
  const totalLateViolations = lateDailyData.reduce(
    (sum, item) => sum + item.lateCount,
    0
  )
  const totalLateStudents = lateDailyData.reduce(
    (sum, item) => sum + item.studentsCount,
    0
  )

  useEffect(() => {
    let cancelled = false

    async function loadLateDailyData() {
      setIsLateDailyLoading(true)
      try {
        const res = await fetch(
          `/api/dashboard/late-daily?month=${lateMonth}&year=${lateYear}`
        )
        const json = res.ok ? await res.json() : []
        if (!cancelled) setLateDailyData(json)
      } catch {
        if (!cancelled) setLateDailyData([])
      } finally {
        if (!cancelled) setIsLateDailyLoading(false)
      }
    }

    const timer = window.setTimeout(() => void loadLateDailyData(), 250)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [lateMonth, lateYear])

  useEffect(() => {
    let cancelled = false

    async function loadLateClassrooms() {
      setIsLateClassroomsLoading(true)
      try {
        const res = await fetch(
          `/api/dashboard/late-classrooms?month=${lateMonth}&year=${lateYear}`
        )
        const json = res.ok ? await res.json() : []
        if (!cancelled) setLateClassrooms(json)
      } catch {
        if (!cancelled) setLateClassrooms([])
      } finally {
        if (!cancelled) setIsLateClassroomsLoading(false)
      }
    }

    const timer = window.setTimeout(() => void loadLateClassrooms(), 350)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [lateMonth, lateYear])

  useEffect(() => {
    let cancelled = false

    async function loadTopPoints() {
      setIsTopPointsLoading(true)
      try {
        const res = await fetch(`/api/dashboard/top-points?page=${pointsPage}`)
        const json = res.ok ? await res.json() : null
        if (!cancelled) setTopPointData(json)
      } catch {
        if (!cancelled) setTopPointData(null)
      } finally {
        if (!cancelled) setIsTopPointsLoading(false)
      }
    }

    const timer = window.setTimeout(() => void loadTopPoints(), 450)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [pointsPage])

  useEffect(() => {
    let cancelled = false

    async function loadWeeklyTrend() {
      setIsTrendLoading(true)
      try {
        const res = await fetch("/api/dashboard/weekly-attendance")
        const json = res.ok ? await res.json() : []
        if (!cancelled) setAttendanceData(json)
      } catch {
        if (!cancelled) setAttendanceData([])
      } finally {
        if (!cancelled) setIsTrendLoading(false)
      }
    }

    void Promise.resolve().then(loadWeeklyTrend)

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <Badge variant="secondary" className="w-fit">
              <SchoolIcon className="size-3.5" />
              Tahun Ajaran 2025/2026
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Dashboard Rekapitulasi
              </h1>
              <p className="text-muted-foreground">
                Pantau absensi, progres rekap, dan laporan sekolah dalam satu
                tampilan.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline">Unduh Laporan</Button>
            <Button>Tambah Data</Button>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {stats.map((item) => (
            <Card key={item.title}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {item.title}
                </CardTitle>
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <item.icon className="size-4" />
                </div>
              </CardHeader>
              <CardContent>
                {isStatsLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-8 w-24" />
                    <Skeleton className="h-4 w-36" />
                  </div>
                ) : (
                  <>
                    <div className="flex items-baseline gap-2">
                      <div className="text-2xl font-semibold tracking-tight">
                        {item.value}
                      </div>
                      <Badge variant="outline" className="gap-1 text-xs">
                        <TrendingUpIcon className="size-3" />
                        {item.trend}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.description}
                    </p>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Tren Kehadiran Mingguan</CardTitle>
              <CardDescription>
                Persentase hadir, izin/sakit, dan alfa per hari aktif.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isTrendLoading ? (
                <div className="flex h-[300px] items-center justify-center rounded-xl border border-dashed bg-muted/30 text-sm font-medium text-muted-foreground">
                  Memuat tren kehadiran...
                </div>
              ) : attendanceData.length === 0 ? (
                <div className="flex h-[300px] items-center justify-center rounded-xl border border-dashed bg-muted/30 text-center text-sm font-medium text-muted-foreground">
                  Belum ada data kehadiran minggu ini.
                </div>
              ) : (
                <ChartContainer
                  config={chartConfig}
                  className="h-[300px] w-full"
                >
                  <AreaChart
                    data={attendanceData}
                    margin={{ left: 8, right: 8 }}
                  >
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="day"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      domain={[0, 100]}
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Area
                      dataKey="hadir"
                      type="natural"
                      fill="var(--color-hadir)"
                      fillOpacity={0.2}
                      stroke="var(--color-hadir)"
                      strokeWidth={2}
                    />
                    <Area
                      dataKey="izin"
                      type="natural"
                      fill="var(--color-izin)"
                      fillOpacity={0.12}
                      stroke="var(--color-izin)"
                      strokeWidth={2}
                    />
                    <Area
                      dataKey="alfa"
                      type="natural"
                      fill="var(--color-alfa)"
                      fillOpacity={0.12}
                      stroke="var(--color-alfa)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ChartContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Statistik Terlambat</CardTitle>
                <CardDescription>
                  Rekap pelanggaran ID #1 per kelas bulan ini.
                </CardDescription>
              </div>
              <NativeSelect
                value={lateMonth}
                onChange={(e) => setLateMonth(Number(e.target.value))}
                className="w-full sm:w-auto"
              >
                {months.map((name, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
              </NativeSelect>
            </CardHeader>
            <CardContent>
              {isLateDailyLoading ? (
                <div className="space-y-4">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : lateDailyData.length === 0 ? (
                <div className="flex h-[260px] items-center justify-center rounded-xl border border-dashed bg-muted/30 text-center text-sm font-medium text-muted-foreground">
                  Belum ada pelanggaran terlambat bulan ini.
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border bg-muted/30 p-3">
                      <p className="text-[10px] font-black tracking-wide text-muted-foreground uppercase">
                        Total Pelanggaran
                      </p>
                      <p className="mt-1 text-2xl font-black text-destructive tabular-nums">
                        {formatNumber(totalLateViolations)}x
                      </p>
                    </div>
                    <div className="rounded-xl border bg-muted/30 p-3">
                      <p className="text-[10px] font-black tracking-wide text-muted-foreground uppercase">
                        Siswa Terlambat
                      </p>
                      <p className="mt-1 text-2xl font-black tabular-nums">
                        {formatNumber(totalLateStudents)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {lateDailyData.map((item) => (
                      <div key={item.date} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="truncate font-bold">
                            {item.day}, {formatShortDateID(item.date)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedLateDay(item)}
                            className="shrink-0 text-xs font-black text-destructive underline-offset-4 hover:underline"
                          >
                            {formatNumber(item.lateCount)} siswa
                          </button>
                        </div>
                        <Progress
                          value={(item.lateCount / maxLateCount) * 100}
                          className="h-2"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        <section>
          <AttendanceByGrade />
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Top Kelas Terlambat</CardTitle>
                <CardDescription>
                  6 kelas dengan pelanggaran ID #1 terbanyak per bulan.
                </CardDescription>
              </div>
              <NativeSelect
                value={lateMonth}
                onChange={(e) => setLateMonth(Number(e.target.value))}
                className="w-full sm:w-auto"
              >
                {months.map((name, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
              </NativeSelect>
            </CardHeader>
            <CardContent>
              {isLateClassroomsLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <Skeleton key={index} className="h-12 w-full" />
                  ))}
                </div>
              ) : lateClassrooms.length === 0 ? (
                <div className="flex min-h-36 items-center justify-center rounded-xl border border-dashed bg-muted/30 text-center text-sm text-muted-foreground">
                  Belum ada data keterlambatan bulan ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {lateClassrooms.map((item, index) => (
                    <div
                      key={item.classroomId}
                      className="flex items-center gap-3 rounded-xl border bg-card p-2.5 shadow-sm"
                    >
                      <Badge
                        variant="secondary"
                        className="size-7 justify-center rounded-full p-0"
                      >
                        {index + 1}
                      </Badge>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">
                          {item.classroom}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.homeroom} · {formatNumber(item.studentsCount)}{" "}
                          siswa
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 rounded-full px-2 font-black text-destructive hover:text-destructive"
                        onClick={() => setSelectedLateClassroom(item)}
                      >
                        {formatNumber(item.lateCount)}x
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Dialog
            open={!!selectedLateClassroom}
            onOpenChange={(open) => !open && setSelectedLateClassroom(null)}
          >
            <DialogContent className="grid max-h-[85vh] grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>
                  Rincian Terlambat {selectedLateClassroom?.classroom}
                </DialogTitle>
                <DialogDescription>
                  Data pelanggaran ID #1 bulan {months[lateMonth - 1]}{" "}
                  {lateYear}.
                </DialogDescription>
              </DialogHeader>
              <div className="min-h-0 overflow-y-auto rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nama Siswa</TableHead>
                      <TableHead>NIS</TableHead>
                      <TableHead>Tanggal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedLateClassroom?.details.map((detail) => (
                      <TableRow key={detail.id}>
                        <TableCell className="font-medium">
                          {detail.studentName}
                        </TableCell>
                        <TableCell>{detail.nis || "-"}</TableCell>
                        <TableCell>{formatDateID(detail.date)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog
            open={!!selectedLateDay}
            onOpenChange={(open) => !open && setSelectedLateDay(null)}
          >
            <DialogContent className="grid max-h-[85vh] grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>
                  Rincian Terlambat {selectedLateDay?.day},{" "}
                  {selectedLateDay ? formatDateID(selectedLateDay.date) : ""}
                </DialogTitle>
                <DialogDescription>
                  Data pelanggaran ID #1 bulan {months[lateMonth - 1]}{" "}
                  {lateYear}.
                </DialogDescription>
              </DialogHeader>
              <div className="min-h-0 overflow-y-auto rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nama Siswa</TableHead>
                      <TableHead>NIS</TableHead>
                      <TableHead>Kelas</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedLateDay?.details.map((detail) => (
                      <TableRow key={detail.id}>
                        <TableCell className="font-medium">
                          {detail.studentName}
                        </TableCell>
                        <TableCell>{detail.nis || "-"}</TableCell>
                        <TableCell>{detail.classroom || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </DialogContent>
          </Dialog>

          <Card>
            <CardHeader>
              <CardTitle>Top Poin Siswa</CardTitle>
              <CardDescription>
                5 siswa dengan jumlah poin paling banyak.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isTopPointsLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Skeleton key={index} className="h-12 w-full" />
                  ))}
                </div>
              ) : !topPointData?.data.length ? (
                <div className="flex min-h-36 items-center justify-center rounded-xl border border-dashed bg-muted/30 text-center text-sm text-muted-foreground">
                  Belum ada data poin siswa.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    {topPointData.data.map((item, index) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 rounded-xl border bg-card p-2.5 shadow-sm"
                      >
                        <Badge
                          variant="secondary"
                          className="size-7 justify-center rounded-full p-0"
                        >
                          {(topPointData.page - 1) * topPointData.pageSize +
                            index +
                            1}
                        </Badge>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => openTopPointDetail(item)}
                            className="block max-w-full truncate text-left text-sm font-bold underline-offset-4 hover:underline"
                          >
                            {item.name}
                          </button>
                          <p className="truncate text-xs text-muted-foreground">
                            {item.classroom || "-"} · NIS {item.nis || "-"}
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-1 text-xs font-black text-destructive">
                            <SparklesIcon className="size-3" />
                            {formatNumber(item.totalPoints)}
                          </div>
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            P: {formatNumber(item.violationPoints)} · R:{" "}
                            {formatNumber(item.rewardPoints)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t pt-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      Halaman {topPointData.page} dari {topPointData.totalPages}
                    </p>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        disabled={topPointData.page <= 1}
                        onClick={() =>
                          setPointsPage((page) => Math.max(1, page - 1))
                        }
                        aria-label="Halaman sebelumnya"
                      >
                        <ChevronLeftIcon className="size-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        disabled={topPointData.page >= topPointData.totalPages}
                        onClick={() =>
                          setPointsPage((page) =>
                            Math.min(topPointData.totalPages, page + 1)
                          )
                        }
                        aria-label="Halaman berikutnya"
                      >
                        <ChevronRightIcon className="size-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Dialog
            open={!!selectedTopPointStudent}
            onOpenChange={(open) => {
              if (!open) {
                setSelectedTopPointStudent(null)
                setTopPointDetails([])
              }
            }}
          >
            <DialogContent className="grid max-h-[85vh] grid-rows-[auto_auto_minmax(0,1fr)] overflow-hidden sm:max-w-3xl">
              <DialogHeader>
                <DialogTitle>
                  Rincian Pelanggaran {selectedTopPointStudent?.name}
                </DialogTitle>
                <DialogDescription>
                  Daftar pelanggaran siswa. Cetak PDF lengkap tersedia seperti
                  di halaman laporan.
                </DialogDescription>
              </DialogHeader>

              <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted/30 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">
                    {selectedTopPointStudent?.classroom || "-"} · NIS{" "}
                    {selectedTopPointStudent?.nis || "-"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total poin:{" "}
                    {formatNumber(selectedTopPointStudent?.totalPoints ?? 0)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={
                    !selectedTopPointStudent ||
                    pdfLoadingStudentId === selectedTopPointStudent.id
                  }
                  onClick={() =>
                    selectedTopPointStudent &&
                    downloadTopPointPdf(selectedTopPointStudent)
                  }
                >
                  {selectedTopPointStudent &&
                  pdfLoadingStudentId === selectedTopPointStudent.id ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <DownloadIcon className="size-4" />
                  )}
                  Cetak PDF
                </Button>
              </div>

              <div className="min-h-0 overflow-y-auto rounded-xl border">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Pelanggaran</TableHead>
                      <TableHead>Kategori</TableHead>
                      <TableHead>Level</TableHead>
                      <TableHead className="text-right">Poin</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isTopPointDetailLoading ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="h-28 text-center text-muted-foreground"
                        >
                          <Loader2Icon className="mx-auto size-5 animate-spin" />
                        </TableCell>
                      </TableRow>
                    ) : topPointDetails.length ? (
                      topPointDetails.map((detail) => (
                        <TableRow key={detail.id}>
                          <TableCell className="whitespace-nowrap">
                            {formatDateID(detail.date)}
                          </TableCell>
                          <TableCell className="min-w-56 font-medium break-words whitespace-normal">
                            {detail.violation_name}
                          </TableCell>
                          <TableCell>{detail.category_name || "-"}</TableCell>
                          <TableCell>{detail.level || "-"}</TableCell>
                          <TableCell className="text-right font-semibold">
                            {formatNumber(detail.points)}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="h-28 text-center text-muted-foreground"
                        >
                          Tidak ada pelanggaran untuk siswa ini.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </DialogContent>
          </Dialog>
        </section>
      </main>
    </DashboardShell>
  )
}
