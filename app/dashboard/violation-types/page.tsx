"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  AlertTriangleIcon,
  ArrowUpNarrowWideIcon,
  FilterIcon,
  LayersIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldAlertIcon,
  Trash2Icon,
  TriangleAlertIcon,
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

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export default function ViolationTypesPage() {
  const [types, setTypes] = useState<ViolationType[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [levelFilter, setLevelFilter] = useState("ALL")
  const [categoryFilter, setCategoryFilter] = useState("ALL")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingType, setEditingType] = useState<ViolationType | null>(null)
  const [deletingType, setDeletingType] = useState<ViolationType | null>(null)
  const [form, setForm] = useState(initialForm)
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    const loadData = async () => {
      try {
        const [typesResponse, categoriesResponse] = await Promise.all([
          fetch("/api/violation-types"),
          fetch("/api/categories"),
        ])

        if (typesResponse.ok) setTypes(await typesResponse.json())
        if (categoriesResponse.ok)
          setCategories(await categoriesResponse.json())
      } catch (error) {
        console.error("Error fetching violation type page data:", error)
        toast.error("Gagal memuat jenis pelanggaran")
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

  const stats = useMemo(
    () => ({
      total: types.length,
      ringan: types.filter((type) => type.level === "ringan").length,
      sedang: types.filter((type) => type.level === "sedang").length,
      berat: types.filter((type) => type.level === "berat").length,
    }),
    [types]
  )

  const filteredTypes = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim()

    return [...types]
      .sort((a, b) => {
        // Filter kategori aktif → urutkan poin terkecil ke terbesar
        // dalam satu kategori, lalu nama sebagai penyeimbang.
        if (categoryFilter !== "ALL") {
          return a.points - b.points || a.name.localeCompare(b.name, "id")
        }
        return a.name.localeCompare(b.name, "id")
      })
      .filter((type) => {
        if (levelFilter !== "ALL" && (type.level || "none") !== levelFilter) {
          return false
        }

        if (
          categoryFilter !== "ALL" &&
          String(type.category_id || "none") !== categoryFilter
        ) {
          return false
        }

        if (!keyword) return true

        return [type.name, type.level, type.category_name, String(type.points)]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(keyword)
      })
  }, [types, searchTerm, levelFilter, categoryFilter])

  const totalPages = Math.max(1, Math.ceil(filteredTypes.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedTypes = filteredTypes.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )
  const paginationFrom =
    filteredTypes.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * pageSize,
    filteredTypes.length
  )
  const hasActiveFilter =
    searchTerm.trim() !== "" ||
    levelFilter !== "ALL" ||
    categoryFilter !== "ALL"

  const sortedByPoints = categoryFilter !== "ALL"

  function handleSearchChange(value: string) {
    setSearchTerm(value)
    setCurrentPage(1)
  }

  function handleLevelFilterChange(value: string | null) {
    setLevelFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handleCategoryFilterChange(value: string | null) {
    setCategoryFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handlePageSizeChange(value: string | null) {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setCurrentPage(1)
  }

  function resetFilters() {
    setSearchTerm("")
    setLevelFilter("ALL")
    setCategoryFilter("ALL")
    setCurrentPage(1)
  }

  function openCreateForm() {
    setEditingType(null)
    setForm(initialForm)
    setFormError("")
    setIsFormOpen(true)
  }

  function openEditForm(type: ViolationType) {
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

  async function handleSubmitType(event: FormEvent<HTMLFormElement>) {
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

  async function handleDeleteType() {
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

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Jenis Pelanggaran
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola referensi jenis pelanggaran, poin, tingkat, dan kategorinya.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Jenis"
            value={stats.total}
            description="Referensi pelanggaran"
            icon={TriangleAlertIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Ringan"
            value={stats.ringan}
            description="Tingkat pelanggaran ringan"
            icon={ShieldAlertIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Sedang"
            value={stats.sedang}
            description="Tingkat pelanggaran sedang"
            icon={AlertTriangleIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Berat"
            value={stats.berat}
            description="Tingkat pelanggaran berat"
            icon={TriangleAlertIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
        </section>

        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle>Daftar Jenis Pelanggaran</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredTypes.length} hasil
                  </Badge>
                </div>
                <CardDescription>
                  Cari dan filter jenis pelanggaran berdasarkan tingkat atau
                  kategori.
                </CardDescription>
              </div>
              <Button className="gap-2" onClick={openCreateForm}>
                <PlusIcon className="size-4" />
                Tambah Pelanggaran
              </Button>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari pelanggaran, tingkat, kategori..."
                  value={searchTerm}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  className="pl-8"
                />
              </div>
              <div className="md:col-span-3">
                <Select
                  value={levelFilter}
                  onValueChange={handleLevelFilterChange}
                >
                  <SelectTrigger className="w-full">
                    <div className="flex items-center gap-2 truncate">
                      <FilterIcon className="size-4 text-muted-foreground" />
                      <SelectValue placeholder="Semua Tingkat" />
                    </div>
                  </SelectTrigger>
                  <SelectContent align="start">
                    <SelectItem value="ALL">Semua Tingkat</SelectItem>
                    <SelectItem value="ringan">Ringan</SelectItem>
                    <SelectItem value="sedang">Sedang</SelectItem>
                    <SelectItem value="berat">Berat</SelectItem>
                    <SelectItem value="none">Belum ditentukan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Select
                  value={categoryFilter}
                  onValueChange={handleCategoryFilterChange}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Kategori" />
                  </SelectTrigger>
                  <SelectContent align="start">
                    <SelectItem value="ALL">Semua Kategori</SelectItem>
                    <SelectItem value="none">Tanpa Kategori</SelectItem>
                    {sortedCategories.map((category) => (
                      <SelectItem key={category.id} value={String(category.id)}>
                        {category.name}
                      </SelectItem>
                    ))}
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
            <div className="overflow-hidden rounded-sm border">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>Nama Pelanggaran</TableHead>
                    <TableHead className="w-40">Kategori</TableHead>
                    <TableHead className="w-24">
                      <span className="inline-flex items-center gap-1">
                        Poin
                        {sortedByPoints ? (
                          <span title="Diurutkan dari poin terkecil">
                            <ArrowUpNarrowWideIcon className="size-3.5 text-muted-foreground" />
                          </span>
                        ) : null}
                      </span>
                    </TableHead>
                    <TableHead className="w-28">Tingkat</TableHead>
                    <TableHead className="w-24 text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-32 text-center">
                        <div className="flex items-center justify-center gap-2 text-muted-foreground">
                          <Loader2Icon className="size-4 animate-spin" />
                          Memuat data...
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : filteredTypes.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={6} className="h-48 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                          <div className="rounded-full bg-muted p-4">
                            <TriangleAlertIcon className="size-7" />
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium text-foreground">
                              {hasActiveFilter
                                ? "Tidak ada hasil yang cocok"
                                : "Belum ada jenis pelanggaran"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau atur ulang filter."
                                : "Tambahkan jenis pelanggaran untuk mulai."}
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
                    paginatedTypes.map((type, index) => (
                      <TableRow
                        key={type.id}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                          {(safeCurrentPage - 1) * pageSize + index + 1}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <div>
                            <p className="font-medium break-words">
                              {type.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              ID #{type.id}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {type.category_name ? (
                            <Badge
                              variant="outline"
                              className="h-auto font-normal whitespace-normal"
                            >
                              <LayersIcon className="size-3.5 shrink-0" />
                              {type.category_name}
                            </Badge>
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              -
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className="font-mono font-normal"
                          >
                            {type.points} poin
                          </Badge>
                        </TableCell>
                        <TableCell>{getLevelBadge(type.level)}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openEditForm(type)}
                            >
                              <PencilIcon className="size-4" />
                              <span className="sr-only">Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setDeletingType(type)}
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
              total={filteredTypes.length}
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
          if (!open) setEditingType(null)
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <form onSubmit={handleSubmitType} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {editingType ? "Edit Pelanggaran" : "Tambah Pelanggaran"}
              </DialogTitle>
              <DialogDescription>
                Isi detail jenis pelanggaran dan kategori terkait.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              {formError ? (
                <div className="rounded-sm border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive sm:col-span-2">
                  {formError}
                </div>
              ) : null}
              <div className="space-y-2 sm:col-span-2">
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
                      level: value === "none" ? "" : value || "",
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
              <div className="space-y-2 sm:col-span-2">
                <Label>Kategori</Label>
                <Select
                  value={form.category_id || "none"}
                  onValueChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      category_id: value === "none" ? "" : value || "",
                    }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Belum ada kategori</SelectItem>
                    {sortedCategories.map((category) => (
                      <SelectItem key={category.id} value={String(category.id)}>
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
                {isSubmitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                {isSubmitting ? "Menyimpan..." : "Simpan Pelanggaran"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingType)}
        onOpenChange={(open) => {
          if (!open) setDeletingType(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2Icon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>Hapus jenis pelanggaran?</AlertDialogTitle>
            <AlertDialogDescription>
              Data pelanggaran{" "}
              {deletingType?.name ? `"${deletingType.name}"` : "ini"} akan
              dihapus dari daftar aktif. Aksi ini perlu dikonfirmasi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive/10 text-destructive hover:bg-destructive/20"
              onClick={handleDeleteType}
              disabled={isDeleting}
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

function getLevelBadge(level: string | null) {
  switch (level) {
    case "ringan":
      return (
        <Badge
          variant="secondary"
          className="bg-emerald-500/10 font-normal text-emerald-700 dark:text-emerald-300"
        >
          Ringan
        </Badge>
      )
    case "sedang":
      return (
        <Badge
          variant="secondary"
          className="bg-amber-500/10 font-normal text-amber-700 dark:text-amber-300"
        >
          Sedang
        </Badge>
      )
    case "berat":
      return (
        <Badge
          variant="secondary"
          className="bg-rose-500/10 font-normal text-rose-700 dark:text-rose-300"
        >
          Berat
        </Badge>
      )
    default:
      return (
        <Badge variant="outline" className="font-normal">
          -
        </Badge>
      )
  }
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
