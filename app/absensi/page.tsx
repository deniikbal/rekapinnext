"use client"

import { CSSProperties, useEffect, useMemo, useState } from "react"
import {
  CalendarCheckIcon,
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

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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

  const loadAttendance = async (showToast = false) => {
    const startedAt = Date.now()
    setSyncing(true)
    try {
      const response = await fetch(`/api/attendance?date=${date}`)
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memuat data absensi")
        return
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
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <Skeleton className="h-28 w-full" />
        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
        <Skeleton className="h-[520px]" />
      </main>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Rekap Absensi
        </h1>
        <p className="text-sm text-muted-foreground">
          Lihat rekap absensi harian siswa pada tanggal {date}.
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Siswa"
          value={stats.total}
          description="Siswa pada rekap tanggal ini"
          icon={UsersIcon}
          accent="from-primary/10 to-primary/0 text-primary"
          ringClass="ring-primary/20"
        />
        <StatCard
          label="Hadir"
          value={stats.present}
          description={`${stats.percent}% dari total siswa`}
          icon={CheckCircle2Icon}
          accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
          ringClass="ring-indigo-500/20"
        />
        <StatCard
          label="Alfa"
          value={stats.absent}
          description="Siswa tanpa keterangan"
          icon={TriangleAlertIcon}
          accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
          ringClass="ring-amber-500/20"
        />
        <StatCard
          label="Belum Absen"
          value={stats.missing}
          description="Perlu ditindaklanjuti"
          icon={ClockIcon}
          accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
          ringClass="ring-teal-500/20"
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>Statistik Rekap</CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-2">
              Klik statistik untuk memfilter data tanggal {date}.
              {syncing ? (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Loader2Icon className="size-3.5 animate-spin" />
                  Memuat data...
                </span>
              ) : null}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  Persentase hadir
                </p>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-semibold tracking-tight">
                    {stats.percent}%
                  </span>
                  <Badge variant="outline">
                    {stats.present}/{stats.total} siswa
                  </Badge>
                </div>
              </div>
              <Badge variant="secondary" className="w-fit">
                <ClockIcon className="size-3.5" />
                Sinkron database
              </Badge>
            </div>
            <Progress value={stats.percent} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>Kelas Belum Absen</CardTitle>
                <CardDescription>
                  Daftar kelas yang masih memiliki siswa belum absen.
                </CardDescription>
              </div>
              <Badge
                variant={missingClassrooms.length ? "destructive" : "secondary"}
              >
                {missingClassrooms.length} kelas
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {missingClassrooms.length === 0 ? (
              <div className="flex min-h-40 items-center justify-center rounded-lg border bg-muted/40 p-4 text-center">
                <div className="space-y-2">
                  <CheckCircle2Icon className="mx-auto size-8 text-primary" />
                  <p className="font-medium">Semua kelas sudah absen</p>
                  <p className="text-sm text-muted-foreground">
                    Tidak ada siswa berstatus belum absen pada tanggal ini.
                  </p>
                </div>
              </div>
            ) : (
              <div className="max-h-64 space-y-2 overflow-auto pr-1">
                {missingClassrooms.map((item) => (
                  <div
                    key={item.classroom}
                    className="flex items-center justify-between gap-3 rounded-lg border bg-card p-3"
                  >
                    <div>
                      <p className="font-medium">{item.classroom}</p>
                      <p className="text-sm text-muted-foreground">
                        {item.total - item.missing}/{item.total} siswa sudah
                        absen
                      </p>
                    </div>
                    <Badge variant="destructive">{item.missing} belum</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <CardTitle>Daftar Absensi Siswa</CardTitle>
                <Badge variant="secondary" className="font-normal">
                  {filteredRows.length} hasil
                </Badge>
              </div>
              <CardDescription>
                Filter data berdasarkan nama, NIS, kelas, tanggal, atau status
                kehadiran.
              </CardDescription>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_160px_160px_160px_auto_auto_auto]">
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
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDate(getTodayDateInJakarta())
                setCurrentPage(1)
              }}
            >
              Hari Ini
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => loadAttendance(true)}
              disabled={syncing}
              aria-label="Refresh data"
            >
              <RefreshCwIcon
                className={cn("size-4", syncing && "animate-spin")}
              />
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
          </div>
        </CardHeader>
        <CardContent>
          <div className="relative overflow-hidden rounded-lg border">
            {syncing ? (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70 backdrop-blur-sm">
                <div className="flex items-center gap-2 rounded-lg border bg-card px-4 py-2 text-sm shadow-sm">
                  <Loader2Icon className="size-4 animate-spin text-primary" />
                  Memuat rekap tanggal terpilih...
                </div>
              </div>
            ) : null}
            <Table className={cn(syncing && "opacity-50")}>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Nama Siswa</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Jam Absen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRows.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={4} className="h-48 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                        <div className="rounded-full bg-muted p-4">
                          <CalendarCheckIcon className="size-7" />
                        </div>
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
                  paginatedRows.map((row) => (
                    <TableRow
                      key={row.student_id}
                      className="transition-colors hover:bg-muted/40"
                    >
                      <TableCell>
                        <div className="font-medium">{row.name}</div>
                        <div className="text-sm text-muted-foreground">
                          NIS {row.nis || "-"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>{row.classroom || "Belum ada kelas"}</div>
                        <div className="text-sm text-muted-foreground">
                          {row.homeroom || "-"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={row.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {row.status === "Belum Absen"
                          ? "-"
                          : row.attendance_time || "-"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col items-center justify-between gap-3 md:flex-row">
          <div className="flex flex-col items-center gap-3 sm:flex-row">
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
              entri.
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
        </CardFooter>
      </Card>
    </main>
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

function statusColorToken(status: AttendanceStatus) {
  if (status === "Hadir") return "--attendance-present"
  if (status === "Sakit") return "--attendance-sick"
  if (status === "Izin") return "--attendance-permission"
  if (status === "Alfa") return "--destructive"
  return undefined
}

function statusStyle(status: AttendanceStatus): CSSProperties | undefined {
  const token = statusColorToken(status)
  if (!token) return undefined

  return {
    borderColor: `var(${token})`,
    backgroundColor: `color-mix(in oklch, var(${token}) 14%, transparent)`,
    color: `var(${token})`,
  }
}

function StatusBadge({ status }: { status: AttendanceStatus }) {
  return (
    <Badge variant="outline" style={statusStyle(status)}>
      {status}
    </Badge>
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
    <Button
      type="button"
      variant="outline"
      aria-pressed={active}
      className={cn(
        "h-auto flex-col gap-1 rounded-lg border-2 bg-card p-3 text-center hover:bg-muted/60",
        active && "bg-muted ring-2 ring-ring/30"
      )}
      style={borderColor ? { borderColor } : undefined}
      onClick={() => onSelect(statusValue)}
    >
      <span className="text-sm font-normal text-muted-foreground">{label}</span>
      <span
        className={cn(
          "text-2xl font-semibold tracking-tight text-foreground",
          tone === "alpha" && "text-destructive"
        )}
      >
        {value}
      </span>
    </Button>
  )
}
