"use client"

import { useEffect, useMemo, useState } from "react"
import {
  AwardIcon,
  CalendarCheckIcon,
  DownloadIcon,
  FileTextIcon,
  Loader2Icon,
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
  PaginationItem,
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

const allClassrooms = "all"
const pageSize = 10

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

type ViolationDetail = {
  id: string
  date: string
  violation_name: string
  points: number
  level: string | null
  category_name: string | null
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(value))
}

export default function ReportsPage() {
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [pointReports, setPointReports] = useState<PointReport[]>([])
  const [attendanceReports, setAttendanceReports] = useState<
    AttendanceReport[]
  >([])
  const [selectedClassroom, setSelectedClassroom] = useState(allClassrooms)
  const [startDate, setStartDate] = useState(getMonthStart())
  const [endDate, setEndDate] = useState(getTodayDateInJakarta())
  const [query, setQuery] = useState("")
  const [activeTab, setActiveTab] = useState("attendance")
  const [attendancePage, setAttendancePage] = useState(1)
  const [pointsPage, setPointsPage] = useState(1)
  const [selectedStudent, setSelectedStudent] = useState<PointReport | null>(
    null
  )
  const [violationDetails, setViolationDetails] = useState<ViolationDetail[]>(
    []
  )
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
        `/api/reports/violations?student_id=${student.id}`
      )
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memuat detail pelanggaran")
        return
      }

      setViolationDetails(data)
    } catch (error) {
      console.error("Error loading violation details:", error)
      toast.error("Terjadi kesalahan saat memuat detail pelanggaran")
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
  const pointsTotalPages = Math.max(
    1,
    Math.ceil(filteredPoints.length / pageSize)
  )
  const safeAttendancePage = Math.min(attendancePage, attendanceTotalPages)
  const safePointsPage = Math.min(pointsPage, pointsTotalPages)
  const paginatedAttendance = filteredAttendance.slice(
    (safeAttendancePage - 1) * pageSize,
    safeAttendancePage * pageSize
  )
  const paginatedPoints = filteredPoints.slice(
    (safePointsPage - 1) * pageSize,
    safePointsPage * pageSize
  )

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
        <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <Badge variant="secondary" className="w-fit">
              <FileTextIcon className="size-3.5" />
              Laporan
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Laporan Siswa
              </h1>
              <p className="text-muted-foreground">
                Pantau rekap poin pelanggaran, poin penghargaan, dan absensi
                siswa berdasarkan kelas serta rentang tanggal.
              </p>
            </div>
          </div>
          {syncing && (
            <Badge variant="outline" className="w-fit">
              <Loader2Icon className="size-3.5 animate-spin" />
              Memuat ulang
            </Badge>
          )}
        </section>

        {activeTab === "attendance" ? (
          <div className="grid gap-4 md:grid-cols-4">
            <StatCard
              title="Hadir"
              value={attendanceSummary.hadir}
              description="Total kehadiran pada periode aktif."
            />
            <StatCard
              title="Sakit"
              value={attendanceSummary.sakit}
              description="Total status sakit pada periode aktif."
            />
            <StatCard
              title="Izin"
              value={attendanceSummary.izin}
              description="Total status izin pada periode aktif."
            />
            <StatCard
              title="Alfa"
              value={attendanceSummary.alfa}
              description="Total tanpa keterangan pada periode aktif."
            />
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            <StatCard
              title="Poin Pelanggaran"
              value={pointSummary.violation}
              description="Akumulasi poin pelanggaran siswa."
            />
            <StatCard
              title="Poin Penghargaan"
              value={pointSummary.reward}
              description="Akumulasi poin penghargaan siswa."
            />
            <StatCard
              title="Total Bersih"
              value={pointSummary.total}
              description="Pelanggaran dikurangi penghargaan."
            />
          </div>
        )}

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
            <TabsTrigger value="points">
              <ShieldAlertIcon className="size-4" />
              Poin & Pelanggaran
            </TabsTrigger>
          </TabsList>

          <Card>
            <CardHeader>
              <CardTitle>Filter Laporan</CardTitle>
              <CardDescription>
                Pilih kelas dan rentang tanggal untuk laporan absensi.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-[1fr_180px_180px_240px]">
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
                      setPointsPage(1)
                    }}
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Tanggal Awal</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(event) => {
                    setStartDate(event.target.value)
                    setAttendancePage(1)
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
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <CardTitle>Laporan Rekap Absensi</CardTitle>
                  <CardDescription>
                    Menampilkan {filteredAttendance.length} siswa.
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
                <div className="overflow-hidden rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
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
                        paginatedAttendance.map((item) => (
                          <TableRow key={item.id}>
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
                        <TableRow>
                          <TableCell
                            colSpan={7}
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
              <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  Menampilkan {paginatedAttendance.length} dari{" "}
                  {filteredAttendance.length} siswa.
                </p>
                <Pagination className="mx-0 w-fit">
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        href="#"
                        text="Sebelumnya"
                        onClick={(event) => {
                          event.preventDefault()
                          setAttendancePage((page) => Math.max(1, page - 1))
                        }}
                        aria-disabled={safeAttendancePage === 1}
                      />
                    </PaginationItem>
                    <PaginationItem>
                      <Badge variant="outline">
                        {safeAttendancePage}/{attendanceTotalPages}
                      </Badge>
                    </PaginationItem>
                    <PaginationItem>
                      <PaginationNext
                        href="#"
                        text="Berikutnya"
                        onClick={(event) => {
                          event.preventDefault()
                          setAttendancePage((page) =>
                            Math.min(attendanceTotalPages, page + 1)
                          )
                        }}
                        aria-disabled={
                          safeAttendancePage === attendanceTotalPages
                        }
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="points" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Laporan Poin & Pelanggaran</CardTitle>
                <CardDescription>
                  Menampilkan {filteredPoints.length} siswa aktif.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-hidden rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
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
                        paginatedPoints.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell>
                              <div className="font-medium">{item.name}</div>
                              <div className="text-xs text-muted-foreground">
                                NIS {item.nis || "-"}
                              </div>
                            </TableCell>
                            <TableCell>{item.classroom || "-"}</TableCell>
                            <TableCell className="text-right">
                              {item.violation_points}
                            </TableCell>
                            <TableCell className="text-right">
                              <span className="inline-flex items-center gap-1">
                                <AwardIcon className="size-3.5 text-muted-foreground" />
                                {item.reward_points}
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="link"
                                className="h-auto p-0 font-semibold"
                                onClick={() => loadViolationDetails(item)}
                              >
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
                        <TableRow>
                          <TableCell
                            colSpan={6}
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
              <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  Menampilkan {paginatedPoints.length} dari{" "}
                  {filteredPoints.length} siswa.
                </p>
                <Pagination className="mx-0 w-fit">
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        href="#"
                        text="Sebelumnya"
                        onClick={(event) => {
                          event.preventDefault()
                          setPointsPage((page) => Math.max(1, page - 1))
                        }}
                        aria-disabled={safePointsPage === 1}
                      />
                    </PaginationItem>
                    <PaginationItem>
                      <Badge variant="outline">
                        {safePointsPage}/{pointsTotalPages}
                      </Badge>
                    </PaginationItem>
                    <PaginationItem>
                      <PaginationNext
                        href="#"
                        text="Berikutnya"
                        onClick={(event) => {
                          event.preventDefault()
                          setPointsPage((page) =>
                            Math.min(pointsTotalPages, page + 1)
                          )
                        }}
                        aria-disabled={safePointsPage === pointsTotalPages}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </CardFooter>
            </Card>
          </TabsContent>
        </Tabs>

        <Dialog
          open={Boolean(selectedStudent)}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedStudent(null)
              setViolationDetails([])
            }
          }}
        >
          <DialogContent className="flex max-h-[85vh] flex-col overflow-hidden sm:max-w-3xl">
            <DialogHeader className="shrink-0">
              <DialogTitle>Detail Pelanggaran</DialogTitle>
              <DialogDescription>
                Riwayat pelanggaran yang terjadi untuk {selectedStudent?.name}.
              </DialogDescription>
            </DialogHeader>
            <div className="min-h-0 overflow-auto rounded-md border">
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
                  {detailLoading ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="h-28 text-center text-muted-foreground"
                      >
                        <Loader2Icon className="mx-auto size-5 animate-spin" />
                      </TableCell>
                    </TableRow>
                  ) : violationDetails.length ? (
                    violationDetails.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="whitespace-nowrap">
                          {formatDate(item.date)}
                        </TableCell>
                        <TableCell className="min-w-56 font-medium break-words whitespace-normal">
                          {item.violation_name}
                        </TableCell>
                        <TableCell>{item.category_name || "-"}</TableCell>
                        <TableCell>{item.level || "-"}</TableCell>
                        <TableCell className="text-right font-semibold">
                          {item.points}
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
      </main>
    </DashboardShell>
  )
}

function StatCard({
  title,
  value,
  description,
}: {
  title: string
  value: number
  description: string
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        {description}
      </CardContent>
    </Card>
  )
}
