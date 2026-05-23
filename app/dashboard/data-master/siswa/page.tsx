"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UserXIcon,
  UsersIcon,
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
import { Textarea } from "@/components/ui/textarea"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type StudentOrganizationRole = "none" | "class_captain" | "osis"

interface Student {
  id: number
  name: string
  nis: string | null
  email: string | null
  classroom_id: number | null
  gender: string | null
  created_at: string
  updated_at: string
  is_chief: boolean
  organization_role: StudentOrganizationRole | null
  status: string
  photo: string | null
  pob: string | null
  dob: string | null
}

interface Classroom {
  id: number
  name: string
}

const initialForm = {
  name: "",
  nis: "",
  gender: "",
  pob: "",
  dob: "",
  classroom_id: "",
  organization_role: "none" as StudentOrganizationRole,
}

export default function DataSiswaPage() {
  const [students, setStudents] = useState<Student[]>([])
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [classroomFilter, setClassroomFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null)
  const [mutationStudent, setMutationStudent] = useState<Student | null>(null)
  const [mutationForm, setMutationForm] = useState({
    status: "mutasi",
    mutation_reason: "",
  })
  const [form, setForm] = useState(initialForm)
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isMutating, setIsMutating] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const pageSize = 10

  useEffect(() => {
    const loadData = async () => {
      try {
        const [studentsResponse, classroomsResponse] = await Promise.all([
          fetch("/api/students"),
          fetch("/api/classrooms"),
        ])

        if (studentsResponse.ok) {
          const data = await studentsResponse.json()
          setStudents(data)
        }

        if (classroomsResponse.ok) {
          const data = await classroomsResponse.json()
          setClassrooms(data)
        }
      } catch (error) {
        console.error("Error fetching student page data:", error)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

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

  const classroomMap = useMemo(
    () =>
      new Map(
        sortedClassrooms.map((classroom) => [classroom.id, classroom.name])
      ),
    [sortedClassrooms]
  )

  const filteredStudents = useMemo(
    () =>
      [...students]
        .sort((a, b) => a.name.localeCompare(b.name, "id"))
        .filter((student) => {
          const matchesSearch =
            student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            student.nis?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            student.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            classroomMap
              .get(student.classroom_id || 0)
              ?.toLowerCase()
              .includes(searchTerm.toLowerCase())
          const matchesClassroom =
            classroomFilter === "all" ||
            String(student.classroom_id) === classroomFilter
          return matchesSearch && matchesClassroom
        }),
    [students, searchTerm, classroomFilter, classroomMap]
  )

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const visiblePages = getVisiblePages(safeCurrentPage, totalPages)
  const paginatedStudents = filteredStudents.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )

  const openCreateForm = () => {
    setEditingStudent(null)
    setForm(initialForm)
    setFormError("")
    setIsFormOpen(true)
  }

  const openEditForm = (student: Student) => {
    setEditingStudent(student)
    setForm({
      name: student.name,
      nis: student.nis || "",
      gender: student.gender || "",
      pob: student.pob || "",
      dob: student.dob || "",
      classroom_id: student.classroom_id ? String(student.classroom_id) : "",
      organization_role: getStudentOrganizationRole(student),
    })
    setFormError("")
    setIsFormOpen(true)
  }

  const handleSubmitStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError("")
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/students", {
        method: editingStudent ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingStudent?.id,
          name: form.name,
          nis: form.nis,
          gender: form.gender,
          pob: form.pob,
          dob: form.dob,
          classroom_id: form.classroom_id,
          is_chief: form.organization_role === "class_captain",
          organization_role: form.organization_role,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        const message = data.error || "Gagal menyimpan siswa"
        setFormError(message)
        toast.error(message)
        return
      }

      if (editingStudent) {
        setStudents((currentStudents) =>
          currentStudents.map((student) =>
            student.id === editingStudent.id ? data : student
          )
        )
      } else {
        setStudents((currentStudents) => [data, ...currentStudents])
        setCurrentPage(1)
      }

      toast.success(
        editingStudent
          ? "Data siswa berhasil diperbarui"
          : "Siswa berhasil ditambahkan"
      )
      setForm(initialForm)
      setEditingStudent(null)
      setIsFormOpen(false)
    } catch (error) {
      console.error("Error saving student:", error)
      setFormError("Terjadi kesalahan saat menyimpan siswa")
      toast.error("Terjadi kesalahan saat menyimpan siswa")
    } finally {
      setIsSubmitting(false)
    }
  }

  const openMutationForm = (student: Student) => {
    setMutationStudent(student)
    setMutationForm({
      status: "mutasi",
      mutation_reason: "",
    })
  }

  const handleMutationStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!mutationStudent) return

    if (!mutationForm.mutation_reason.trim()) {
      toast.error("Alasan wajib diisi")
      return
    }

    setIsMutating(true)
    try {
      const response = await fetch("/api/students", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: mutationStudent.id,
          name: mutationStudent.name,
          nis: mutationStudent.nis,
          gender: mutationStudent.gender,
          pob: mutationStudent.pob,
          dob: mutationStudent.dob,
          classroom_id: mutationStudent.classroom_id,
          is_chief: mutationStudent.is_chief,
          organization_role: getStudentOrganizationRole(mutationStudent),
          status: mutationForm.status,
          mutation_reason: mutationForm.mutation_reason,
          mutation_date: new Date().toISOString().slice(0, 10),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memproses mutasi/keluar")
        return
      }

      setStudents((currentStudents) =>
        currentStudents.filter((student) => student.id !== mutationStudent.id)
      )
      toast.success(
        mutationForm.status === "mutasi"
          ? "Siswa berhasil dimutasi"
          : "Siswa berhasil ditandai keluar"
      )
      setMutationStudent(null)
      setMutationForm({ status: "mutasi", mutation_reason: "" })
    } catch (error) {
      console.error("Error mutating student:", error)
      toast.error("Terjadi kesalahan saat memproses mutasi/keluar")
    } finally {
      setIsMutating(false)
    }
  }

  const handleDeleteStudent = async () => {
    if (!deletingStudent) return

    setIsDeleting(true)
    try {
      const response = await fetch("/api/students", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingStudent.id }),
      })

      if (!response.ok) {
        toast.error("Gagal menghapus siswa")
        return
      }

      setStudents((currentStudents) =>
        currentStudents.filter((student) => student.id !== deletingStudent.id)
      )
      toast.success("Siswa berhasil dihapus")
      setDeletingStudent(null)
    } catch (error) {
      console.error("Error deleting student:", error)
      toast.error("Terjadi kesalahan saat menghapus siswa")
    } finally {
      setIsDeleting(false)
    }
  }

  const getGenderLabel = (gender: string | null) => {
    if (!gender) return "-"
    return gender === "L" ? "Laki-laki" : "Perempuan"
  }

  const getOrganizationRoleLabel = (role: StudentOrganizationRole) => {
    if (role === "class_captain") return "Ketua Kelas"
    if (role === "osis") return "OSIS"
    return "Tidak ada"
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
              <UsersIcon className="size-3.5" />
              Data Master
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Data Siswa
              </h1>
              <p className="text-muted-foreground">
                Kelola data identitas, status, dan informasi siswa sekolah.
              </p>
            </div>
          </div>
          <Dialog
            open={isFormOpen}
            onOpenChange={(open) => {
              setIsFormOpen(open)
              if (!open) setEditingStudent(null)
            }}
          >
            <DialogTrigger asChild>
              <Button onClick={openCreateForm}>
                <PlusIcon className="size-4" />
                Tambah Siswa
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl">
              <form onSubmit={handleSubmitStudent}>
                <DialogHeader>
                  <DialogTitle>
                    {editingStudent ? "Edit Siswa" : "Tambah Siswa"}
                  </DialogTitle>
                  <DialogDescription>
                    Isi data siswa sesuai identitas dan kelas aktif.
                  </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-4 md:grid-cols-2">
                  {formError ? (
                    <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive md:col-span-2">
                      {formError}
                    </div>
                  ) : null}

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="name">Nama Lengkap</Label>
                    <Input
                      id="name"
                      value={form.name}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                      placeholder="Nama lengkap siswa"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="nis">NIS</Label>
                    <Input
                      id="nis"
                      value={form.nis}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          nis: event.target.value,
                        }))
                      }
                      placeholder="Nomor induk siswa"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Jenis Kelamin</Label>
                    <Select
                      value={form.gender}
                      onValueChange={(value) =>
                        setForm((current) => ({ ...current, gender: value }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Pilih jenis kelamin" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="L">Laki-laki</SelectItem>
                        <SelectItem value="P">Perempuan</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="pob">Tempat Lahir</Label>
                    <Input
                      id="pob"
                      value={form.pob}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          pob: event.target.value,
                        }))
                      }
                      placeholder="Tempat lahir"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="dob">Tanggal Lahir</Label>
                    <Input
                      id="dob"
                      type="date"
                      value={form.dob}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          dob: event.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label>Kelas</Label>
                    <Select
                      value={form.classroom_id || "none"}
                      onValueChange={(value) =>
                        setForm((current) => ({
                          ...current,
                          classroom_id: value === "none" ? "" : value,
                        }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Pilih kelas" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Belum ada kelas</SelectItem>
                        {sortedClassrooms.map((classroom) => (
                          <SelectItem
                            key={classroom.id}
                            value={String(classroom.id)}
                          >
                            {classroom.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="organization_role">Peran Siswa</Label>
                    <Select
                      value={form.organization_role}
                      onValueChange={(value) =>
                        setForm((current) => ({
                          ...current,
                          organization_role: value as StudentOrganizationRole,
                        }))
                      }
                    >
                      <SelectTrigger id="organization_role" className="w-full">
                        <SelectValue placeholder="Pilih peran siswa" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Tidak ada</SelectItem>
                        <SelectItem value="class_captain">
                          Ketua Kelas
                        </SelectItem>
                        <SelectItem value="osis">OSIS</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-sm text-muted-foreground">
                      Pilih jika siswa menjabat sebagai ketua kelas atau OSIS.
                    </p>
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
                    {isSubmitting ? "Menyimpan..." : "Simpan Siswa"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </section>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Daftar Siswa</CardTitle>
              <CardDescription>
                Daftar lengkap siswa yang terdaftar di sekolah.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-4 flex items-center gap-3">
              <div className="relative max-w-sm flex-1">
                <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari siswa..."
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value)
                    setCurrentPage(1)
                  }}
                  className="pl-10"
                />
              </div>
              <Select
                value={classroomFilter}
                onValueChange={(value) => {
                  setClassroomFilter(value)
                  setCurrentPage(1)
                }}
              >
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Semua Kelas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Kelas</SelectItem>
                  {sortedClassrooms.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama</TableHead>
                  <TableHead>NIS</TableHead>
                  <TableHead>Jenis Kelamin</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead className="w-12">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Tidak ada data siswa.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedStudents.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell className="font-medium">
                        {student.name}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span>{student.nis || "-"}</span>
                          {getStudentOrganizationRole(student) !== "none" && (
                            <Badge variant="outline">
                              {getOrganizationRoleLabel(
                                getStudentOrganizationRole(student)
                              )}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{getGenderLabel(student.gender)}</TableCell>
                      <TableCell>
                        {student.classroom_id
                          ? classroomMap.get(student.classroom_id) ||
                            `Kelas ${student.classroom_id}`
                          : "-"}
                      </TableCell>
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
                              onClick={() => openEditForm(student)}
                            >
                              <PencilIcon />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => openMutationForm(student)}
                            >
                              <UserXIcon />
                              Mutasi/Keluar
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeletingStudent(student)}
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
                Menampilkan {paginatedStudents.length} dari{" "}
                {filteredStudents.length} siswa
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
        open={Boolean(mutationStudent)}
        onOpenChange={(open) => {
          if (!open) setMutationStudent(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleMutationStudent}>
            <DialogHeader>
              <DialogTitle>Mutasi/Keluar Siswa</DialogTitle>
              <DialogDescription>
                Ubah status{" "}
                {mutationStudent?.name ? `"${mutationStudent.name}"` : "siswa"}{" "}
                menjadi mutasi atau keluar.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={mutationForm.status}
                  onValueChange={(value) =>
                    setMutationForm((current) => ({
                      ...current,
                      status: value,
                    }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mutasi">Mutasi</SelectItem>
                    <SelectItem value="keluar">Keluar</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="mutation_reason">Alasan</Label>
                <Textarea
                  id="mutation_reason"
                  value={mutationForm.mutation_reason}
                  onChange={(event) =>
                    setMutationForm((current) => ({
                      ...current,
                      mutation_reason: event.target.value,
                    }))
                  }
                  placeholder="Tuliskan alasan mutasi/keluar"
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setMutationStudent(null)}
                disabled={isMutating}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isMutating}>
                {isMutating ? "Memproses..." : "Simpan Status"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingStudent)}
        onOpenChange={(open) => {
          if (!open) setDeletingStudent(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus siswa?</AlertDialogTitle>
            <AlertDialogDescription>
              Data siswa{" "}
              {deletingStudent?.name ? `"${deletingStudent.name}"` : "ini"} akan
              dihapus dari daftar aktif. Aksi ini perlu dikonfirmasi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                variant="destructive"
                onClick={handleDeleteStudent}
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

function getStudentOrganizationRole(student: Student): StudentOrganizationRole {
  if (student.organization_role === "class_captain") return "class_captain"
  if (student.organization_role === "osis") return "osis"
  return student.is_chief ? "class_captain" : "none"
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
