"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UserCheckIcon,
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
import { Textarea } from "@/components/ui/textarea"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface Teacher {
  id: string
  nama: string
  nip: string | null
  nuptk: string | null
  jenis_kelamin: string | null
  tempat_lahir: string | null
  tanggal_lahir: string | null
  alamat_jalan: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

const initialForm = {
  nama: "",
  nip: "",
  nuptk: "",
  tempat_lahir: "",
  tanggal_lahir: "",
  alamat_jalan: "",
}

export default function DataGuruPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null)
  const [deletingTeacher, setDeletingTeacher] = useState<Teacher | null>(null)
  const [form, setForm] = useState(initialForm)
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const pageSize = 10

  useEffect(() => {
    const loadTeachers = async () => {
      try {
        const response = await fetch("/api/teachers")
        if (response.ok) {
          const data = await response.json()
          setTeachers(data)
        }
      } catch (error) {
        console.error("Error fetching teachers:", error)
      } finally {
        setLoading(false)
      }
    }

    loadTeachers()
  }, [])

  const filteredTeachers = useMemo(
    () =>
      [...teachers]
        .sort((a, b) => a.nama.localeCompare(b.nama, "id"))
        .filter(
          (teacher) =>
            teacher.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
            teacher.nip?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            teacher.nuptk?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            teacher.tempat_lahir
              ?.toLowerCase()
              .includes(searchTerm.toLowerCase())
        ),
    [teachers, searchTerm]
  )

  const totalPages = Math.max(1, Math.ceil(filteredTeachers.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const visiblePages = getVisiblePages(safeCurrentPage, totalPages)
  const paginatedTeachers = filteredTeachers.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )

  const openCreateForm = () => {
    setEditingTeacher(null)
    setForm(initialForm)
    setFormError("")
    setIsFormOpen(true)
  }

  const openEditForm = (teacher: Teacher) => {
    setEditingTeacher(teacher)
    setForm({
      nama: teacher.nama,
      nip: teacher.nip || "",
      nuptk: teacher.nuptk || "",
      tempat_lahir: teacher.tempat_lahir || "",
      tanggal_lahir: teacher.tanggal_lahir || "",
      alamat_jalan: teacher.alamat_jalan || "",
    })
    setFormError("")
    setIsFormOpen(true)
  }

  const handleSubmitTeacher = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError("")
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/teachers", {
        method: editingTeacher ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingTeacher?.id,
          nama: form.nama,
          nip: form.nip,
          nuptk: form.nuptk,
          tempat_lahir: form.tempat_lahir,
          tanggal_lahir: form.tanggal_lahir,
          alamat_jalan: form.alamat_jalan,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        const message = data.error || "Gagal menyimpan guru"
        setFormError(message)
        toast.error(message)
        return
      }

      if (editingTeacher) {
        setTeachers((currentTeachers) =>
          currentTeachers.map((teacher) =>
            teacher.id === editingTeacher.id ? data : teacher
          )
        )
      } else {
        setTeachers((currentTeachers) => [data, ...currentTeachers])
        setCurrentPage(1)
      }

      toast.success(
        editingTeacher
          ? "Data guru berhasil diperbarui"
          : "Guru berhasil ditambahkan"
      )
      setForm(initialForm)
      setEditingTeacher(null)
      setIsFormOpen(false)
    } catch (error) {
      console.error("Error saving teacher:", error)
      setFormError("Terjadi kesalahan saat menyimpan guru")
      toast.error("Terjadi kesalahan saat menyimpan guru")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteTeacher = async () => {
    if (!deletingTeacher) return

    setIsDeleting(true)
    try {
      const response = await fetch("/api/teachers", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingTeacher.id }),
      })

      if (!response.ok) {
        toast.error("Gagal menghapus guru")
        return
      }

      setTeachers((currentTeachers) =>
        currentTeachers.filter((teacher) => teacher.id !== deletingTeacher.id)
      )
      toast.success("Guru berhasil dihapus")
      setDeletingTeacher(null)
    } catch (error) {
      console.error("Error deleting teacher:", error)
      toast.error("Terjadi kesalahan saat menghapus guru")
    } finally {
      setIsDeleting(false)
    }
  }

  if (loading) {
    return <MasterDataSkeleton columns={6} />
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <Badge variant="secondary" className="w-fit">
              <UserCheckIcon className="size-3.5" />
              Data Master
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Data Guru
              </h1>
              <p className="text-muted-foreground">
                Kelola data identitas, kepegawaian, dan informasi guru sekolah.
              </p>
            </div>
          </div>
          <Dialog
            open={isFormOpen}
            onOpenChange={(open) => {
              setIsFormOpen(open)
              if (!open) setEditingTeacher(null)
            }}
          >
            <DialogTrigger asChild>
              <Button onClick={openCreateForm}>
                <PlusIcon className="size-4" />
                Tambah Guru
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl">
              <form onSubmit={handleSubmitTeacher}>
                <DialogHeader>
                  <DialogTitle>
                    {editingTeacher ? "Edit Guru" : "Tambah Guru"}
                  </DialogTitle>
                  <DialogDescription>
                    Isi data identitas dan kepegawaian guru.
                  </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-4 md:grid-cols-2">
                  {formError ? (
                    <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive md:col-span-2">
                      {formError}
                    </div>
                  ) : null}

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="nama">Nama Lengkap</Label>
                    <Input
                      id="nama"
                      value={form.nama}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          nama: event.target.value,
                        }))
                      }
                      placeholder="Nama lengkap guru"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="nip">NIP</Label>
                    <Input
                      id="nip"
                      value={form.nip}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          nip: event.target.value,
                        }))
                      }
                      placeholder="Nomor induk pegawai"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="nuptk">NUPTK</Label>
                    <Input
                      id="nuptk"
                      value={form.nuptk}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          nuptk: event.target.value,
                        }))
                      }
                      placeholder="NUPTK"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tempat_lahir">Tempat Lahir</Label>
                    <Input
                      id="tempat_lahir"
                      value={form.tempat_lahir}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          tempat_lahir: event.target.value,
                        }))
                      }
                      placeholder="Tempat lahir"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tanggal_lahir">Tanggal Lahir</Label>
                    <Input
                      id="tanggal_lahir"
                      type="date"
                      value={form.tanggal_lahir}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          tanggal_lahir: event.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="alamat_jalan">Alamat</Label>
                    <Textarea
                      id="alamat_jalan"
                      value={form.alamat_jalan}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          alamat_jalan: event.target.value,
                        }))
                      }
                      placeholder="Alamat lengkap"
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
                    {isSubmitting ? "Menyimpan..." : "Simpan Guru"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </section>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Daftar Guru</CardTitle>
              <CardDescription>
                Daftar guru aktif yang terdaftar di sekolah.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-4 flex items-center gap-4">
              <div className="relative max-w-sm flex-1">
                <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari guru, NIP, atau NUPTK..."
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
                  <TableHead>Nama</TableHead>
                  <TableHead>NIP</TableHead>
                  <TableHead>NUPTK</TableHead>
                  <TableHead>Tempat/Tanggal Lahir</TableHead>
                  <TableHead className="w-12">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTeachers.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Tidak ada data guru.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedTeachers.map((teacher) => (
                    <TableRow key={teacher.id}>
                      <TableCell className="font-medium">
                        {teacher.nama}
                      </TableCell>
                      <TableCell>{teacher.nip || "-"}</TableCell>
                      <TableCell>{teacher.nuptk || "-"}</TableCell>
                      <TableCell>
                        {formatBirth(
                          teacher.tempat_lahir,
                          teacher.tanggal_lahir
                        )}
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
                              onClick={() => openEditForm(teacher)}
                            >
                              <PencilIcon />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeletingTeacher(teacher)}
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
                Menampilkan {paginatedTeachers.length} dari{" "}
                {filteredTeachers.length} guru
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

      <AlertDialog
        open={Boolean(deletingTeacher)}
        onOpenChange={(open) => {
          if (!open) setDeletingTeacher(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus guru?</AlertDialogTitle>
            <AlertDialogDescription>
              Data guru{" "}
              {deletingTeacher?.nama ? `"${deletingTeacher.nama}"` : "ini"} akan
              dihapus dari daftar aktif. Aksi ini perlu dikonfirmasi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                variant="destructive"
                onClick={handleDeleteTeacher}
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

function formatBirth(place: string | null, date: string | null) {
  if (!place && !date) return "-"
  const formatted = date
    ? new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      }).format(new Date(date + "T00:00:00+07:00"))
    : null
  if (!place) return formatted
  if (!formatted) return place
  return `${place}, ${formatted}`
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
