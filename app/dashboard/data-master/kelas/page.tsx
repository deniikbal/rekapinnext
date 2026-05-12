"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SchoolIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
import { MasterDataSkeleton } from "@/components/master-data-skeleton"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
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
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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

export default function DataKelasPage() {
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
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
  const pageSize = 10

  useEffect(() => {
    const loadData = async () => {
      try {
        const [classroomsResponse, teachersResponse, studentsResponse] =
          await Promise.all([
            fetch("/api/classrooms"),
            fetch("/api/teachers"),
            fetch("/api/students"),
          ])

        if (classroomsResponse.ok) {
          const data = await classroomsResponse.json()
          setClassrooms(data)
        }

        if (teachersResponse.ok) {
          const data = await teachersResponse.json()
          setTeachers(data)
        }

        if (studentsResponse.ok) {
          const data = await studentsResponse.json()
          setStudents(data)
        }
      } catch (error) {
        console.error("Error fetching classroom page data:", error)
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

  const filteredClassrooms = useMemo(
    () =>
      [...classrooms]
        .sort((a, b) =>
          a.name.localeCompare(b.name, "id", {
            numeric: true,
            sensitivity: "base",
          })
        )
        .filter(
          (classroom) =>
            classroom.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            classroom.wa_group_id
              ?.toLowerCase()
              .includes(searchTerm.toLowerCase()) ||
            teacherMap
              .get(classroom.teacher_id || "")
              ?.toLowerCase()
              .includes(searchTerm.toLowerCase())
        ),
    [classrooms, searchTerm, teacherMap]
  )

  const totalPages = Math.max(
    1,
    Math.ceil(filteredClassrooms.length / pageSize)
  )
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const visiblePages = getVisiblePages(safeCurrentPage, totalPages)
  const paginatedClassrooms = filteredClassrooms.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )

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

  if (loading) {
    return <MasterDataSkeleton columns={5} />
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <Badge variant="secondary" className="w-fit">
              <SchoolIcon className="size-3.5" />
              Data Master
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Data Kelas
              </h1>
              <p className="text-muted-foreground">
                Kelola data kelas, wali kelas, dan grup WhatsApp kelas.
              </p>
            </div>
          </div>
          <Dialog
            open={isFormOpen}
            onOpenChange={(open) => {
              setIsFormOpen(open)
              if (!open) setEditingClassroom(null)
            }}
          >
            <DialogTrigger asChild>
              <Button onClick={openCreateForm}>
                <PlusIcon className="size-4" />
                Tambah Kelas
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-xl">
              <form onSubmit={handleSubmitClassroom}>
                <DialogHeader>
                  <DialogTitle>
                    {editingClassroom ? "Edit Kelas" : "Tambah Kelas"}
                  </DialogTitle>
                  <DialogDescription>
                    Isi data kelas, wali kelas, dan ID grup WhatsApp.
                  </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-4">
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
                          teacher_id: value === "none" ? "" : value,
                        }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Pilih wali kelas" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          Belum ada wali kelas
                        </SelectItem>
                        {sortedTeachers.map((teacher) => (
                          <SelectItem key={teacher.id} value={teacher.id}>
                            {teacher.nama}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="wa_group_id">WhatsApp Group ID</Label>
                    <Input
                      id="wa_group_id"
                      value={form.wa_group_id}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          wa_group_id: event.target.value,
                        }))
                      }
                      placeholder="ID grup WhatsApp"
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
                    {isSubmitting ? "Menyimpan..." : "Simpan Kelas"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </section>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Daftar Kelas</CardTitle>
              <CardDescription>
                Daftar kelas aktif yang terdaftar di sekolah.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-4 flex items-center gap-4">
              <div className="relative max-w-sm flex-1">
                <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari kelas..."
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value)
                    setCurrentPage(1)
                  }}
                  className="pl-10"
                />
              </div>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Kelas</TableHead>
                  <TableHead>Wali Kelas</TableHead>
                  <TableHead>Grup WhatsApp</TableHead>
                  <TableHead>Jumlah Siswa</TableHead>
                  <TableHead>Diperbarui</TableHead>
                  <TableHead className="w-12">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredClassrooms.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Tidak ada data kelas.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedClassrooms.map((classroom) => (
                    <TableRow key={classroom.id}>
                      <TableCell className="font-medium">
                        {classroom.name}
                      </TableCell>
                      <TableCell>
                        {classroom.teacher_id
                          ? teacherMap.get(classroom.teacher_id) ||
                            classroom.teacher_id
                          : "-"}
                      </TableCell>
                      <TableCell>{classroom.wa_group_id || "-"}</TableCell>
                      <TableCell>
                        <Button
                          variant="link"
                          className="h-auto p-0 text-foreground underline-offset-4"
                          onClick={() => setStudentListClassroom(classroom)}
                        >
                          {classroom.student_count || 0} siswa
                        </Button>
                      </TableCell>
                      <TableCell>{formatDate(classroom.updated_at)}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm">
                              <MoreHorizontalIcon />
                              <span className="sr-only">Buka menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem
                              onClick={() => openEditForm(classroom)}
                            >
                              <PencilIcon />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeletingClassroom(classroom)}
                            >
                              <Trash2Icon />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>

            <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <p className="text-sm text-muted-foreground">
                Menampilkan {paginatedClassrooms.length} dari{" "}
                {filteredClassrooms.length} kelas
              </p>
              <Pagination className="md:mx-0 md:w-auto">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      text="Sebelumnya"
                      aria-disabled={safeCurrentPage === 1}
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
                  {visiblePages.map((page, index) =>
                    page === "ellipsis" ? (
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
                      aria-disabled={safeCurrentPage === totalPages}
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
            </div>
          </CardContent>
        </Card>
      </main>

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
                <TableRow>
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
                        <TableCell>{student.nis || "-"}</TableCell>
                        <TableCell>{getGenderLabel(student.gender)}</TableCell>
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
            <AlertDialogTitle>Hapus kelas?</AlertDialogTitle>
            <AlertDialogDescription>
              Data kelas{" "}
              {deletingClassroom?.name ? `"${deletingClassroom.name}"` : "ini"}{" "}
              akan dihapus dari daftar aktif. Aksi ini perlu dikonfirmasi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                variant="destructive"
                onClick={handleDeleteClassroom}
                disabled={isDeleting}
              >
                {isDeleting ? "Menghapus..." : "Hapus"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}

function getClassroomStudents(students: Student[], classroomId?: number) {
  if (!classroomId) return []

  return students
    .filter((student) => student.classroom_id === classroomId)
    .sort((a, b) => a.name.localeCompare(b.name, "id"))
}

function getGenderLabel(gender: string | null) {
  if (!gender) return "-"
  return gender === "L" ? "Laki-laki" : "Perempuan"
}

function formatDate(dateString: string | null) {
  if (!dateString) return "-"

  return new Date(dateString).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function getVisiblePages(currentPage: number, totalPages: number) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  if (currentPage <= 3) {
    return [1, 2, 3, 4, "ellipsis", totalPages] as const
  }

  if (currentPage >= totalPages - 2) {
    return [
      1,
      "ellipsis",
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ] as const
  }

  return [
    1,
    "ellipsis",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "ellipsis",
    totalPages,
  ] as const
}
