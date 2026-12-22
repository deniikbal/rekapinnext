"use client"

import { useEffect, useMemo, useState } from "react"
import {
  CalendarCheckIcon,
  CalendarOffIcon,
  CheckCircle2Icon,
  ClockIcon,
  FilterIcon,
  Loader2Icon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  TriangleAlertIcon,
  UsersIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

type AttendanceStatus = "Hadir" | "Sakit" | "Izin" | "Alfa" | "Belum Absen"

type AttendanceRow = {
  id: string | null
  student_id: number
  nis: string | null
  name: string
  classroom_id: number | null
  classroom: string | null
  homeroom: string | null
  status: AttendanceStatus
  date: string | null
  attendance_time: string | null
  created_at: string | null
  updated_at: string | null
  late_minutes: number | null
  latitude: string | null
  longitude: string | null
  operator_id: string | null
  operator_name: string | null
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100, "all"] as const

function getTodayDateInJakarta() {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).format(new Date())
}

export default function AbsensiPage() {
  const [rows, setRows] = useState<AttendanceRow[]>([])
  const [query, setQuery] = useState("")
  const [classroom, setClassroom] = useState("Semua Kelas")
  const [status, setStatus] = useState<"Semua Status" | AttendanceStatus>(
    "Semua Status"
  )
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [date, setDate] = useState(getTodayDateInJakarta)
  const [dayStatus, setDayStatus] = useState<{
    active: boolean
    reason: string | null
    source: string | null
  } | null>(null)

  const loadAttendance = async (showToast = false) => {
    const startedAt = Date.now()
    setSyncing(true)
    try {
      const [response, statusResponse] = await Promise.all([
        fetch(`/api/attendance?date=${date}`),
        fetch(`/api/attendance-control/status?date=${date}`).catch(
          () => null
        ),
      ])
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memuat data absensi")
        return
      }

      if (statusResponse?.ok) {
        setDayStatus(await statusResponse.json())
      }

      setRows(data)
      if (showToast) toast.success("Data absensi diperbarui")
    } catch (error) {
      console.error("Error loading attendance:", error)
      toast.error("Terjadi kesalahan saat memuat absensi")
    } finally {
      const elapsed = Date.now() - startedAt
      if (elapsed < 600) {
        await new Promise((resolve) => setTimeout(resolve, 600 - elapsed))
      }
      setLoading(false)
      setSyncing(false)
    }
  }

  useEffect(() => {
    loadAttendance()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  const classrooms = useMemo(
    () => [
      "Semua Kelas",
      ...Array.from(
        new Set(
          rows
            .map((row) => row.classroom)
            .filter((item): item is string => Boolean(item))
        )
      ).sort((a, b) => a.localeCompare(b, "id", { numeric: true })),
    ],
    [rows]
  )

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const matchesQuery = `${row.name} ${row.nis ?? ""}`
        .toLowerCase()
        .includes(query.toLowerCase())
      const matchesClassroom =
        classroom === "Semua Kelas" || row.classroom === classroom
      const matchesStatus = status === "Semua Status" || row.status === status

      return matchesQuery && matchesClassroom && matchesStatus
    })
  }, [classroom, query, rows, status])

  const effectivePageSize =
    pageSize === "all" ? filteredRows.length || 1 : pageSize
  const totalPages = Math.max(
    1,
    Math.ceil(filteredRows.length / effectivePageSize)
  )
  const safeCurrentPage =
    pageSize === "all" ? 1 : Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedRows = filteredRows.slice(
    (safeCurrentPage - 1) * effectivePageSize,
    safeCurrentPage * effectivePageSize
  )
  const paginationFrom =
    filteredRows.length === 0
      ? 0
      : (safeCurrentPage - 1) * effectivePageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * effectivePageSize,
    filteredRows.length
  )
  const hasActiveFilter =
    query.trim() !== "" ||
    classroom !== "Semua Kelas" ||
    status !== "Semua Status" ||
    date !== getTodayDateInJakarta()

  const stats = useMemo(() => {
    const total = rows.length
    const count = (target: AttendanceStatus) =>
      rows.filter((row) => row.status === target).length
    const present = count("Hadir")

    return {
      total,
      present,
      percent: total ? Math.round((present / total) * 100) : 0,
      sick: count("Sakit"),
      permission: count("Izin"),
      absent: count("Alfa"),
      missing: count("Belum Absen"),
    }
  }, [rows])

  const handleStatFilter = (nextStatus: AttendanceStatus) => {
    setStatus((current) =>
      current === nextStatus ? "Semua Status" : nextStatus
    )
    setCurrentPage(1)
  }

  const handlePageSizeChange = (value: string | null) => {
    if (!value) return
    setPageSize(
      value === "all"
        ? "all"
        : (Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    )
    setCurrentPage(1)
  }

  const resetFilters = () => {
    setQuery("")
    setClassroom("Semua Kelas")
    setStatus("Semua Status")
    setDate(getTodayDateInJakarta())
    setCurrentPage(1)
  }

  const missingClassrooms = useMemo(() => {
    const grouped = new Map<
      string,
      { classroom: string; missing: number; total: number }
    >()

    for (const row of rows) {
      const key = row.classroom || "Belum ada kelas"
      const current = grouped.get(key) || {
        classroom: key,
        missing: 0,
        total: 0,
      }

      current.total += 1
      if (row.status === "Belum Absen") current.missing += 1
      grouped.set(key, current)
    }

    return Array.from(grouped.values())
      .filter((item) => item.missing > 0)
      .sort((a, b) =>
        a.classroom.localeCompare(b.classroom, "id", { numeric: true })
      )
  }, [rows])

  if (loading) {
    return (
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 md:px-6 lg:px-8">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
        <Skeleton className="h-[520px] rounded-2xl" />
      </main>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 md:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="a-lbl">Presensi</p>
          <h1 className="mt-1 text-[22px] font-bold tracking-tight text-foreground md:text-2xl">
            Rekap Absensi
          </h1>
          <p className="mt-1 text-[13px] font-medium text-muted-foreground">
            Rekap harian siswa ·{" "}
            <span className="a-mono font-semibold text-foreground">{date}</span>
          </p>
        </div>
        {syncing ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-semibold text-muted-foreground">
            <Loader2Icon className="size-3.5 animate-spin" />
            Memuat data...
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-semibold text-muted-foreground">
            <CheckCircle2Icon className="size-3.5 text-attendance-present" />
            Sinkron database
          </span>
        )}
      </header>

      {dayStatus && !dayStatus.active ? (
        <Alert>
          <CalendarOffIcon className="size-4" />
          <AlertTitle>Form absensi tidak tersedia</AlertTitle>
          <AlertDescription>
            {dayStatus.reason} — data di halaman ini tetap tampil sebagai
            arsip.
          </AlertDescription>
        </Alert>
      ) : null}

      <section className="grid grid-cols-2 gap-2.5 md:gap-3 lg:grid-cols-4">
        <StatCard
          label="Total Siswa"
          value={stats.total}
          description="Pada rekap tanggal ini"
          icon={UsersIcon}
          ico=""
        />
        <StatCard
          label="Hadir"
          value={stats.present}
          description={`${stats.percent}% dari total siswa`}
          icon={CheckCircle2Icon}
          ico="a-ico-teal"
          valueColor="text-attendance-present"
        />
        <StatCard
          label="Alfa"
          value={stats.absent}
          description="Siswa tanpa keterangan"
          icon={TriangleAlertIcon}
          ico="a-ico-amber"
          valueColor="text-destructive"
        />
        <StatCard
          label="Belum Absen"
          value={stats.missing}
          description="Perlu ditindaklanjuti"
          icon={ClockIcon}
          ico="a-ico-pink"
          valueColor="text-muted-foreground"
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="a-card px-5 pt-[18px] pb-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="a-lbl">Statistik Rekap</p>
            <p className="a-lbl a-lbl-muted">Tap statistik untuk memfilter</p>
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="a-bar-key">Persentase hadir</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="a-num text-[40px] text-foreground">
                  {stats.percent}
                  <span className="text-[22px] text-muted-foreground">%</span>
                </span>
                <span className="a-mono rounded-md border border-border px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  {stats.present}/{stats.total} siswa
                </span>
              </div>
            </div>
          </div>
          <Progress value={stats.percent} className="mt-4" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            <StatPill
              label="Hadir"
              value={stats.present}
              tone="present"
              statusValue="Hadir"
              active={status === "Hadir"}
              onSelect={handleStatFilter}
            />
            <StatPill
              label="Sakit"
              value={stats.sick}
              tone="sick"
              statusValue="Sakit"
              active={status === "Sakit"}
              onSelect={handleStatFilter}
            />
            <StatPill
              label="Izin"
              value={stats.permission}
              tone="permission"
              statusValue="Izin"
              active={status === "Izin"}
              onSelect={handleStatFilter}
            />
            <StatPill
              label="Alfa"
              value={stats.absent}
              tone="alpha"
              statusValue="Alfa"
              active={status === "Alfa"}
              onSelect={handleStatFilter}
            />
            <StatPill
              label="Belum"
              value={stats.missing}
              statusValue="Belum Absen"
              active={status === "Belum Absen"}
              onSelect={handleStatFilter}
            />
          </div>
        </section>

        <section className="a-card px-5 pt-[18px] pb-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="a-lbl">Kelas Belum Absen</p>
              <p className="mt-1 text-[11.5px] font-medium text-muted-foreground">
                Kelas yang masih punya siswa belum absen.
              </p>
            </div>
            <span
              className={cn(
                "a-mono shrink-0 rounded-md border px-1.5 py-1 text-[10px] font-semibold",
                missingClassrooms.length
                  ? "border-destructive/30 text-destructive"
                  : "border-border text-muted-foreground"
              )}
            >
              {missingClassrooms.length} kelas
            </span>
          </div>
          {missingClassrooms.length === 0 ? (
            <div className="mt-3 mb-2 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-8 text-center">
              <span className="a-ico a-ico-teal size-11 rounded-xl">
                <CheckCircle2Icon className="size-5" />
              </span>
              <div>
                <p className="text-[13px] font-bold text-foreground">
                  Semua kelas sudah absen
                </p>
                <p className="mt-1 text-[11.5px] font-medium text-muted-foreground">
                  Tidak ada siswa berstatus belum absen pada tanggal ini.
                </p>
              </div>
            </div>
          ) : (
            <ul className="mt-1">
              {missingClassrooms.map((item) => (
                <li
                  key={item.classroom}
                  className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-b-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-foreground">
                      {item.classroom}
                    </p>
                    <p className="mt-0.5 text-[11.5px] font-medium text-muted-foreground">
                      <span className="a-mono">
                        {item.total - item.missing}
                      </span>
                      /{item.total} siswa sudah absen
                    </p>
                  </div>
                  <span className="a-status shrink-0 text-destructive">
                    <i />
                    <span className="a-mono">{item.missing}</span> belum
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </section>

      <section className="a-card mt-1">
        <div className="border-b border-border px-5 pt-[18px] pb-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="a-lbl">Daftar Absensi Siswa</p>
            <p className="a-mono text-[11px] font-semibold text-muted-foreground">
              {filteredRows.length} hasil
            </p>
          </div>
          <div className="mt-3.5 grid gap-2.5 md:grid-cols-[1fr_150px_150px_150px_auto_auto_auto]">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setCurrentPage(1)
                }}
                placeholder="Cari nama siswa atau NIS..."
                className="pl-9"
              />
            </div>
            <div className="relative">
              <Input
                id="attendance-date-filter"
                type="date"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value)
                  setCurrentPage(1)
                }}
                aria-label="Filter tanggal rekap"
              />
            </div>
            <Select
              value={classroom}
              onValueChange={(value) => {
                setClassroom(value)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Pilih kelas" />
              </SelectTrigger>
              <SelectContent>
                {classrooms.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value as "Semua Status" | AttendanceStatus)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger>
                <FilterIcon className="size-4" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Semua Status">Semua Status</SelectItem>
                {(
                  [
                    "Hadir",
                    "Sakit",
                    "Izin",
                    "Alfa",
                    "Belum Absen",
                  ] as AttendanceStatus[]
                ).map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              type="button"
              data-active={date === getTodayDateInJakarta()}
              onClick={() => {
                setDate(getTodayDateInJakarta())
                setCurrentPage(1)
              }}
              className="a-chip h-10 self-center"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => loadAttendance(true)}
              disabled={syncing}
              aria-label="Refresh data"
              className="flex size-10 shrink-0 items-center justify-center self-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
            >
              <RefreshCwIcon
                className={cn("size-4", syncing && "animate-spin")}
              />
            </button>
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilter}
              className="flex h-10 shrink-0 items-center gap-1.5 self-center rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
            >
              <RotateCcwIcon className="size-3.5" />
              Reset
            </button>
          </div>
        </div>
        {/* Tabel */}
        {syncing ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70">
            <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-[13px] font-medium shadow-[var(--shadow-card)]">
              <Loader2Icon className="size-4 animate-spin text-c-navy" />
              Memuat rekap tanggal terpilih...
            </div>
          </div>
        ) : null}
        <div className="overflow-x-auto">
          <Table className="w-full min-w-[560px]">
            <TableHeader>
              <TableRow className="border-b border-border bg-secondary/50 hover:bg-secondary/50">
                <TableHead className="text-ink-3 h-10 rounded-tl-lg text-[10.5px] font-bold tracking-[0.08em] uppercase">
                  Nama Siswa
                </TableHead>
                <TableHead className="text-ink-3 h-10 text-[10.5px] font-bold tracking-[0.08em] uppercase">
                  Kelas
                </TableHead>
                <TableHead className="text-ink-3 h-10 text-[10.5px] font-bold tracking-[0.08em] uppercase">
                  Status
                </TableHead>
                <TableHead className="text-ink-3 h-10 rounded-tr-lg text-[10.5px] font-bold tracking-[0.08em] uppercase">
                  Jam Absen
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedRows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="h-48 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                      <span className="a-ico size-12 rounded-xl">
                        <CalendarCheckIcon className="size-5" />
                      </span>
                      <div className="space-y-1">
                        <div className="font-medium text-foreground">
                          {hasActiveFilter
                            ? "Tidak ada hasil yang cocok"
                            : "Belum ada data absensi"}
                        </div>
                        <p className="text-sm">
                          {hasActiveFilter
                            ? "Coba ubah kata kunci atau atur ulang filter."
                            : "Data absensi akan tampil setelah dimuat."}
                        </p>
                      </div>
                      {hasActiveFilter ? (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="a-chip h-9"
                        >
                          Reset filter
                        </button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedRows.map((row) => (
                  <TableRow
                    key={row.student_id}
                    className="border-b border-border/70 transition-colors last:border-b-0 hover:bg-muted/30"
                  >
                    <TableCell className="py-3">
                      <div className="text-[13px] font-semibold text-foreground">
                        {row.name}
                      </div>
                      <div className="a-mono mt-0.5 text-[11px] font-medium text-muted-foreground">
                        NIS {row.nis || "-"}
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      <div className="text-[13px] font-medium text-foreground">
                        {row.classroom || "Belum ada kelas"}
                      </div>
                      <div className="mt-0.5 text-[11.5px] font-medium text-muted-foreground">
                        {row.homeroom || "-"}
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell
                      colSpan={1}
                      className="a-mono py-3 text-[12.5px] font-medium text-muted-foreground"
                    >
                      {row.status === "Belum Absen"
                        ? "—"
                        : row.attendance_time || "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-5 py-4 md:flex-row">
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            <p className="a-mono text-[11.5px] font-medium text-muted-foreground">
              {paginationFrom}–{paginationTo} dari {filteredRows.length} entri
            </p>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Per halaman</span>
              <Select
                value={String(pageSize)}
                onValueChange={handlePageSizeChange}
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
        </div>
      </section>
    </main>
  )
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  ico,
  valueColor = "text-foreground",
}: {
  label: string
  value: number
  description: string
  icon: React.ComponentType<{ className?: string }>
  ico?: string
  valueColor?: string
}) {
  return (
    <div className="a-card px-4 pt-[15px] pb-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="a-bar-key">{label}</p>
          <p
            className={cn(
              "a-num mt-1.5 text-[26px]",
              value > 0 ? valueColor : "text-muted-foreground"
            )}
          >
            {value.toLocaleString("id-ID")}
          </p>
        </div>
        <span className={cn(ico || "a-ico", "shrink-0")}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-1.5 text-[11px] leading-4 font-medium text-muted-foreground">
        {description}
      </p>
    </div>
  )
}

function statusColorToken(status: AttendanceStatus) {
  if (status === "Hadir") return "--attendance-present"
  if (status === "Sakit") return "--attendance-sick"
  if (status === "Izin") return "--attendance-permission"
  if (status === "Alfa") return "--destructive"
  return undefined
}

function StatusBadge({ status }: { status: AttendanceStatus }) {
  const token = statusColorToken(status)
  return (
    <span
      className="a-status"
      style={token ? { color: `var(${token})` } : undefined}
    >
      <i />
      {status}
    </span>
  )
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

function StatPill({
  label,
  value,
  tone,
  statusValue,
  active,
  onSelect,
}: {
  label: string
  value: number
  tone?: "present" | "sick" | "permission" | "alpha"
  statusValue: AttendanceStatus
  active: boolean
  onSelect: (status: AttendanceStatus) => void
}) {
  const borderColor =
    tone === "present"
      ? "var(--attendance-present)"
      : tone === "sick"
        ? "var(--attendance-sick)"
        : tone === "permission"
          ? "var(--attendance-permission)"
          : tone === "alpha"
            ? "var(--destructive)"
            : undefined

  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "flex flex-col items-center gap-1 rounded-xl border bg-card px-2 pt-3 pb-2.5 text-center transition-colors active:scale-[0.98]",
        active ? "border-c-navy/50 bg-secondary/60" : "border-border"
      )}
      style={!active && borderColor ? { borderColor } : undefined}
      onClick={() => onSelect(statusValue)}
    >
      <span className="a-bar-key">{label}</span>
      <span
        className={cn(
          "a-mono text-[22px] leading-none font-bold tracking-tight",
          value === 0
            ? "text-muted-foreground"
            : tone === "present"
              ? "text-attendance-present"
              : tone === "sick"
                ? "text-attendance-sick"
                : tone === "permission"
                  ? "text-attendance-permission"
                  : tone === "alpha"
                    ? "text-destructive"
                    : "text-foreground"
        )}
      >
        {value}
      </span>
    </button>
  )
}
