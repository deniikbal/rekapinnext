"use client"

import { useEffect, useMemo, useState } from "react"
import {
  DownloadIcon,
  FilterIcon,
  Loader2Icon,
  RotateCcwIcon,
  SearchIcon,
  UserCheckIcon,
  UserRoundIcon,
  UserXIcon,
  UsersIcon,
} from "lucide-react"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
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
import { cn } from "@/lib/utils"

interface MutationStudent {
  id: number
  name: string
  nis: string | null
  gender: string | null
  status: string
  mutation_reason: string | null
  mutation_date: string | null
  created_at: string | null
  classroom_name: string | null
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export default function MutationsPage() {
  const [students, setStudents] = useState<MutationStudent[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [restoringId, setRestoringId] = useState<number | null>(null)

  useEffect(() => {
    const loadStudents = async () => {
      try {
        const response = await fetch("/api/mutations", {
          cache: "no-store",
        })
        if (response.ok) setStudents(await response.json())
      } catch (error) {
        console.error("Error fetching mutation students:", error)
      } finally {
        setLoading(false)
      }
    }

    loadStudents()
  }, [])

  const stats = useMemo(
    () => ({
      total: students.length,
      mutasi: students.filter((student) => student.status === "mutasi").length,
      keluar: students.filter((student) => student.status === "keluar").length,
      withReason: students.filter((student) => student.mutation_reason).length,
    }),
    [students]
  )

  const filteredStudents = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim()
    return [...students]
      .sort(
        (a, b) =>
          new Date(b.mutation_date ?? b.created_at ?? 0).getTime() -
          new Date(a.mutation_date ?? a.created_at ?? 0).getTime()
      )
      .filter((student) => {
        if (statusFilter !== "ALL" && student.status !== statusFilter)
          return false
        if (!keyword) return true
        return [
          student.name,
          student.nis,
          student.status,
          student.classroom_name,
          student.mutation_reason,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(keyword)
      })
  }, [students, searchTerm, statusFilter])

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
  const hasActiveFilter = searchTerm.trim() !== "" || statusFilter !== "ALL"

  function handleSearchChange(value: string) {
    setSearchTerm(value)
    setCurrentPage(1)
  }

  function handleStatusFilterChange(value: string | null) {
    setStatusFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handlePageSizeChange(value: string | null) {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setCurrentPage(1)
  }

  function resetFilters() {
    setSearchTerm("")
    setStatusFilter("ALL")
    setCurrentPage(1)
  }

  const handleRestoreStudent = async (student: MutationStudent) => {
    setRestoringId(student.id)

    try {
      const response = await fetch("/api/mutations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: student.id }),
      })

      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal mengaktifkan siswa")
        return
      }

      setStudents((currentStudents) =>
        currentStudents.filter((item) => item.id !== student.id)
      )
      toast.success(`${student.name} berhasil dikembalikan menjadi siswa aktif`)
    } catch (error) {
      console.error("Error restoring student:", error)
      toast.error("Terjadi kesalahan saat mengaktifkan siswa")
    } finally {
      setRestoringId(null)
    }
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              Mutasi & Siswa Keluar
            </h1>
            <p className="text-sm text-muted-foreground">
              Menampilkan siswa yang statusnya bukan aktif dan bukan lulus.
            </p>
          </div>
          <Button asChild variant="outline">
            <a href="/api/mutations/export" download>
              <DownloadIcon className="size-4" aria-hidden="true" />
              Export Excel
            </a>
          </Button>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Data"
            value={stats.total}
            description="Mutasi dan keluar"
            icon={UsersIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Mutasi"
            value={stats.mutasi}
            description="Siswa pindah sekolah"
            icon={UserXIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Keluar"
            value={stats.keluar}
            description="Siswa keluar"
            icon={UserRoundIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Ada Alasan"
            value={stats.withReason}
            description="Keterangan terisi"
            icon={UserCheckIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
        </section>

        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <CardTitle>Daftar Mutasi & Keluar</CardTitle>
                <Badge variant="secondary" className="font-normal">
                  {filteredStudents.length} hasil
                </Badge>
              </div>
              <CardDescription>
                Cari dan filter siswa berdasarkan status mutasi atau keluar.
              </CardDescription>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-7">
                <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari siswa, kelas, status, atau alasan..."
                  value={searchTerm}
                  onChange={(event) => handleSearchChange(event.target.value)}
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
                  <SelectContent>
                    <SelectItem value="ALL">Semua Status</SelectItem>
                    <SelectItem value="mutasi">Mutasi</SelectItem>
                    <SelectItem value="keluar">Keluar</SelectItem>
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
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>Nama</TableHead>
                    <TableHead>NIS</TableHead>
                    <TableHead>Jenis Kelamin</TableHead>
                    <TableHead>Kelas Terakhir</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Alasan</TableHead>
                    <TableHead className="w-32 text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={9} className="h-32 text-center">
                        <div className="flex items-center justify-center gap-2 text-muted-foreground">
                          <Loader2Icon className="size-4 animate-spin" />
                          Memuat data...
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : filteredStudents.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={9} className="h-48 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                          <div className="rounded-full bg-muted p-4">
                            <UserXIcon className="size-7" />
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium text-foreground">
                              {hasActiveFilter
                                ? "Tidak ada hasil yang cocok"
                                : "Belum ada data mutasi atau keluar"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau atur ulang filter."
                                : "Data mutasi/keluar akan tampil saat tersedia."}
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
                    paginatedStudents.map((student, index) => (
                      <TableRow
                        key={student.id}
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
                                  student.gender === "P"
                                    ? "bg-pink-500/15 text-pink-700 dark:text-pink-300"
                                    : "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                                )}
                              >
                                {getInitials(student.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate font-medium">
                                {student.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                ID {student.id}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {student.nis || "-"}
                        </TableCell>
                        <TableCell>
                          <GenderBadge gender={student.gender} />
                        </TableCell>
                        <TableCell>{student.classroom_name || "-"}</TableCell>
                        <TableCell>{getStatusBadge(student.status)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(student.mutation_date ?? student.created_at)}
                        </TableCell>
                        <TableCell className="max-w-[280px] truncate text-sm text-muted-foreground">
                          {student.mutation_reason || "-"}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRestoreStudent(student)}
                              disabled={restoringId === student.id}
                            >
                              {restoringId === student.id ? (
                                <Loader2Icon className="size-4 animate-spin" />
                              ) : (
                                <RotateCcwIcon className="size-4" />
                              )}
                              {restoringId === student.id
                                ? "Memproses..."
                                : "Aktifkan"}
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
              total={filteredStudents.length}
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
    </DashboardShell>
  )
}

function GenderBadge({ gender }: { gender: string | null }) {
  if (!gender) return <span className="text-sm text-muted-foreground">-</span>
  const isMale = gender === "L"
  return (
    <Badge
      variant="secondary"
      className={cn(
        "font-normal",
        isMale
          ? "bg-blue-500/10 text-blue-700 dark:text-blue-300"
          : "bg-pink-500/10 text-pink-700 dark:text-pink-300"
      )}
    >
      {isMale ? "Laki-laki" : "Perempuan"}
    </Badge>
  )
}

function getStatusBadge(status: string) {
  switch (status) {
    case "mutasi":
      return (
        <Badge
          variant="secondary"
          className="bg-amber-500/10 font-normal text-amber-700 dark:text-amber-300"
        >
          Mutasi
        </Badge>
      )
    case "keluar":
      return (
        <Badge
          variant="secondary"
          className="bg-rose-500/10 font-normal text-rose-700 dark:text-rose-300"
        >
          Keluar
        </Badge>
      )
    default:
      return (
        <Badge variant="outline" className="font-normal">
          {status}
        </Badge>
      )
  }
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

function formatDate(dateString: string | null) {
  if (!dateString) return "-"
  return new Date(dateString).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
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
