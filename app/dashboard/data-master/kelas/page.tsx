"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  DownloadIcon,
  FilterIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SchoolIcon,
  SearchIcon,
  Trash2Icon,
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
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

interface Classroom {
  id: number
  name: string
  created_at: string
  updated_at: string
  deleted_at: string | null
  teacher_id: string | null
  wa_group_id: string | null
  student_count: number
}

interface Teacher {
  id: string
  nama: string
}

interface Student {
  id: number
  name: string
  nis: string | null
  nisn: string | null
  classroom_id: number | null
  gender: string | null
}

const initialForm = {
  name: "",
  teacher_id: "",
  wa_group_id: "",
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export default function DataKelasPage() {
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [teacherFilter, setTeacherFilter] = useState("ALL")
  const [waFilter, setWaFilter] = useState("ALL")
  const [levelFilter, setLevelFilter] = useState<"ALL" | "X" | "XI" | "XII">(
    "ALL"
  )
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingClassroom, setEditingClassroom] = useState<Classroom | null>(
    null
  )
  const [deletingClassroom, setDeletingClassroom] = useState<Classroom | null>(
    null
  )
  const [studentListClassroom, setStudentListClassroom] =
    useState<Classroom | null>(null)
  const [form, setForm] = useState(initialForm)
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    const loadData = async () => {
      try {
        const [classroomsResponse, teachersResponse, studentsResponse] =
          await Promise.all([
            fetch("/api/classrooms"),
            fetch("/api/teachers"),
            fetch("/api/students"),
          ])

        if (classroomsResponse.ok)
          setClassrooms(await classroomsResponse.json())
        if (teachersResponse.ok) setTeachers(await teachersResponse.json())
        if (studentsResponse.ok) setStudents(await studentsResponse.json())
      } catch (error) {
        console.error("Error fetching classroom page data:", error)
        toast.error("Gagal memuat data kelas")
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const sortedTeachers = useMemo(
    () => [...teachers].sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    [teachers]
  )

  const teacherMap = useMemo(
    () => new Map(sortedTeachers.map((teacher) => [teacher.id, teacher.nama])),
    [sortedTeachers]
  )

  const classroomLevelMap = useMemo(() => {
    const map = new Map<number, string>()
    for (const c of classrooms) {
      const m = c.name.match(/^(XII|XI|X)\b/)
      if (m) map.set(c.id, m[0])
    }
    return map
  }, [classrooms])

  const stats = useMemo(() => {
    const kelasCounts = { X: 0, XI: 0, XII: 0 }
    const siswaCounts = { X: 0, XI: 0, XII: 0 }
    for (const c of classrooms) {
      const m = c.name.match(/^(XII|XI|X)\b/)
      if (m) kelasCounts[m[0] as keyof typeof kelasCounts]++
    }
    for (const s of students) {
      const level = s.classroom_id
        ? classroomLevelMap.get(s.classroom_id)
        : undefined
      if (level) siswaCounts[level as keyof typeof siswaCounts]++
    }
    return {
      totalKelas: classrooms.length,
      totalSiswa: students.length,
      X: { kelas: kelasCounts.X, siswa: siswaCounts.X },
      XI: { kelas: kelasCounts.XI, siswa: siswaCounts.XI },
      XII: { kelas: kelasCounts.XII, siswa: siswaCounts.XII },
    }
  }, [classrooms, students, classroomLevelMap])

  const filteredClassrooms = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim()
    const levelPrefix = levelFilter === "ALL" ? null : levelFilter

    return [...classrooms]
      .sort((a, b) =>
        a.name.localeCompare(b.name, "id", {
          numeric: true,
          sensitivity: "base",
        })
      )
      .filter((classroom) => {
        if (levelPrefix && !classroom.name.startsWith(levelPrefix)) return false
        if (teacherFilter === "assigned" && !classroom.teacher_id) return false
        if (teacherFilter === "unassigned" && classroom.teacher_id) return false
        if (waFilter === "configured" && !classroom.wa_group_id) return false
        if (waFilter === "empty" && classroom.wa_group_id) return false

        if (!keyword) return true

        return [
          classroom.name,
          classroom.wa_group_id,
          teacherMap.get(classroom.teacher_id || ""),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(keyword)
      })
  }, [classrooms, searchTerm, teacherFilter, waFilter, levelFilter, teacherMap])

  const filteredStudents = useMemo(() => {
    const classroomIds = new Set(filteredClassrooms.map((c) => c.id))
    return students.filter(
      (s) => s.classroom_id != null && classroomIds.has(s.classroom_id)
    )
  }, [students, filteredClassrooms])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredClassrooms.length / pageSize)
  )
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedClassrooms = filteredClassrooms.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )
  const paginationFrom =
    filteredClassrooms.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * pageSize,
    filteredClassrooms.length
  )
  const hasActiveFilter =
    searchTerm.trim() !== "" ||
    teacherFilter !== "ALL" ||
    waFilter !== "ALL" ||
    levelFilter !== "ALL"

  function handleSearchChange(value: string) {
    setSearchTerm(value)
    setCurrentPage(1)
  }

  function handleTeacherFilterChange(value: string | null) {
    setTeacherFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handleWaFilterChange(value: string | null) {
    setWaFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handlePageSizeChange(value: string | null) {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setCurrentPage(1)
  }

  function resetFilters() {
    setSearchTerm("")
    setTeacherFilter("ALL")
    setWaFilter("ALL")
    setLevelFilter("ALL")
    setCurrentPage(1)
  }

  function handleLevelFilter(level: "X" | "XI" | "XII") {
    setLevelFilter((prev) => (prev === level ? "ALL" : level))
    setCurrentPage(1)
  }

  const openCreateForm = () => {
    setEditingClassroom(null)
    setForm(initialForm)
    setFormError("")
    setIsFormOpen(true)
  }

  const openEditForm = (classroom: Classroom) => {
    setEditingClassroom(classroom)
    setForm({
      name: classroom.name,
      teacher_id: classroom.teacher_id || "",
      wa_group_id: classroom.wa_group_id || "",
    })
    setFormError("")
    setIsFormOpen(true)
  }

  const handleSubmitClassroom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError("")
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/classrooms", {
        method: editingClassroom ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingClassroom?.id,
          name: form.name,
          teacher_id: form.teacher_id,
          wa_group_id: form.wa_group_id,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        const message = data.error || "Gagal menyimpan kelas"
        setFormError(message)
        toast.error(message)
        return
      }

      if (editingClassroom) {
        setClassrooms((currentClassrooms) =>
          currentClassrooms.map((classroom) =>
            classroom.id === editingClassroom.id ? data : classroom
          )
        )
      } else {
        setClassrooms((currentClassrooms) => [data, ...currentClassrooms])
        setCurrentPage(1)
      }

      toast.success(
        editingClassroom
          ? "Data kelas berhasil diperbarui"
          : "Kelas berhasil ditambahkan"
      )
      setForm(initialForm)
      setEditingClassroom(null)
      setIsFormOpen(false)
    } catch (error) {
      console.error("Error saving classroom:", error)
      setFormError("Terjadi kesalahan saat menyimpan kelas")
      toast.error("Terjadi kesalahan saat menyimpan kelas")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleExportExcel() {
    if (!filteredStudents.length) {
      toast.error("Tidak ada data siswa untuk diekspor")
      return
    }

    const { default: ExcelJS } = await import("exceljs")
    const { saveAs } = await import("file-saver")
    const workbook = new ExcelJS.Workbook()

    const worksheet = workbook.addWorksheet("Data Siswa")
    worksheet.columns = [
      { header: "Nama Lengkap", key: "name", width: 32 },
      { header: "NIS", key: "nis", width: 18 },
      { header: "Kelas", key: "kelas", width: 16 },
      { header: "Jenis Kelamin", key: "gender", width: 16 },
    ]

    const sorted = [...filteredStudents].sort((a, b) =>
      a.name.localeCompare(b.name, "id")
    )
    for (const s of sorted) {
      const kelasName = s.classroom_id
        ? classrooms.find((c) => c.id === s.classroom_id)?.name ||
          String(s.classroom_id)
        : "-"
      worksheet.addRow({
        name: s.name,
        nis: s.nis || "-",
        kelas: kelasName,
        gender:
          s.gender === "L" ? "Laki-laki" : s.gender === "P" ? "Perempuan" : "-",
      })
    }
    worksheet.getRow(1).font = { bold: true }

    const rekapSheet = workbook.addWorksheet("Rekap Kelas")
    rekapSheet.columns = [
      { header: "No", key: "no", width: 6 },
      { header: "Kelas", key: "kelas", width: 20 },
      { header: "Laki-laki", key: "laki", width: 14 },
      { header: "Perempuan", key: "perempuan", width: 14 },
      { header: "Total", key: "total", width: 10 },
    ]

    const rekapMap = new Map<
      number,
      { name: string; laki: number; perempuan: number }
    >()
    for (const c of classrooms) {
      rekapMap.set(c.id, { name: c.name, laki: 0, perempuan: 0 })
    }
    for (const s of students) {
      if (!s.classroom_id) continue
      const entry = rekapMap.get(s.classroom_id)
      if (!entry) continue
      if (s.gender === "L") entry.laki++
      else if (s.gender === "P") entry.perempuan++
    }

    let index = 0
    for (const [, entry] of rekapMap) {
      const total = entry.laki + entry.perempuan
      index++
      rekapSheet.addRow({
        no: index,
        kelas: entry.name,
        laki: entry.laki,
        perempuan: entry.perempuan,
        total,
      })
    }

    const grandLaki = [...rekapMap.values()].reduce((s, e) => s + e.laki, 0)
    const grandPerempuan = [...rekapMap.values()].reduce(
      (s, e) => s + e.perempuan,
      0
    )
    const grandTotal = grandLaki + grandPerempuan
    rekapSheet.addRow({
      no: "",
      kelas: "TOTAL",
      laki: grandLaki,
      perempuan: grandPerempuan,
      total: grandTotal,
    })

    rekapSheet.getRow(1).font = { bold: true }
    const lastRow = rekapSheet.lastRow!
    lastRow.font = { bold: true }

    const buffer = await workbook.xlsx.writeBuffer()
    saveAs(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      "data-siswa.xlsx"
    )
  }

  const handleDeleteClassroom = async () => {
    if (!deletingClassroom) return

    setIsDeleting(true)
    try {
      const response = await fetch("/api/classrooms", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingClassroom.id }),
      })

      if (!response.ok) {
        toast.error("Gagal menghapus kelas")
        return
      }

      setClassrooms((currentClassrooms) =>
        currentClassrooms.filter(
          (classroom) => classroom.id !== deletingClassroom.id
        )
      )
      toast.success("Kelas berhasil dihapus")
      setDeletingClassroom(null)
    } catch (error) {
      console.error("Error deleting classroom:", error)
      toast.error("Terjadi kesalahan saat menghapus kelas")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Data Kelas
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola data kelas, wali kelas, dan nomor WhatsApp Wali Kelas.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Kelas X"
            value={stats.X.kelas}
            description={`${stats.X.siswa} siswa`}
            icon={SchoolIcon}
            accent="from-sky-500/10 to-sky-500/0 text-sky-600 dark:text-sky-400"
            ringClass="ring-sky-500/20"
            isActive={levelFilter === "X"}
            onClick={() => handleLevelFilter("X")}
          />
          <StatCard
            label="Kelas XI"
            value={stats.XI.kelas}
            description={`${stats.XI.siswa} siswa`}
            icon={SchoolIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
            isActive={levelFilter === "XI"}
            onClick={() => handleLevelFilter("XI")}
          />
          <StatCard
            label="Kelas XII"
            value={stats.XII.kelas}
            description={`${stats.XII.siswa} siswa`}
            icon={SchoolIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
            isActive={levelFilter === "XII"}
            onClick={() => handleLevelFilter("XII")}
          />
          <StatCard
            label="Total Kelas"
            value={stats.totalKelas}
            description={`${stats.totalSiswa} siswa`}
            icon={UsersIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
            isActive={levelFilter === "ALL"}
            onClick={() => setLevelFilter("ALL")}
          />
        </section>

        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle>Daftar Kelas</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredClassrooms.length} hasil
                  </Badge>
                </div>
                <CardDescription>
                  Cari dan filter kelas berdasarkan wali kelas atau konfigurasi
                  WhatsApp.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={handleExportExcel}
                >
                  <DownloadIcon className="size-4" />
                  Export Excel
                </Button>
                <Button className="gap-2" onClick={openCreateForm}>
                  <PlusIcon className="size-4" />
                  Tambah Kelas
                </Button>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari kelas, wali, atau WhatsApp Wali Kelas..."
                  value={searchTerm}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  className="pl-8"
                />
              </div>
              <div className="md:col-span-3">
                <Select
                  value={teacherFilter}
                  onValueChange={handleTeacherFilterChange}
                >
                  <SelectTrigger className="w-full">
                    <div className="flex items-center gap-2 truncate">
                      <FilterIcon className="size-4 text-muted-foreground" />
                      <SelectValue placeholder="Wali Kelas" />
                    </div>
                  </SelectTrigger>
                  <SelectContent align="start">
                    <SelectItem value="ALL">Semua Wali</SelectItem>
                    <SelectItem value="assigned">Sudah ada wali</SelectItem>
                    <SelectItem value="unassigned">Belum ada wali</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Select value={waFilter} onValueChange={handleWaFilterChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="WhatsApp" />
                  </SelectTrigger>
                  <SelectContent align="start">
                    <SelectItem value="ALL">Semua WA</SelectItem>
                    <SelectItem value="configured">WA terisi</SelectItem>
                    <SelectItem value="empty">WA kosong</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Button
                  variant="outline"
                  className="w-full gap-2"
                  onClick={resetFilters}
                  disabled={!hasActiveFilter}
                >
                  <RotateCcwIcon className="size-4" />
                  Reset
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>Nama Kelas</TableHead>
                    <TableHead>Wali Kelas</TableHead>
                    <TableHead>WhatsApp Wali Kelas</TableHead>
                    <TableHead>Jumlah Siswa</TableHead>
                    <TableHead>Diperbarui</TableHead>
                    <TableHead className="w-32 text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-32 text-center">
                        <div className="flex items-center justify-center gap-2 text-muted-foreground">
                          <Loader2Icon className="size-4 animate-spin" />
                          Memuat data...
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : filteredClassrooms.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={7} className="h-48 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                          <div className="rounded-full bg-muted p-4">
                            <SchoolIcon className="size-7" />
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium text-foreground">
                              {hasActiveFilter
                                ? "Tidak ada hasil yang cocok"
                                : "Belum ada data kelas"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau atur ulang filter."
                                : "Tambahkan data kelas untuk mulai."}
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
                    paginatedClassrooms.map((classroom, index) => (
                      <TableRow
                        key={classroom.id}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                          {(safeCurrentPage - 1) * pageSize + index + 1}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar size="sm">
                              <AvatarFallback className="bg-sky-500/15 text-xs font-medium text-sky-700 dark:text-sky-300">
                                {getInitials(classroom.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate font-medium">
                                {classroom.name}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {classroom.teacher_id ? (
                            <Badge className="bg-blue-500/10 font-normal text-blue-700 dark:text-blue-300">
                              {teacherMap.get(classroom.teacher_id) ||
                                classroom.teacher_id}
                            </Badge>
                          ) : (
                            <Badge
                              variant="secondary"
                              className="bg-amber-500/10 font-normal text-amber-700 dark:text-amber-300"
                            >
                              Belum ada wali
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {classroom.wa_group_id ? (
                            <span className="font-mono text-xs break-all text-muted-foreground">
                              {classroom.wa_group_id}
                            </span>
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              -
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="link"
                            className="h-auto p-0 text-foreground underline-offset-4"
                            onClick={() => setStudentListClassroom(classroom)}
                          >
                            {classroom.student_count || 0} siswa
                          </Button>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(classroom.updated_at)}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openEditForm(classroom)}
                            >
                              <PencilIcon className="size-4" />
                              <span className="sr-only">Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setDeletingClassroom(classroom)}
                            >
                              <Trash2Icon className="size-4" />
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

            <PaginationFooter
              from={paginationFrom}
              to={paginationTo}
              total={filteredClassrooms.length}
              pageSize={pageSize}
              totalPages={totalPages}
              currentPage={safeCurrentPage}
              pageRange={pageRange}
              onPageSizeChange={handlePageSizeChange}
              onPageChange={setCurrentPage}
            />
          </CardContent>
        </Card>
      </main>

      <Dialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open)
          if (!open) setEditingClassroom(null)
        }}
      >
        <DialogContent className="sm:max-w-xl">
          <form onSubmit={handleSubmitClassroom} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {editingClassroom ? "Edit Kelas" : "Tambah Kelas"}
              </DialogTitle>
              <DialogDescription>
                Isi data kelas, wali kelas, dan nomor WhatsApp Wali Kelas.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4">
              {formError ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  {formError}
                </div>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="name">Nama Kelas</Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Contoh: X 1"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Wali Kelas</Label>
                <Select
                  value={form.teacher_id || "none"}
                  onValueChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      teacher_id: value === "none" ? "" : value || "",
                    }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih wali kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Belum ada wali kelas</SelectItem>
                    {sortedTeachers.map((teacher) => (
                      <SelectItem key={teacher.id} value={teacher.id}>
                        {teacher.nama}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="wa_group_id">WhatsApp Wali Kelas</Label>
                <Input
                  id="wa_group_id"
                  value={form.wa_group_id}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      wa_group_id: event.target.value,
                    }))
                  }
                  placeholder="Contoh: 0857xxxxxxxx"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFormOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                {isSubmitting ? "Menyimpan..." : "Simpan Kelas"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(studentListClassroom)}
        onOpenChange={(open) => {
          if (!open) setStudentListClassroom(null)
        }}
      >
        <DialogContent className="max-h-[85svh] sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Siswa {studentListClassroom ? studentListClassroom.name : "Kelas"}
            </DialogTitle>
            <DialogDescription>
              Daftar siswa aktif pada kelas ini.
            </DialogDescription>
          </DialogHeader>

          {(() => {
            const classStudents = getClassroomStudents(
              students,
              studentListClassroom?.id
            )
            const male = classStudents.filter((s) => s.gender === "L").length
            const female = classStudents.filter((s) => s.gender === "P").length
            return (
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border bg-muted/30 px-3 py-3 text-center">
                  <div className="text-2xl font-bold tabular-nums">
                    {male}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Laki-laki
                  </div>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-3 text-center">
                  <div className="text-2xl font-bold tabular-nums">
                    {female}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Perempuan
                  </div>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-3 text-center">
                  <div className="text-2xl font-bold tabular-nums">
                    {classStudents.length}
                  </div>
                  <div className="text-xs text-muted-foreground">Total</div>
                </div>
              </div>
            )
          })()}
          <ScrollArea className="max-h-[55svh] rounded-lg border">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-popover">
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Nama</TableHead>
                  <TableHead>NIS</TableHead>
                <TableHead>NISN</TableHead>
                  <TableHead>Jenis Kelamin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {getClassroomStudents(students, studentListClassroom?.id)
                  .length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Belum ada siswa di kelas ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  getClassroomStudents(students, studentListClassroom?.id).map(
                    (student) => (
                      <TableRow key={student.id}>
                        <TableCell className="font-medium">
                          {student.name}
                        </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {student.nis || "-"}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {student.nisn || "-"}
                      </TableCell>
                        <TableCell>
                          <GenderBadge gender={student.gender} />
                        </TableCell>
                      </TableRow>
                    )
                  )
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingClassroom)}
        onOpenChange={(open) => {
          if (!open) setDeletingClassroom(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2Icon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>Hapus kelas?</AlertDialogTitle>
            <AlertDialogDescription>
              Data kelas{" "}
              {deletingClassroom?.name ? `"${deletingClassroom.name}"` : "ini"}{" "}
              akan dihapus dari daftar aktif. Aksi ini perlu dikonfirmasi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive/10 text-destructive hover:bg-destructive/20"
              disabled={isDeleting}
              onClick={handleDeleteClassroom}
            >
              {isDeleting ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              {isDeleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}

function GenderBadge({ gender }: { gender: string | null }) {
  if (!gender) return <span className="text-sm text-muted-foreground">-</span>
  const isMale = gender === "L"
  return (
    <Badge
      variant="secondary"
      className={cn(
        "font-normal",
        isMale
          ? "bg-blue-500/10 text-blue-700 dark:text-blue-300"
          : "bg-pink-500/10 text-pink-700 dark:text-pink-300"
      )}
    >
      {isMale ? "Laki-laki" : "Perempuan"}
    </Badge>
  )
}

function PaginationFooter({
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
    <div className="mt-4 flex flex-col items-center justify-between gap-3 md:flex-row">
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
  isActive = false,
  onClick,
}: {
  label: string
  value: number
  description: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  ringClass: string
  isActive?: boolean
  onClick?: () => void
}) {
  return (
    <Card
      className={cn(
        "relative cursor-pointer overflow-hidden transition-all select-none hover:shadow-md",
        isActive && "ring-2 ring-offset-2",
        ringClass
      )}
      onClick={onClick}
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
              "flex size-9 items-center justify-center rounded-lg bg-background/80 ring-1 ring-foreground/5 backdrop-blur",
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

function getClassroomStudents(students: Student[], classroomId?: number) {
  if (!classroomId) return []
  return students
    .filter((student) => student.classroom_id === classroomId)
    .sort((a, b) => a.name.localeCompare(b.name, "id"))
}

function formatDate(dateString: string | null) {
  if (!dateString) return "-"
  return new Date(dateString).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase()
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
