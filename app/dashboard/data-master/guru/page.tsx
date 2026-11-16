"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  BadgeCheckIcon,
  DownloadIcon,
  FilterIcon,
  GraduationCapIcon,
  IdCardIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  UserCheckIcon,
  UserXIcon,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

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

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export default function DataGuruPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [genderFilter, setGenderFilter] = useState("ALL")
  const [identityFilter, setIdentityFilter] = useState("ALL")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [statusTab, setStatusTab] = useState<"active" | "inactive">("active")
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null)
  const [targetTeacher, setTargetTeacher] = useState<Teacher | null>(null)
  const [form, setForm] = useState(initialForm)
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isToggling, setIsToggling] = useState(false)

  useEffect(() => {
    const loadTeachers = async () => {
      setLoading(true)
      try {
        const response = await fetch(`/api/teachers?status=${statusTab}`)
        if (response.ok) {
          const data = await response.json()
          setTeachers(data)
        }
      } catch (error) {
        console.error("Error fetching teachers:", error)
        toast.error("Gagal memuat data guru")
      } finally {
        setLoading(false)
      }
    }

    loadTeachers()
  }, [statusTab])

  const stats = useMemo(
    () => ({
      total: teachers.length,
      withNip: teachers.filter((teacher) => teacher.nip).length,
      withNuptk: teachers.filter((teacher) => teacher.nuptk).length,
      completeBirth: teachers.filter(
        (teacher) => teacher.tempat_lahir && teacher.tanggal_lahir
      ).length,
    }),
    [teachers]
  )

  const exportTeachers = () => {
    const params = new URLSearchParams({ status: statusTab })
    if (searchTerm.trim()) params.set("q", searchTerm.trim())
    if (genderFilter !== "ALL") params.set("gender", genderFilter)
    if (identityFilter !== "ALL") params.set("identity", identityFilter)

    toast.success("Menyiapkan export data guru...")
    const link = document.createElement("a")
    link.href = `/api/teachers/export?${params.toString()}`
    link.download = "data-guru.xlsx"
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const filteredTeachers = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim()

    return [...teachers]
      .sort((a, b) => a.nama.localeCompare(b.nama, "id"))
      .filter((teacher) => {
        if (genderFilter !== "ALL" && teacher.jenis_kelamin !== genderFilter) {
          return false
        }

        if (identityFilter === "with_nip" && !teacher.nip) return false
        if (identityFilter === "with_nuptk" && !teacher.nuptk) return false
        if (identityFilter === "incomplete_birth") {
          if (teacher.tempat_lahir && teacher.tanggal_lahir) return false
        }

        if (!keyword) return true

        return [
          teacher.nama,
          teacher.nip,
          teacher.nuptk,
          teacher.tempat_lahir,
          teacher.alamat_jalan,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(keyword)
      })
  }, [teachers, searchTerm, genderFilter, identityFilter])

  const totalPages = Math.max(1, Math.ceil(filteredTeachers.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedTeachers = filteredTeachers.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )
  const paginationFrom =
    filteredTeachers.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * pageSize,
    filteredTeachers.length
  )
  const hasActiveFilter =
    searchTerm.trim() !== "" ||
    genderFilter !== "ALL" ||
    identityFilter !== "ALL"

  function handleSearchChange(value: string) {
    setSearchTerm(value)
    setCurrentPage(1)
  }

  function handleGenderFilterChange(value: string | null) {
    setGenderFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handleIdentityFilterChange(value: string | null) {
    setIdentityFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handlePageSizeChange(value: string | null) {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setCurrentPage(1)
  }

  function resetFilters() {
    setSearchTerm("")
    setGenderFilter("ALL")
    setIdentityFilter("ALL")
    setCurrentPage(1)
  }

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

  const handleToggleStatus = async () => {
    if (!targetTeacher) return

    const isActive = statusTab === "active"
    setIsToggling(true)
    try {
      const response = await fetch("/api/teachers", {
        method: isActive ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: targetTeacher.id }),
      })

      if (!response.ok) {
        toast.error(
          isActive ? "Gagal menonaktifkan guru" : "Gagal mengaktifkan guru"
        )
        return
      }

      setTeachers((current) => current.filter((t) => t.id !== targetTeacher.id))
      toast.success(
        isActive
          ? "Guru berhasil dinonaktifkan"
          : "Guru berhasil diaktifkan kembali"
      )
      setTargetTeacher(null)
    } catch (error) {
      console.error("Error toggling teacher status:", error)
      toast.error("Terjadi kesalahan")
    } finally {
      setIsToggling(false)
    }
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Data Guru
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola data identitas dan kepegawaian guru sekolah.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Guru"
            value={stats.total}
            description="Guru aktif terdaftar"
            icon={UserCheckIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Dengan NIP"
            value={stats.withNip}
            description="Identitas NIP tersedia"
            icon={IdCardIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Dengan NUPTK"
            value={stats.withNuptk}
            description="NUPTK sudah tercatat"
            icon={BadgeCheckIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Biodata Lengkap"
            value={stats.completeBirth}
            description="Tempat & tanggal lahir"
            icon={GraduationCapIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
        </section>

        <Tabs
          value={statusTab}
          onValueChange={(v) => {
            setStatusTab(v as "active" | "inactive")
            setCurrentPage(1)
          }}
        >
          <Card>
            <CardHeader className="border-b">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <CardTitle>Daftar Guru</CardTitle>
                    <Badge variant="secondary" className="font-normal">
                      {filteredTeachers.length} hasil
                    </Badge>
                  </div>
                  <CardDescription>
                    Cari dan filter guru berdasarkan identitas atau kelengkapan
                    data.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <TabsList>
                    <TabsTrigger value="active">Aktif</TabsTrigger>
                    <TabsTrigger value="inactive">Nonaktif</TabsTrigger>
                  </TabsList>
                  <Button
                    variant="outline"
                    className="gap-2"
                    onClick={exportTeachers}
                  >
                    <DownloadIcon className="size-4" />
                    Export Excel
                  </Button>
                  <Button className="gap-2" onClick={openCreateForm}>
                    <PlusIcon className="size-4" />
                    Tambah Guru
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-12">
                <div className="relative md:col-span-5">
                  <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Cari guru, NIP, NUPTK..."
                    value={searchTerm}
                    onChange={(event) => handleSearchChange(event.target.value)}
                    className="pl-8"
                  />
                </div>
                <div className="md:col-span-3">
                  <Select
                    value={genderFilter}
                    onValueChange={handleGenderFilterChange}
                  >
                    <SelectTrigger className="w-full">
                      <div className="flex items-center gap-2 truncate">
                        <FilterIcon className="size-4 text-muted-foreground" />
                        <SelectValue placeholder="Jenis Kelamin" />
                      </div>
                    </SelectTrigger>
                    <SelectContent align="start">
                      <SelectItem value="ALL">Semua Gender</SelectItem>
                      <SelectItem value="L">Laki-laki</SelectItem>
                      <SelectItem value="P">Perempuan</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2">
                  <Select
                    value={identityFilter}
                    onValueChange={handleIdentityFilterChange}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Identitas" />
                    </SelectTrigger>
                    <SelectContent align="start">
                      <SelectItem value="ALL">Semua Data</SelectItem>
                      <SelectItem value="with_nip">Ada NIP</SelectItem>
                      <SelectItem value="with_nuptk">Ada NUPTK</SelectItem>
                      <SelectItem value="incomplete_birth">
                        Biodata belum lengkap
                      </SelectItem>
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
              <TabsContent value="active">
                <GuruTableContent
                  loading={loading}
                  filteredTeachers={filteredTeachers}
                  hasActiveFilter={hasActiveFilter}
                  paginatedTeachers={paginatedTeachers}
                  safeCurrentPage={safeCurrentPage}
                  pageSize={pageSize}
                  statusTab={statusTab}
                  resetFilters={resetFilters}
                  openEditForm={openEditForm}
                  setTargetTeacher={setTargetTeacher}
                />
                <PaginationFooter
                  from={paginationFrom}
                  to={paginationTo}
                  total={filteredTeachers.length}
                  pageSize={pageSize}
                  totalPages={totalPages}
                  currentPage={safeCurrentPage}
                  pageRange={pageRange}
                  onPageSizeChange={handlePageSizeChange}
                  onPageChange={setCurrentPage}
                />
              </TabsContent>
              <TabsContent value="inactive">
                <GuruTableContent
                  loading={loading}
                  filteredTeachers={filteredTeachers}
                  hasActiveFilter={hasActiveFilter}
                  paginatedTeachers={paginatedTeachers}
                  safeCurrentPage={safeCurrentPage}
                  pageSize={pageSize}
                  statusTab={statusTab}
                  resetFilters={resetFilters}
                  openEditForm={openEditForm}
                  setTargetTeacher={setTargetTeacher}
                />
                <PaginationFooter
                  from={paginationFrom}
                  to={paginationTo}
                  total={filteredTeachers.length}
                  pageSize={pageSize}
                  totalPages={totalPages}
                  currentPage={safeCurrentPage}
                  pageRange={pageRange}
                  onPageSizeChange={handlePageSizeChange}
                  onPageChange={setCurrentPage}
                />
              </TabsContent>
            </CardContent>
          </Card>
        </Tabs>
      </main>

      <Dialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open)
          if (!open) setEditingTeacher(null)
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <form onSubmit={handleSubmitTeacher} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {editingTeacher ? "Edit Guru" : "Tambah Guru"}
              </DialogTitle>
              <DialogDescription>
                Isi data identitas dan kepegawaian guru.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              {formError ? (
                <div className="rounded-sm border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive sm:col-span-2">
                  {formError}
                </div>
              ) : null}
              <div className="space-y-2 sm:col-span-2">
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
              <div className="space-y-2 sm:col-span-2">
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
                {isSubmitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                {isSubmitting ? "Menyimpan..." : "Simpan Guru"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(targetTeacher)}
        onOpenChange={(open) => {
          if (!open) setTargetTeacher(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia
              className={
                statusTab === "active"
                  ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              }
            >
              {statusTab === "active" ? (
                <UserXIcon className="size-5" />
              ) : (
                <UserCheckIcon className="size-5" />
              )}
            </AlertDialogMedia>
            <AlertDialogTitle>
              {statusTab === "active"
                ? "Nonaktifkan guru?"
                : "Aktifkan kembali guru?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {statusTab === "active"
                ? `Guru ${targetTeacher?.nama ? `"${targetTeacher.nama}"` : "ini"} akan dinonaktifkan dan disembunyikan dari daftar. Data tetap tersimpan dan bisa diaktifkan kembali.`
                : `Guru ${targetTeacher?.nama ? `"${targetTeacher.nama}"` : "ini"} akan diaktifkan kembali dan muncul di daftar aktif.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isToggling}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className={
                statusTab === "active"
                  ? "bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400"
                  : "bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
              }
              disabled={isToggling}
              onClick={handleToggleStatus}
            >
              {isToggling ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              {isToggling
                ? statusTab === "active"
                  ? "Menonaktifkan..."
                  : "Mengaktifkan..."
                : statusTab === "active"
                  ? "Nonaktifkan"
                  : "Aktifkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}

function GuruTableContent({
  loading,
  filteredTeachers,
  hasActiveFilter,
  paginatedTeachers,
  safeCurrentPage,
  pageSize,
  statusTab,
  resetFilters,
  openEditForm,
  setTargetTeacher,
}: {
  loading: boolean
  filteredTeachers: Teacher[]
  hasActiveFilter: boolean
  paginatedTeachers: Teacher[]
  safeCurrentPage: number
  pageSize: number
  statusTab: "active" | "inactive"
  resetFilters: () => void
  openEditForm: (teacher: Teacher) => void
  setTargetTeacher: (teacher: Teacher) => void
}) {
  return (
    <div className="overflow-hidden rounded-sm border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="w-12 text-center">#</TableHead>
            <TableHead>Nama</TableHead>
            <TableHead>NIP</TableHead>
            <TableHead>NUPTK</TableHead>
            <TableHead>Tempat/Tanggal Lahir</TableHead>
            <TableHead className="w-32 text-right">Aksi</TableHead>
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
          ) : filteredTeachers.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={6} className="h-48 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="rounded-full bg-muted p-4">
                    <UserCheckIcon className="size-7" />
                  </div>
                  <div className="space-y-1">
                    <div className="font-medium text-foreground">
                      {hasActiveFilter
                        ? "Tidak ada hasil yang cocok"
                        : "Belum ada data guru"}
                    </div>
                    <p className="text-sm">
                      {hasActiveFilter
                        ? "Coba ubah kata kunci atau atur ulang filter."
                        : "Tambahkan data guru untuk mulai."}
                    </p>
                  </div>
                  {hasActiveFilter ? (
                    <Button size="sm" variant="outline" onClick={resetFilters}>
                      <RotateCcwIcon className="size-4" />
                      Reset filter
                    </Button>
                  ) : null}
                </div>
              </TableCell>
            </TableRow>
          ) : (
            paginatedTeachers.map((teacher, index) => (
              <TableRow
                key={teacher.id}
                className="transition-colors hover:bg-muted/40"
              >
                <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                  {(safeCurrentPage - 1) * pageSize + index + 1}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar size="sm">
                      <AvatarFallback
                        className={cn(
                          "text-xs font-medium",
                          teacher.jenis_kelamin === "P"
                            ? "bg-pink-500/15 text-pink-700 dark:text-pink-300"
                            : "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                        )}
                      >
                        {getInitials(teacher.nama)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{teacher.nama}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {teacher.alamat_jalan || "Alamat belum diisi"}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {teacher.nip || "-"}
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {teacher.nuptk || "-"}
                </TableCell>
                <TableCell>
                  {formatBirth(teacher.tempat_lahir, teacher.tanggal_lahir)}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => openEditForm(teacher)}
                    >
                      <PencilIcon className="size-4" />
                      <span className="sr-only">Edit</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className={
                        statusTab === "active"
                          ? "text-amber-700 hover:bg-amber-500/10 hover:text-amber-700 dark:text-amber-400"
                          : "text-emerald-700 hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-emerald-400"
                      }
                      onClick={() => setTargetTeacher(teacher)}
                    >
                      {statusTab === "active" ? (
                        <UserXIcon className="size-4" />
                      ) : (
                        <UserCheckIcon className="size-4" />
                      )}
                      <span className="sr-only">
                        {statusTab === "active" ? "Nonaktifkan" : "Aktifkan"}
                      </span>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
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

function formatBirth(place: string | null, date: string | null) {
  if (!place && !date) return "-"
  const formatted = date
    ? new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      }).format(new Date(`${date}T00:00:00+07:00`))
    : null
  if (!place) return formatted
  if (!formatted) return place
  return `${place}, ${formatted}`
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
