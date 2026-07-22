"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  CalendarDaysIcon,
  ClipboardListIcon,
  FileSearchIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  UserCheckIcon,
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
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

interface StudentAffairsActivity {
  id: number
  activity_date: string
  name: string
  description: string
  result_note: string
  created_by_name: string | null
  created_by_email: string | null
  created_at: string
  updated_at: string
}

type ActivitiesResponse = {
  data: StudentAffairsActivity[]
  total: number
  page: number
  limit: number
}

type ActivityForm = {
  activityDate: string
  name: string
  description: string
  resultNote: string
}

const initialForm: ActivityForm = {
  activityDate: new Date().toISOString().slice(0, 10),
  name: "",
  description: "",
  resultNote: "",
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export default function StudentAffairsActivitiesPage() {
  const [activities, setActivities] = useState<StudentAffairsActivity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [totalItems, setTotalItems] = useState(0)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingActivity, setEditingActivity] =
    useState<StudentAffairsActivity | null>(null)
  const [deletingActivity, setDeletingActivity] =
    useState<StudentAffairsActivity | null>(null)
  const [form, setForm] = useState<ActivityForm>(initialForm)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function loadActivities(
    page = currentPage,
    nextPageSize = pageSize,
    nextSearch = search
  ) {
    setLoading(true)
    setError("")

    try {
      const params = new URLSearchParams({
        limit: String(nextPageSize),
        page: String(page),
      })
      if (nextSearch.trim()) params.set("q", nextSearch.trim())

      const response = await fetch(
        `/api/student-affairs-activities?${params.toString()}`
      )

      if (response.status === 403) {
        setError("Halaman ini hanya bisa dilihat oleh admin.")
        setActivities([])
        setTotalItems(0)
        return
      }

      if (!response.ok) throw new Error("Gagal mengambil kegiatan kesiswaan")

      const result = (await response.json()) as ActivitiesResponse
      setActivities(result.data)
      setTotalItems(result.total)
      setCurrentPage(result.page)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadActivities(1), 0)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const startItem = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const endItem = Math.min(safeCurrentPage * pageSize, totalItems)
  const hasActiveFilter = search.trim() !== ""

  const summary = useMemo(
    () => ({
      total: totalItems,
      shown: activities.length,
      today: activities.filter(
        (activity) =>
          toDateInputValue(activity.activity_date) === initialForm.activityDate
      ).length,
      creators: new Set(
        activities.map((activity) => activity.created_by_email).filter(Boolean)
      ).size,
    }),
    [activities, totalItems]
  )

  function openCreate() {
    setForm(initialForm)
    setIsCreateOpen(true)
  }

  function openEdit(activity: StudentAffairsActivity) {
    setForm({
      activityDate: toDateInputValue(activity.activity_date),
      name: activity.name,
      description: activity.description,
      resultNote: activity.result_note,
    })
    setEditingActivity(activity)
  }

  function handleSearchChange(value: string) {
    setSearch(value)
    setCurrentPage(1)
  }

  function handlePageSizeChange(value: string | null) {
    if (!value) return
    const nextSize = Number(value) as (typeof PAGE_SIZE_OPTIONS)[number]
    setPageSize(nextSize)
    setCurrentPage(1)
    void loadActivities(1, nextSize)
  }

  function resetFilters() {
    setSearch("")
    setCurrentPage(1)
    void loadActivities(1, pageSize, "")
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/student-affairs-activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })

      if (!response.ok) {
        const body = (await response.json()) as { error?: string }
        throw new Error(body.error || "Gagal membuat kegiatan")
      }

      setIsCreateOpen(false)
      setForm(initialForm)
      toast.success("Kegiatan kesiswaan berhasil dibuat")
      await loadActivities(1)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat kegiatan")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleUpdate(event: FormEvent) {
    event.preventDefault()
    if (!editingActivity) return
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/student-affairs-activities", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingActivity.id, ...form }),
      })

      if (!response.ok) {
        const body = (await response.json()) as { error?: string }
        throw new Error(body.error || "Gagal mengubah kegiatan")
      }

      setEditingActivity(null)
      toast.success("Kegiatan kesiswaan berhasil diubah")
      await loadActivities(safeCurrentPage)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengubah kegiatan"
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!deletingActivity) return
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/student-affairs-activities", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingActivity.id }),
      })

      if (!response.ok) {
        const body = (await response.json()) as { error?: string }
        throw new Error(body.error || "Gagal menghapus kegiatan")
      }

      setDeletingActivity(null)
      toast.success("Kegiatan kesiswaan berhasil dihapus")
      await loadActivities(safeCurrentPage)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menghapus kegiatan"
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Kegiatan Kesiswaan
          </h1>
          <p className="text-sm text-muted-foreground">
            Catat aktivitas kegiatan staf kesiswaan beserta uraian dan hasil
            kegiatannya.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Kegiatan"
            value={summary.total}
            description="Semua kegiatan tercatat"
            icon={ClipboardListIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Ditampilkan"
            value={summary.shown}
            description="Data pada halaman ini"
            icon={FileSearchIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Hari Ini"
            value={summary.today}
            description="Kegiatan tanggal hari ini"
            icon={CalendarDaysIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Pembuat"
            value={summary.creators}
            description="Admin pencatat aktif"
            icon={UserCheckIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
        </section>

        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle>Daftar Kegiatan</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {totalItems} hasil
                  </Badge>
                </div>
                <CardDescription>
                  Data diurutkan berdasarkan tanggal kegiatan terbaru.
                </CardDescription>
              </div>
              <Button className="gap-2" onClick={openCreate}>
                <PlusIcon className="size-4" />
                Tambah Kegiatan
              </Button>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-8">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void loadActivities(1)
                  }}
                  placeholder="Cari kegiatan, uraian, hasil, atau pembuat..."
                  className="pl-8"
                />
              </div>
              <div className="md:col-span-2">
                <Button
                  className="w-full"
                  onClick={() => void loadActivities(1)}
                >
                  Terapkan
                </Button>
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
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead className="w-36">Hari/Tanggal</TableHead>
                    <TableHead className="w-48">Nama Kegiatan</TableHead>
                    <TableHead>Uraian Kegiatan</TableHead>
                    <TableHead>Hasil/Keterangan</TableHead>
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
                  ) : error ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={6}
                        className="h-32 text-center text-destructive"
                      >
                        {error}
                      </TableCell>
                    </TableRow>
                  ) : activities.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={6} className="h-48 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                          <div className="rounded-full bg-muted p-4">
                            <FileSearchIcon className="size-7" />
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium text-foreground">
                              {hasActiveFilter
                                ? "Tidak ada hasil yang cocok"
                                : "Belum ada kegiatan kesiswaan"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau atur ulang filter."
                                : "Klik tombol tambah untuk mencatat kegiatan pertama."}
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
                    activities.map((activity, index) => (
                      <TableRow
                        key={activity.id}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                          {(safeCurrentPage - 1) * pageSize + index + 1}
                        </TableCell>
                        <TableCell className="text-sm font-medium whitespace-nowrap">
                          {formatDayDate(activity.activity_date)}
                        </TableCell>
                        <TableCell className="whitespace-normal break-words font-medium">
                          {activity.name}
                        </TableCell>
                        <TableCell className="whitespace-normal break-words text-sm text-muted-foreground">
                          {activity.description}
                        </TableCell>
                        <TableCell className="whitespace-normal break-words text-sm">
                          {activity.result_note}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openEdit(activity)}
                            >
                              <PencilIcon className="size-4" />
                              <span className="sr-only">Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setDeletingActivity(activity)}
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
            <div className="mt-4 flex flex-col items-center justify-between gap-3 md:flex-row">
              <div className="flex flex-col items-center gap-3 sm:flex-row">
                <p className="text-sm text-muted-foreground">
                  Menampilkan{" "}
                  <span className="font-medium text-foreground">
                    {startItem}
                  </span>
                  –
                  <span className="font-medium text-foreground">{endItem}</span>{" "}
                  dari{" "}
                  <span className="font-medium text-foreground">
                    {totalItems}
                  </span>{" "}
                  entri
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    Per halaman
                  </span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={handlePageSizeChange}
                  >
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
                          safeCurrentPage === 1
                            ? "pointer-events-none opacity-50"
                            : undefined
                        }
                        onClick={(event) => {
                          event.preventDefault()
                          void loadActivities(Math.max(1, safeCurrentPage - 1))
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
                            isActive={page === safeCurrentPage}
                            onClick={(event) => {
                              event.preventDefault()
                              void loadActivities(page)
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
                          safeCurrentPage === totalPages
                            ? "pointer-events-none opacity-50"
                            : undefined
                        }
                        onClick={(event) => {
                          event.preventDefault()
                          void loadActivities(
                            Math.min(totalPages, safeCurrentPage + 1)
                          )
                        }}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <ActivityFormDialog
          title="Tambah Kegiatan Kesiswaan"
          description="Isi tanggal, nama, uraian, dan hasil kegiatan kesiswaan."
          open={isCreateOpen}
          onOpenChange={setIsCreateOpen}
          form={form}
          onFormChange={setForm}
          onSubmit={handleCreate}
          isSubmitting={isSubmitting}
          submitLabel="Simpan"
        />
        <ActivityFormDialog
          title="Edit Kegiatan Kesiswaan"
          description="Perbarui data kegiatan kesiswaan yang dipilih."
          open={!!editingActivity}
          onOpenChange={(open) => !open && setEditingActivity(null)}
          form={form}
          onFormChange={setForm}
          onSubmit={handleUpdate}
          isSubmitting={isSubmitting}
          submitLabel="Simpan Perubahan"
        />

        <AlertDialog
          open={!!deletingActivity}
          onOpenChange={(open) => !open && setDeletingActivity(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogMedia className="bg-destructive/10 text-destructive">
                <Trash2Icon className="size-5" />
              </AlertDialogMedia>
              <AlertDialogTitle>Hapus kegiatan?</AlertDialogTitle>
              <AlertDialogDescription>
                Kegiatan {deletingActivity?.name} akan dihapus dari daftar.
                Tindakan ini tidak bisa dibatalkan.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSubmitting}>
                Batal
              </AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive/10 text-destructive hover:bg-destructive/20"
                onClick={handleDelete}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                {isSubmitting ? "Menghapus..." : "Hapus"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </DashboardShell>
  )
}

function ActivityFormDialog({
  title,
  description,
  open,
  onOpenChange,
  form,
  onFormChange,
  onSubmit,
  isSubmitting,
  submitLabel,
}: {
  title: string
  description: string
  open: boolean
  onOpenChange: (open: boolean) => void
  form: ActivityForm
  onFormChange: (form: ActivityForm) => void
  onSubmit: (event: FormEvent) => void
  isSubmitting: boolean
  submitLabel: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${title}-date`}>Hari/Tanggal</Label>
              <Input
                id={`${title}-date`}
                type="date"
                value={form.activityDate}
                onChange={(event) =>
                  onFormChange({ ...form, activityDate: event.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${title}-name`}>Nama Kegiatan</Label>
              <Input
                id={`${title}-name`}
                value={form.name}
                onChange={(event) =>
                  onFormChange({ ...form, name: event.target.value })
                }
                placeholder="Contoh: Razia Kelengkapan Atribut"
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${title}-description`}>Uraian Kegiatan</Label>
            <Textarea
              id={`${title}-description`}
              value={form.description}
              onChange={(event) =>
                onFormChange({ ...form, description: event.target.value })
              }
              placeholder="Tuliskan detail kegiatan yang dilakukan..."
              rows={4}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${title}-result`}>Hasil/Keterangan</Label>
            <Textarea
              id={`${title}-result`}
              value={form.resultNote}
              onChange={(event) =>
                onFormChange({ ...form, resultNote: event.target.value })
              }
              placeholder="Tuliskan hasil atau keterangan kegiatan..."
              rows={3}
              required
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              {isSubmitting ? "Menyimpan..." : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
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

function toDateInputValue(value: string) {
  return new Date(value).toISOString().slice(0, 10)
}

function formatDayDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value))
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
