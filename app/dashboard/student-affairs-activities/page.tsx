"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  ClipboardListIcon,
  FileSearchIcon,
  Loader2Icon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"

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

export default function StudentAffairsActivitiesPage() {
  const [activities, setActivities] = useState<StudentAffairsActivity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingActivity, setEditingActivity] =
    useState<StudentAffairsActivity | null>(null)
  const [deletingActivity, setDeletingActivity] =
    useState<StudentAffairsActivity | null>(null)
  const [form, setForm] = useState<ActivityForm>(initialForm)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const pageSize = 10

  async function loadActivities(page = currentPage) {
    setLoading(true)
    setError("")

    try {
      const params = new URLSearchParams({
        limit: String(pageSize),
        page: String(page),
      })
      if (search.trim()) params.set("q", search.trim())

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
  const visiblePages = getVisiblePages(safeCurrentPage, totalPages)
  const startItem = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const endItem = Math.min(safeCurrentPage * pageSize, totalItems)

  const summary = useMemo(
    () => ({
      total: totalItems,
      shown: activities.length,
    }),
    [activities.length, totalItems]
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
        <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <Badge variant="secondary" className="w-fit">
              <ClipboardListIcon className="size-3.5" />
              Admin Only
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Kegiatan Kesiswaan
              </h1>
              <p className="text-muted-foreground">
                Catat aktivitas kegiatan staf kesiswaan beserta uraian dan hasil
                kegiatannya.
              </p>
            </div>
          </div>
          <Button onClick={openCreate}>
            <PlusIcon className="size-4" />
            Tambah Kegiatan
          </Button>
        </section>

        <div className="grid gap-3 md:grid-cols-2">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Total Kegiatan
              </p>
              <p className="mt-1 text-2xl font-black tabular-nums">
                {summary.total}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Ditampilkan
              </p>
              <p className="mt-1 text-2xl font-black tabular-nums">
                {summary.shown}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="gap-4">
            <div>
              <CardTitle>Daftar kegiatan</CardTitle>
              <CardDescription>
                Data diurutkan berdasarkan tanggal kegiatan terbaru.
              </CardDescription>
            </div>
            <div className="grid gap-2 md:grid-cols-[1fr_auto]">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void loadActivities(1)
                  }}
                  placeholder="Cari kegiatan, uraian, hasil, atau pembuat..."
                  className="pl-9"
                />
              </div>
              <Button onClick={() => void loadActivities(1)}>Terapkan</Button>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-6 text-center text-sm text-destructive">
                {error}
              </div>
            ) : activities.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-16 text-center">
                <FileSearchIcon className="size-10 text-muted-foreground" />
                <p className="font-medium">Belum ada kegiatan kesiswaan.</p>
                <p className="text-sm text-muted-foreground">
                  Klik tombol tambah untuk mencatat kegiatan pertama.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-hidden rounded-2xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-14">No</TableHead>
                        <TableHead>Hari/Tanggal</TableHead>
                        <TableHead>Nama Kegiatan</TableHead>
                        <TableHead>Uraian Kegiatan</TableHead>
                        <TableHead>Hasil/Keterangan</TableHead>
                        <TableHead className="w-16 text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activities.map((activity, index) => (
                        <TableRow key={activity.id}>
                          <TableCell className="text-muted-foreground">
                            {(safeCurrentPage - 1) * pageSize + index + 1}
                          </TableCell>
                          <TableCell className="text-sm font-medium whitespace-nowrap">
                            {formatDayDate(activity.activity_date)}
                          </TableCell>
                          <TableCell className="max-w-48 font-medium">
                            {activity.name}
                          </TableCell>
                          <TableCell className="max-w-md text-sm text-muted-foreground">
                            {activity.description}
                          </TableCell>
                          <TableCell className="max-w-md text-sm">
                            {activity.result_note}
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontalIcon className="size-4" />
                                  <span className="sr-only">Aksi</span>
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => openEdit(activity)}
                                >
                                  <PencilIcon className="size-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setDeletingActivity(activity)}
                                >
                                  <Trash2Icon className="size-4" />
                                  Hapus
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <p className="text-sm text-muted-foreground">
                    Menampilkan {startItem}-{endItem} dari {totalItems} kegiatan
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
                            const nextPage = Math.max(1, safeCurrentPage - 1)
                            void loadActivities(nextPage)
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
                          aria-disabled={safeCurrentPage === totalPages}
                          className={
                            safeCurrentPage === totalPages
                              ? "pointer-events-none opacity-50"
                              : undefined
                          }
                          onClick={(event) => {
                            event.preventDefault()
                            const nextPage = Math.min(
                              totalPages,
                              safeCurrentPage + 1
                            )
                            void loadActivities(nextPage)
                          }}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <ActivityFormDialog
          title="Tambah Kegiatan Kesiswaan"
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
              <AlertDialogTitle>Hapus kegiatan?</AlertDialogTitle>
              <AlertDialogDescription>
                Kegiatan {deletingActivity?.name} akan dihapus dari daftar.
                Tindakan ini tidak bisa dibatalkan.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} disabled={isSubmitting}>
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
  open,
  onOpenChange,
  form,
  onFormChange,
  onSubmit,
  isSubmitting,
  submitLabel,
}: {
  title: string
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
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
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
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Menyimpan..." : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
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
