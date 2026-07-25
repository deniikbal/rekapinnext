"use client"

import { useEffect, useMemo, useState } from "react"
import {
  CalendarDaysIcon,
  EditIcon,
  FileTextIcon,
  Loader2Icon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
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
} from "@/components/ui/alert-dialog"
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const allClassrooms = "Semua Kelas"
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

function getTodayDateInJakarta() {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).format(new Date())
}

function getCurrentTimeInJakarta() {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(new Date())
}

type BkReport = {
  id: string
  siswa_id: string
  nama_siswa: string
  nis: string | null
  kelas_id: string | null
  kelas: string | null
  tanggal: string
  jam: string
  jumlah_poin: number
  deskripsi_masalah: string
  penanganan: string
  tindak_lanjut: string
  keterangan: string
}

type Student = {
  id: string
  name: string
  nis: string | null
  classroom_id: string | null
}

type Classroom = {
  id: string
  name: string
}

export default function BkReportsPage() {
  const [reports, setReports] = useState<BkReport[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [studentPoints, setStudentPoints] = useState<Map<string, number>>(
    new Map()
  )
  const [query, setQuery] = useState("")
  const [date, setDate] = useState("")
  const [classroom, setClassroom] = useState(allClassrooms)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [editing, setEditing] = useState<BkReport | null>(null)
  const [deleting, setDeleting] = useState<BkReport | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)

  const loadData = async () => {
    setSyncing(true)
    try {
      const params = new URLSearchParams()
      if (date) params.set("tanggal", date)
      if (classroom !== allClassrooms) params.set("kelas_id", classroom)

      const [
        reportsResponse,
        studentsResponse,
        classroomsResponse,
        pointsResponse,
      ] = await Promise.all([
        fetch(`/api/bk-reports?${params.toString()}`),
        fetch("/api/students"),
        fetch("/api/classrooms"),
        fetch("/api/reports/points"),
      ])

      const [reportsData, studentsData, classroomsData, pointsData] =
        await Promise.all([
          reportsResponse.json(),
          studentsResponse.json(),
          classroomsResponse.json(),
          pointsResponse.json(),
        ])

      if (!reportsResponse.ok)
        throw new Error(reportsData.error || "Gagal memuat laporan BK")
      if (!studentsResponse.ok)
        throw new Error(studentsData.error || "Gagal memuat siswa")
      if (!classroomsResponse.ok)
        throw new Error(classroomsData.error || "Gagal memuat kelas")

      setReports(reportsData)
      setStudents(studentsData)
      setClassrooms(classroomsData)
      if (pointsResponse.ok) {
        setStudentPoints(
          new Map(
            (pointsData as Array<{ id: number; total_points: number }>).map(
              (p) => [String(p.id), p.total_points]
            )
          )
        )
      }
    } catch (error) {
      console.error("Error loading BK reports page:", error)
      toast.error(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat memuat data"
      )
    } finally {
      setLoading(false)
      setSyncing(false)
    }
  }

  useEffect(() => {
    // Data laporan BK harus disinkronkan ulang saat filter server berubah.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, classroom])

  const classroomMap = useMemo(
    () => new Map(classrooms.map((item) => [String(item.id), item.name])),
    [classrooms]
  )

  const filteredReports = useMemo(() => {
    const keyword = query.toLowerCase()
    return reports.filter((item) =>
      `${item.nama_siswa} ${item.nis ?? ""} ${item.kelas ?? ""} ${item.deskripsi_masalah}`
        .toLowerCase()
        .includes(keyword)
    )
  }, [query, reports])

  const stats = useMemo(() => {
    const totalPoints = reports.reduce(
      (total, item) => total + Number(item.jumlah_poin || 0),
      0
    )

    return {
      total: reports.length,
      points: totalPoints,
      students: new Set(reports.map((item) => item.siswa_id)).size,
    }
  }, [reports])

  const totalPages = Math.max(1, Math.ceil(filteredReports.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedReports = filteredReports.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )
  const paginationFrom =
    filteredReports.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * pageSize,
    filteredReports.length
  )
  const hasActiveFilter =
    query.trim() !== "" || date !== "" || classroom !== allClassrooms

  const handlePageSizeChange = (value: string | null) => {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setCurrentPage(1)
  }

  const resetFilters = () => {
    setQuery("")
    setDate("")
    setClassroom(allClassrooms)
    setCurrentPage(1)
  }

  if (loading) {
    return (
      <DashboardShell>
        <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 py-4 md:px-6 lg:px-8">
          <Skeleton className="h-24" />
          <Skeleton className="h-[60px]" />
          <Skeleton className="flex-1" />
        </div>
      </DashboardShell>
    )
  }

  return (
    <DashboardShell>
      <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 py-4 md:px-6 lg:px-8">
        <section className="flex shrink-0 flex-col gap-2">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              Laporan BK
            </h1>
            <p className="text-sm text-muted-foreground">
              Catatan penanganan siswa yang melakukan pelanggaran oleh Guru BK.
            </p>
          </div>
        </section>

        <section className="grid shrink-0 grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3">
          <StatCard
            label="Total Laporan"
            value={stats.total}
            description={date ? `Data tanggal ${date}` : "Semua tanggal"}
            icon={FileTextIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Total Poin"
            value={stats.points}
            description="Akumulasi poin pelanggaran"
            icon={FileTextIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Siswa Ditangani"
            value={stats.students}
            description="Siswa dengan laporan BK"
            icon={CalendarDaysIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
        </section>

        <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <CardHeader className="shrink-0 border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle>Daftar Laporan BK</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredReports.length} hasil
                  </Badge>
                  {syncing ? (
                    <Badge variant="secondary" className="w-fit">
                      <Loader2Icon className="size-3.5 animate-spin" />
                      Memuat data
                    </Badge>
                  ) : null}
                </div>
                <CardDescription>
                  Gunakan filter untuk melihat laporan pada tanggal atau kelas
                  tertentu.
                </CardDescription>
              </div>
              <BkReportFormDialog
                classrooms={classrooms}
                classroomMap={classroomMap}
                students={students}
                studentPoints={studentPoints}
                onSaved={loadData}
              />
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-[1fr_180px_180px_auto_auto]">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setCurrentPage(1)
                  }}
                  placeholder="Cari siswa, kelas, atau deskripsi..."
                  className="pl-9"
                />
              </div>
              <Input
                type="date"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value)
                  setCurrentPage(1)
                }}
                aria-label="Filter tanggal"
              />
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
                  <SelectItem value={allClassrooms}>{allClassrooms}</SelectItem>
                  {classrooms.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                onClick={() => {
                  setDate(getTodayDateInJakarta())
                  setCurrentPage(1)
                }}
              >
                Hari Ini
              </Button>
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
          <CardContent className="min-h-0 flex-1 overflow-auto">
            <div className="overflow-x-auto rounded-sm border">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-muted/40 backdrop-blur">
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="hidden w-12 text-center md:table-cell">
                      #
                    </TableHead>
                    <TableHead className="w-28">Tanggal</TableHead>
                    <TableHead className="w-20">Jam</TableHead>
                    <TableHead className="min-w-[140px]">Siswa</TableHead>
                    <TableHead className="hidden w-24 md:table-cell">
                      Kelas
                    </TableHead>
                    <TableHead className="w-16 text-right">Poin</TableHead>
                    <TableHead className="w-20 text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredReports.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={7} className="h-48 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                          <div className="rounded-full bg-muted p-4">
                            <FileTextIcon className="size-7" />
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium text-foreground">
                              {hasActiveFilter
                                ? "Tidak ada hasil yang cocok"
                                : "Belum ada laporan BK"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau atur ulang filter."
                                : "Buat laporan BK untuk memulai."}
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
                    paginatedReports.map((item, index) => (
                      <TableRow
                        key={item.id}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <TableCell className="hidden text-center text-sm text-muted-foreground tabular-nums md:table-cell">
                          {(safeCurrentPage - 1) * pageSize + index + 1}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatDate(item.tanggal)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {item.jam.slice(0, 5)}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{item.nama_siswa}</div>
                          <div className="text-sm text-muted-foreground">
                            NIS {item.nis || "-"}
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {item.kelas || "-"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          <Badge variant="secondary">{item.jumlah_poin}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setEditing(item)}
                            >
                              <EditIcon />
                              <span className="sr-only">Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive"
                              onClick={() => setDeleting(item)}
                            >
                              <Trash2Icon />
                              <span className="sr-only">Hapus</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
          <CardFooter className="flex shrink-0 flex-col items-center justify-between gap-3 border-t bg-muted/50 md:flex-row">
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
                  {filteredReports.length}
                </span>{" "}
                entri
              </p>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  Per halaman
                </span>
                <Select
                  value={String(pageSize)}
                  onValueChange={handlePageSizeChange}
                >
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

        <EditBkReportDialog
          report={editing}
          classrooms={classrooms}
          classroomMap={classroomMap}
          students={students}
          onOpenChange={(open) => !open && setEditing(null)}
          onSaved={() => {
            setEditing(null)
            loadData()
          }}
        />
        <DeleteBkReportDialog
          report={deleting}
          onOpenChange={(open) => !open && setDeleting(null)}
          onDeleted={() => {
            setDeleting(null)
            loadData()
          }}
        />
      </div>
    </DashboardShell>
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

function BkReportFormDialog({
  classrooms,
  classroomMap,
  students,
  studentPoints,
  onSaved,
}: {
  classrooms: Classroom[]
  classroomMap: Map<string, string>
  students: Student[]
  studentPoints: Map<string, number>
  onSaved: () => void
}) {
  const [open, setOpen] = useState(false)
  const [classroomId, setClassroomId] = useState("")
  const [siswaId, setSiswaId] = useState("")
  const [tanggal, setTanggal] = useState(getTodayDateInJakarta())
  const [jam, setJam] = useState(getCurrentTimeInJakarta().slice(0, 5))
  const [jumlahPoin, setJumlahPoin] = useState("0")
  const [deskripsiMasalah, setDeskripsiMasalah] = useState("")
  const [penanganan, setPenanganan] = useState("")
  const [tindakLanjut, setTindakLanjut] = useState("")
  const [keterangan, setKeterangan] = useState("")
  const [studentQuery, setStudentQuery] = useState("")
  const [saving, setSaving] = useState(false)

  const sortedClassrooms = useMemo(
    () =>
      [...classrooms].sort((a, b) =>
        a.name.localeCompare(b.name, "id", { numeric: true })
      ),
    [classrooms]
  )

  const filteredStudents = useMemo(
    () =>
      students
        .filter(
          (student) =>
            classroomId && String(student.classroom_id || "") === classroomId
        )
        .filter((student) =>
          `${student.name} ${student.nis ?? ""}`
            .toLowerCase()
            .includes(studentQuery.toLowerCase())
        )
        .sort((a, b) => a.name.localeCompare(b.name, "id", { numeric: true })),
    [classroomId, studentQuery, students]
  )

  const resetForm = () => {
    setClassroomId("")
    setSiswaId("")
    setTanggal(getTodayDateInJakarta())
    setJam(getCurrentTimeInJakarta().slice(0, 5))
    setJumlahPoin("0")
    setDeskripsiMasalah("")
    setPenanganan("")
    setTindakLanjut("")
    setKeterangan("")
    setStudentQuery("")
  }

  const save = async () => {
    if (!classroomId) {
      toast.error("Pilih kelas terlebih dahulu")
      return
    }

    if (!siswaId) {
      toast.error("Pilih siswa")
      return
    }

    if (!tanggal) {
      toast.error("Pilih tanggal")
      return
    }

    setSaving(true)
    try {
      const jamValue = `${jam}:00`
      const response = await fetch("/api/bk-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siswa_id: siswaId,
          tanggal,
          jam: jamValue,
          jumlah_poin: Number(jumlahPoin) || 0,
          deskripsi_masalah: deskripsiMasalah,
          penanganan,
          tindak_lanjut: tindakLanjut,
          keterangan,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal menyimpan laporan BK")
        return
      }

      toast.success("Laporan BK berhasil dicatat")
      setOpen(false)
      resetForm()
      onSaved()
    } catch (error) {
      console.error("Error saving BK report:", error)
      toast.error("Terjadi kesalahan saat menyimpan laporan BK")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        setOpen(open)
        if (!open) resetForm()
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <PlusIcon className="size-4" />
          Buat Laporan BK
        </Button>
      </DialogTrigger>
      <DialogContent className="flex h-[90vh] max-h-[90vh] w-full max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="shrink-0 border-b p-4">
          <DialogTitle>Buat Laporan BK</DialogTitle>
          <DialogDescription>
            Catat penanganan siswa yang melakukan pelanggaran.
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 md:grid-cols-2">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Kelas</Label>
              <Select
                value={classroomId}
                onValueChange={(value) => {
                  setClassroomId(value)
                  setSiswaId("")
                  setStudentQuery("")
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih kelas" />
                </SelectTrigger>
                <SelectContent>
                  {sortedClassrooms.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {classroomId ? (
              <div className="space-y-1.5">
                <Label>Nama Siswa</Label>
                <Input
                  value={studentQuery}
                  onChange={(event) => setStudentQuery(event.target.value)}
                  placeholder="Cari nama siswa..."
                />
                <div className="max-h-64 overflow-auto rounded-sm border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-8 py-1.5" />
                        <TableHead className="py-1.5">Siswa</TableHead>
                        <TableHead className="w-28 py-1.5">Kelas</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredStudents.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={3}
                            className="h-20 text-center text-muted-foreground"
                          >
                            Tidak ada siswa yang cocok dengan pencarian.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredStudents.map((student) => (
                          <TableRow
                            key={student.id}
                            data-state={
                              siswaId === String(student.id)
                                ? "selected"
                                : undefined
                            }
                          >
                            <TableCell className="w-8 py-1">
                              <input
                                type="radio"
                                name="siswa"
                                className="size-3 accent-primary"
                                checked={siswaId === String(student.id)}
                                onChange={() => {
                                  setSiswaId(String(student.id))
                                  const poin = studentPoints.get(
                                    String(student.id)
                                  )
                                  if (poin !== undefined)
                                    setJumlahPoin(String(poin))
                                }}
                              />
                            </TableCell>
                            <TableCell className="py-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-medium">
                                  {student.name}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="py-1 text-xs text-muted-foreground">
                              {classroomMap.get(String(student.classroom_id)) ||
                                "-"}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
              <div className="space-y-1.5">
                <Label>Tanggal</Label>
                <Input
                  type="date"
                  value={tanggal}
                  onChange={(event) => setTanggal(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Jam</Label>
                <Input
                  type="time"
                  value={jam}
                  onChange={(event) => setJam(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Point</Label>
                <Input type="number" min={0} value={jumlahPoin} readOnly />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Deskripsi Masalah</Label>
              <Textarea
                value={deskripsiMasalah}
                onChange={(event) => setDeskripsiMasalah(event.target.value)}
                placeholder="Deskripsikan masalah yang dilakukan siswa..."
                rows={3}
                className="resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Penanganan</Label>
              <Textarea
                value={penanganan}
                onChange={(event) => setPenanganan(event.target.value)}
                placeholder="Tindakan penanganan yang diberikan..."
                rows={3}
                className="resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Tindak Lanjut</Label>
              <Textarea
                value={tindakLanjut}
                onChange={(event) => setTindakLanjut(event.target.value)}
                placeholder="Rencana tindak lanjut ke depannya..."
                rows={3}
                className="resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Keterangan</Label>
              <Textarea
                value={keterangan}
                onChange={(event) => setKeterangan(event.target.value)}
                placeholder="Catatan tambahan (opsional)..."
                rows={2}
                className="resize-none"
              />
            </div>
          </div>
        </div>
        <DialogFooter className="mx-0 mb-0 shrink-0 rounded-none border-t bg-muted/50 px-4 py-3">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Batal
          </Button>
          <Button
            onClick={save}
            disabled={saving || !classroomId || !siswaId || !tanggal}
          >
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : null}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EditBkReportDialog({
  report,
  classrooms,
  classroomMap,
  students,
  onOpenChange,
  onSaved,
}: {
  report: BkReport | null
  classrooms: Classroom[]
  classroomMap: Map<string, string>
  students: Student[]
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}) {
  const [classroomId, setClassroomId] = useState("")
  const [siswaId, setSiswaId] = useState("")
  const [tanggal, setTanggal] = useState("")
  const [jam, setJam] = useState("00:00")
  const [jumlahPoin, setJumlahPoin] = useState("0")
  const [deskripsiMasalah, setDeskripsiMasalah] = useState("")
  const [penanganan, setPenanganan] = useState("")
  const [tindakLanjut, setTindakLanjut] = useState("")
  const [keterangan, setKeterangan] = useState("")
  const [studentQuery, setStudentQuery] = useState("")
  const [saving, setSaving] = useState(false)

  const sortedClassrooms = useMemo(
    () =>
      [...classrooms].sort((a, b) =>
        a.name.localeCompare(b.name, "id", { numeric: true })
      ),
    [classrooms]
  )

  const filteredStudents = useMemo(
    () =>
      students
        .filter(
          (student) =>
            classroomId && String(student.classroom_id || "") === classroomId
        )
        .filter((student) =>
          `${student.name} ${student.nis ?? ""}`
            .toLowerCase()
            .includes(studentQuery.toLowerCase())
        )
        .sort((a, b) => a.name.localeCompare(b.name, "id", { numeric: true })),
    [classroomId, studentQuery, students]
  )

  useEffect(() => {
    if (report) {
      // Form edit perlu mengikuti data baris yang baru dipilih.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTanggal(toInputDate(report.tanggal))
      setSiswaId(String(report.siswa_id))
      setClassroomId(String(report.kelas_id || ""))
      setJam(report.jam.slice(0, 5))
      setJumlahPoin(String(report.jumlah_poin))
      setDeskripsiMasalah(report.deskripsi_masalah)
      setPenanganan(report.penanganan)
      setTindakLanjut(report.tindak_lanjut)
      setKeterangan(report.keterangan)
      setStudentQuery("")
    }
  }, [report])

  const save = async () => {
    if (!report) return
    setSaving(true)
    try {
      const jamValue = `${jam}:00`
      const response = await fetch("/api/bk-reports", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: report.id,
          siswa_id: siswaId,
          tanggal,
          jam: jamValue,
          jumlah_poin: Number(jumlahPoin) || 0,
          deskripsi_masalah: deskripsiMasalah,
          penanganan,
          tindak_lanjut: tindakLanjut,
          keterangan,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memperbarui laporan BK")
        return
      }

      toast.success("Laporan BK berhasil diperbarui")
      onSaved()
    } catch (error) {
      console.error("Error updating BK report:", error)
      toast.error("Terjadi kesalahan saat memperbarui laporan BK")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={Boolean(report)} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90vh] max-h-[90vh] w-full max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="shrink-0 border-b p-4">
          <DialogTitle>Edit Laporan BK</DialogTitle>
          <DialogDescription>Perbarui data penanganan siswa.</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 md:grid-cols-2">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Kelas</Label>
              <Select
                value={classroomId}
                onValueChange={(value) => {
                  setClassroomId(value)
                  setSiswaId("")
                  setStudentQuery("")
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih kelas" />
                </SelectTrigger>
                <SelectContent>
                  {sortedClassrooms.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {classroomId ? (
              <div className="space-y-1.5">
                <Label>Nama Siswa</Label>
                <Input
                  value={studentQuery}
                  onChange={(event) => setStudentQuery(event.target.value)}
                  placeholder="Cari nama siswa..."
                />
                <div className="max-h-64 overflow-auto rounded-sm border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-8 py-1.5" />
                        <TableHead className="py-1.5">Siswa</TableHead>
                        <TableHead className="w-28 py-1.5">Kelas</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredStudents.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={3}
                            className="h-20 text-center text-muted-foreground"
                          >
                            Tidak ada siswa yang cocok dengan pencarian.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredStudents.map((student) => (
                          <TableRow
                            key={student.id}
                            data-state={
                              siswaId === String(student.id)
                                ? "selected"
                                : undefined
                            }
                          >
                            <TableCell className="w-8 py-1">
                              <input
                                type="radio"
                                name="edit-siswa"
                                className="size-3 accent-primary"
                                checked={siswaId === String(student.id)}
                                onChange={() => setSiswaId(String(student.id))}
                              />
                            </TableCell>
                            <TableCell className="py-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-medium">
                                  {student.name}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="py-1 text-xs text-muted-foreground">
                              {classroomMap.get(String(student.classroom_id)) ||
                                "-"}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
              <div className="space-y-1.5">
                <Label>Tanggal</Label>
                <Input
                  type="date"
                  value={tanggal}
                  onChange={(event) => setTanggal(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Jam</Label>
                <Input
                  type="time"
                  value={jam}
                  onChange={(event) => setJam(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Point</Label>
                <Input
                  type="number"
                  min={0}
                  value={jumlahPoin}
                  onChange={(event) => setJumlahPoin(event.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Deskripsi Masalah</Label>
              <Textarea
                value={deskripsiMasalah}
                onChange={(event) => setDeskripsiMasalah(event.target.value)}
                placeholder="Deskripsikan masalah yang dilakukan siswa..."
                rows={3}
                className="resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Penanganan</Label>
              <Textarea
                value={penanganan}
                onChange={(event) => setPenanganan(event.target.value)}
                placeholder="Tindakan penanganan yang diberikan..."
                rows={3}
                className="resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Tindak Lanjut</Label>
              <Textarea
                value={tindakLanjut}
                onChange={(event) => setTindakLanjut(event.target.value)}
                placeholder="Rencana tindak lanjut ke depannya..."
                rows={3}
                className="resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Keterangan</Label>
              <Textarea
                value={keterangan}
                onChange={(event) => setKeterangan(event.target.value)}
                placeholder="Catatan tambahan (opsional)..."
                rows={2}
                className="resize-none"
              />
            </div>
          </div>
        </div>
        <DialogFooter className="mx-0 mb-0 shrink-0 rounded-none border-t bg-muted/50 px-4 py-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={save}
            disabled={saving || !classroomId || !siswaId || !tanggal}
          >
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : null}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DeleteBkReportDialog({
  report,
  onOpenChange,
  onDeleted,
}: {
  report: BkReport | null
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const deleteItem = async () => {
    if (!report) return
    const response = await fetch("/api/bk-reports", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: report.id }),
    })
    const data = await response.json()

    if (!response.ok) {
      toast.error(data.error || "Gagal menghapus laporan BK")
      return
    }

    toast.success("Laporan BK berhasil dihapus")
    onDeleted()
  }

  return (
    <AlertDialog open={Boolean(report)} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <Trash2Icon className="size-5" />
          </AlertDialogMedia>
          <AlertDialogTitle>Hapus laporan BK?</AlertDialogTitle>
          <AlertDialogDescription>
            Laporan BK{" "}
            {report?.nama_siswa ? `milik ${report.nama_siswa}` : "ini"} akan
            dihapus dari daftar aktif.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive/10 text-destructive hover:bg-destructive/20"
            onClick={deleteItem}
          >
            Hapus
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(addHours(date, 7))
}

function toInputDate(date: string) {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(addHours(date, 7))
}

function addHours(date: string, hours: number) {
  return new Date(new Date(date).getTime() + hours * 60 * 60 * 1000)
}
