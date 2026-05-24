"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  FilterIcon,
  Loader2Icon,
  MessageCircleIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SchoolIcon,
  SearchIcon,
  Trash2Icon,
  UserCheckIcon,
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

  const stats = useMemo(
    () => ({
      total: classrooms.length,
      withTeacher: classrooms.filter((classroom) => classroom.teacher_id)
        .length,
      withWa: classrooms.filter((classroom) => classroom.wa_group_id).length,
      students: students.length,
    }),
    [classrooms, students]
  )

  const filteredClassrooms = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim()

    return [...classrooms]
      .sort((a, b) =>
        a.name.localeCompare(b.name, "id", {
          numeric: true,
          sensitivity: "base",
        })
      )
      .filter((classroom) => {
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
  }, [classrooms, searchTerm, teacherFilter, waFilter, teacherMap])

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
    searchTerm.trim() !== "" || teacherFilter !== "ALL" || waFilter !== "ALL"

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
            label="Total Kelas"
            value={stats.total}
            description="Kelas aktif terdaftar"
            icon={SchoolIcon}
            accent="from-sky-500/10 to-sky-500/0 text-sky-600 dark:text-sky-400"
            ringClass="ring-sky-500/20"
          />
          <StatCard
            label="Ada Wali"
            value={stats.withTeacher}
            description="Kelas dengan wali"
            icon={UserCheckIcon}
            accent="from-blue-500/10 to-blue-500/0 text-blue-600 dark:text-blue-400"
            ringClass="ring-blue-500/20"
          />
          <StatCard
            label="WA Wali Kelas"
            value={stats.withWa}
            description="WhatsApp Wali Kelas terisi"
            icon={MessageCircleIcon}
            accent="from-pink-500/10 to-pink-500/0 text-pink-600 dark:text-pink-400"
            ringClass="ring-pink-500/20"
          />
          <StatCard
            label="Total Siswa"
            value={stats.students}
            description="Siswa dalam kelas"
            icon={UsersIcon}
            accent="from-emerald-500/10 to-emerald-500/0 text-emerald-600 dark:text-emerald-400"
            ringClass="ring-emerald-500/20"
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
              <Button className="gap-2" onClick={openCreateForm}>
                <PlusIcon className="size-4" />
                Tambah Kelas
              </Button>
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
                              <p className="text-xs text-muted-foreground">
                                ID {classroom.id}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {classroom.teacher_id ? (
                            <Badge variant="outline" className="font-normal">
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
          <ScrollArea className="max-h-[55svh] rounded-lg border">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-popover">
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Nama</TableHead>
                  <TableHead>NIS</TableHead>
                  <TableHead>Jenis Kelamin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {getClassroomStudents(students, studentListClassroom?.id)
                  .length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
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
