"use client"

import { useEffect, useMemo, useState } from "react"
import {
  ClockIcon,
  DatabaseIcon,
  FileSearchIcon,
  Loader2Icon,
  SearchIcon,
  ShieldCheckIcon,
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

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [action, setAction] = useState("all")
  const [entity, setEntity] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const pageSize = 10

  async function loadLogs(page = currentPage) {
    setLoading(true)
    setError("")

    try {
      const params = new URLSearchParams({
        limit: String(pageSize),
        page: String(page),
      })
      if (search.trim()) params.set("q", search.trim())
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
  const visiblePages = getVisiblePages(safeCurrentPage, totalPages)
  const startItem = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const endItem = Math.min(safeCurrentPage * pageSize, totalItems)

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

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="flex flex-col gap-2">
          <Badge variant="secondary" className="w-fit">
            <ShieldCheckIcon className="size-3.5" />
            Admin Only
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Log Aktivitas
          </h1>
          <p className="text-muted-foreground">
            Pantau perubahan penting seperti tambah, edit, hapus, mutasi, dan
            perubahan role user.
          </p>
        </section>

        <div className="grid gap-3 md:grid-cols-4">
          <SummaryCard label="Total" value={totalItems || summary.total} />
          <SummaryCard label="Tambah" value={summary.create} />
          <SummaryCard label="Ubah" value={summary.update} />
          <SummaryCard label="Hapus" value={summary.delete} destructive />
        </div>

        <Card>
          <CardHeader className="gap-4">
            <div>
              <CardTitle>Riwayat perubahan</CardTitle>
              <CardDescription>
                Data terbaru ditampilkan paling atas. Gunakan filter untuk
                mencari aktivitas tertentu.
              </CardDescription>
            </div>
            <div className="grid gap-2 md:grid-cols-[1fr_160px_160px_auto]">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      setCurrentPage(1)
                      void loadLogs(1)
                    }
                  }}
                  placeholder="Cari user, email, atau deskripsi..."
                  className="pl-9"
                />
              </div>
              <Select value={action} onValueChange={setAction}>
                <SelectTrigger>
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
              <Select value={entity} onValueChange={setEntity}>
                <SelectTrigger>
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
              <Button
                onClick={() => {
                  setCurrentPage(1)
                  void loadLogs(1)
                }}
              >
                Terapkan
              </Button>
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
            ) : logs.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-16 text-center">
                <FileSearchIcon className="size-10 text-muted-foreground" />
                <p className="font-medium">Belum ada log aktivitas.</p>
                <p className="text-sm text-muted-foreground">
                  Log akan muncul setelah ada perubahan data penting.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-hidden rounded-2xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Waktu</TableHead>
                        <TableHead>Aktor</TableHead>
                        <TableHead>Aksi</TableHead>
                        <TableHead>Data</TableHead>
                        <TableHead>Deskripsi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {logs.map((log) => (
                        <TableRow key={log.id}>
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
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <p className="text-sm text-muted-foreground">
                    Menampilkan {startItem}-{endItem} dari {totalItems} log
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
                            setCurrentPage(nextPage)
                            void loadLogs(nextPage)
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
                            setCurrentPage(nextPage)
                            void loadLogs(nextPage)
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

function SummaryCard({
  label,
  value,
  destructive,
}: {
  label: string
  value: number
  destructive?: boolean
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p
          className={cn(
            "mt-1 text-2xl font-black tabular-nums",
            destructive && "text-destructive"
          )}
        >
          {value}
        </p>
      </CardContent>
    </Card>
  )
}

function getActionBadge(action: string) {
  switch (action) {
    case "create":
      return (
        <Badge className="bg-attendance-present/10 text-attendance-present hover:bg-attendance-present/10">
          Tambah
        </Badge>
      )
    case "update":
      return <Badge variant="secondary">Ubah</Badge>
    case "delete":
      return <Badge variant="destructive">Hapus</Badge>
    case "export":
      return <Badge variant="outline">Export</Badge>
    case "login":
      return (
        <Badge className="bg-attendance-present/10 text-attendance-present hover:bg-attendance-present/10">
          Login
        </Badge>
      )
    case "logout":
      return <Badge variant="outline">Logout</Badge>
    default:
      return <Badge variant="outline">{action}</Badge>
  }
}

function getEntityLabel(entity: string) {
  const map: Record<string, string> = {
    users: "Users",
    students: "Siswa",
    teachers: "Guru",
    classrooms: "Kelas",
    student_affairs_activities: "Kegiatan Kesiswaan",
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
