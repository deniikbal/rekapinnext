"use client"

import { useEffect, useMemo, useState } from "react"
import {
  CalendarDaysIcon,
  EditIcon,
  LayersIcon,
  Loader2Icon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldAlertIcon,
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
const allCategories = "Semua Kategori"
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

function getTodayDateInJakarta() {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).format(new Date())
}

type Violation = {
  id: string
  student_id: string
  student_name: string
  nis: string | null
  classroom_id: string | null
  classroom: string | null
  violation_type_id: string
  violation_name: string
  points: number
  level: string | null
  category_id: string | null
  category_name: string | null
  date: string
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

type ViolationType = {
  id: string
  name: string
  points: number
  level: string | null
  category_id: string | null
  category_name: string | null
}

type Category = {
  id: string
  name: string
}

export default function ViolationsPage() {
  const [violations, setViolations] = useState<Violation[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [students, setStudents] = useState<Student[]>([])
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [violationTypes, setViolationTypes] = useState<ViolationType[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [query, setQuery] = useState("")
  const [date, setDate] = useState("")
  const [classroom, setClassroom] = useState(allClassrooms)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [editing, setEditing] = useState<Violation | null>(null)
  const [deleting, setDeleting] = useState<Violation | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)

  const loadData = async () => {
    setSyncing(true)
    try {
      const params = new URLSearchParams()
      if (date) params.set("date", date)
      if (classroom !== allClassrooms) params.set("classroom_id", classroom)

      const [
        violationsResponse,
        studentsResponse,
        classroomsResponse,
        typesResponse,
        categoriesResponse,
      ] = await Promise.all([
        fetch(`/api/violations?${params.toString()}`),
        fetch("/api/students"),
        fetch("/api/classrooms"),
        fetch("/api/violation-types"),
        fetch("/api/categories"),
      ])

      const [
        violationsData,
        studentsData,
        classroomsData,
        typesData,
        categoriesData,
      ] = await Promise.all([
        violationsResponse.json(),
        studentsResponse.json(),
        classroomsResponse.json(),
        typesResponse.json(),
        categoriesResponse.json(),
      ])

      if (!violationsResponse.ok)
        throw new Error(violationsData.error || "Gagal memuat pelanggaran")
      if (!studentsResponse.ok)
        throw new Error(studentsData.error || "Gagal memuat siswa")
      if (!classroomsResponse.ok)
        throw new Error(classroomsData.error || "Gagal memuat kelas")
      if (!typesResponse.ok)
        throw new Error(typesData.error || "Gagal memuat jenis pelanggaran")
      if (!categoriesResponse.ok)
        throw new Error(categoriesData.error || "Gagal memuat kategori")

      setViolations(violationsData)
      setSelectedIds(new Set())
      setStudents(studentsData)
      setClassrooms(classroomsData)
      setViolationTypes(typesData)
      setCategories(categoriesData)
    } catch (error) {
      console.error("Error loading violation page:", error)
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
    // Data pelanggaran harus disinkronkan ulang saat filter server berubah.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, classroom])

  const classroomMap = useMemo(
    () => new Map(classrooms.map((item) => [String(item.id), item.name])),
    [classrooms]
  )

  const filteredViolations = useMemo(() => {
    const keyword = query.toLowerCase()
    return violations.filter((item) =>
      `${item.student_name} ${item.nis ?? ""} ${item.classroom ?? ""} ${item.violation_name} ${item.category_name ?? ""}`
        .toLowerCase()
        .includes(keyword)
    )
  }, [query, violations])

  // ── Bulk selection & delete ──
  const allFilteredSelected =
    filteredViolations.length > 0 &&
    filteredViolations.every((item) => selectedIds.has(item.id))

  function toggleSelectAll() {
    setSelectedIds((prev) => {
      if (filteredViolations.every((item) => prev.has(item.id))) {
        const next = new Set(prev)
        for (const item of filteredViolations) next.delete(item.id)
        return next
      }
      const next = new Set(prev)
      for (const item of filteredViolations) next.add(item.id)
      return next
    })
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return
    setBulkDeleting(true)
    try {
      const response = await fetch("/api/violations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      })
      const result = await response.json()
      if (!response.ok)
        throw new Error(result.error || "Gagal menghapus pelanggaran")
      toast.success(`${result.deleted ?? selectedIds.size} pelanggaran dihapus`)
      setSelectedIds(new Set())
      loadData()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal menghapus data"
      )
    } finally {
      setBulkDeleting(false)
      setBulkConfirmOpen(false)
    }
  }

  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false)

  const stats = useMemo(() => {
    const totalPoints = violations.reduce(
      (total, item) => total + Number(item.points || 0),
      0
    )

    return {
      total: violations.length,
      points: totalPoints,
      students: new Set(violations.map((item) => item.student_id)).size,
      types: violationTypes.length,
    }
  }, [violations, violationTypes.length])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredViolations.length / pageSize)
  )
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedViolations = filteredViolations.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )
  const paginationFrom =
    filteredViolations.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * pageSize,
    filteredViolations.length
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
            Data Pelanggaran
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola catatan pelanggaran siswa berdasarkan jenis, kategori, kelas,
            dan tanggal kejadian.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Catatan"
            value={stats.total}
            description={date ? `Data tanggal ${date}` : "Semua tanggal"}
            icon={ShieldAlertIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Total Poin"
            value={stats.points}
            description="Akumulasi poin pelanggaran"
            icon={ShieldAlertIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Siswa Tercatat"
            value={stats.students}
            description="Siswa dengan pelanggaran"
            icon={CalendarDaysIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Jenis Aktif"
            value={stats.types}
            description="Referensi pelanggaran"
            icon={LayersIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
        </section>

        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle>Daftar Pelanggaran Siswa</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredViolations.length} hasil
                  </Badge>
                  {syncing ? (
                    <Badge variant="secondary" className="w-fit">
                      <Loader2Icon className="size-3.5 animate-spin" />
                      Memuat data
                    </Badge>
                  ) : null}
                </div>
                <CardDescription>
                  Gunakan filter untuk melihat catatan pada tanggal atau kelas
                  tertentu.
                </CardDescription>
              </div>
              <ViolationFormDialog
                classrooms={classrooms}
                classroomMap={classroomMap}
                students={students}
                violationTypes={violationTypes}
                categories={categories}
                onSaved={loadData}
              />
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-[1fr_180px_180px_auto_auto]">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setCurrentPage(1)
                  }}
                  placeholder="Cari siswa, kelas, jenis, atau kategori..."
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
              {selectedIds.size > 0 ? (
                <Button
                  variant="outline"
                  className="gap-2 border-destructive/40 text-destructive hover:bg-destructive/10"
                  onClick={() => setBulkConfirmOpen(true)}
                >
                  <Trash2Icon className="size-4" />
                  Hapus Terpilih ({selectedIds.size})
                </Button>
              ) : null}
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-sm border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-10 text-center">
                      <Checkbox
                        checked={allFilteredSelected}
                        onCheckedChange={toggleSelectAll}
                        aria-label="Pilih semua"
                        disabled={filteredViolations.length === 0}
                      />
                    </TableHead>
                    <TableHead className="hidden w-12 text-center md:table-cell">
                      #
                    </TableHead>
                    <TableHead className="min-w-[160px]">Siswa</TableHead>
                    <TableHead className="hidden w-24 md:table-cell">
                      Kelas
                    </TableHead>
                    <TableHead className="min-w-[180px]">Pelanggaran</TableHead>
                    <TableHead className="hidden w-32 md:table-cell">
                      Tanggal
                    </TableHead>
                    <TableHead className="w-20 text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredViolations.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={7} className="h-48 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                          <div className="rounded-full bg-muted p-4">
                            <ShieldAlertIcon className="size-7" />
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium text-foreground">
                              {hasActiveFilter
                                ? "Tidak ada hasil yang cocok"
                                : "Belum ada data pelanggaran"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau atur ulang filter."
                                : "Catat pelanggaran untuk mulai."}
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
                    paginatedViolations.map((item, index) => (
                      <TableRow
                        key={item.id}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <TableCell className="text-center">
                          <Checkbox
                            checked={selectedIds.has(item.id)}
                            onCheckedChange={() => toggleSelect(item.id)}
                            aria-label={`Pilih ${item.student_name}`}
                          />
                        </TableCell>
                        <TableCell className="hidden text-center text-sm text-muted-foreground tabular-nums md:table-cell">
                          {(safeCurrentPage - 1) * pageSize + index + 1}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{item.student_name}</div>
                          <div className="text-sm text-muted-foreground">
                            NIS {item.nis || "-"}
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {item.classroom || "-"}
                        </TableCell>
                        <TableCell className="min-w-[180px] break-words whitespace-normal">
                          <div className="line-clamp-2 font-medium">
                            {item.violation_name}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {item.points} poin · {item.level || "-"}
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {formatDate(item.date)}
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
                  {filteredViolations.length}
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

        <EditViolationDialog
          violation={editing}
          classrooms={classrooms}
          classroomMap={classroomMap}
          students={students}
          violationTypes={violationTypes}
          categories={categories}
          onOpenChange={(open) => !open && setEditing(null)}
          onSaved={() => {
            setEditing(null)
            loadData()
          }}
        />
        <DeleteViolationDialog
          violation={deleting}
          onOpenChange={(open) => !open && setDeleting(null)}
          onDeleted={() => {
            setDeleting(null)
            loadData()
          }}
        />
        <AlertDialog
          open={bulkConfirmOpen}
          onOpenChange={setBulkConfirmOpen}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogMedia className="bg-destructive/10 text-destructive">
                <Trash2Icon className="size-5" />
              </AlertDialogMedia>
              <AlertDialogTitle>
                Hapus {selectedIds.size} data pelanggaran?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Semua catatan yang dipilih akan dihapus dari daftar aktif.
                Tindakan ini tidak bisa dibatalkan.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={bulkDeleting}>
                Batal
              </AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive/10 text-destructive hover:bg-destructive/20"
                disabled={bulkDeleting}
                onClick={handleBulkDelete}
              >
                {bulkDeleting ? (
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
      </main>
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

function ViolationFormDialog({
  classrooms,
  classroomMap,
  students,
  violationTypes,
  categories,
  onSaved,
}: {
  classrooms: Classroom[]
  classroomMap: Map<string, string>
  students: Student[]
  violationTypes: ViolationType[]
  categories: Category[]
  onSaved: () => void
}) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(getTodayDateInJakarta())
  const [classroomId, setClassroomId] = useState("")
  const [categoryId, setCategoryId] = useState(allCategories)
  const [violationTypeId, setViolationTypeId] = useState("")
  const [studentQuery, setStudentQuery] = useState("")
  const [selectedStudents, setSelectedStudents] = useState<string[]>([])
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

  const filteredTypes = useMemo(
    () =>
      violationTypes.filter(
        (item) =>
          categoryId === allCategories ||
          String(item.category_id || "") === categoryId
      ),
    [categoryId, violationTypes]
  )

  const toggleStudent = (id: string, checked: boolean) => {
    setSelectedStudents((current) =>
      checked ? [...current, id] : current.filter((item) => item !== id)
    )
  }

  const toggleAll = (checked: boolean) => {
    setSelectedStudents(
      checked ? filteredStudents.map((student) => String(student.id)) : []
    )
  }

  const save = async () => {
    if (!classroomId) {
      toast.error("Pilih kelas terlebih dahulu")
      return
    }

    if (!date) {
      toast.error("Pilih tanggal pelanggaran")
      return
    }

    setSaving(true)
    try {
      const response = await fetch("/api/violations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          violation_type_id: violationTypeId,
          student_ids: selectedStudents,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal mencatat pelanggaran")
        return
      }

      toast.success(`${data.inserted || 0} pelanggaran berhasil dicatat`)
      setOpen(false)
      setSelectedStudents([])
      setViolationTypeId("")
      setCategoryId(allCategories)
      onSaved()
    } catch (error) {
      console.error("Error saving violation:", error)
      toast.error("Terjadi kesalahan saat mencatat pelanggaran")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon className="size-4" />
          Catat Pelanggaran
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Catat Pelanggaran</DialogTitle>
          <DialogDescription>
            Alur input: pilih kelas, centang siswa, pilih kategori dan jenis
            pelanggaran, lalu pilih tanggal.
          </DialogDescription>
        </DialogHeader>
        <div className="shrink-0 space-y-2">
          <Label>Kelas</Label>
          <Select
            value={classroomId}
            onValueChange={(value) => {
              setClassroomId(value)
              setSelectedStudents([])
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
          <div className="grid min-h-0 flex-1 gap-3">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={studentQuery}
                onChange={(event) => setStudentQuery(event.target.value)}
                placeholder="Cari nama siswa atau NIS..."
                className="pl-9"
              />
            </div>
            <div className="min-h-0 overflow-auto rounded-sm border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={
                          filteredStudents.length > 0 &&
                          filteredStudents.every((student) =>
                            selectedStudents.includes(String(student.id))
                          )
                        }
                        onCheckedChange={(checked) =>
                          toggleAll(Boolean(checked))
                        }
                      />
                    </TableHead>
                    <TableHead>Siswa</TableHead>
                    <TableHead className="w-28">Kelas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={3}
                        className="h-28 text-center text-muted-foreground"
                      >
                        Tidak ada siswa yang cocok dengan pencarian.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredStudents.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell>
                          <Checkbox
                            checked={selectedStudents.includes(
                              String(student.id)
                            )}
                            onCheckedChange={(checked) =>
                              toggleStudent(
                                String(student.id),
                                Boolean(checked)
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{student.name}</span>
                            <span className="text-sm text-muted-foreground">
                              NIS {student.nis || "-"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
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
        <div className="grid w-full shrink-0 gap-5">
          <div className="space-y-2">
            <Label>Kategori Pelanggaran (Opsional)</Label>
            <Select
              value={categoryId}
              onValueChange={(value) => {
                setCategoryId(value)
                setViolationTypeId("")
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Semua Kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={allCategories}>{allCategories}</SelectItem>
                {categories.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Jenis Pelanggaran</Label>
            <Select value={violationTypeId} onValueChange={setViolationTypeId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih Jenis Pelanggaran" />
              </SelectTrigger>
              <SelectContent>
                {filteredTypes.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.name} · {item.points} poin
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Tanggal Kejadian</Label>
            <Input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="shrink-0">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Batal
          </Button>
          <Button
            onClick={save}
            disabled={
              saving ||
              !classroomId ||
              !violationTypeId ||
              selectedStudents.length === 0 ||
              !date
            }
          >
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : null}
            Simpan{" "}
            {selectedStudents.length ? `(${selectedStudents.length})` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EditViolationDialog({
  violation,
  classrooms,
  classroomMap,
  students,
  violationTypes,
  categories,
  onOpenChange,
  onSaved,
}: {
  violation: Violation | null
  classrooms: Classroom[]
  classroomMap: Map<string, string>
  students: Student[]
  violationTypes: ViolationType[]
  categories: Category[]
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}) {
  const [date, setDate] = useState("")
  const [classroomId, setClassroomId] = useState("")
  const [categoryId, setCategoryId] = useState(allCategories)
  const [violationTypeId, setViolationTypeId] = useState("")
  const [studentQuery, setStudentQuery] = useState("")
  const [studentId, setStudentId] = useState("")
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

  const filteredTypes = useMemo(
    () =>
      violationTypes.filter(
        (item) =>
          categoryId === allCategories ||
          String(item.category_id || "") === categoryId
      ),
    [categoryId, violationTypes]
  )

  useEffect(() => {
    if (violation) {
      // Form edit perlu mengikuti data baris yang baru dipilih.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDate(toInputDate(violation.date))
      setClassroomId(String(violation.classroom_id || ""))
      setStudentId(String(violation.student_id))
      setCategoryId(
        violation.category_id ? String(violation.category_id) : allCategories
      )
      setViolationTypeId(String(violation.violation_type_id))
      setStudentQuery("")
    }
  }, [violation])

  const save = async () => {
    if (!violation) return
    setSaving(true)
    try {
      const response = await fetch("/api/violations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: violation.id,
          student_id: studentId,
          date,
          violation_type_id: violationTypeId,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memperbarui pelanggaran")
        return
      }

      toast.success("Pelanggaran berhasil diperbarui")
      onSaved()
    } catch (error) {
      console.error("Error updating violation:", error)
      toast.error("Terjadi kesalahan saat memperbarui pelanggaran")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={Boolean(violation)} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Edit Pelanggaran</DialogTitle>
          <DialogDescription>
            Perbarui siswa, jenis pelanggaran, dan tanggal kejadian.
          </DialogDescription>
        </DialogHeader>
        <div className="shrink-0 space-y-2">
          <Label>Pilih Kelas</Label>
          <Select
            value={classroomId}
            onValueChange={(value) => {
              setClassroomId(value)
              setStudentId("")
              setStudentQuery("")
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Pilih Kelas..." />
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
          <div className="grid min-h-0 flex-1 gap-3">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={studentQuery}
                onChange={(event) => setStudentQuery(event.target.value)}
                placeholder="Cari nama siswa atau NIS..."
                className="pl-9"
              />
            </div>
            <div className="min-h-0 overflow-auto rounded-sm border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10" />
                    <TableHead>Siswa</TableHead>
                    <TableHead className="w-28">Kelas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={3}
                        className="h-28 text-center text-muted-foreground"
                      >
                        Tidak ada siswa yang cocok dengan pencarian.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredStudents.map((student) => (
                      <TableRow
                        key={student.id}
                        data-state={
                          studentId === String(student.id)
                            ? "selected"
                            : undefined
                        }
                      >
                        <TableCell>
                          <Checkbox
                            checked={studentId === String(student.id)}
                            onCheckedChange={(checked) =>
                              setStudentId(checked ? String(student.id) : "")
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{student.name}</span>
                            <span className="text-sm text-muted-foreground">
                              NIS {student.nis || "-"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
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
        <div className="grid w-full shrink-0 gap-5">
          <div className="space-y-2">
            <Label>Kategori Pelanggaran (Opsional)</Label>
            <Select
              value={categoryId}
              onValueChange={(value) => {
                setCategoryId(value)
                setViolationTypeId("")
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Semua Kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={allCategories}>{allCategories}</SelectItem>
                {categories.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Jenis Pelanggaran</Label>
            <Select value={violationTypeId} onValueChange={setViolationTypeId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih Jenis Pelanggaran" />
              </SelectTrigger>
              <SelectContent>
                {filteredTypes.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.name} · {item.points} poin
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Tanggal Kejadian</Label>
            <Input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="shrink-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={save}
            disabled={
              saving || !classroomId || !studentId || !violationTypeId || !date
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

function DeleteViolationDialog({
  violation,
  onOpenChange,
  onDeleted,
}: {
  violation: Violation | null
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const deleteItem = async () => {
    if (!violation) return
    const response = await fetch("/api/violations", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: violation.id }),
    })
    const data = await response.json()

    if (!response.ok) {
      toast.error(data.error || "Gagal menghapus pelanggaran")
      return
    }

    toast.success("Pelanggaran berhasil dihapus")
    onDeleted()
  }

  return (
    <AlertDialog open={Boolean(violation)} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <Trash2Icon className="size-5" />
          </AlertDialogMedia>
          <AlertDialogTitle>Hapus data pelanggaran?</AlertDialogTitle>
          <AlertDialogDescription>
            Catatan pelanggaran{" "}
            {violation?.student_name
              ? `milik ${violation.student_name}`
              : "ini"}{" "}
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
