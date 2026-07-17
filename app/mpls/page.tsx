"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  AlertCircleIcon,
  CalendarIcon,
  DownloadIcon,
  Loader2Icon,
  SchoolIcon,
  SearchIcon,
  UsersIcon,
} from "lucide-react"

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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"

type AttendanceStatus = "hadir" | "sakit" | "izin" | "alfa" | "belum_absen"

type StudentAttendance = {
  id: number
  name: string
  nis: string | null
  classroom_name?: string
  attendance: Record<string, AttendanceStatus>
  hadir: number
  sakit: number
  izin: number
  alfa: number
  tanpa_keterangan: number
}

type ClassroomData = {
  id: number
  name: string
  total_students: number
  students: StudentAttendance[]
}

type ApiResponse = {
  dates: string[]
  classrooms: ClassroomData[]
}

const MPLS_DATES = [
  "2026-07-15",
  "2026-07-16",
  "2026-07-17",
  "2026-07-20",
  "2026-07-21",
]

const STATUS_CONFIG: Record<
  AttendanceStatus,
  { label: string; short: string; className: string }
> = {
  hadir: {
    label: "Hadir",
    short: "H",
    className:
      "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 data-[active=true]:ring-2 data-[active=true]:ring-emerald-500/50",
  },
  sakit: {
    label: "Sakit",
    short: "S",
    className:
      "bg-amber-500/10 text-amber-700 dark:text-amber-300 data-[active=true]:ring-2 data-[active=true]:ring-amber-500/50",
  },
  izin: {
    label: "Izin",
    short: "I",
    className:
      "bg-blue-500/10 text-blue-700 dark:text-blue-300 data-[active=true]:ring-2 data-[active=true]:ring-blue-500/50",
  },
  alfa: {
    label: "Alfa",
    short: "A",
    className:
      "bg-red-500/10 text-red-700 dark:text-red-300 data-[active=true]:ring-2 data-[active=true]:ring-red-500/50",
  },
  belum_absen: {
    label: "Belum",
    short: "?",
    className:
      "bg-gray-500/10 text-gray-700 dark:text-gray-300 data-[active=true]:ring-2 data-[active=true]:ring-gray-500/50",
  },
}

const STATUSES: AttendanceStatus[] = [
  "hadir",
  "sakit",
  "izin",
  "alfa",
  "belum_absen",
]

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

function formatDate(dateStr: string) {
  const date = new Date(`${dateStr}T00:00:00+07:00`)
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date)
}

function formatDateFull(dateStr: string) {
  const date = new Date(`${dateStr}T00:00:00+07:00`)
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date)
}

export default function OsisPage() {
  const [data, setData] = useState<ApiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [selectedClassroom, setSelectedClassroom] = useState("ALL")
  const [searchQuery, setSearchQuery] = useState("")
  const [filterDate, setFilterDate] = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState<AttendanceStatus | null>(
    null
  )
  const [exporting, setExporting] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set())
  const tableRef = useRef<HTMLDivElement>(null)

  async function saveAttendance(
    studentId: number,
    date: string,
    status: AttendanceStatus
  ) {
    const key = `${studentId}-${date}`
    setSavingIds((prev) => new Set(prev).add(key))

    setData((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        classrooms: prev.classrooms.map((c) => ({
          ...c,
          students: c.students.map((s) => {
            if (s.id !== studentId) return s
            const oldStatus = s.attendance[date] || "belum_absen"
            const counts = {
              hadir: s.hadir,
              sakit: s.sakit,
              izin: s.izin,
              alfa: s.alfa,
            }
            if (
              oldStatus !== "belum_absen" &&
              counts[oldStatus as keyof typeof counts] !== undefined
            ) {
              counts[oldStatus as keyof typeof counts]--
            }
            if (counts[status as keyof typeof counts] !== undefined) {
              counts[status as keyof typeof counts]++
            }
            return {
              ...s,
              attendance: { ...s.attendance, [date]: status },
              hadir: counts.hadir,
              sakit: counts.sakit,
              izin: counts.izin,
              alfa: counts.alfa,
              tanpa_keterangan:
                MPLS_DATES.length -
                (counts.hadir + counts.sakit + counts.izin + counts.alfa),
            }
          }),
        })),
      }
    })

    try {
      const res = await fetch("/api/mpls/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student_id: studentId, date, status }),
      })
      if (!res.ok) {
        console.error("Gagal menyimpan absensi")
      }
    } catch {
      console.error("Gagal terhubung ke server")
    } finally {
      setSavingIds((prev) => {
        const next = new Set(prev)
        next.delete(key)
        return next
      })
    }
  }

  useEffect(() => {
    async function loadData() {
      try {
        const response = await fetch("/api/mpls/attendance")
        if (!response.ok) {
          setError("Gagal memuat data absensi")
          return
        }
        const result: ApiResponse = await response.json()
        setData(result)
      } catch {
        setError("Gagal terhubung ke server")
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const classrooms = useMemo(
    () =>
      data?.classrooms
        ?.filter(
          (c) =>
            selectedClassroom === "ALL" || String(c.id) === selectedClassroom
        )
        .map((classroom) => {
          const dailySummary: Record<
            string,
            Record<AttendanceStatus, number>
          > = {}

          for (const date of MPLS_DATES) {
            const counts: Record<AttendanceStatus, number> = {
              hadir: 0,
              sakit: 0,
              izin: 0,
              alfa: 0,
              belum_absen: 0,
            }
            for (const student of classroom.students) {
              const status = student.attendance[date] || "belum_absen"
              counts[status]++
            }
            dailySummary[date] = counts
          }

          return { ...classroom, dailySummary }
        }) ?? [],
    [data, selectedClassroom]
  )

  const allClassrooms = data?.classrooms ?? []

  const filteredStudents = useMemo(() => {
    if (classrooms.length === 0) return []

    const keyword = searchQuery.toLowerCase().trim()
    const allStudents = classrooms.flatMap((c) =>
      c.students.map((s) => ({ ...s, classroomName: c.name }))
    )

    return allStudents.filter((student) => {
      if (filterDate && filterStatus) {
        const status = student.attendance[filterDate] || "belum_absen"
        if (status !== filterStatus) return false
      }

      if (!keyword) return true

      return (
        student.name.toLowerCase().includes(keyword) ||
        (student.nis || "").toLowerCase().includes(keyword)
      )
    })
  }, [classrooms, searchQuery, filterDate, filterStatus])

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedStudents = filteredStudents.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )
  const paginationFrom =
    filteredStudents.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * pageSize,
    filteredStudents.length
  )

  function handleFilterClick(date: string, status: AttendanceStatus) {
    if (filterDate === date && filterStatus === status) {
      setFilterDate(null)
      setFilterStatus(null)
    } else {
      setFilterDate(date)
      setFilterStatus(status)
    }
    setCurrentPage(1)
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  function clearFilter() {
    setFilterDate(null)
    setFilterStatus(null)
    setCurrentPage(1)
  }

  function handleSearchChange(value: string) {
    setSearchQuery(value)
    setCurrentPage(1)
  }

  function handlePageSizeChange(value: string | null) {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setCurrentPage(1)
  }

  async function handleExport() {
    if (!data?.classrooms.length) return
    setExporting(true)
    try {
      const { default: ExcelJS } = await import("exceljs")
      const { saveAs } = await import("file-saver")

      const workbook = new ExcelJS.Workbook()

      const STATUS_FILL: Record<string, string> = {
        hadir: "FFC6EFCE",
        sakit: "FFFFEB9C",
        izin: "FFBDD7EE",
        alfa: "FFF4CCCC",
      }

      const thinBorder = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      }

      for (const classroom of data.classrooms) {
        const sheet = workbook.addWorksheet(classroom.name.slice(0, 31))

        const headerRow = ["Nama", ...MPLS_DATES.map((d) => formatDate(d))]
        const header = sheet.addRow(headerRow)
        header.font = { bold: true }
        header.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFE2E8F0" },
        }
        header.eachCell((cell) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ;(cell as any).border = thinBorder
        })

        for (const student of classroom.students) {
          const row = sheet.addRow([student.name])
          for (const date of MPLS_DATES) {
            const status = student.attendance[date] || "belum_absen"
            const label = STATUS_CONFIG[status]?.label ?? status
            const cell = row.getCell(row.cellCount + 1)
            cell.value = label
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ;(cell as any).border = thinBorder
            if (STATUS_FILL[status]) {
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: STATUS_FILL[status] },
              }
            }
          }
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ;(row.getCell(1) as any).border = thinBorder
        }

        sheet.columns = [
          { key: "nama", width: 28 },
          ...MPLS_DATES.map((_, i) => ({ key: `d${i}`, width: 14 })),
        ]
      }

      const buffer = await workbook.xlsx.writeBuffer()
      saveAs(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        `rekap-mpls-${new Date().toISOString().slice(0, 10)}.xlsx`
      )
    } catch {
      // ponytail: silent fail, toast would need sonner import
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-4 md:px-6 lg:px-8">
          <SchoolIcon className="size-6 text-primary" />
          <div>
            <h1 className="text-lg font-semibold tracking-tight">
              Rekap Absensi MPLS
            </h1>
            <p className="text-xs text-muted-foreground">
              OSIS SMAN 1 Bantarujeg
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        {loading ? (
          <Card>
            <CardContent className="flex h-32 items-center justify-center gap-2 text-muted-foreground">
              <Loader2Icon className="size-4 animate-spin" />
              Memuat data...
            </CardContent>
          </Card>
        ) : error ? (
          <Card>
            <CardContent className="flex h-32 items-center justify-center gap-2 text-destructive">
              <AlertCircleIcon className="size-4" />
              {error}
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader className="border-b pb-3">
                <div className="flex flex-col gap-1">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CalendarIcon className="size-4" />
                    Periode MPLS 2026
                  </CardTitle>
                  <CardDescription>
                    {MPLS_DATES.map((d) => formatDate(d)).join(" \u2022 ")}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      !filterDate
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    )}
                    onClick={() => {
                      setFilterDate(null)
                      setFilterStatus(null)
                      setCurrentPage(1)
                    }}
                  >
                    Semua
                  </button>
                  {MPLS_DATES.map((date) => {
                    const isActive = filterDate === date
                    return (
                      <button
                        key={date}
                        type="button"
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground hover:bg-muted/80"
                        )}
                        onClick={() => {
                          setFilterDate(isActive ? null : date)
                          setFilterStatus(null)
                          setCurrentPage(1)
                        }}
                      >
                        {formatDate(date)}
                      </button>
                    )
                  })}
                </div>

                {filterDate ? (
                  <div className="flex flex-wrap gap-1.5">
                    {STATUSES.map((status) => {
                      const totalForStatus = classrooms.reduce(
                        (sum, c) =>
                          sum + (c.dailySummary[filterDate]?.[status] ?? 0),
                        0
                      )
                      const isActive = filterStatus === status
                      const cfg = STATUS_CONFIG[status]
                      return (
                        <button
                          key={status}
                          type="button"
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
                            cfg.className,
                            isActive && "ring-2 ring-offset-1"
                          )}
                          onClick={() => {
                            setFilterStatus(isActive ? null : status)
                            setCurrentPage(1)
                          }}
                        >
                          {cfg.short}: {totalForStatus}
                        </button>
                      )
                    })}
                  </div>
                ) : null}

                {filterDate || searchQuery ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>Filter aktif:</span>
                    {filterDate && filterStatus ? (
                      <Badge variant="secondary" className="gap-1 font-normal">
                        {formatDate(filterDate)} —{" "}
                        {STATUS_CONFIG[filterStatus].label}
                        <button
                          type="button"
                          className="ml-1 hover:text-foreground"
                          onClick={clearFilter}
                        >
                          &times;
                        </button>
                      </Badge>
                    ) : null}
                    {searchQuery ? (
                      <Badge variant="secondary" className="gap-1 font-normal">
                        Cari: &ldquo;{searchQuery}&rdquo;
                        <button
                          type="button"
                          className="ml-1 hover:text-foreground"
                          onClick={() => {
                            setSearchQuery("")
                            setCurrentPage(1)
                          }}
                        >
                          &times;
                        </button>
                      </Badge>
                    ) : null}
                    {filterDate || searchQuery ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-auto px-2 py-0.5 text-xs"
                        onClick={() => {
                          clearFilter()
                          setSearchQuery("")
                        }}
                      >
                        Reset semua
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card ref={tableRef}>
              <CardHeader className="border-b">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative w-full sm:w-72">
                    <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Cari nama atau NIS..."
                      value={searchQuery}
                      onChange={(event) =>
                        handleSearchChange(event.target.value)
                      }
                      className="pl-8"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      disabled={exporting || !data?.classrooms.length}
                      onClick={handleExport}
                    >
                      {exporting ? (
                        <Loader2Icon className="size-4 animate-spin" />
                      ) : (
                        <DownloadIcon className="size-4" />
                      )}
                      {exporting ? "Mengexport..." : "Export Excel"}
                    </Button>
                    <UsersIcon className="size-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      {filteredStudents.length} siswa
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0 sm:p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableHead className="w-10 text-center">#</TableHead>
                        <TableHead>Nama</TableHead>
                        <TableHead className="w-24">Kelas</TableHead>
                        {MPLS_DATES.map((date) => (
                          <TableHead
                            key={date}
                            className={cn(
                              "min-w-14 text-center text-xs",
                              filterDate === date &&
                                "bg-primary/10 text-primary"
                            )}
                          >
                            {formatDate(date)}
                          </TableHead>
                        ))}
                        <TableHead className="w-14 text-center text-xs">
                          H
                        </TableHead>
                        <TableHead className="w-14 text-center text-xs">
                          S
                        </TableHead>
                        <TableHead className="w-14 text-center text-xs">
                          I
                        </TableHead>
                        <TableHead className="w-14 text-center text-xs">
                          A
                        </TableHead>
                        <TableHead className="w-14 text-center text-xs">
                          ?
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedStudents.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={10 + MPLS_DATES.length}
                            className="h-24 text-center text-muted-foreground"
                          >
                            {searchQuery || filterDate
                              ? "Tidak ada siswa yang cocok dengan filter"
                              : "Tidak ada data siswa"}
                          </TableCell>
                        </TableRow>
                      ) : (
                        paginatedStudents.map((student, index) => (
                          <TableRow
                            key={student.id}
                            className="transition-colors hover:bg-muted/40"
                          >
                            <TableCell className="text-center text-xs text-muted-foreground tabular-nums">
                              {(safeCurrentPage - 1) * pageSize + index + 1}
                            </TableCell>
                            <TableCell className="font-medium">
                              {student.name}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {student.classroomName || "-"}
                            </TableCell>
                            {MPLS_DATES.map((date) => {
                              const status =
                                student.attendance[date] || "belum_absen"
                              return (
                                <TableCell key={date} className="text-center">
                                  <ClickableStatusBadge
                                    status={status}
                                    studentId={student.id}
                                    date={date}
                                    saving={savingIds.has(
                                      `${student.id}-${date}`
                                    )}
                                    onSave={saveAttendance}
                                  />
                                </TableCell>
                              )
                            })}
                            <TableCell className="text-center tabular-nums">
                              {student.hadir}
                            </TableCell>
                            <TableCell className="text-center tabular-nums">
                              {student.sakit}
                            </TableCell>
                            <TableCell className="text-center tabular-nums">
                              {student.izin}
                            </TableCell>
                            <TableCell className="text-center text-red-600 tabular-nums dark:text-red-400">
                              {student.alfa}
                            </TableCell>
                            <TableCell className="text-center text-muted-foreground tabular-nums">
                              {student.tanpa_keterangan}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
              <CardFooter className="flex-col gap-3 md:flex-row md:justify-between">
                <div className="flex flex-col items-center gap-3 sm:flex-row">
                  <p className="text-sm text-muted-foreground">
                    Menampilkan{" "}
                    <span className="font-medium text-foreground">
                      {paginationFrom}
                    </span>
                    &ndash;
                    <span className="font-medium text-foreground">
                      {paginationTo}
                    </span>{" "}
                    dari{" "}
                    <span className="font-medium text-foreground">
                      {filteredStudents.length}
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
                            setCurrentPage((page) =>
                              Math.min(totalPages, page + 1)
                            )
                          }}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                ) : null}
              </CardFooter>
            </Card>
          </>
        )}
      </main>
    </div>
  )
}

const PICK_STATUSES: AttendanceStatus[] = ["hadir", "sakit", "izin", "alfa"]

function ClickableStatusBadge({
  status,
  studentId,
  date,
  saving,
  onSave,
}: {
  status: AttendanceStatus
  studentId: number
  date: string
  saving: boolean
  onSave: (studentId: number, date: string, status: AttendanceStatus) => void
}) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG["belum_absen"]
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={saving}
          className={cn(
            "inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-xs font-bold tabular-nums transition-opacity hover:ring-2 hover:ring-offset-1 disabled:cursor-wait disabled:opacity-50",
            cfg.className
          )}
        >
          {saving ? <Loader2Icon className="size-3 animate-spin" /> : cfg.short}
        </button>
      </PopoverTrigger>
      <PopoverContent align="center" className="w-auto p-1.5">
        <div className="flex gap-1">
          {PICK_STATUSES.map((s) => {
            const sCfg = STATUS_CONFIG[s]
            return (
              <button
                key={s}
                type="button"
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded-md text-xs font-bold tabular-nums transition-colors",
                  sCfg.className,
                  status === s && "ring-2 ring-offset-1"
                )}
                onClick={() => onSave(studentId, date, s)}
              >
                {sCfg.short}
              </button>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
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
