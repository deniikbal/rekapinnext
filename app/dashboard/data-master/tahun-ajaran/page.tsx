"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  CalendarDaysIcon,
  CheckCircle2Icon,
  FilterIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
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

type AcademicYear = {
  id: number
  name: string
  start_date: string
  end_date: string
  is_active: boolean
  history_count: number
}

const initialForm = {
  name: "",
  start_date: "",
  end_date: "",
  is_active: false,
}

export default function TahunAjaranPage() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingYear, setEditingYear] = useState<AcademicYear | null>(null)
  const [deletingYear, setDeletingYear] = useState<AcademicYear | null>(null)
  const [form, setForm] = useState(initialForm)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    void loadYears()
  }, [])

  async function loadYears() {
    setLoading(true)
    try {
      const response = await fetch("/api/academic-years")
      if (!response.ok) throw new Error("Gagal memuat tahun ajaran")
      setYears(await response.json())
    } catch (error) {
      console.error(error)
      toast.error("Gagal memuat tahun ajaran")
    } finally {
      setLoading(false)
    }
  }

  const stats = useMemo(
    () => ({
      total: years.length,
      active: years.filter((year) => year.is_active).length,
      used: years.filter((year) => Number(year.history_count) > 0).length,
      inactive: years.filter((year) => !year.is_active).length,
    }),
    [years]
  )

  const filteredYears = useMemo(() => {
    const keyword = search.toLowerCase().trim()
    return years.filter((year) => {
      if (statusFilter === "active" && !year.is_active) return false
      if (statusFilter === "inactive" && year.is_active) return false
      if (!keyword) return true
      return [year.name, formatDate(year.start_date), formatDate(year.end_date)]
        .join(" ")
        .toLowerCase()
        .includes(keyword)
    })
  }, [years, search, statusFilter])

  const activeYear = years.find((year) => year.is_active)
  const hasActiveFilter = search.trim() !== "" || statusFilter !== "ALL"

  function handleSearchChange(value: string) {
    setSearch(value)
  }

  function handleStatusFilterChange(value: string | null) {
    setStatusFilter(value || "ALL")
  }

  function resetFilters() {
    setSearch("")
    setStatusFilter("ALL")
  }

  function openCreateForm() {
    setEditingYear(null)
    setForm(initialForm)
    setIsFormOpen(true)
  }

  function openEditForm(year: AcademicYear) {
    setEditingYear(year)
    setForm({
      name: year.name,
      start_date: toDateInputValue(year.start_date),
      end_date: toDateInputValue(year.end_date),
      is_active: year.is_active,
    })
    setIsFormOpen(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const response = await fetch("/api/academic-years", {
        method: editingYear ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingYear?.id, ...form }),
      })
      const data = await response.json()
      if (!response.ok) {
        toast.error(data.error || "Gagal menyimpan tahun ajaran")
        return
      }
      await loadYears()
      toast.success(
        editingYear
          ? "Tahun ajaran berhasil diperbarui"
          : "Tahun ajaran berhasil ditambahkan"
      )
      setIsFormOpen(false)
    } catch (error) {
      console.error(error)
      toast.error("Terjadi kesalahan saat menyimpan tahun ajaran")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deletingYear) return
    setDeleting(true)
    try {
      const response = await fetch("/api/academic-years", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingYear.id }),
      })
      const data = await response.json()
      if (!response.ok) {
        toast.error(data.error || "Gagal menghapus tahun ajaran")
        return
      }
      setYears((current) =>
        current.filter((year) => year.id !== deletingYear.id)
      )
      setDeletingYear(null)
      toast.success("Tahun ajaran berhasil dihapus")
    } catch (error) {
      console.error(error)
      toast.error("Terjadi kesalahan saat menghapus tahun ajaran")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Tahun Ajaran
          </h1>
          <p className="text-sm text-muted-foreground">
            Tahun ajaran aktif:{" "}
            <span className="font-medium text-foreground">
              {activeYear?.name || "Belum diatur"}
            </span>
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total"
            value={stats.total}
            description="Tahun ajaran"
            icon={CalendarDaysIcon}
            accent="from-sky-500/10 to-sky-500/0 text-sky-600 dark:text-sky-400"
            ringClass="ring-sky-500/20"
          />
          <StatCard
            label="Aktif"
            value={stats.active}
            description="Sedang berjalan"
            icon={CheckCircle2Icon}
            accent="from-blue-500/10 to-blue-500/0 text-blue-600 dark:text-blue-400"
            ringClass="ring-blue-500/20"
          />
          <StatCard
            label="Terpakai"
            value={stats.used}
            description="Punya histori kelas"
            icon={CalendarDaysIcon}
            accent="from-pink-500/10 to-pink-500/0 text-pink-600 dark:text-pink-400"
            ringClass="ring-pink-500/20"
          />
          <StatCard
            label="Nonaktif"
            value={stats.inactive}
            description="Arsip tahun ajaran"
            icon={CalendarDaysIcon}
            accent="from-emerald-500/10 to-emerald-500/0 text-emerald-600 dark:text-emerald-400"
            ringClass="ring-emerald-500/20"
          />
        </section>

        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle>Daftar Tahun Ajaran</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredYears.length} hasil
                  </Badge>
                </div>
                <CardDescription>
                  Kelola periode tahun ajaran dan pilih satu sebagai tahun
                  ajaran aktif.
                </CardDescription>
              </div>
              <Button className="gap-2" onClick={openCreateForm}>
                <PlusIcon className="size-4" />
                Tambah Tahun Ajaran
              </Button>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-7">
                <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  placeholder="Cari nama atau tanggal tahun ajaran..."
                  className="pl-8"
                />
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
                  <SelectContent align="start">
                    <SelectItem value="ALL">Semua Status</SelectItem>
                    <SelectItem value="active">Aktif</SelectItem>
                    <SelectItem value="inactive">Nonaktif</SelectItem>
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
                    <TableHead>Nama</TableHead>
                    <TableHead>Rentang Tanggal</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Histori</TableHead>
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
                  ) : filteredYears.length === 0 ? (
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
                                : "Belum ada tahun ajaran"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau reset filter."
                                : "Tambahkan tahun ajaran untuk mulai."}
                            </p>
                          </div>
                          {hasActiveFilter && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={resetFilters}
                            >
                              <RotateCcwIcon className="size-4" />
                              Reset filter
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredYears.map((year, index) => (
                      <TableRow
                        key={year.id}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                          {index + 1}
                        </TableCell>
                        <TableCell className="font-medium">
                          {year.name}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(year.start_date)} –{" "}
                          {formatDate(year.end_date)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge active={year.is_active} />
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-normal">
                            {Number(year.history_count).toLocaleString("id-ID")}{" "}
                            siswa
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openEditForm(year)}
                            >
                              <PencilIcon className="size-4" />
                              <span className="sr-only">Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setDeletingYear(year)}
                              disabled={Number(year.history_count) > 0}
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
          </CardContent>
        </Card>
      </main>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingYear ? "Edit Tahun Ajaran" : "Tambah Tahun Ajaran"}
            </DialogTitle>
            <DialogDescription>
              Isi nama, rentang tanggal, dan status aktif tahun ajaran.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="name">Nama tahun ajaran</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="2025/2026"
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="start_date">Tanggal mulai</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={form.start_date}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      start_date: event.target.value,
                    }))
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end_date">Tanggal selesai</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={form.end_date}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      end_date: event.target.value,
                    }))
                  }
                  required
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-0.5">
                <Label htmlFor="is_active">Jadikan aktif</Label>
                <p className="text-xs text-muted-foreground">
                  Tahun ajaran aktif lain akan otomatis nonaktif.
                </p>
              </div>
              <Switch
                id="is_active"
                checked={form.is_active}
                onCheckedChange={(value) =>
                  setForm((current) => ({ ...current, is_active: value }))
                }
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFormOpen(false)}
                disabled={saving}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2Icon className="size-4 animate-spin" />}
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deletingYear}
        onOpenChange={(open) => !open && setDeletingYear(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2Icon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>Hapus tahun ajaran?</AlertDialogTitle>
            <AlertDialogDescription>
              Tahun ajaran {deletingYear?.name} akan diarsipkan jika belum
              dipakai histori kelas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive/10 text-destructive hover:bg-destructive/20"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting && <Loader2Icon className="size-4 animate-spin" />}
              {deleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        "font-normal",
        active
          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "bg-muted text-muted-foreground"
      )}
    >
      {active ? "Aktif" : "Nonaktif"}
    </Badge>
  )
}

function formatDate(value: string) {
  if (!value) return "-"
  return new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function toDateInputValue(value: string) {
  if (!value) return ""
  return new Date(value).toISOString().slice(0, 10)
}

type StatCardProps = {
  label: string
  value: number
  description: string
  icon: React.ComponentType<{ className?: string }>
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
