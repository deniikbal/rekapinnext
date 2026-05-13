"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  TriangleAlertIcon,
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

interface Category {
  id: number
  name: string
}

interface ViolationType {
  id: number
  name: string
  points: number
  level: string | null
  category_id: number | null
  category_name: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

const initialForm = {
  name: "",
  points: "",
  level: "",
  category_id: "",
}

export default function ViolationTypesPage() {
  const [types, setTypes] = useState<ViolationType[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingType, setEditingType] = useState<ViolationType | null>(null)
  const [deletingType, setDeletingType] = useState<ViolationType | null>(null)
  const [form, setForm] = useState(initialForm)
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const pageSize = 10

  useEffect(() => {
    const loadData = async () => {
      try {
        const [typesResponse, categoriesResponse] = await Promise.all([
          fetch("/api/violation-types"),
          fetch("/api/categories"),
        ])

        if (typesResponse.ok) {
          const data = await typesResponse.json()
          setTypes(data)
        }

        if (categoriesResponse.ok) {
          const data = await categoriesResponse.json()
          setCategories(data)
        }
      } catch (error) {
        console.error("Error fetching violation type page data:", error)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.name.localeCompare(b.name, "id")),
    [categories]
  )

  const filteredTypes = useMemo(
    () =>
      [...types]
        .sort((a, b) => a.name.localeCompare(b.name, "id"))
        .filter(
          (type) =>
            type.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            type.level?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            type.category_name?.toLowerCase().includes(searchTerm.toLowerCase())
        ),
    [types, searchTerm]
  )

  const totalPages = Math.max(1, Math.ceil(filteredTypes.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const visiblePages = getVisiblePages(safeCurrentPage, totalPages)
  const paginatedTypes = filteredTypes.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )

  const openCreateForm = () => {
    setEditingType(null)
    setForm(initialForm)
    setFormError("")
    setIsFormOpen(true)
  }

  const openEditForm = (type: ViolationType) => {
    setEditingType(type)
    setForm({
      name: type.name,
      points: String(type.points),
      level: type.level || "",
      category_id: type.category_id ? String(type.category_id) : "",
    })
    setFormError("")
    setIsFormOpen(true)
  }

  const handleSubmitType = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError("")
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/violation-types", {
        method: editingType ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingType?.id,
          name: form.name,
          points: form.points,
          level: form.level,
          category_id: form.category_id,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        const message = data.error || "Gagal menyimpan jenis pelanggaran"
        setFormError(message)
        toast.error(message)
        return
      }

      if (editingType) {
        setTypes((currentTypes) =>
          currentTypes.map((type) => (type.id === editingType.id ? data : type))
        )
      } else {
        setTypes((currentTypes) => [data, ...currentTypes])
        setCurrentPage(1)
      }

      toast.success(
        editingType
          ? "Jenis pelanggaran berhasil diperbarui"
          : "Jenis pelanggaran berhasil ditambahkan"
      )
      setForm(initialForm)
      setEditingType(null)
      setIsFormOpen(false)
    } catch (error) {
      console.error("Error saving violation type:", error)
      setFormError("Terjadi kesalahan saat menyimpan jenis pelanggaran")
      toast.error("Terjadi kesalahan saat menyimpan jenis pelanggaran")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteType = async () => {
    if (!deletingType) return

    setIsDeleting(true)
    try {
      const response = await fetch("/api/violation-types", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingType.id }),
      })

      if (!response.ok) {
        toast.error("Gagal menghapus jenis pelanggaran")
        return
      }

      setTypes((currentTypes) =>
        currentTypes.filter((type) => type.id !== deletingType.id)
      )
      toast.success("Jenis pelanggaran berhasil dihapus")
      setDeletingType(null)
    } catch (error) {
      console.error("Error deleting violation type:", error)
      toast.error("Terjadi kesalahan saat menghapus jenis pelanggaran")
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
              <TriangleAlertIcon className="size-3.5" />
              Referensi
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Jenis Pelanggaran
              </h1>
              <p className="text-muted-foreground">
                Kelola referensi jenis pelanggaran, poin, tingkat, dan
                kategorinya.
              </p>
            </div>
          </div>
          <Dialog
            open={isFormOpen}
            onOpenChange={(open) => {
              setIsFormOpen(open)
              if (!open) setEditingType(null)
            }}
          >
            <DialogTrigger asChild>
              <Button onClick={openCreateForm}>
                <PlusIcon className="size-4" />
                Tambah Pelanggaran
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl">
              <form onSubmit={handleSubmitType}>
                <DialogHeader>
                  <DialogTitle>
                    {editingType ? "Edit Pelanggaran" : "Tambah Pelanggaran"}
                  </DialogTitle>
                  <DialogDescription>
                    Isi detail jenis pelanggaran dan kategori terkait.
                  </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-4 md:grid-cols-2">
                  {formError ? (
                    <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive md:col-span-2">
                      {formError}
                    </div>
                  ) : null}

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="name">Nama Pelanggaran</Label>
                    <Input
                      id="name"
                      value={form.name}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                      placeholder="Contoh: Terlambat masuk kelas"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="points">Poin</Label>
                    <Input
                      id="points"
                      type="number"
                      value={form.points}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          points: event.target.value,
                        }))
                      }
                      placeholder="Poin pelanggaran"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Tingkat</Label>
                    <Select
                      value={form.level || "none"}
                      onValueChange={(value) =>
                        setForm((current) => ({
                          ...current,
                          level: value === "none" ? "" : value,
                        }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Pilih tingkat" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Belum ditentukan</SelectItem>
                        <SelectItem value="ringan">Ringan</SelectItem>
                        <SelectItem value="sedang">Sedang</SelectItem>
                        <SelectItem value="berat">Berat</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label>Kategori</Label>
                    <Select
                      value={form.category_id || "none"}
                      onValueChange={(value) =>
                        setForm((current) => ({
                          ...current,
                          category_id: value === "none" ? "" : value,
                        }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Pilih kategori" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Belum ada kategori</SelectItem>
                        {sortedCategories.map((category) => (
                          <SelectItem
                            key={category.id}
                            value={String(category.id)}
                          >
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                    {isSubmitting ? "Menyimpan..." : "Simpan Pelanggaran"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </section>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Daftar Jenis Pelanggaran</CardTitle>
              <CardDescription>
                Data aktif dari violation_types yang terhubung dengan
                categories.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-4 flex items-center gap-4">
              <div className="relative max-w-sm flex-1">
                <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari pelanggaran, tingkat, atau kategori..."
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
                  <TableHead className="w-20">ID</TableHead>
                  <TableHead>Nama Pelanggaran</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Poin</TableHead>
                  <TableHead>Tingkat</TableHead>
                  <TableHead className="w-12">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTypes.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Tidak ada data jenis pelanggaran.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedTypes.map((type) => (
                    <TableRow key={type.id}>
                      <TableCell>
                        <Badge variant="secondary" className="font-mono">
                          #{type.id}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">{type.name}</TableCell>
                      <TableCell>{type.category_name || "-"}</TableCell>
                      <TableCell>{type.points}</TableCell>
                      <TableCell>{getLevelBadge(type.level)}</TableCell>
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
                              onClick={() => openEditForm(type)}
                            >
                              <PencilIcon />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeletingType(type)}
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
                Menampilkan {paginatedTypes.length} dari {filteredTypes.length}{" "}
                pelanggaran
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
        open={Boolean(deletingType)}
        onOpenChange={(open) => {
          if (!open) setDeletingType(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus jenis pelanggaran?</AlertDialogTitle>
            <AlertDialogDescription>
              Data pelanggaran{" "}
              {deletingType?.name ? `"${deletingType.name}"` : "ini"} akan
              dihapus dari daftar aktif. Aksi ini perlu dikonfirmasi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                variant="destructive"
                onClick={handleDeleteType}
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

function getLevelBadge(level: string | null) {
  switch (level) {
    case "ringan":
      return <Badge variant="outline">Ringan</Badge>
    case "sedang":
      return <Badge variant="secondary">Sedang</Badge>
    case "berat":
      return <Badge variant="destructive">Berat</Badge>
    default:
      return <Badge variant="outline">-</Badge>
  }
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
