"use client"

import {
  FormEvent,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
} from "react"
import {
  CalendarDaysIcon,
  CheckCircle2Icon,
  DownloadIcon,
  EditIcon,
  FilterIcon,
  Loader2Icon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  XCircleIcon,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

type NationalHoliday = {
  id: number
  holiday_date: string
  name: string
  source: string
  is_active: boolean
  created_at: string
  updated_at: string
  deleted_at: string | null
}

const currentYear = new Date().getFullYear()
const years = Array.from({ length: 5 }, (_, index) => currentYear - 1 + index)
const pageSize = 10
const initialForm = {
  holiday_date: `${currentYear}-01-01`,
  name: "",
  source: "manual",
  is_active: true,
}

export default function NationalHolidaysPage() {
  const [holidays, setHolidays] = useState<NationalHoliday[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [yearFilter, setYearFilter] = useState(String(currentYear))
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [currentPage, setCurrentPage] = useState(1)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingHoliday, setEditingHoliday] = useState<NationalHoliday | null>(
    null
  )
  const [deletingHoliday, setDeletingHoliday] =
    useState<NationalHoliday | null>(null)
  const [form, setForm] = useState(initialForm)
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const filteredHolidays = useMemo(() => {
    const keyword = search.toLowerCase().trim()

    return holidays.filter((holiday) => {
      const matchesSearch =
        !keyword ||
        holiday.name.toLowerCase().includes(keyword) ||
        holiday.holiday_date.includes(keyword) ||
        holiday.source.toLowerCase().includes(keyword)
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" ? holiday.is_active : !holiday.is_active)

      return matchesSearch && matchesStatus
    })
  }, [holidays, search, statusFilter])

  const activeCount = holidays.filter((holiday) => holiday.is_active).length
  const apiCount = holidays.filter(
    (holiday) => holiday.source !== "manual"
  ).length
  const inactiveCount = holidays.length - activeCount
  const hasActiveFilter = search !== "" || statusFilter !== "ALL"
  const totalPages = Math.max(1, Math.ceil(filteredHolidays.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const paginatedHolidays = filteredHolidays.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )

  useEffect(() => {
    let cancelled = false

    fetch(`/api/national-holidays?year=${yearFilter}`)
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || "Gagal memuat data")
        return data as NationalHoliday[]
      })
      .then((data) => {
        if (!cancelled) setHolidays(data)
      })
      .catch((error) => {
        toast.error(
          error instanceof Error ? error.message : "Gagal memuat hari libur"
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [yearFilter])

  function handleSearchChange(value: string) {
    setSearch(value)
    setCurrentPage(1)
  }

  function handleYearFilterChange(value: string) {
    setYearFilter(value)
    setCurrentPage(1)
    setLoading(true)
  }

  function handleStatusFilterChange(value: string) {
    setStatusFilter(value)
    setCurrentPage(1)
  }

  function resetFilters() {
    setSearch("")
    setStatusFilter("ALL")
    setCurrentPage(1)
  }

  function openCreateForm() {
    setEditingHoliday(null)
    setForm({ ...initialForm, holiday_date: `${yearFilter}-01-01` })
    setFormError("")
    setIsFormOpen(true)
  }

  function openEditForm(holiday: NationalHoliday) {
    setEditingHoliday(holiday)
    setForm({
      holiday_date: holiday.holiday_date,
      name: holiday.name,
      source: holiday.source,
      is_active: holiday.is_active,
    })
    setFormError("")
    setIsFormOpen(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError("")
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/national-holidays", {
        method: editingHoliday ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingHoliday?.id, ...form }),
      })
      const data = await response.json()

      if (!response.ok) throw new Error(data.error || "Gagal menyimpan data")

      setHolidays((current) => {
        if (editingHoliday) {
          return current.map((holiday) =>
            holiday.id === editingHoliday.id ? data : holiday
          )
        }

        return [...current, data].sort((a, b) =>
          a.holiday_date.localeCompare(b.holiday_date)
        )
      })
      setCurrentPage(1)
      setIsFormOpen(false)
      toast.success(
        editingHoliday
          ? "Hari libur berhasil diperbarui"
          : "Hari libur berhasil ditambahkan"
      )
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal menyimpan hari libur"
      setFormError(message)
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleImport() {
    setIsImporting(true)

    try {
      const response = await fetch("/api/national-holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "import", year: Number(yearFilter) }),
      })
      const data = await response.json()

      if (!response.ok) throw new Error(data.error || "Gagal import data")

      setHolidays(data.data)
      setCurrentPage(1)
      toast.success(
        `${data.imported} hari libur ${yearFilter} berhasil diimport`
      )
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal import data")
    } finally {
      setIsImporting(false)
    }
  }

  async function handleDelete() {
    if (!deletingHoliday) return

    setIsDeleting(true)

    try {
      const response = await fetch("/api/national-holidays", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingHoliday.id }),
      })

      if (!response.ok) throw new Error("Gagal menghapus hari libur")

      setHolidays((current) =>
        current.filter((holiday) => holiday.id !== deletingHoliday.id)
      )
      setDeletingHoliday(null)
      toast.success("Hari libur berhasil dihapus")
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal menghapus hari libur"
      )
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <DashboardShell>
      <div className="flex flex-1 flex-col bg-muted/30">
        <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
          <section className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              Kalender Hari Libur
            </h1>
            <p className="text-sm text-muted-foreground">
              Tahun aktif:{" "}
              <span className="font-medium text-foreground">{yearFilter}</span>
            </p>
          </section>

          <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            <StatCard
              label="Total Libur"
              value={holidays.length}
              description="Data pada tahun terpilih"
              icon={CalendarDaysIcon}
              accent="from-sky-500/10 to-sky-500/0 text-sky-600 dark:text-sky-400"
              ringClass="ring-sky-500/20"
            />
            <StatCard
              label="Aktif"
              value={activeCount}
              description="Dipakai untuk blokir absen"
              icon={CheckCircle2Icon}
              accent="from-blue-500/10 to-blue-500/0 text-blue-600 dark:text-blue-400"
              ringClass="ring-blue-500/20"
            />
            <StatCard
              label="Dari API"
              value={apiCount}
              description="Hasil import api-hari-libur"
              icon={DownloadIcon}
              accent="from-pink-500/10 to-pink-500/0 text-pink-600 dark:text-pink-400"
              ringClass="ring-pink-500/20"
            />
            <StatCard
              label="Nonaktif"
              value={inactiveCount}
              description="Tidak memblokir absensi"
              icon={XCircleIcon}
              accent="from-emerald-500/10 to-emerald-500/0 text-emerald-600 dark:text-emerald-400"
              ringClass="ring-emerald-500/20"
            />
          </section>

          <Card>
            <CardHeader className="border-b">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <CardTitle>Daftar Hari Libur</CardTitle>
                    <Badge variant="secondary" className="font-normal">
                      {filteredHolidays.length} hasil
                    </Badge>
                  </div>
                  <CardDescription>
                    Import dari API, tambah libur sekolah, dan aktif/nonaktifkan
                    blokir absensi.
                  </CardDescription>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row md:shrink-0">
                  <Button
                    variant="outline"
                    className="gap-2"
                    onClick={handleImport}
                    disabled={isImporting}
                  >
                    {isImporting ? (
                      <Loader2Icon className="size-4 animate-spin" />
                    ) : (
                      <DownloadIcon className="size-4" />
                    )}
                    Import {yearFilter}
                  </Button>
                  <Button className="gap-2" onClick={openCreateForm}>
                    <PlusIcon className="size-4" />
                    Tambah Libur
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-12">
                <div className="relative md:col-span-5">
                  <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(event) => handleSearchChange(event.target.value)}
                    placeholder="Cari nama, tanggal, atau sumber..."
                    className="pl-8"
                  />
                </div>
                <div className="md:col-span-2">
                  <Select
                    value={yearFilter}
                    onValueChange={handleYearFilterChange}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Tahun" />
                    </SelectTrigger>
                    <SelectContent>
                      {years.map((year) => (
                        <SelectItem key={year} value={String(year)}>
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-3">
                  <Select
                    value={statusFilter}
                    onValueChange={handleStatusFilterChange}
                  >
                    <SelectTrigger className="w-full">
                      <div className="flex items-center gap-2 truncate">
                        <FilterIcon className="size-4 text-muted-foreground" />
                        <SelectValue placeholder="Status" />
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Semua status</SelectItem>
                      <SelectItem value="ACTIVE">Aktif</SelectItem>
                      <SelectItem value="INACTIVE">Nonaktif</SelectItem>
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
            <CardContent className="p-0">
              <div className="overflow-hidden border-b">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="w-12 text-center">#</TableHead>
                      <TableHead>Hari Libur</TableHead>
                      <TableHead className="w-40">Tanggal</TableHead>
                      <TableHead className="w-36">Sumber</TableHead>
                      <TableHead className="w-28">Status</TableHead>
                      <TableHead className="w-28 text-right">Aksi</TableHead>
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
                    ) : filteredHolidays.length === 0 ? (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={6} className="h-48 text-center">
                          <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                            <div className="rounded-full bg-muted p-4">
                              <CalendarDaysIcon className="size-7" />
                            </div>
                            <div className="space-y-1">
                              <div className="font-medium text-foreground">
                                {hasActiveFilter
                                  ? "Tidak ada hasil yang cocok"
                                  : "Belum ada data libur"}
                              </div>
                              <p className="text-sm">
                                {hasActiveFilter
                                  ? "Coba ubah kata kunci atau reset filter."
                                  : `Import data libur ${yearFilter} dari API untuk mulai.`}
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
                            ) : (
                              <Button
                                size="sm"
                                onClick={handleImport}
                                disabled={isImporting}
                              >
                                <DownloadIcon className="size-4" />
                                Import {yearFilter}
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedHolidays.map((holiday, index) => (
                        <TableRow
                          key={holiday.id}
                          className="transition-colors hover:bg-muted/40"
                        >
                          <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                            {(safeCurrentPage - 1) * pageSize + index + 1}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{holiday.name}</div>
                            <div className="text-xs text-muted-foreground">
                              ID #{holiday.id}
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {holiday.holiday_date}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="font-normal">
                              {holiday.source}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="secondary"
                              className={cn(
                                "font-normal",
                                holiday.is_active
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                  : "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                              )}
                            >
                              {holiday.is_active ? "Aktif" : "Nonaktif"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1.5">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditForm(holiday)}
                              >
                                <EditIcon className="size-4" />
                                <span className="sr-only">Edit</span>
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => setDeletingHoliday(holiday)}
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

              <div className="flex flex-col gap-3 p-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Menampilkan {paginatedHolidays.length} dari{" "}
                  {filteredHolidays.length} data
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setCurrentPage((page) => Math.max(1, page - 1))
                    }
                    disabled={safeCurrentPage <= 1}
                  >
                    Sebelumnya
                  </Button>
                  <span className="tabular-nums">
                    {safeCurrentPage} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setCurrentPage((page) => Math.min(totalPages, page + 1))
                    }
                    disabled={safeCurrentPage >= totalPages}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingHoliday ? "Edit Hari Libur" : "Tambah Hari Libur"}
            </DialogTitle>
            <DialogDescription>
              Data aktif akan dipakai untuk memblokir absensi siswa pada tanggal
              tersebut.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="holiday-date">Tanggal</Label>
              <Input
                id="holiday-date"
                type="date"
                value={form.holiday_date}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    holiday_date: event.target.value,
                  }))
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="holiday-name">Nama hari libur</Label>
              <Input
                id="holiday-name"
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="Contoh: Hari Raya Idul Adha 1447 H"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="holiday-source">Sumber</Label>
              <Input
                id="holiday-source"
                value={form.source}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    source: event.target.value,
                  }))
                }
                placeholder="manual"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-0.5">
                <Label htmlFor="holiday-active">Aktif</Label>
                <p className="text-xs text-muted-foreground">
                  Blokir absensi pada tanggal ini.
                </p>
              </div>
              <Switch
                id="holiday-active"
                checked={form.is_active}
                onCheckedChange={(checked) =>
                  setForm((current) => ({ ...current, is_active: checked }))
                }
              />
            </div>
            {formError ? (
              <p className="text-sm text-destructive">{formError}</p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFormOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingHoliday)}
        onOpenChange={(open) => !open && setDeletingHoliday(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus hari libur?</AlertDialogTitle>
            <AlertDialogDescription>
              Data {deletingHoliday?.name} akan dihapus dari kalender libur.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}

type StatCardProps = {
  label: string
  value: number
  description: string
  icon: ComponentType<{ className?: string }>
  accent: string
  ringClass: string
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  accent,
  ringClass,
}: StatCardProps) {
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
              accent.split(" ").find((item) => item.startsWith("text-")) ?? ""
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
