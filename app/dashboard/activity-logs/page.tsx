"use client"

import { useEffect, useMemo, useState } from "react"
import {
  ClockIcon,
  DatabaseIcon,
  FileSearchIcon,
  Loader2Icon,
  RotateCcwIcon,
  SearchIcon,
  ShieldCheckIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react"

import { DashboardShell } from "@/components/dashboard-shell"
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

type ActivityLogsResponse = {
  data: ActivityLog[]
  total: number
  page: number
  limit: number
}

type ActivityLog = {
  id: number
  actor_name: string | null
  actor_email: string | null
  actor_role: string | null
  action: string
  entity: string
  entity_id: string | null
  description: string
  before_data: unknown
  after_data: unknown
  ip_address: string | null
  created_at: string
  is_read?: boolean
}

const actionOptions = [
  { value: "all", label: "Semua aksi" },
  { value: "create", label: "Create" },
  { value: "update", label: "Update" },
  { value: "delete", label: "Delete" },
  { value: "export", label: "Export" },
  { value: "login", label: "Login" },
  { value: "logout", label: "Logout" },
]

const entityOptions = [
  { value: "all", label: "Semua data" },
  { value: "users", label: "Users" },
  { value: "students", label: "Siswa" },
  { value: "teachers", label: "Guru" },
  { value: "classrooms", label: "Kelas" },
  { value: "student_affairs_activities", label: "Kegiatan Kesiswaan" },
  { value: "auth", label: "Auth" },
]

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [action, setAction] = useState("all")
  const [entity, setEntity] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [totalItems, setTotalItems] = useState(0)

  async function loadLogs(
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
      if (action !== "all") params.set("action", action)
      if (entity !== "all") params.set("entity", entity)

      const response = await fetch(`/api/activity-logs?${params.toString()}`)
      if (response.status === 403) {
        setError("Halaman ini hanya bisa dilihat oleh admin.")
        setLogs([])
        setTotalItems(0)
        return
      }
      if (!response.ok) throw new Error("Gagal mengambil log aktivitas")
      const result = (await response.json()) as
        | ActivityLogsResponse
        | ActivityLog[]

      if (Array.isArray(result)) {
        setLogs(result)
        setTotalItems(result.length)
        void markLogsAsRead(result)
      } else {
        setLogs(result.data)
        setTotalItems(result.total)
        setCurrentPage(result.page)
        void markLogsAsRead(result.data)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadLogs(1), 0)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action, entity])

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const startItem = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const endItem = Math.min(safeCurrentPage * pageSize, totalItems)
  const hasActiveFilter =
    search.trim() !== "" || action !== "all" || entity !== "all"

  const summary = useMemo(() => {
    return logs.reduce(
      (acc, log) => {
        acc.total += 1
        if (log.action === "delete") acc.delete += 1
        if (log.action === "update") acc.update += 1
        if (log.action === "create") acc.create += 1
        return acc
      },
      { total: 0, create: 0, update: 0, delete: 0 }
    )
  }, [logs])

  function handleSearchChange(value: string) {
    setSearch(value)
    setCurrentPage(1)
  }

  function handleActionChange(value: string | null) {
    setAction(value || "all")
    setCurrentPage(1)
  }

  function handleEntityChange(value: string | null) {
    setEntity(value || "all")
    setCurrentPage(1)
  }

  function handlePageSizeChange(value: string | null) {
    if (!value) return
    const nextSize = Number(value) as (typeof PAGE_SIZE_OPTIONS)[number]
    setPageSize(nextSize)
    setCurrentPage(1)
    void loadLogs(1, nextSize)
  }

  function resetFilters() {
    setSearch("")
    setAction("all")
    setEntity("all")
    setCurrentPage(1)
    void loadLogs(1, pageSize, "")
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Log Aktivitas
          </h1>
          <p className="text-sm text-muted-foreground">
            Pantau perubahan penting seperti tambah, edit, hapus, mutasi, dan
            perubahan role user.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Log"
            value={totalItems || summary.total}
            description="Semua aktivitas tercatat"
            icon={ShieldCheckIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Tambah"
            value={summary.create}
            description="Aktivitas create"
            icon={DatabaseIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Ubah"
            value={summary.update}
            description="Aktivitas update"
            icon={ClockIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Hapus"
            value={summary.delete}
            description="Aktivitas delete"
            icon={Trash2Icon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
        </section>

        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <CardTitle>Riwayat Perubahan</CardTitle>
                <Badge variant="secondary" className="font-normal">
                  {totalItems} hasil
                </Badge>
              </div>
              <CardDescription>
                Data terbaru ditampilkan paling atas. Gunakan filter untuk
                mencari aktivitas tertentu.
              </CardDescription>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void loadLogs(1)
                  }}
                  placeholder="Cari user, email, atau deskripsi..."
                  className="pl-8"
                />
              </div>
              <div className="md:col-span-2">
                <Select value={action} onValueChange={handleActionChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {actionOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Select value={entity} onValueChange={handleEntityChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {entityOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-1">
                <Button
                  className="w-full"
                  onClick={() => {
                    setCurrentPage(1)
                    void loadLogs(1)
                  }}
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
            <div className="overflow-hidden rounded-sm border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>Waktu</TableHead>
                    <TableHead>Aktor</TableHead>
                    <TableHead>Aksi</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Deskripsi</TableHead>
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
                  ) : logs.length === 0 ? (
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
                                : "Belum ada log aktivitas"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau atur ulang filter."
                                : "Log akan muncul setelah ada perubahan data penting."}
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
                    logs.map((log, index) => (
                      <TableRow
                        key={log.id}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                          {(safeCurrentPage - 1) * pageSize + index + 1}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <ClockIcon className="size-3.5" />
                            {formatDateTime(log.created_at)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-black text-muted-foreground">
                              <UserIcon className="size-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">
                                {log.actor_name || "Sistem"}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {log.actor_email || "-"}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{getActionBadge(log.action)}</TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1.5 text-sm">
                            <DatabaseIcon className="size-3.5 text-muted-foreground" />
                            {getEntityLabel(log.entity)}
                            {log.entity_id ? (
                              <span className="text-xs text-muted-foreground">
                                #{log.entity_id}
                              </span>
                            ) : null}
                          </span>
                        </TableCell>
                        <TableCell className="max-w-md text-sm">
                          {log.description}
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
                          const nextPage = Math.max(1, safeCurrentPage - 1)
                          setCurrentPage(nextPage)
                          void loadLogs(nextPage)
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
                              void loadLogs(page)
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
                          const nextPage = Math.min(
                            totalPages,
                            safeCurrentPage + 1
                          )
                          setCurrentPage(nextPage)
                          void loadLogs(nextPage)
                        }}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </main>
    </DashboardShell>
  )
}

async function markLogsAsRead(logs: ActivityLog[]) {
  const unreadIds = logs.filter((log) => !log.is_read).map((log) => log.id)
  if (unreadIds.length === 0) return

  try {
    const response = await fetch("/api/activity-logs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: unreadIds }),
    })

    if (!response.ok) return

    const result = (await response.json()) as { read?: number }
    window.dispatchEvent(
      new CustomEvent("activity-logs-read", {
        detail: { read: result.read ?? unreadIds.length },
      })
    )
  } catch {
    // silent
  }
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
            <p
              className={cn(
                "text-2xl font-semibold tracking-tight tabular-nums md:text-3xl",
                label === "Hapus" && "text-destructive"
              )}
            >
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

function getActionBadge(action: string) {
  switch (action) {
    case "create":
      return (
        <Badge
          variant="secondary"
          className="bg-emerald-500/10 font-normal text-emerald-700 dark:text-emerald-300"
        >
          Tambah
        </Badge>
      )
    case "update":
      return (
        <Badge
          variant="secondary"
          className="bg-sky-500/10 font-normal text-sky-700 dark:text-sky-300"
        >
          Ubah
        </Badge>
      )
    case "delete":
      return (
        <Badge
          variant="secondary"
          className="bg-rose-500/10 font-normal text-rose-700 dark:text-rose-300"
        >
          Hapus
        </Badge>
      )
    case "export":
      return (
        <Badge variant="outline" className="font-normal">
          Export
        </Badge>
      )
    case "login":
      return (
        <Badge
          variant="secondary"
          className="bg-emerald-500/10 font-normal text-emerald-700 dark:text-emerald-300"
        >
          Login
        </Badge>
      )
    case "logout":
      return (
        <Badge variant="outline" className="font-normal">
          Logout
        </Badge>
      )
    default:
      return (
        <Badge variant="outline" className="font-normal">
          {action}
        </Badge>
      )
  }
}

function getEntityLabel(entity: string) {
  const map: Record<string, string> = {
    users: "Users",
    students: "Siswa",
    teachers: "Guru",
    classrooms: "Kelas",
    student_affairs_activities: "Kegiatan Kesiswaan",
    skorsing: "Laporan Skorsing",
    auth: "Auth",
  }
  return map[entity] || entity
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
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
