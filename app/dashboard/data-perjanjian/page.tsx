"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowUpDownIcon,
  CheckCircleIcon,
  EyeIcon,
  FileSignatureIcon,
  FilterIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  ShieldAlertIcon,
  Trash2Icon,
  UserRoundIcon,
} from "lucide-react"
import { toast } from "sonner"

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
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { cn } from "@/lib/utils"

type PerjanjianRecord = {
  id: number
  student_id: number
  student_name: string
  student_class: string
  initial_points: number
  max_points: number
  start_date: string
  end_date: string
  notes: string | null
  current_points: number
  violation_points: number
  reward_points: number
  resolution: string | null
  resolution_date: string | null
  resolution_reason: string | null
  created_at: string
}

type StudentResult = {
  id: number
  name: string
  nisn: string | null
  nis: string | null
  classroom_name: string | null
  current_points: number
}

type FormState = {
  id: number | null
  student_id: number
  student_name: string
  student_class: string
  initial_points: number
  max_points: number
  start_date: string
  end_date: string
  notes: string
}

type StatusKey = "aman" | "bahaya" | "selesai" | "tertindak"
type FilterKey = "semua" | StatusKey
type SelectedRow = PerjanjianRecord | null

type ViolationRecord = {
  id: number
  student_id: number
  student_name: string
  nis: string
  classroom_id: number
  classroom: string
  violation_type_id: number
  violation_name: string
  points: number
  level: string
  category_id: number
  category_name: string | null
  date: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

function toDateInput(value: string) {
  return (value || "").slice(0, 10)
}

function addMonthsToInput(start: string, months: number) {
  if (!start) return ""
  const date = new Date(`${start}T00:00:00`)
  if (Number.isNaN(date.getTime())) return ""
  date.setMonth(date.getMonth() + months)
  return date.toISOString().slice(0, 10)
}

function isActivePerjanjian(record: PerjanjianRecord) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const end = new Date(`${toDateInput(record.end_date)}T00:00:00`)
  return !Number.isNaN(end.getTime()) && end >= today
}

function daysLeft(record: PerjanjianRecord) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const end = new Date(`${toDateInput(record.end_date)}T00:00:00`)
  if (Number.isNaN(end.getTime())) return null
  return Math.ceil((end.getTime() - today.getTime()) / 86400000)
}

function statusOf(record: PerjanjianRecord) {
  if (record.resolution) {
    return {
      key: "tertindak" as StatusKey,
      label: record.resolution === "dimutasi" ? "Dimutasi" : "Dikeluarkan",
      description:
        record.resolution === "dimutasi"
          ? "Siswa dimutasi — melanggar perjanjian"
          : "Siswa dikeluarkan — melanggar perjanjian",
    }
  }

  const active = isActivePerjanjian(record)
  const gained = gainedPoints(record)
  const max = Number(record.max_points ?? 10)

  if (!active) {
    return {
      key: "selesai" as StatusKey,
      label: "Selesai",
      description: "Masa perjanjian berakhir",
    }
  }
  if (gained > max) {
    return {
      key: "bahaya" as StatusKey,
      label: "Tidak Aman",
      description: `Melebihi batas ${max} poin`,
    }
  }
  return {
    key: "aman" as StatusKey,
    label: "Aman",
    description: `Dalam batas ${max} poin`,
  }
}

function gainedPoints(record: PerjanjianRecord) {
  return Math.max(
    0,
    Number(record.current_points ?? 0) - Number(record.initial_points ?? 0)
  )
}

const statusMeta: Record<
  StatusKey,
  { label: string; dot: string; text: string; bar: string }
> = {
  aman: {
    label: "Aman",
    dot: "bg-attendance-present",
    text: "text-attendance-present",
    bar: "bg-attendance-present",
  },
  bahaya: {
    label: "Tidak Aman",
    dot: "bg-destructive",
    text: "text-destructive",
    bar: "bg-destructive",
  },
  selesai: {
    label: "Selesai",
    dot: "bg-muted-foreground/40",
    text: "text-muted-foreground",
    bar: "bg-muted-foreground/40",
  },
  tertindak: {
    label: "Tertindak",
    dot: "bg-primary",
    text: "text-primary",
    bar: "bg-primary",
  },
}

const filterOptions: { key: FilterKey; label: string }[] = [
  { key: "semua", label: "Semua" },
  { key: "aman", label: "Aman" },
  { key: "bahaya", label: "Tidak Aman" },
  { key: "selesai", label: "Selesai" },
  { key: "tertindak", label: "Tertindak" },
]

const emptyForm: FormState = {
  id: null,
  student_id: 0,
  student_name: "",
  student_class: "",
  initial_points: 0,
  max_points: 10,
  start_date: new Date().toISOString().slice(0, 10),
  end_date: addMonthsToInput(new Date().toISOString().slice(0, 10), 2),
  notes: "",
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export default function DataPerjanjianPage() {
  const [records, setRecords] = useState<PerjanjianRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<FilterKey>("semua")
  const [classFilter, setClassFilter] = useState("semua")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<PerjanjianRecord | null>(
    null
  )
  const [deleting, setDeleting] = useState(false)
  const [resolveTarget, setResolveTarget] = useState<PerjanjianRecord | null>(
    null
  )
  const [resolutionType, setResolutionType] = useState("dimutasi")
  const [resolutionReason, setResolutionReason] = useState("")
  const [resolving, setResolving] = useState(false)
  const [form, setForm] = useState<FormState>(emptyForm)

  const [studentSearch, setStudentSearch] = useState("")
  const [studentResults, setStudentResults] = useState<StudentResult[]>([])
  const [searchingStudent, setSearchingStudent] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [selectedRow, setSelectedRow] = useState<SelectedRow>(null)
  const [showViolationModal, setShowViolationModal] = useState(false)
  const [modalStudentId, setModalStudentId] = useState<number | null>(null)
  const [modalDateFrom, setModalDateFrom] = useState("")
  const [modalDateTo, setModalDateTo] = useState("")
  const [violationData, setViolationData] = useState<ViolationRecord[]>([])

  async function loadData() {
    setLoading(true)
    try {
      const res = await fetch(`/api/surat-perjanjian?limit=100`)
      const json = await res.json()
      if (res.ok) setRecords(json.data || [])
      else toast.error(json.error || "Gagal memuat data")
    } catch {
      toast.error("Gagal memuat data")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(), 0)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const uniqueClasses = useMemo(() => {
    const classes = new Set(
      records.map((r) => r.student_class).filter((c) => c && c.trim() !== "")
    )
    return [...classes].sort(new Intl.Collator("id", { numeric: true }).compare)
  }, [records])

  const filteredRecords = useMemo(() => {
    const keyword = search.toLowerCase()
    let result = keyword
      ? records.filter((r) =>
          `${r.student_name} ${r.student_class}`.toLowerCase().includes(keyword)
        )
      : records
    if (filter !== "semua") {
      result = result.filter((r) => statusOf(r).key === filter)
    }
    if (classFilter !== "semua") {
      result = result.filter((r) => r.student_class === classFilter)
    }
    return result
  }, [records, search, filter, classFilter])

  const searchStudent = useCallback((q: string) => {
    if (q.trim().length < 2) {
      setStudentResults([])
      return
    }
    setSearchingStudent(true)
    fetch(`/api/surat-perjanjian/student?q=${encodeURIComponent(q)}`)
      .then((r) => (r.ok ? r.json() : { students: [] }))
      .then((data) => setStudentResults(data.students || []))
      .catch(() => setStudentResults([]))
      .finally(() => setSearchingStudent(false))
  }, [])

  function onStudentSearchChange(value: string) {
    setStudentSearch(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => searchStudent(value), 300)
  }

  function openCreate() {
    const today = new Date().toISOString().slice(0, 10)
    setForm({
      ...emptyForm,
      start_date: today,
      end_date: addMonthsToInput(today, 2),
    })
    setStudentSearch("")
    setStudentResults([])
    setDialogOpen(true)
  }

  function openEdit(record: PerjanjianRecord) {
    setForm({
      id: record.id,
      student_id: record.student_id,
      student_name: record.student_name,
      student_class: record.student_class,
      initial_points: record.initial_points,
      max_points: record.max_points,
      start_date: toDateInput(record.start_date),
      end_date: toDateInput(record.end_date),
      notes: record.notes || "",
    })
    setStudentSearch(record.student_name)
    setStudentResults([])
    setDialogOpen(true)
  }

  function selectStudent(student: StudentResult) {
    const today = new Date().toISOString().slice(0, 10)
    setForm((prev) => ({
      ...prev,
      student_id: student.id,
      student_name: student.name,
      student_class: student.classroom_name ?? "",
      initial_points: student.current_points,
      start_date: prev.start_date || today,
      end_date: prev.end_date || addMonthsToInput(today, 2),
    }))
    setStudentSearch(student.name)
    setStudentResults([])
  }

  async function saveForm() {
    if (!form.student_name.trim() || !form.start_date || !form.end_date) {
      toast.error("Lengkapi nama siswa dan tanggal perjanjian")
      return
    }
    setSaving(true)
    try {
      const res = await fetch("/api/surat-perjanjian", {
        method: form.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan")
      toast.success(
        form.id ? "Perjanjian diperbarui" : "Perjanjian ditambahkan"
      )
      setDialogOpen(false)
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/surat-perjanjian?id=${deleteTarget.id}`, {
        method: "DELETE",
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal menghapus")
      toast.success("Perjanjian dihapus")
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus")
    } finally {
      setDeleting(false)
    }
  }

  async function handleResolve() {
    if (!resolveTarget) return
    setResolving(true)
    try {
      const res = await fetch("/api/surat-perjanjian", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: resolveTarget.id,
          student_id: resolveTarget.student_id,
          resolution: resolutionType,
          reason: resolutionReason,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan resolusi")
      toast.success(
        resolutionType === "dimutasi"
          ? `${resolveTarget.student_name} dimutasi`
          : `${resolveTarget.student_name} dikeluarkan`
      )
      setResolveTarget(null)
      setResolutionReason("")
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setResolving(false)
    }
  }

  function openResolve(record: PerjanjianRecord) {
    setResolveTarget(record)
    setResolutionType("dimutasi")
    setResolutionReason("")
  }

  async function fetchViolationsByRecord(record: PerjanjianRecord) {
    try {
      const res = await fetch(
        `/api/violations?student_id=${record.student_id}`,
        { cache: "no-store" }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal memuat pelanggaran")
      setViolationData(data)
      setModalStudentId(record.student_id)
      setModalDateFrom(record.start_date ?? "")
      setModalDateTo(record.end_date ?? "")
      setShowViolationModal(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memuat data")
    }
  }

  async function applyViolationFilter() {
    try {
      const url = "/api/violations"
      const params = new URLSearchParams()
      if (modalStudentId) params.append("student_id", String(modalStudentId))
      if (modalDateFrom) params.append("date_from", modalDateFrom)
      if (modalDateTo) params.append("date_to", modalDateTo)
      const res = await fetch(`${url}?${params.toString()}`, {
        cache: "no-store",
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal memuat pelanggaran")
      // Store filtered violations for modal display
      setViolationData(data)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memuat data")
    }
  }

  const summary = useMemo(
    () =>
      records.reduce(
        (acc, r) => {
          acc[statusOf(r).key]++
          return acc
        },
        { aman: 0, bahaya: 0, selesai: 0, tertindak: 0 } as Record<
          StatusKey,
          number
        >
      ),
    [records]
  )

  const violationPhases = useMemo(() => {
    const empty = {
      before: { items: [] as ViolationRecord[], points: 0 },
      during: { items: [] as ViolationRecord[], points: 0 },
      after: { items: [] as ViolationRecord[], points: 0 },
    }
    if (!selectedRow) return empty

    const start = toDateInput(selectedRow.start_date)
    const end = toDateInput(selectedRow.end_date)

    return violationData.reduce((acc, v) => {
      const date = toDateInput(v.date)
      const bucket =
        start && date < start
          ? "before"
          : end && date > end
            ? "after"
            : "during"
      acc[bucket].items.push(v)
      acc[bucket].points += Number(v.points ?? 0)
      return acc
    }, empty)
  }, [violationData, selectedRow])

  const sortedRecords = useMemo(
    () =>
      [...filteredRecords].sort(
        (a, b) =>
          gainedPoints(b) - gainedPoints(a) ||
          a.student_name.localeCompare(b.student_name, "id")
      ),
    [filteredRecords]
  )

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedRecords = sortedRecords.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )
  const paginationFrom =
    sortedRecords.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * pageSize,
    sortedRecords.length
  )

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 md:px-6 lg:px-8">
        {/* Header */}
        <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-[10px] font-semibold tracking-[0.22em] text-muted-foreground uppercase">
              Kesiswaan · Pembinaan
            </p>
            <h1 className="text-xl font-bold tracking-tight text-balance md:text-2xl">
              Data Siswa Perjanjian
            </h1>
            <p className="max-w-xl text-[13px] leading-snug text-muted-foreground">
              Siswa dalam masa pembinaan — maksimal 10 poin selama 2 bulan masa
              berlaku.
            </p>
          </div>
          <Button onClick={openCreate} size="sm" className="shrink-0 gap-1.5">
            <PlusIcon className="size-4" />
            Tambah Perjanjian
          </Button>
          {selectedRow ? (
            <Button
              onClick={() => {
                setSelectedRow(selectedRow)
                void fetchViolationsByRecord(selectedRow)
              }}
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5"
            >
              <EyeIcon className="size-3" />
              Tampilkan Pelanggaran
            </Button>
          ) : null}
        </section>

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24">
            <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Memuat data...</p>
          </div>
        ) : records.length === 0 && !search ? (
          <EmptyState searching={false} onCreate={openCreate} />
        ) : (
          <>
            {/* Status strip */}
            {records.length > 0 ? (
              <Card>
                <CardHeader className="border-b">
                  <div className="flex items-center gap-2">
                    <ShieldAlertIcon className="size-4 text-muted-foreground" />
                    <CardTitle>Ringkasan Status Perjanjian</CardTitle>
                  </div>
                  <CardDescription>
                    Klik status untuk memfilter daftar siswa. Klik lagi untuk
                    mengembalikan ke semua.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <section aria-label="Ringkasan status">
                    <div className="flex h-1 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="bg-attendance-present transition-all duration-500"
                        style={{
                          width: `${(summary.aman / records.length) * 100}%`,
                        }}
                      />
                      <div
                        className="bg-destructive transition-all duration-500"
                        style={{
                          width: `${(summary.bahaya / records.length) * 100}%`,
                        }}
                      />
                      <div
                        className="bg-muted-foreground/30 transition-all duration-500"
                        style={{
                          width: `${(summary.selesai / records.length) * 100}%`,
                        }}
                      />
                      <div
                        className="bg-primary transition-all duration-500"
                        style={{
                          width: `${(summary.tertindak / records.length) * 100}%`,
                        }}
                      />
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-6 gap-y-1.5">
                      <SummaryItem
                        label="Total"
                        value={records.length}
                        active={filter === "semua"}
                        onClick={() => {
                          setFilter("semua")
                          setCurrentPage(1)
                        }}
                      />
                      {(
                        [
                          "aman",
                          "bahaya",
                          "selesai",
                          "tertindak",
                        ] as StatusKey[]
                      ).map((key) => (
                        <SummaryItem
                          key={key}
                          label={statusMeta[key].label}
                          value={summary[key]}
                          dotClass={statusMeta[key].dot}
                          valueClass={statusMeta[key].text}
                          active={filter === key}
                          onClick={() => {
                            setFilter((prev) => (prev === key ? "semua" : key))
                            setCurrentPage(1)
                          }}
                        />
                      ))}
                    </div>
                  </section>
                </CardContent>
              </Card>
            ) : null}

            {/* Toolbar — selalu terlihat saat ada data atau sedang mencari */}
            <Card>
              <CardHeader className="border-b">
                <div className="flex items-center gap-2">
                  <FilterIcon className="size-4 text-muted-foreground" />
                  <CardTitle>Pencarian &amp; Filter</CardTitle>
                </div>
                <CardDescription>
                  Cari siswa berdasarkan nama/kelas, atau filter per kelas.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <section className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative sm:w-80">
                      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={search}
                        onChange={(e) => {
                          setSearch(e.target.value)
                          setCurrentPage(1)
                        }}
                        placeholder="Cari nama atau kelas..."
                        className="h-8 border-transparent bg-muted/60 pl-8 text-sm shadow-none focus-visible:border-border focus-visible:bg-background"
                      />
                    </div>
                    <Select
                      value={classFilter}
                      onValueChange={(v) => {
                        setClassFilter(v)
                        setCurrentPage(1)
                      }}
                    >
                      <SelectTrigger className="h-8 w-[140px] bg-muted/60 text-xs">
                        <SelectValue placeholder="Semua Kelas" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="semua">Semua Kelas</SelectItem>
                        {uniqueClasses.map((cls) => (
                          <SelectItem key={cls} value={cls}>
                            {cls}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    <span className="font-semibold text-foreground">
                      {filteredRecords.length}
                    </span>{" "}
                    dari {records.length} perjanjian
                  </p>
                </section>
              </CardContent>
            </Card>

            {/* Daftar */}
            <Card>
              <CardHeader className="border-b">
                <div className="flex items-center gap-2">
                  <FileSignatureIcon className="size-4 text-muted-foreground" />
                  <CardTitle>Daftar Siswa Perjanjian</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredRecords.length} hasil
                  </Badge>
                </div>
                <CardDescription>
                  Klik baris untuk edit, tindak lanjut, atau hapus perjanjian
                  siswa.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {filteredRecords.length === 0 ? (
                  <EmptyState
                    searching={Boolean(search) || filter !== "semua"}
                    onCreate={openCreate}
                  />
                ) : (
                  <ul className="flex flex-col gap-2">
                    {paginatedRecords.map((record) => (
                      <PerjanjianRow
                        key={record.id}
                        record={record}
                        onEdit={() => openEdit(record)}
                        onDelete={() => setDeleteTarget(record)}
                        onResolve={() => openResolve(record)}
                        onClick={() => {
                          setSelectedRow(record)
                          void fetchViolationsByRecord(record)
                        }}
                      />
                    ))}
                  </ul>
                )}

                {sortedRecords.length > 0 ? (
                  <div className="flex flex-col items-center justify-between gap-3 border-t border-border/70 pt-3 md:flex-row">
                    <p className="text-xs text-muted-foreground tabular-nums">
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
                        {sortedRecords.length}
                      </span>{" "}
                      entri
                    </p>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          Per halaman
                        </span>
                        <Select
                          value={String(pageSize)}
                          onValueChange={(v) => {
                            if (!v) return
                            setPageSize(
                              Number(v) as (typeof PAGE_SIZE_OPTIONS)[number]
                            )
                            setCurrentPage(1)
                          }}
                        >
                          <SelectTrigger className="h-8 w-[80px]">
                            <SelectValue placeholder={String(pageSize)} />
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
                                  setCurrentPage((page) =>
                                    Math.max(1, page - 1)
                                  )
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
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </>
        )}
      </main>

      {/* Violation Modal */}
      <AlertDialog
        open={showViolationModal}
        onOpenChange={setShowViolationModal}
      >
        <AlertDialogContent className="data-[size=default]:max-w-[calc(100vw-2rem)]! data-[size=default]:sm:max-w-5xl!">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Pelanggaran {selectedRow ? `— ${selectedRow.student_name}` : ""}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {selectedRow ? (
                <>
                  Periode perjanjian:{" "}
                  <span className="font-medium">
                    {toDateInput(selectedRow.start_date)} —{" "}
                    {toDateInput(selectedRow.end_date)}
                  </span>
                  . Pelanggaran dipisah menjadi sebelum, selama, dan setelah
                  masa perjanjian.
                </>
              ) : (
                "Pilih siswa dan rentang tanggal untuk melihat pelanggaran."
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {selectedRow ? null : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="modal-student">Nama siswa</Label>
                <Select
                  value={modalStudentId ? String(modalStudentId) : ""}
                  onValueChange={(v) => {
                    const val = Number(v)
                    setModalStudentId(val || null)
                  }}
                >
                  <SelectTrigger id="modal-student" className="h-9 w-full">
                    <SelectValue placeholder="Pilih siswa" />
                  </SelectTrigger>
                  <SelectContent>
                    {records.map((r) => (
                      <SelectItem key={r.id} value={String(r.student_id)}>
                        {r.student_name} ({r.student_class})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="modal-date-from">Tanggal mulai</Label>
                <Input
                  id="modal-date-from"
                  type="date"
                  value={modalDateFrom}
                  onChange={(e) => setModalDateFrom(e.target.value)}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="modal-date-to">Tanggal akhir</Label>
                <Input
                  id="modal-date-to"
                  type="date"
                  value={modalDateTo}
                  onChange={(e) => setModalDateTo(e.target.value)}
                />
              </div>
            </div>
          )}

          {selectedRow ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <ViolationPhaseCard
                title="Sebelum Perjanjian"
                description={`Sebelum ${toDateInput(selectedRow.start_date)}`}
                tone="muted"
                phase={violationPhases.before}
              />
              <ViolationPhaseCard
                title="Selama Perjanjian"
                description={`${toDateInput(selectedRow.start_date)} — ${toDateInput(selectedRow.end_date)}`}
                tone="primary"
                phase={violationPhases.during}
                maxPoints={Number(selectedRow.max_points ?? 0) || undefined}
              />
              <ViolationPhaseCard
                title="Setelah Perjanjian"
                description={`Setelah ${toDateInput(selectedRow.end_date)}`}
                tone="warning"
                phase={violationPhases.after}
              />
            </div>
          ) : (
            <div className="mt-4 max-h-64 overflow-y-auto">
              {violationData.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Belum ada pelanggaran pada rentang ini.
                </p>
              ) : (
                <ul className="divide-y divide-border text-sm">
                  {violationData.map((v) => (
                    <li key={v.id} className="py-2">
                      <span className="font-medium">{v.violation_name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {toDateInput(v.date)} · {v.classroom}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Batalkan</AlertDialogCancel>
            {selectedRow ? null : (
              <AlertDialogAction
                onClick={() => {
                  void applyViolationFilter()
                }}
              >
                Terapkan filter
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Form Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {form.id ? "Edit Perjanjian" : "Tambah Perjanjian"}
            </DialogTitle>
            <DialogDescription>
              Pilih siswa dan tentukan periode perjanjian (maks 10 poin selama 2
              bulan).
            </DialogDescription>
          </DialogHeader>

          <div className="h-px bg-border" />

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Cari & pilih siswa</Label>
              <div className="relative">
                <UserRoundIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={studentSearch}
                  onChange={(e) => onStudentSearchChange(e.target.value)}
                  placeholder="Ketik nama siswa (min 2 huruf)"
                  className="pl-9"
                  disabled={Boolean(form.id)}
                />
              </div>
              {form.id ? (
                <p className="text-xs text-muted-foreground">
                  {form.student_name} —{" "}
                  {form.student_class || "kelas tidak diketahui"}
                </p>
              ) : searchingStudent ? (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2Icon className="size-3 animate-spin" /> Mencari...
                </p>
              ) : studentResults.length > 0 ? (
                <ul className="max-h-44 divide-y divide-border/60 overflow-y-auto rounded-md border">
                  {studentResults.map((student) => (
                    <li key={student.id}>
                      <button
                        type="button"
                        onClick={() => selectStudent(student)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">
                            {student.name}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {student.classroom_name || "-"} · Poin{" "}
                            {student.current_points}
                          </span>
                        </span>
                        <PlusIcon className="size-4 shrink-0 text-muted-foreground" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : studentSearch.length >= 2 ? (
                <p className="text-xs text-muted-foreground">
                  Tidak ada siswa ditemukan.
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="initial_points">Poin Awal</Label>
                <Input
                  id="initial_points"
                  type="number"
                  value={form.initial_points}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      initial_points: Number(e.target.value) || 0,
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="max_points">Batas Poin</Label>
                <Input
                  id="max_points"
                  type="number"
                  value={form.max_points}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      max_points: Number(e.target.value) || 10,
                    }))
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="start_date">Tanggal Mulai</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={form.start_date}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      start_date: e.target.value,
                      end_date: addMonthsToInput(e.target.value, 2),
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end_date">Tanggal Akhir</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={form.end_date}
                  min={form.start_date}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, end_date: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Catatan</Label>
              <Input
                id="notes"
                value={form.notes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="Catatan opsional"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Batal
            </Button>
            <Button onClick={saveForm} disabled={saving}>
              {saving ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" /> Menyimpan...
                </>
              ) : (
                "Simpan"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Resolve dialog */}
      <Dialog
        open={Boolean(resolveTarget)}
        onOpenChange={(open) => {
          if (!open) setResolveTarget(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tindak Lanjut Siswa</DialogTitle>
            <DialogDescription>
              {resolveTarget?.student_name} melebihi batas{" "}
              {resolveTarget?.max_points} poin. Pilih tindakan dan berikan
              alasan.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={resolutionType === "dimutasi" ? "default" : "outline"}
                className="h-auto flex-col gap-1 py-3"
                onClick={() => setResolutionType("dimutasi")}
              >
                <ShieldAlertIcon className="size-5" />
                <span className="text-xs">Dimutasi</span>
              </Button>
              <Button
                type="button"
                variant={
                  resolutionType === "dikeluarkan" ? "default" : "outline"
                }
                className="h-auto flex-col gap-1 py-3"
                onClick={() => setResolutionType("dikeluarkan")}
              >
                <ArrowUpDownIcon className="size-5" />
                <span className="text-xs">Dikeluarkan</span>
              </Button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="resolution_reason">
                Alasan <span className="text-muted-foreground">(opsional)</span>
              </Label>
              <Input
                id="resolution_reason"
                value={resolutionReason}
                onChange={(e) => setResolutionReason(e.target.value)}
                placeholder={`Alasan ${resolutionType}`}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setResolveTarget(null)}
              disabled={resolving}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleResolve}
              disabled={resolving}
            >
              {resolving ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" /> Menyimpan...
                </>
              ) : (
                "Simpan Tindakan"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus perjanjian?</AlertDialogTitle>
            <AlertDialogDescription>
              Data perjanjian {deleteTarget?.student_name} akan dihapus.
              Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void confirmDelete()
              }}
              disabled={deleting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleting ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" /> Menghapus...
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

function SummaryItem({
  label,
  value,
  dotClass,
  valueClass,
  active,
  onClick,
}: {
  label: string
  value: number
  dotClass?: string
  valueClass?: string
  active?: boolean
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "group -mx-1.5 flex items-baseline gap-1.5 rounded-md px-1.5 py-0.5 transition-colors",
        "hover:bg-muted/70",
        active && "bg-muted"
      )}
    >
      {dotClass ? (
        <span className={cn("size-1.5 self-center rounded-full", dotClass)} />
      ) : null}
      <span
        className={cn(
          "text-base font-bold tracking-tight tabular-nums",
          valueClass
        )}
      >
        {value.toLocaleString("id-ID")}
      </span>
      <span className="text-[11px] font-medium text-muted-foreground">
        {label}
      </span>
    </button>
  )
}

function ViolationPhaseCard({
  title,
  description,
  tone,
  phase,
  maxPoints,
}: {
  title: string
  description: string
  tone: "muted" | "primary" | "warning"
  phase: { items: ViolationRecord[]; points: number }
  maxPoints?: number
}) {
  const toneClass = {
    muted: {
      card: "ring-foreground/10",
      dot: "bg-muted-foreground",
      points: "text-muted-foreground",
    },
    primary: {
      card: "ring-primary/30 bg-primary/[0.03]",
      dot: "bg-primary",
      points: "text-primary",
    },
    warning: {
      card: "ring-amber-500/30 bg-amber-500/[0.04]",
      dot: "bg-amber-500",
      points: "text-amber-600 dark:text-amber-400",
    },
  }[tone]

  const hasQuota = typeof maxPoints === "number" && maxPoints > 0
  const remaining = hasQuota ? Math.max(0, maxPoints - phase.points) : 0
  const overQuota = hasQuota && phase.points > maxPoints
  const quotaPercent = hasQuota
    ? Math.min(100, Math.round((phase.points / maxPoints) * 100))
    : 0

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-sm ring-1",
        toneClass.card
      )}
    >
      <div className="flex items-start justify-between gap-2 border-b border-border/60 px-3 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={cn("size-1.5 shrink-0 rounded-full", toneClass.dot)}
            />
            <p className="text-xs font-semibold text-foreground">{title}</p>
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground tabular-nums">
            {description}
          </p>
        </div>
        <div className="shrink-0 text-right">
          {hasQuota ? (
            <p
              className={cn(
                "text-lg font-bold tabular-nums",
                overQuota ? "text-destructive" : toneClass.points
              )}
            >
              {phase.points.toLocaleString("id-ID")}
              <span className="text-sm font-medium text-muted-foreground">
                /{maxPoints.toLocaleString("id-ID")}
              </span>
            </p>
          ) : (
            <p
              className={cn("text-lg font-bold tabular-nums", toneClass.points)}
            >
              {phase.points.toLocaleString("id-ID")}
            </p>
          )}
          <p className="text-[10px] text-muted-foreground">poin</p>
        </div>
      </div>
      {hasQuota ? (
        <div className="space-y-1.5 border-b border-border/60 px-3 py-2">
          <Progress
            value={quotaPercent}
            indicatorClassName={overQuota ? "bg-destructive" : "bg-primary"}
          />
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px]">
            <span className="text-muted-foreground tabular-nums">
              {phase.points.toLocaleString("id-ID")}/
              {maxPoints ? maxPoints.toLocaleString("id-ID") : "0"} poin
              terpakai
            </span>
            {overQuota ? (
              <span className="font-medium text-destructive tabular-nums">
                {(phase.points - (maxPoints ?? 0)).toLocaleString("id-ID")} poin
                melebihi batas
              </span>
            ) : (
              <span className="font-medium text-emerald-600 tabular-nums dark:text-emerald-400">
                sisa {remaining.toLocaleString("id-ID")} poin
              </span>
            )}
          </div>
        </div>
      ) : null}
      <div className="max-h-40 flex-1 overflow-y-auto px-3 py-2">
        {phase.items.length === 0 ? (
          <p className="py-2 text-xs text-muted-foreground">
            Tidak ada pelanggaran.
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {phase.items.map((v) => (
              <li key={v.id} className="py-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 text-xs font-medium break-words">
                    {v.violation_name}
                  </span>
                  <Badge
                    variant="secondary"
                    className="shrink-0 text-[10px] tabular-nums"
                  >
                    {v.points}
                  </Badge>
                </div>
                <span className="block text-[11px] text-muted-foreground">
                  {toDateInput(v.date)} · {v.classroom}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="border-t border-border/60 px-3 py-1.5 text-[11px] text-muted-foreground">
        {phase.items.length.toLocaleString("id-ID")} pelanggaran
      </div>
    </div>
  )
}

function PerjanjianRow({
  record,
  onEdit,
  onDelete,
  onResolve,
  onClick,
}: {
  record: PerjanjianRecord
  onEdit: () => void
  onDelete: () => void
  onResolve: () => void
  onClick: () => void
}) {
  const status = statusOf(record)
  const meta = statusMeta[status.key]
  const gained = gainedPoints(record)
  const max = Number(record.max_points ?? 10)
  const ratio = max > 0 ? Math.min(gained / max, 1) : 0
  const remaining = daysLeft(record)
  const isResolved = status.key === "tertindak"
  const isDanger = status.key === "bahaya"

  return (
    <li
      className={cn(
        "group rounded-lg border transition-colors focus-within:border-border hover:border-border hover:bg-card",
        isResolved
          ? "border-primary/30 bg-primary/5"
          : isDanger
            ? "border-destructive/30 bg-destructive/5"
            : "border-transparent border-b-border/70"
      )}
      onClick={onClick}
    >
      <div className="flex flex-col gap-2 px-1 py-2.5 sm:flex-row sm:items-center sm:gap-6 sm:px-3">
        {/* Identitas */}
        <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-[13px] font-semibold tracking-tight whitespace-nowrap">
            {record.student_name}
          </p>
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 text-[9px] font-bold tracking-wide uppercase",
              meta.text
            )}
          >
            <span className={cn("size-1.5 rounded-full", meta.dot)} />
            {isResolved
              ? `Tertindak · ${record.resolution === "dimutasi" ? "Dimutasi" : "Dikeluarkan"}`
              : meta.label}
          </span>
          <span className="text-[11px] whitespace-nowrap text-muted-foreground">
            · {record.student_class || "—"}
          </span>
        </div>

        {/* Pemakaian poin */}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {record.initial_points} →{" "}
              <span className="font-medium text-foreground">
                {record.current_points ?? 0}
              </span>
            </p>
            <p
              className={cn(
                "text-xs font-semibold tabular-nums",
                gained > max ? "text-destructive" : "text-foreground"
              )}
            >
              +{gained}
              <span className="font-normal text-muted-foreground">/{max}</span>
            </p>
          </div>
          <Progress
            value={ratio * 100}
            className="mt-1 h-1 bg-muted"
            indicatorClassName={cn(
              isResolved
                ? "bg-primary"
                : gained > max
                  ? "bg-destructive"
                  : ratio >= 0.7
                    ? "bg-attendance-sick"
                    : "bg-attendance-present"
            )}
          />
        </div>

        {/* Periode */}
        <div className="flex shrink-0 items-center gap-2 sm:w-40 sm:flex-col sm:items-end sm:gap-0">
          {isResolved && record.resolution_date ? (
            <p className="text-[11px] font-medium text-primary tabular-nums">
              {formatDateID(record.resolution_date)}
            </p>
          ) : (
            <p className="text-[11px] font-medium tabular-nums">
              {formatDateID(record.start_date)} —{" "}
              {formatDateID(record.end_date)}
            </p>
          )}
          {isResolved ? (
            <p className="text-[10px] text-primary sm:mt-0.5">
              <CheckCircleIcon className="inline size-3" /> Tertindak
            </p>
          ) : (
            <p
              className={cn(
                "text-[10px] tabular-nums sm:mt-0.5",
                remaining !== null && remaining <= 7 && remaining >= 0
                  ? "font-semibold text-attendance-sick"
                  : "text-muted-foreground"
              )}
            >
              {remaining === null
                ? "-"
                : remaining < 0
                  ? `Berakhir ${Math.abs(remaining)} hari lalu`
                  : remaining === 0
                    ? "Berakhir hari ini"
                    : `${remaining} hari tersisa`}
            </p>
          )}
        </div>

        {/* Aksi */}
        <div
          className="flex shrink-0 items-center gap-0.5"
          onClick={(event) => event.stopPropagation()}
        >
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground hover:text-foreground"
            title="Lihat detail pelanggaran"
            onClick={onClick}
          >
            <EyeIcon />
            <span className="sr-only">Lihat detail</span>
          </Button>
          {isResolved ? null : (
            <>
              {isDanger ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  title="Tindak lanjut"
                  onClick={onResolve}
                >
                  <ShieldAlertIcon />
                  <span className="sr-only">Tindak lanjut</span>
                </Button>
              ) : null}
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-foreground"
                title="Edit"
                onClick={onEdit}
              >
                <PencilIcon />
                <span className="sr-only">Edit</span>
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                title="Hapus"
                onClick={onDelete}
              >
                <Trash2Icon />
                <span className="sr-only">Hapus</span>
              </Button>
            </>
          )}
        </div>
      </div>
    </li>
  )
}

function EmptyState({
  searching,
  onCreate,
}: {
  searching: boolean
  onCreate: () => void
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-14 text-center">
      <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {searching ? (
          <ArrowUpDownIcon className="size-5" />
        ) : (
          <FileSignatureIcon className="size-5" />
        )}
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold">
          {searching
            ? "Tidak ada hasil yang cocok"
            : "Belum ada data perjanjian"}
        </p>
        <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
          {searching
            ? "Coba kata kunci lain — nama siswa atau kelas."
            : "Tambahkan siswa yang sedang menjalani perjanjian pembinaan untuk mulai memantau poinnya."}
        </p>
      </div>
      {!searching ? (
        <Button size="sm" className="gap-2" onClick={onCreate}>
          <PlusIcon className="size-4" />
          Tambah Perjanjian
        </Button>
      ) : null}
    </div>
  )
}

function formatDateID(value: string) {
  if (!value) return "-"
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date)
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
