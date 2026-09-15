"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  ActivityIcon,
  AlertTriangleIcon,
  CalendarHeartIcon,
  CheckCircle2Icon,
  FileDownIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  UsersIcon,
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

type Period = {
  id: number
  name: string
  start_date: string
  end_date: string
}

type ReportRow = {
  student_id: number
  student_name: string
  nis: string
  classroom_id: number | null
  classroom_name: string | null
  measurement_id: number | null
  weight_kg: number | null
  waist_cm: number | null
  prev_weight: number | null
  prev_waist: number | null
  weight_gain: number | null
  waist_gain: number | null
  is_risk: boolean
  measured: boolean
}

type Report = {
  period_id: number
  prev_period_id: number | null
  total: number
  measured: number
  risk_count: number
  rows: ReportRow[]
}

type Classroom = { id: number; name: string }

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100, "all"] as const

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

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  accent,
  ringClass,
  active,
  onClick,
}: {
  label: string
  value: number
  description: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  ringClass?: string
  active?: boolean
  onClick?: () => void
}) {
  return (
    <Card
      className={cn(
        "group/card relative overflow-hidden shadow-sm transition-shadow",
        onClick && "cursor-pointer hover:shadow-md",
        active && "ring-2 ring-ring/40",
        !active && ringClass
      )}
      onClick={onClick}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-100",
          accent
        )}
      />
      <CardHeader className="relative p-3 pb-1">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
              {label}
            </p>
            <p className="text-xl font-semibold tracking-tight tabular-nums md:text-2xl">
              {value.toLocaleString("id-ID")}
            </p>
          </div>
          <div
            className={cn(
              "flex size-7 items-center justify-center rounded-sm bg-background/80 ring-1 ring-foreground/5 backdrop-blur",
              accent
                .split(" ")
                .find((className) => className.startsWith("text-")) ?? ""
            )}
          >
            <Icon className="size-3.5" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="relative px-3 pt-0 pb-3">
        <p className="text-[10px] text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}

function PeriodFormDialog({
  open,
  onOpenChange,
  initial,
  onSaved,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  initial: Period | null
  onSaved: () => void
}) {
  const [name, setName] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(initial?.name ?? "")
    setStartDate(initial?.start_date ?? "")
    setEndDate(initial?.end_date ?? "")
  }, [open, initial])

  async function submit() {
    if (!name.trim() || !startDate || !endDate) {
      toast.error("Nama periode, tanggal mulai, dan selesai wajib diisi")
      return
    }
    if (endDate < startDate) {
      toast.error("Tanggal selesai tidak boleh sebelum tanggal mulai")
      return
    }
    setSaving(true)
    try {
      const res = await fetch(
        initial ? `/api/health/periods/${initial.id}` : "/api/health/periods",
        {
          method: initial ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            start_date: startDate,
            end_date: endDate,
          }),
        }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan periode")
      toast.success(initial ? "Periode diperbarui" : "Periode dibuat")
      onOpenChange(false)
      onSaved()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan periode")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {initial ? "Edit Periode" : "Buat Periode Baru"}
          </DialogTitle>
          <DialogDescription>
            Periode pendataan BB &amp; lingkar perut. Sekretaris hanya bisa
            mengisi pada tanggal dalam rentang periode.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="period-name">Nama Periode</Label>
            <Input
              id="period-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="mis. Pendataan September 2026"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="period-start">Mulai</Label>
              <Input
                id="period-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="period-end">Selesai</Label>
              <Input
                id="period-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Batal
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? (
              <>
                <Loader2Icon className="size-4 animate-spin" />
                Menyimpan...
              </>
            ) : initial ? (
              "Simpan Perubahan"
            ) : (
              "Buat Periode"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function exportCsv(report: Report, periodName: string) {
  const header = [
    "Kelas",
    "NIS",
    "Nama",
    "BB (kg)",
    "LP (cm)",
    "BB Sebelumnya",
    "LP Sebelumnya",
    "Delta BB",
    "Delta LP",
    "Status",
  ]
  const lines = report.rows.map((r) =>
    [
      r.classroom_name ?? "-",
      r.nis ?? "-",
      r.student_name,
      r.weight_kg ?? "",
      r.waist_cm ?? "",
      r.prev_weight ?? "",
      r.prev_waist ?? "",
      r.weight_gain === null ? "" : r.weight_gain.toFixed(1),
      r.waist_gain === null ? "" : r.waist_gain.toFixed(1),
      r.is_risk ? "PERHATIAN" : "OK",
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(",")
  )
  const csv = [header.join(","), ...lines].join("\n")
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `pendataan-bb-lp-${periodName.replace(/\s+/g, "-").toLowerCase()}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function HealthPage() {
  const [periods, setPeriods] = useState<Period[]>([])
  const [periodId, setPeriodId] = useState<number | null>(null)
  const [report, setReport] = useState<Report | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [classroomId, setClassroomId] = useState<string>("all")
  const [riskOnly, setRiskOnly] = useState(false)
  const [search, setSearch] = useState("")
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Period | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Period | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)

  const loadPeriods = useCallback(async () => {
    const res = await fetch("/api/health/periods")
    if (!res.ok) return
    const data = (await res.json()) as Period[]
    setPeriods(data)
    setPeriodId((prev) => prev ?? data[0]?.id ?? null)
  }, [])

  useEffect(() => {
    void loadPeriods()
    fetch("/api/classrooms")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) =>
        setClassrooms(
          (Array.isArray(data) ? data : []).map((c: { id: number; name: string }) => ({
            id: c.id,
            name: c.name,
          }))
        )
      )
      .catch(() => setClassrooms([]))
  }, [loadPeriods])

  useEffect(() => {
    if (!periodId) {
      setReport(null)
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    const params = new URLSearchParams({ period_id: String(periodId) })
    if (classroomId !== "all") params.set("classroom_id", classroomId)
    fetch(`/api/health/report?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setReport(data))
      .catch(() => toast.error("Gagal memuat laporan"))
      .finally(() => setIsLoading(false))
  }, [periodId, classroomId, refreshKey])

  useEffect(() => {
    setCurrentPage(1)
  }, [search, riskOnly, pageSize, periodId, classroomId])

  const currentPeriod = periods.find((p) => p.id === periodId) ?? null

  const filteredRows = useMemo(() => {
    if (!report) return []
    let rows = report.rows
    if (riskOnly) rows = rows.filter((r) => r.is_risk)
    if (search) {
      const q = search.toLowerCase()
      rows = rows.filter(
        (r) =>
          r.student_name.toLowerCase().includes(q) ||
          (r.nis ?? "").toLowerCase().includes(q)
      )
    }
    return rows
  }, [report, search, riskOnly])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRows.length / (pageSize === "all" ? filteredRows.length || 1 : pageSize))
  )
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const size = pageSize === "all" ? filteredRows.length || 1 : pageSize
  const paginatedRows = filteredRows.slice(
    (safeCurrentPage - 1) * size,
    safeCurrentPage * size
  )
  const paginationFrom = filteredRows.length === 0 ? 0 : (safeCurrentPage - 1) * size + 1
  const paginationTo = Math.min(safeCurrentPage * size, filteredRows.length)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const hasActiveFilter = riskOnly || Boolean(search) || classroomId !== "all"

  function resetFilters() {
    setRiskOnly(false)
    setSearch("")
    setClassroomId("all")
  }

  const percent =
    report && report.total > 0
      ? Math.round((report.measured / report.total) * 100)
      : 0

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              Pendataan BB &amp; Lingkar Perut
            </h1>
            <p className="text-sm text-muted-foreground">
              Pemantauan kesehatan siswa — input oleh sekretaris kelas, rekap
              per periode.
            </p>
          </div>
          <Button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <PlusIcon className="size-4" />
            Buat Periode
          </Button>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Siswa"
            value={report?.total ?? 0}
            description="Siswa pada periode ini"
            icon={UsersIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Terdata"
            value={report?.measured ?? 0}
            description={`${percent}% dari total siswa`}
            icon={CheckCircle2Icon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
          <StatCard
            label="Perlu Perhatian"
            value={report?.risk_count ?? 0}
            description="Kenaikan BB ≥3 kg atau LP ≥5 cm"
            icon={AlertTriangleIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
            active={riskOnly}
            onClick={() => setRiskOnly((v) => !v)}
          />
          <StatCard
            label="Belum Terisi"
            value={(report?.total ?? 0) - (report?.measured ?? 0)}
            description="Menunggu input sekretaris"
            icon={ActivityIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
        </section>

        {report && !report.prev_period_id ? (
          <div className="flex items-start gap-3 rounded-sm border bg-amber-500/5 p-3 ring-1 ring-amber-500/20">
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="text-sm text-muted-foreground">
              Indikator kenaikan belum aktif — belum ada periode sebelumnya
              sebagai pembanding. Buat dan isi periode sebelumnya untuk
              memunculkan status <span className="font-medium text-foreground">Perlu Perhatian</span>.
            </p>
          </div>
        ) : null}

        <Card className="shadow-sm">
          <CardHeader className="p-3 pb-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                <CardTitle className="text-sm">Hasil Pendataan</CardTitle>
                <CardDescription className="text-xs">
                  {currentPeriod
                    ? `${currentPeriod.name} · ${currentPeriod.start_date} s.d. ${currentPeriod.end_date}`
                    : "Pilih periode pendataan."}
                </CardDescription>
              </div>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama/NIS..."
                  className="h-9 w-44 pl-8 text-sm"
                  aria-label="Cari siswa"
                />
              </div>
              <Select
                value={periodId ? String(periodId) : ""}
                onValueChange={(v) => setPeriodId(Number(v))}
              >
                <SelectTrigger className="w-auto min-w-[180px]" aria-label="Pilih periode">
                  <CalendarHeartIcon className="size-4" />
                  <SelectValue placeholder="Periode" />
                </SelectTrigger>
                <SelectContent>
                  {periods.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={classroomId} onValueChange={setClassroomId}>
                <SelectTrigger className="w-auto min-w-[130px]" aria-label="Filter kelas">
                  <UsersIcon className="size-4" />
                  <SelectValue placeholder="Semua kelas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Kelas</SelectItem>
                  {classrooms.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setRefreshKey((k) => k + 1)}
                disabled={isLoading}
                aria-label="Refresh data"
              >
                <RotateCcwIcon className={cn("size-4", isLoading && "animate-spin")} />
              </Button>
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                onClick={resetFilters}
                disabled={!hasActiveFilter}
              >
                <RotateCcwIcon className="size-4" />
                Reset
              </Button>
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                disabled={!report || filteredRows.length === 0}
                onClick={() => report && exportCsv(report, currentPeriod?.name ?? "periode")}
              >
                <FileDownIcon className="size-4" />
                Export CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="relative overflow-x-auto overflow-y-hidden rounded-sm border">
              {isLoading ? (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70 backdrop-blur-sm">
                  <div className="flex items-center gap-2 rounded-sm border bg-card px-4 py-2 text-sm shadow-sm">
                    <Loader2Icon className="size-4 animate-spin text-primary" />
                    Memuat data pendataan...
                  </div>
                </div>
              ) : null}
              <Table className={cn(isLoading && "opacity-50")}>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>Kelas</TableHead>
                    <TableHead>NIS</TableHead>
                    <TableHead>Nama Siswa</TableHead>
                    <TableHead className="text-right">BB (kg)</TableHead>
                    <TableHead className="text-right">LP (cm)</TableHead>
                    <TableHead className="text-right">Δ BB</TableHead>
                    <TableHead className="text-right">Δ LP</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRows.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={8} className="h-48 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                          <div className="rounded-full bg-muted p-4">
                            <ActivityIcon className="size-7" />
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium text-foreground">
                              {hasActiveFilter
                                ? "Tidak ada data yang cocok"
                                : "Belum ada data"}
                            </div>
                            <div className="text-sm">
                              {periodId
                                ? "Minta sekretaris kelas mengisi lewat portal siswa, atau reset filter."
                                : "Buat periode pendataan terlebih dahulu."}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedRows.map((r) => (
                      <TableRow key={r.student_id} className={cn(r.is_risk && "bg-destructive/5 hover:bg-destructive/10")}>
                        <TableCell className="text-muted-foreground">
                          {r.classroom_name ?? "-"}
                        </TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {r.nis ?? "-"}
                        </TableCell>
                        <TableCell className="font-medium">{r.student_name}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {r.weight_kg ?? "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {r.waist_cm ?? "—"}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right tabular-nums",
                            r.weight_gain !== null && r.weight_gain >= 3
                              ? "font-semibold text-destructive"
                              : "text-muted-foreground"
                          )}
                        >
                          {r.weight_gain === null
                            ? "—"
                            : `${r.weight_gain >= 0 ? "+" : ""}${r.weight_gain.toFixed(1)}`}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right tabular-nums",
                            r.waist_gain !== null && r.waist_gain >= 5
                              ? "font-semibold text-destructive"
                              : "text-muted-foreground"
                          )}
                        >
                          {r.waist_gain === null
                            ? "—"
                            : `${r.waist_gain >= 0 ? "+" : ""}${r.waist_gain.toFixed(1)}`}
                        </TableCell>
                        <TableCell>
                          {r.is_risk ? (
                            <Badge variant="destructive" className="gap-1">
                              <AlertTriangleIcon className="size-3" />
                              Perhatian
                            </Badge>
                          ) : r.measured ? (
                            <Badge variant="secondary">OK</Badge>
                          ) : (
                            <Badge variant="outline">Belum</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <p className="text-sm text-muted-foreground">
                Menampilkan{" "}
                <span className="font-medium text-foreground">
                  {paginationFrom}
                </span>
                –
                <span className="font-medium text-foreground">
                  {paginationTo}
                </span>{" "}
                dari{" "}
                <span className="font-medium text-foreground">
                  {filteredRows.length}
                </span>{" "}
                siswa.
              </p>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  Per halaman
                </span>
                <Select
                  value={String(pageSize)}
                  onValueChange={(value) =>
                    setPageSize(
                      value === "all"
                        ? "all"
                        : (Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
                    )
                  }
                >
                  <SelectTrigger
                    className="h-8 w-[90px]"
                    aria-label="Jumlah data per halaman"
                  >
                    <SelectValue
                      placeholder={pageSize === "all" ? "All" : String(pageSize)}
                    />
                  </SelectTrigger>
                  <SelectContent align="end" position="popper">
                    {PAGE_SIZE_OPTIONS.map((option) => (
                      <SelectItem key={option} value={String(option)}>
                        {option === "all" ? "All" : option}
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
                        setCurrentPage((page) => Math.max(1, page - 1))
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
            ) : null}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-sm">Kelola Periode</CardTitle>
            <CardDescription className="text-xs">
              Hapus periode akan menghapus seluruh data pengukuran di
              dalamnya.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-3 pb-3">
            {periods.length === 0 ? (
              <div className="flex min-h-24 items-center justify-center rounded-sm border bg-muted/40 p-3 text-center">
                <p className="text-sm text-muted-foreground">
                  Belum ada periode. Klik{" "}
                  <span className="font-medium text-foreground">
                    Buat Periode
                  </span>{" "}
                  untuk memulai.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto overflow-y-hidden rounded-sm border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead>Nama Periode</TableHead>
                      <TableHead>Mulai</TableHead>
                      <TableHead>Selesai</TableHead>
                      <TableHead className="w-32 text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {periods.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {p.start_date}
                        </TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {p.end_date}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setEditing(p)
                                setFormOpen(true)
                              }}
                            >
                              <PencilIcon className="size-3.5" />
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setDeleteTarget(p)}
                            >
                              <Trash2Icon className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      <PeriodFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initial={editing}
        onSaved={() => void loadPeriods()}
      />

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2Icon />
            </AlertDialogMedia>
            <AlertDialogTitle>Hapus periode ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Periode "{deleteTarget?.name}" beserta seluruh data pengukuran
              siswa di dalamnya akan dihapus permanen. Tindakan ini tidak bisa
              dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={isDeleting}
              onClick={async (e) => {
                e.preventDefault()
                if (!deleteTarget) return
                setIsDeleting(true)
                try {
                  const res = await fetch(`/api/health/periods/${deleteTarget.id}`, {
                    method: "DELETE",
                  })
                  if (!res.ok) throw new Error("Gagal menghapus periode")
                  toast.success("Periode dihapus")
                  setDeleteTarget(null)
                  setPeriodId(null)
                  await loadPeriods()
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Gagal menghapus")
                } finally {
                  setIsDeleting(false)
                }
              }}
            >
              {isDeleting ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Menghapus...
                </>
              ) : (
                "Hapus"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}
