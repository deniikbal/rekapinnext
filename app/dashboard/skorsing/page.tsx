"use client"

import { useEffect, useMemo, useState } from "react"
import {
  CalendarOffIcon,
  CheckCircle2Icon,
  DownloadIcon,
  EditIcon,
  Loader2Icon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  TimerIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
import { SkorsingSuratSection } from "@/components/skorsing-surat-section"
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { logExportActivity } from "@/lib/activity-log-client"
import { exportSkorsingToExcel } from "@/lib/excel-utils"
import { cn } from "@/lib/utils"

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

/** Durasi skorsing, dihitung termasuk hari pertama dan hari terakhir. */
function countSkorsingDays(mulai: string, selesai: string) {
  const start = new Date(mulai).getTime()
  const end = new Date(selesai).getTime()
  if (Number.isNaN(start) || Number.isNaN(end)) return 1
  return Math.max(1, Math.round((end - start) / 86_400_000) + 1)
}

/** Status ditentukan dari hari ini (WIB): lewat tanggal selesai berarti selesai. */
function getSkorsingStatus(selesai: string) {
  return toInputDate(selesai) < getTodayDateInJakarta()
    ? "Selesai"
    : "Masih berjalan"
}

type Skorsing = {
  id: string
  siswa_id: string
  nama_siswa: string
  nis: string | null
  gender: string | null
  kelas_id: string | null
  kelas: string | null
  tanggal_mulai: string
  tanggal_selesai: string
  jumlah_poin: number
  alasan: string
}

type Student = {
  id: string
  name: string
  nis: string | null
  gender: string | null
  classroom_id: string | null
}

type Classroom = {
  id: string
  name: string
}

export default function SkorsingReportPage() {
  const [tab, setTab] = useState<"data" | "surat">("data")
  const [rows, setRows] = useState<Skorsing[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [studentPoints, setStudentPoints] = useState<Map<string, number>>(
    new Map()
  )
  const [query, setQuery] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [classroom, setClassroom] = useState(allClassrooms)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Skorsing | null>(null)
  const [deleting, setDeleting] = useState<Skorsing | null>(null)
  const [exporting, setExporting] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)

  const loadData = async () => {
    setSyncing(true)
    try {
      const params = new URLSearchParams()
      if (dateFrom) params.set("date_from", dateFrom)
      if (dateTo) params.set("date_to", dateTo)
      if (classroom !== allClassrooms) params.set("kelas_id", classroom)

      const [
        rowsResponse,
        studentsResponse,
        classroomsResponse,
        pointsResponse,
      ] = await Promise.all([
        fetch(`/api/skorsing?${params.toString()}`),
        fetch("/api/students"),
        fetch("/api/classrooms"),
        fetch("/api/reports/points"),
      ])

      const [rowsData, studentsData, classroomsData, pointsData] =
        await Promise.all([
          rowsResponse.json(),
          studentsResponse.json(),
          classroomsResponse.json(),
          pointsResponse.json(),
        ])

      if (!rowsResponse.ok)
        throw new Error(rowsData.error || "Gagal memuat laporan skorsing")
      if (!studentsResponse.ok)
        throw new Error(studentsData.error || "Gagal memuat siswa")
      if (!classroomsResponse.ok)
        throw new Error(classroomsData.error || "Gagal memuat kelas")

      setRows(rowsData)
      setStudents(studentsData)
      setClassrooms(classroomsData)
      if (pointsResponse.ok) {
        setStudentPoints(
          new Map(
            (pointsData as Array<{ id: number; violation_points: number }>).map(
              (item) => [String(item.id), item.violation_points]
            )
          )
        )
      }
    } catch (error) {
      console.error("Error loading skorsing page:", error)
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
    // Data skorsing disinkronkan ulang saat filter server berubah.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateFrom, dateTo, classroom])

  const classroomMap = useMemo(
    () => new Map(classrooms.map((item) => [String(item.id), item.name])),
    [classrooms]
  )

  const filteredRows = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return rows
    return rows.filter((item) =>
      `${item.nama_siswa} ${item.nis ?? ""} ${item.kelas ?? ""} ${item.alasan}`
        .toLowerCase()
        .includes(keyword)
    )
  }, [query, rows])

  const stats = useMemo(() => {
    let running = 0
    let finished = 0
    let totalDays = 0
    let totalPoints = 0
    const studentKeys = new Set<string>()

    for (const item of filteredRows) {
      if (getSkorsingStatus(item.tanggal_selesai) === "Masih berjalan") {
        running += 1
      } else {
        finished += 1
      }
      totalDays += countSkorsingDays(item.tanggal_mulai, item.tanggal_selesai)
      totalPoints += item.jumlah_poin
      studentKeys.add(item.nis || item.nama_siswa)
    }

    return {
      total: filteredRows.length,
      running,
      finished,
      totalDays,
      totalPoints,
      students: studentKeys.size,
    }
  }, [filteredRows])

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedRows = filteredRows.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )
  const paginationFrom =
    filteredRows.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const paginationTo = Math.min(safeCurrentPage * pageSize, filteredRows.length)
  const hasActiveFilter =
    query.trim() !== "" ||
    dateFrom !== "" ||
    dateTo !== "" ||
    classroom !== allClassrooms

  const handlePageSizeChange = (value: string | null) => {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setCurrentPage(1)
  }

  const resetFilters = () => {
    setQuery("")
    setDateFrom("")
    setDateTo("")
    setClassroom(allClassrooms)
    setCurrentPage(1)
  }

  const handleExport = async () => {
    if (filteredRows.length === 0) {
      toast.error("Tidak ada data skorsing untuk diunduh")
      return
    }

    const classroomName =
      classroom === allClassrooms
        ? allClassrooms
        : classroomMap.get(classroom) || allClassrooms

    setExporting(true)
    try {
      await exportSkorsingToExcel(
        filteredRows.map((item) => ({
          ...item,
          jumlah_hari: countSkorsingDays(
            item.tanggal_mulai,
            item.tanggal_selesai
          ),
          status: getSkorsingStatus(item.tanggal_selesai),
        })),
        {
          dateFrom,
          dateTo,
          classroomName,
        }
      )
      await logExportActivity({
        description: "Mengunduh Excel laporan skorsing",
        entity: "skorsing",
        metadata: {
          type: "excel",
          report: "skorsing",
          start_date: dateFrom || null,
          end_date: dateTo || null,
          classroom_id: classroom === allClassrooms ? null : classroom,
          classroom_name: classroomName,
          search: query || null,
          exported_rows: filteredRows.length,
        },
      })
      toast.success("Laporan skorsing Excel berhasil diunduh")
    } catch (error) {
      console.error("Error exporting skorsing Excel:", error)
      toast.error("Gagal mengekspor laporan skorsing")
    } finally {
      setExporting(false)
    }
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
        <Tabs value={tab} onValueChange={(v) => setTab(v === "surat" ? "surat" : "data")}>
          <TabsList>
            <TabsTrigger value="data">Data Skorsing</TabsTrigger>
            <TabsTrigger value="surat">Buat Surat Skorsing</TabsTrigger>
          </TabsList>
        </Tabs>
        {tab === "surat" ? (
          <SkorsingSuratSection />
        ) : (
          <>
        <section className="flex shrink-0 flex-col gap-2">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              Laporan Skorsing
            </h1>
            <p className="text-sm text-muted-foreground">
              Daftar siswa yang menjalani skorsing beserta durasi, poin, status,
              dan alasannya.
            </p>
          </div>
        </section>

        <section className="grid shrink-0 grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Skorsing"
            value={stats.total}
            description="Sesuai filter aktif"
            icon={CalendarOffIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Masih Berjalan"
            value={stats.running}
            description="Belum melewati tanggal selesai"
            icon={TimerIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Selesai"
            value={stats.finished}
            description="Sudah melewati tanggal selesai"
            icon={CheckCircle2Icon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
          <StatCard
            label="Siswa Terdampak"
            value={stats.students}
            description={`Total ${stats.totalDays.toLocaleString("id-ID")} hari skorsing`}
            icon={UsersIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
        </section>

        <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <CardHeader className="shrink-0 border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>Daftar Skorsing</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredRows.length} hasil
                  </Badge>
                  {syncing ? (
                    <Badge variant="secondary" className="w-fit">
                      <Loader2Icon className="size-3.5 animate-spin" />
                      Memuat data
                    </Badge>
                  ) : null}
                </div>
                <CardDescription>
                  Filter berdasarkan periode skorsing, lalu unduh bila perlu
                  dicetak.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  onClick={handleExport}
                  disabled={exporting || filteredRows.length === 0}
                >
                  {exporting ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <DownloadIcon className="size-4" />
                  )}
                  Unduh Excel
                </Button>
                <Button onClick={() => setCreating(true)}>
                  <PlusIcon className="size-4" />
                  Tambah Skorsing
                </Button>
              </div>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-[1fr_170px_170px_190px_auto]">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setCurrentPage(1)
                  }}
                  placeholder="Cari nama, NIS, kelas, atau alasan..."
                  className="pl-9"
                />
              </div>
              <Input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(event) => {
                  setDateFrom(event.target.value)
                  setCurrentPage(1)
                }}
                aria-label="Skorsing dari tanggal"
              />
              <Input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) => {
                  setDateTo(event.target.value)
                  setCurrentPage(1)
                }}
                aria-label="Skorsing sampai tanggal"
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
                className="gap-2"
                onClick={resetFilters}
                disabled={!hasActiveFilter}
              >
                <RotateCcwIcon className="size-4" />
                Reset
              </Button>
            </div>
          </CardHeader>
          <CardContent className="min-h-0 flex-1">
            <div className="flex h-full flex-col overflow-hidden rounded-sm border">
              <div className="min-h-0 flex-1 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="hidden w-12 text-center md:table-cell">
                        #
                      </TableHead>
                      <TableHead className="min-w-[200px]">Siswa</TableHead>
                      <TableHead className="hidden w-24 md:table-cell">
                        Kelas
                      </TableHead>
                      <TableHead className="hidden w-24 lg:table-cell">
                        Jenis Kelamin
                      </TableHead>
                      <TableHead className="hidden w-32 lg:table-cell">
                        Periode
                      </TableHead>
                      <TableHead className="w-24 text-right">
                        Jumlah Hari
                      </TableHead>
                      <TableHead className="w-20 text-right">Point</TableHead>
                      <TableHead className="w-32">Status</TableHead>
                      <TableHead className="min-w-[220px]">
                        Alasan Skorsing
                      </TableHead>
                      <TableHead className="w-20 text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRows.length === 0 ? (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={10} className="h-48 text-center">
                          <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                            <div className="rounded-full bg-muted p-4">
                              <CalendarOffIcon className="size-7" />
                            </div>
                            <div className="space-y-1">
                              <div className="font-medium text-foreground">
                                {hasActiveFilter
                                  ? "Tidak ada hasil yang cocok"
                                  : "Belum ada data skorsing"}
                              </div>
                              <p className="text-sm">
                                {hasActiveFilter
                                  ? "Coba ubah kata kunci atau atur ulang filter."
                                  : "Tambahkan data skorsing untuk memulai laporan."}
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
                      paginatedRows.map((item, index) => (
                        <TableRow
                          key={item.id}
                          className="transition-colors hover:bg-muted/40"
                        >
                          <TableCell className="hidden text-center text-sm text-muted-foreground tabular-nums md:table-cell">
                            {(safeCurrentPage - 1) * pageSize + index + 1}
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
                          <TableCell className="hidden lg:table-cell">
                            <GenderBadge gender={item.gender} />
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap tabular-nums lg:table-cell">
                            {formatDate(item.tanggal_mulai)} –{" "}
                            {formatDate(item.tanggal_selesai)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            {countSkorsingDays(
                              item.tanggal_mulai,
                              item.tanggal_selesai
                            )}{" "}
                            hari
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <Badge variant="secondary">
                              {item.jumlah_poin}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <StatusBadge
                              status={getSkorsingStatus(item.tanggal_selesai)}
                            />
                          </TableCell>
                          <TableCell className="min-w-[220px] break-words whitespace-normal">
                            <p className="text-sm" title={item.alasan}>
                              {item.alasan || "-"}
                            </p>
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
              <div className="flex shrink-0 flex-col items-center justify-between gap-3 border-t bg-muted/50 p-4 md:flex-row">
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
                            setCurrentPage((page) =>
                              Math.min(totalPages, page + 1)
                            )
                          }}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>

        <SkorsingDialog
          open={creating}
          item={null}
          classrooms={classrooms}
          classroomMap={classroomMap}
          students={students}
          studentPoints={studentPoints}
          onOpenChange={setCreating}
          onSaved={() => {
            setCreating(false)
            loadData()
          }}
        />
        <SkorsingDialog
          open={Boolean(editing)}
          item={editing}
          classrooms={classrooms}
          classroomMap={classroomMap}
          students={students}
          studentPoints={studentPoints}
          onOpenChange={(open) => !open && setEditing(null)}
          onSaved={() => {
            setEditing(null)
            loadData()
          }}
        />
        <DeleteSkorsingDialog
          item={deleting}
          onOpenChange={(open) => !open && setDeleting(null)}
          onDeleted={() => {
            setDeleting(null)
            loadData()
          }}
        />
          </>
        )}
      </div>
    </DashboardShell>
  )
}

function SkorsingDialog({
  open,
  item,
  classrooms,
  classroomMap,
  students,
  studentPoints,
  onOpenChange,
  onSaved,
}: {
  open: boolean
  item: Skorsing | null
  classrooms: Classroom[]
  classroomMap: Map<string, string>
  students: Student[]
  studentPoints: Map<string, number>
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}) {
  const isEdit = Boolean(item)
  const [classroomId, setClassroomId] = useState("")
  const [siswaId, setSiswaId] = useState("")
  const [tanggalMulai, setTanggalMulai] = useState(getTodayDateInJakarta())
  const [tanggalSelesai, setTanggalSelesai] = useState(getTodayDateInJakarta())
  const [jumlahPoin, setJumlahPoin] = useState("0")
  const [alasan, setAlasan] = useState("")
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
    if (!open) return
    if (item) {
      // Form edit mengikuti baris yang dipilih.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setClassroomId(String(item.kelas_id || ""))
      setSiswaId(String(item.siswa_id))
      setTanggalMulai(toInputDate(item.tanggal_mulai))
      setTanggalSelesai(toInputDate(item.tanggal_selesai))
      setJumlahPoin(String(item.jumlah_poin))
      setAlasan(item.alasan)
    } else {
      setClassroomId("")
      setSiswaId("")
      setTanggalMulai(getTodayDateInJakarta())
      setTanggalSelesai(getTodayDateInJakarta())
      setJumlahPoin("0")
      setAlasan("")
    }
    setStudentQuery("")
  }, [item, open])

  const resetForm = () => {
    setClassroomId("")
    setSiswaId("")
    setTanggalMulai(getTodayDateInJakarta())
    setTanggalSelesai(getTodayDateInJakarta())
    setJumlahPoin("0")
    setAlasan("")
    setStudentQuery("")
  }

  const save = async () => {
    if (!siswaId) {
      toast.error("Pilih siswa")
      return
    }
    if (!tanggalMulai) {
      toast.error("Pilih tanggal mulai")
      return
    }
    if (!tanggalSelesai) {
      toast.error("Pilih tanggal selesai")
      return
    }
    if (tanggalSelesai < tanggalMulai) {
      toast.error("Tanggal selesai tidak boleh sebelum tanggal mulai")
      return
    }
    if (!alasan.trim()) {
      toast.error("Alasan skorsing wajib diisi")
      return
    }

    setSaving(true)
    try {
      const response = await fetch("/api/skorsing", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item?.id,
          siswa_id: siswaId,
          tanggal_mulai: tanggalMulai,
          tanggal_selesai: tanggalSelesai,
          jumlah_poin: Number(jumlahPoin) || 0,
          alasan: alasan.trim(),
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal menyimpan data skorsing")
        return
      }

      toast.success(
        isEdit
          ? "Data skorsing berhasil diperbarui"
          : "Data skorsing berhasil dicatat"
      )
      resetForm()
      onSaved()
    } catch (error) {
      console.error("Error saving skorsing:", error)
      toast.error("Terjadi kesalahan saat menyimpan data skorsing")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) resetForm()
      }}
    >
      <DialogContent className="flex h-[90vh] max-h-[90vh] w-full max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="shrink-0 border-b p-4">
          <DialogTitle>
            {isEdit ? "Edit Skorsing" : "Tambah Skorsing"}
          </DialogTitle>
          <DialogDescription>
            Isi periode skorsing, poin, dan alasan siswa.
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
                  {sortedClassrooms.map((classroom) => (
                    <SelectItem key={classroom.id} value={String(classroom.id)}>
                      {classroom.name}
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
                                name="skorsing-siswa"
                                className="size-3 accent-primary"
                                checked={siswaId === String(student.id)}
                                onChange={() => {
                                  setSiswaId(String(student.id))
                                  if (!isEdit) {
                                    const poin = studentPoints.get(
                                      String(student.id)
                                    )
                                    setJumlahPoin(String(poin ?? 0))
                                  }
                                }}
                              />
                            </TableCell>
                            <TableCell className="py-1">
                              <span className="text-xs font-medium">
                                {student.name}
                              </span>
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
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Dari Tanggal</Label>
                <Input
                  type="date"
                  value={tanggalMulai}
                  max={tanggalSelesai || undefined}
                  onChange={(event) => {
                    setTanggalMulai(event.target.value)
                    if (event.target.value > tanggalSelesai) {
                      setTanggalSelesai(event.target.value)
                    }
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Sampai Tanggal</Label>
                <Input
                  type="date"
                  value={tanggalSelesai}
                  min={tanggalMulai || undefined}
                  onChange={(event) => setTanggalSelesai(event.target.value)}
                />
              </div>
            </div>

            {tanggalMulai && tanggalSelesai ? (
              <p className="text-xs text-muted-foreground">
                Durasi {countSkorsingDays(tanggalMulai, tanggalSelesai)} hari
                {" · "}
                Status: {getSkorsingStatus(tanggalSelesai)}
              </p>
            ) : null}

            <div className="space-y-1.5">
              <Label>Jumlah Point</Label>
              <Input
                type="number"
                min={0}
                value={jumlahPoin}
                onChange={(event) => setJumlahPoin(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Otomatis terisi dari total poin pelanggaran siswa, boleh
                disesuaikan.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Alasan Skorsing</Label>
              <Textarea
                value={alasan}
                onChange={(event) => setAlasan(event.target.value)}
                placeholder="Tuliskan pelanggaran yang menyebabkan skorsing..."
                rows={5}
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
            disabled={
              saving ||
              !siswaId ||
              !tanggalMulai ||
              !tanggalSelesai ||
              !alasan.trim()
            }
          >
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : null}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DeleteSkorsingDialog({
  item,
  onOpenChange,
  onDeleted,
}: {
  item: Skorsing | null
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const deleteItem = async () => {
    if (!item) return
    const response = await fetch("/api/skorsing", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id }),
    })
    const data = await response.json()

    if (!response.ok) {
      toast.error(data.error || "Gagal menghapus data skorsing")
      return
    }

    toast.success("Data skorsing berhasil dihapus")
    onDeleted()
  }

  return (
    <AlertDialog open={Boolean(item)} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <Trash2Icon className="size-5" />
          </AlertDialogMedia>
          <AlertDialogTitle>Hapus data skorsing?</AlertDialogTitle>
          <AlertDialogDescription>
            Skorsing {item?.nama_siswa ? `milik ${item.nama_siswa}` : "ini"}{" "}
            akan dihapus dari daftar aktif.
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

function StatusBadge({ status }: { status: string }) {
  const isRunning = status === "Masih berjalan"

  return (
    <Badge
      variant={isRunning ? "default" : "secondary"}
      className="font-normal whitespace-nowrap"
    >
      {status}
    </Badge>
  )
}

function GenderBadge({ gender }: { gender: string | null }) {
  if (!gender) return <span className="text-sm text-muted-foreground">-</span>

  return (
    <Badge variant="outline" className="font-normal">
      {gender === "L" ? "Laki-laki" : gender === "P" ? "Perempuan" : gender}
    </Badge>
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

function formatDate(date: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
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
