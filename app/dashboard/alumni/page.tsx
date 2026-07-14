"use client"

import { Fragment, useEffect, useMemo, useState } from "react"
import {
  DownloadIcon,
  FilterIcon,
  GraduationCapIcon,
  Loader2Icon,
  RotateCcwIcon,
  BookOpenIcon,
  ChevronDownIcon,
  SearchIcon,
  UserRoundIcon,
  UsersIcon,
} from "lucide-react"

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

interface ClassHistoryEntry {
  academicYear: string
  className: string | null
  status: string
  startedAt: string
  endedAt: string | null
}

interface Alumni {
  id: number
  name: string
  nis: string | null
  email: string | null
  gender: string | null
  status: string
  classHistory: ClassHistoryEntry[]
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export default function AlumniPage() {
  const [alumni, setAlumni] = useState<Alumni[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [genderFilter, setGenderFilter] = useState("ALL")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [expandedId, setExpandedId] = useState<number | null>(null)

  useEffect(() => {
    const loadAlumni = async () => {
      try {
        const response = await fetch("/api/alumni")
        if (response.ok) setAlumni(await response.json())
      } catch (error) {
        console.error("Error fetching alumni:", error)
      } finally {
        setLoading(false)
      }
    }

    loadAlumni()
  }, [])

  const stats = useMemo(
    () => ({
      total: alumni.length,
      male: alumni.filter((student) => student.gender === "L").length,
      female: alumni.filter((student) => student.gender === "P").length,
      withEmail: alumni.filter((student) => student.email).length,
    }),
    [alumni]
  )

  const filteredAlumni = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim()
    return [...alumni]
      .sort((a, b) => a.name.localeCompare(b.name, "id"))
      .filter((student) => {
        if (genderFilter !== "ALL" && student.gender !== genderFilter)
          return false
        if (!keyword) return true
        return [student.name, student.nis, student.email, student.status]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(keyword)
      })
  }, [alumni, searchTerm, genderFilter])

  const totalPages = Math.max(1, Math.ceil(filteredAlumni.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedAlumni = filteredAlumni.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )
  const paginationFrom =
    filteredAlumni.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * pageSize,
    filteredAlumni.length
  )
  const hasActiveFilter = searchTerm.trim() !== "" || genderFilter !== "ALL"

  function handleSearchChange(value: string) {
    setSearchTerm(value)
    setCurrentPage(1)
  }

  function handleGenderFilterChange(value: string | null) {
    setGenderFilter(value || "ALL")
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
    setCurrentPage(1)
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Data Alumni
          </h1>
          <p className="text-sm text-muted-foreground">
            Menampilkan siswa yang berstatus lulus dan belum dihapus dari
            sistem.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Alumni"
            value={stats.total}
            description="Siswa status lulus"
            icon={GraduationCapIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Laki-laki"
            value={stats.male}
            description="Total alumni laki-laki"
            icon={UserRoundIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Perempuan"
            value={stats.female}
            description="Total alumni perempuan"
            icon={UserRoundIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Ada Email"
            value={stats.withEmail}
            description="Kontak email tersedia"
            icon={UsersIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
        </section>

        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle>Daftar Alumni</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredAlumni.length} hasil
                  </Badge>
                </div>
                <CardDescription>
                  Cari dan filter alumni berdasarkan nama, NIS, email, atau
                  gender.
                </CardDescription>
              </div>
              <Button variant="outline" className="gap-2">
                <DownloadIcon className="size-4" />
                Ekspor Data
              </Button>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-7">
                <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari alumni..."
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
                      <SelectValue placeholder="Gender" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua Gender</SelectItem>
                    <SelectItem value="L">Laki-laki</SelectItem>
                    <SelectItem value="P">Perempuan</SelectItem>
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
                    <TableHead>NIS</TableHead>
                    <TableHead>Kelas</TableHead>
                    <TableHead>Jenis Kelamin</TableHead>
                    <TableHead>Status</TableHead>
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
                  ) : filteredAlumni.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={6} className="h-48 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                          <div className="rounded-full bg-muted p-4">
                            <GraduationCapIcon className="size-7" />
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium text-foreground">
                              {hasActiveFilter
                                ? "Tidak ada hasil yang cocok"
                                : "Belum ada data alumni"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau atur ulang filter."
                                : "Data alumni akan tampil saat tersedia."}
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
                    paginatedAlumni.map((student, index) => {
                        const isExpanded = expandedId === student.id
                        const latestClass = student.classHistory?.[0]
                        const hasHistory = student.classHistory?.length > 0
                        return (
                          <Fragment key={student.id}>
                            <TableRow
                              className={cn(
                                "transition-colors hover:bg-muted/40",
                                hasHistory && "cursor-pointer"
                              )}
                              onClick={() => {
                                if (hasHistory) {
                                  setExpandedId(isExpanded ? null : student.id)
                                }
                              }}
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
                                    <p className="truncate text-xs text-muted-foreground">
                                      {student.email || "Email belum diisi"}
                                    </p>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="font-mono text-xs text-muted-foreground">
                                {student.nis || "-"}
                              </TableCell>
                              <TableCell>
                                {latestClass ? (
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-sm font-medium">
                                      {latestClass.className}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                      ({latestClass.academicYear})
                                    </span>
                                    {student.classHistory.length > 1 && (
                                      <ChevronDownIcon
                                        className={cn(
                                          "size-3.5 text-muted-foreground transition-transform",
                                          isExpanded && "rotate-180"
                                        )}
                                      />
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-sm text-muted-foreground">
                                    -
                                  </span>
                                )}
                              </TableCell>
                              <TableCell>
                                <GenderBadge gender={student.gender} />
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="secondary"
                                  className="bg-emerald-500/10 font-normal text-emerald-700 dark:text-emerald-300"
                                >
                                  {student.status}
                                </Badge>
                              </TableCell>
                            </TableRow>
                            {isExpanded && hasHistory && (
                              <TableRow className="bg-muted/20 hover:bg-muted/20">
                                <TableCell colSpan={6} className="p-0">
                                  <div className="space-y-2 px-4 py-3">
                                    <div className="flex items-center gap-2">
                                      <BookOpenIcon className="size-3.5 text-muted-foreground" />
                                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                        Riwayat Kelas
                                      </p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      {student.classHistory.map((entry, i) => (
                                        <div
                                          key={i}
                                          className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm shadow-sm"
                                        >
                                          <span className="font-medium">
                                            {entry.academicYear}
                                          </span>
                                          <span className="text-muted-foreground">
                                            &rarr;
                                          </span>
                                          <span className="font-medium text-primary">
                                            {entry.className || "-"}
                                          </span>
                                          <Badge
                                            variant="secondary"
                                            className={cn(
                                              "text-[10px]",
                                              entry.status === "graduated" &&
                                                "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                                              entry.status === "promoted" &&
                                                "bg-blue-500/10 text-blue-700 dark:text-blue-300",
                                              entry.status !== "graduated" &&
                                                entry.status !== "promoted" &&
                                                "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                            )}
                                          >
                                            {entry.status === "graduated"
                                              ? "Lulus"
                                              : entry.status === "promoted"
                                                ? "Naik Kelas"
                                                : entry.status === "moved"
                                                  ? "Pindah"
                                                  : entry.status}
                                          </Badge>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </Fragment>
                        )
                      }
                  ))}
                </TableBody>
              </Table>
            </div>
            <PaginationFooter
              from={paginationFrom}
              to={paginationTo}
              total={filteredAlumni.length}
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
