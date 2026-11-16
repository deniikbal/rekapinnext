"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  ChevronDownIcon,
  DownloadIcon,
  EllipsisVerticalIcon,
  FileSpreadsheetIcon,
  FilterIcon,
  GraduationCapIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  QrCodeIcon,
  RotateCcwIcon,
  SchoolIcon,
  SearchIcon,
  ShieldIcon,
  Trash2Icon,
  UploadIcon,
  UserCheckIcon,
  UserRoundIcon,
  UserXIcon,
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
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

type StudentOrganizationRole =
  | "none"
  | "sekretaris"
  | "osis"
  | "class_captain"
  | "osis,sekretaris"

interface Student {
  id: number
  name: string
  nis: string | null
  nisn: string | null
  phone: string | null
  email: string | null
  classroom_id: number | null
  gender: string | null
  created_at: string
  updated_at: string
  is_chief: boolean
  is_osis: boolean
  organization_role: StudentOrganizationRole | null
  status: string
  photo: string | null
  pob: string | null
  dob: string | null
  address: string | null
  agama: string | null
  deleted_at: string | null
}

interface Classroom {
  id: number
  name: string
}

type ImportRow = {
  name: string
  nis: string
  nisn: string
  phone: string
  gender: string
  pob: string
  dob: string
  className: string
  classroomName: string
  classroomId: number | null
  valid: boolean
  error: string
}

type NisnUpdateRow = {
  nis: string
  nisn: string
  name: string
  valid: boolean
  error: string
}

type NisUpdateRow = {
  nisn: string
  nis: string
  name: string
  valid: boolean
  error: string
}

const initialForm = {
  name: "",
  nis: "",
  nisn: "",
  phone: "",
  gender: "",
  pob: "",
  dob: "",
  address: "",
  agama: "",
  classroom_id: "",
  is_chief: false,
  is_osis: false,
}

function toDateInputValue(value: string | null | undefined): string {
  if (!value) return ""
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value)
  if (match) return match[1]
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export default function DataSiswaPage() {
  const [students, setStudents] = useState<Student[]>([])
  const [deletedStudents, setDeletedStudents] = useState<Student[]>([])
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<"active" | "deleted">("active")
  const [searchTerm, setSearchTerm] = useState("")
  const [deletedSearchTerm, setDeletedSearchTerm] = useState("")
  const [classroomFilter, setClassroomFilter] = useState("ALL")
  const [deletedClassroomFilter, setDeletedClassroomFilter] = useState("ALL")
  const [genderFilter, setGenderFilter] = useState("ALL")
  const [roleFilter, setRoleFilter] = useState("ALL")
  const [currentPage, setCurrentPage] = useState(1)
  const [deletedCurrentPage, setDeletedCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [deletedPageSize, setDeletedPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [photoViewer, setPhotoViewer] = useState<{
    url: string
    name: string
  } | null>(null)
  const [qrStudent, setQrStudent] = useState<Student | null>(null)
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string>("")
  const [qrLoading, setQrLoading] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null)
  const [mutationStudent, setMutationStudent] = useState<Student | null>(null)
  const [mutationForm, setMutationForm] = useState({
    status: "mutasi",
    mutation_reason: "",
  })
  const [form, setForm] = useState(initialForm)
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isMutating, setIsMutating] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isImportOpen, setIsImportOpen] = useState(false)
  const [importRows, setImportRows] = useState<ImportRow[]>([])
  const [importFileName, setImportFileName] = useState("")
  const [isImporting, setIsImporting] = useState(false)
  const [isNisnImportOpen, setIsNisnImportOpen] = useState(false)
  const [nisnImportRows, setNisnImportRows] = useState<NisnUpdateRow[]>([])
  const [nisnImportFileName, setNisnImportFileName] = useState("")
  const [isNisnImporting, setIsNisnImporting] = useState(false)
  const [isNisImportOpen, setIsNisImportOpen] = useState(false)
  const [nisImportRows, setNisImportRows] = useState<NisUpdateRow[]>([])
  const [nisImportFileName, setNisImportFileName] = useState("")
  const [isNisImporting, setIsNisImporting] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [activeSelectedIds, setActiveSelectedIds] = useState<Set<number>>(
    new Set()
  )
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [activeBulkDeleteOpen, setActiveBulkDeleteOpen] = useState(false)
  const [bulkRoleOpen, setBulkRoleOpen] = useState(false)
  const [bulkRoleTarget, setBulkRoleTarget] =
    useState<StudentOrganizationRole>("none")
  const [isBulkRoleUpdating, setIsBulkRoleUpdating] = useState(false)
  const [isRestoring, setIsRestoring] = useState(false)

  useEffect(() => {
    const loadData = async () => {
      try {
        const [studentsResponse, deletedResponse, classroomsResponse] =
          await Promise.all([
            fetch("/api/students"),
            fetch("/api/students?deleted=true"),
            fetch("/api/classrooms"),
          ])

        if (studentsResponse.ok) {
          const data = await studentsResponse.json()
          setStudents(data)
        }

        if (deletedResponse.ok) {
          const data = await deletedResponse.json()
          setDeletedStudents(data)
        }

        if (classroomsResponse.ok) {
          const data = await classroomsResponse.json()
          setClassrooms(data)
        }
      } catch (error) {
        console.error("Error fetching student page data:", error)
        toast.error("Gagal memuat data siswa")
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const sortedClassrooms = useMemo(
    () =>
      [...classrooms].sort((a, b) =>
        a.name.localeCompare(b.name, "id", {
          numeric: true,
          sensitivity: "base",
        })
      ),
    [classrooms]
  )

  const classroomMap = useMemo(
    () =>
      new Map(
        sortedClassrooms.map((classroom) => [classroom.id, classroom.name])
      ),
    [sortedClassrooms]
  )

  const filteredStudents = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim()

    return [...students]
      .sort((a, b) => a.name.localeCompare(b.name, "id"))
      .filter((student) => {
        if (
          classroomFilter !== "ALL" &&
          String(student.classroom_id) !== classroomFilter
        ) {
          return false
        }

        if (genderFilter !== "ALL" && student.gender !== genderFilter) {
          return false
        }

        if (roleFilter !== "ALL") {
          if (roleFilter === "sekretaris" && !student.is_chief) return false
          if (roleFilter === "osis" && !student.is_osis) return false
          if (roleFilter === "none" && (student.is_chief || student.is_osis))
            return false
        }

        if (!keyword) return true

        return [
          student.name,
          student.nis,
          student.nisn,
          student.phone,
          student.email,
          student.address,
          classroomMap.get(student.classroom_id || 0),
          getGenderLabel(student.gender),
          getOrganizationRoleLabel(getStudentOrganizationRole(student)),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(keyword)
      })
  }, [
    students,
    searchTerm,
    classroomFilter,
    genderFilter,
    roleFilter,
    classroomMap,
  ])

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

  const deletedFilteredStudents = useMemo(() => {
    const keyword = deletedSearchTerm.toLowerCase().trim()
    return [...deletedStudents]
      .sort(
        (a, b) =>
          new Date(b.deleted_at || 0).getTime() -
          new Date(a.deleted_at || 0).getTime()
      )
      .filter((student) => {
        if (
          deletedClassroomFilter !== "ALL" &&
          String(student.classroom_id) !== deletedClassroomFilter
        )
          return false
        if (!keyword) return true
        return [
          student.name,
          student.nis,
          student.nisn,
          student.phone,
          classroomMap.get(student.classroom_id || 0),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(keyword)
      })
  }, [deletedStudents, deletedSearchTerm, deletedClassroomFilter, classroomMap])

  const statsSource =
    tab === "active" ? filteredStudents : deletedFilteredStudents

  const stats = useMemo(
    () => ({
      total: statsSource.length,
      male: statsSource.filter((student) => student.gender === "L").length,
      female: statsSource.filter((student) => student.gender === "P").length,
      classes: new Set(
        statsSource
          .map((student) => student.classroom_id)
          .filter((classroomId): classroomId is number => Boolean(classroomId))
      ).size,
    }),
    [statsSource]
  )

  const deletedTotalPages = Math.max(
    1,
    Math.ceil(deletedFilteredStudents.length / deletedPageSize)
  )
  const deletedSafePage = Math.min(deletedCurrentPage, deletedTotalPages)
  const deletedPageRange = buildPageRange(deletedSafePage, deletedTotalPages)
  const deletedPaginatedStudents = deletedFilteredStudents.slice(
    (deletedSafePage - 1) * deletedPageSize,
    deletedSafePage * deletedPageSize
  )
  const deletedPaginationFrom =
    deletedFilteredStudents.length === 0
      ? 0
      : (deletedSafePage - 1) * deletedPageSize + 1
  const deletedPaginationTo = Math.min(
    deletedSafePage * deletedPageSize,
    deletedFilteredStudents.length
  )
  const hasActiveFilter =
    searchTerm.trim() !== "" ||
    classroomFilter !== "ALL" ||
    genderFilter !== "ALL" ||
    roleFilter !== "ALL"

  function handleSearchChange(value: string) {
    setSearchTerm(value)
    setCurrentPage(1)
  }

  function handleClassroomFilterChange(value: string | null) {
    setClassroomFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handleGenderFilterChange(value: string | null) {
    setGenderFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handleRoleFilterChange(value: string | null) {
    setRoleFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handlePageSizeChange(value: string | null) {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setCurrentPage(1)
  }

  function resetFilters() {
    setSearchTerm("")
    setClassroomFilter("ALL")
    setGenderFilter("ALL")
    setRoleFilter("ALL")
    setCurrentPage(1)
    setActiveSelectedIds(new Set())
  }

  const handleRestore = async (ids: number[]) => {
    setIsRestoring(true)
    try {
      const res = await fetch("/api/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      })
      if (!res.ok) throw new Error("Gagal mengembalikan data")
      setDeletedStudents((prev) => prev.filter((s) => !ids.includes(s.id)))
      setStudents((prev) => [
        ...prev,
        ...deletedStudents.filter((s) => ids.includes(s.id)),
      ])
      setSelectedIds(new Set())
      toast.success(`${ids.length} siswa berhasil dikembalikan`)
    } catch {
      toast.error("Gagal mengembalikan data siswa")
    } finally {
      setIsRestoring(false)
    }
  }

  const handlePermanentDelete = async () => {
    if (!bulkDeleteOpen) return
    setIsDeleting(true)
    try {
      const res = await fetch("/api/students?permanent=true", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selectedIds] }),
      })
      if (!res.ok) throw new Error("Gagal menghapus permanen")
      setDeletedStudents((prev) => prev.filter((s) => !selectedIds.has(s.id)))
      toast.success(`${selectedIds.size} siswa dihapus permanen`)
      setSelectedIds(new Set())
      setBulkDeleteOpen(false)
    } catch {
      toast.error("Gagal menghapus data siswa")
    } finally {
      setIsDeleting(false)
    }
  }

  const handleBulkSoftDelete = async () => {
    if (!activeBulkDeleteOpen) return
    setIsDeleting(true)
    try {
      const res = await fetch("/api/students", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...activeSelectedIds] }),
      })
      if (!res.ok) throw new Error("Gagal menghapus data")
      setStudents((prev) => prev.filter((s) => !activeSelectedIds.has(s.id)))
      toast.success(`${activeSelectedIds.size} siswa berhasil dihapus`)
      setActiveSelectedIds(new Set())
      setActiveBulkDeleteOpen(false)
    } catch {
      toast.error("Gagal menghapus data siswa")
    } finally {
      setIsDeleting(false)
    }
  }

  const handleBulkSetRole = async () => {
    setIsBulkRoleUpdating(true)
    try {
      const res = await fetch("/api/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_role",
          ids: [...activeSelectedIds],
          role: bulkRoleTarget,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal mengubah peran")

      setStudents((prev) =>
        prev.map((s) =>
          activeSelectedIds.has(s.id)
            ? {
                ...s,
                organization_role: bulkRoleTarget,
                is_chief: bulkRoleTarget === "sekretaris",
              }
            : s
        )
      )

      const label =
        bulkRoleTarget === "sekretaris"
          ? "Sekretaris"
          : bulkRoleTarget === "osis"
            ? "OSIS"
            : "Tidak ada"
      toast.success(`${data.count} siswa diubah menjadi ${label}`)
      setActiveSelectedIds(new Set())
      setBulkRoleOpen(false)
    } catch {
      toast.error("Gagal mengubah peran siswa")
    } finally {
      setIsBulkRoleUpdating(false)
    }
  }

  const openCreateForm = () => {
    setEditingStudent(null)
    setForm(initialForm)
    setFormError("")
    setIsFormOpen(true)
  }

  const openEditForm = (student: Student) => {
    setEditingStudent(student)
    setForm({
      name: student.name,
      nis: student.nis || "",
      nisn: student.nisn || "",
      phone: student.phone || "",
      gender: student.gender || "",
      pob: student.pob || "",
      dob: toDateInputValue(student.dob),
      address: student.address || "",
      agama: student.agama || "",
      classroom_id: student.classroom_id ? String(student.classroom_id) : "",
      is_chief: student.is_chief,
      is_osis: student.is_osis,
    })
    setFormError("")
    setIsFormOpen(true)
  }

  const handleSubmitStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError("")
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/students", {
        method: editingStudent ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingStudent?.id,
          name: form.name,
          nis: form.nis,
          nisn: form.nisn,
          phone: form.phone,
          gender: form.gender,
          pob: form.pob,
          dob: form.dob,
          address: form.address,
          agama: form.agama,
          classroom_id: form.classroom_id,
          is_chief: form.is_chief,
          is_osis: form.is_osis,
          organization_role: form.is_osis
            ? form.is_chief
              ? "osis,sekretaris"
              : "osis"
            : form.is_chief
              ? "sekretaris"
              : "none",
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        const message = data.error || "Gagal menyimpan siswa"
        setFormError(message)
        toast.error(message)
        return
      }

      if (editingStudent) {
        setStudents((currentStudents) =>
          currentStudents.map((student) =>
            student.id === editingStudent.id ? data : student
          )
        )
      } else {
        setStudents((currentStudents) => [data, ...currentStudents])
        setCurrentPage(1)
      }

      toast.success(
        editingStudent
          ? "Data siswa berhasil diperbarui"
          : "Siswa berhasil ditambahkan"
      )
      setForm(initialForm)
      setEditingStudent(null)
      setIsFormOpen(false)
    } catch (error) {
      console.error("Error saving student:", error)
      setFormError("Terjadi kesalahan saat menyimpan siswa")
      toast.error("Terjadi kesalahan saat menyimpan siswa")
    } finally {
      setIsSubmitting(false)
    }
  }

  const openMutationForm = (student: Student) => {
    setMutationStudent(student)
    setMutationForm({
      status: "mutasi",
      mutation_reason: "",
    })
  }

  const handleMutationStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!mutationStudent) return

    if (!mutationForm.mutation_reason.trim()) {
      toast.error("Alasan wajib diisi")
      return
    }

    setIsMutating(true)
    try {
      const response = await fetch("/api/students", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: mutationStudent.id,
          name: mutationStudent.name,
          nis: mutationStudent.nis,
          nisn: mutationStudent.nisn,
          phone: mutationStudent.phone,
          gender: mutationStudent.gender,
          pob: mutationStudent.pob,
          dob: mutationStudent.dob,
          classroom_id: mutationStudent.classroom_id,
          is_chief: mutationStudent.is_chief,
          is_osis: mutationStudent.is_osis,
          organization_role: getStudentOrganizationRole(mutationStudent),
          status: mutationForm.status,
          mutation_reason: mutationForm.mutation_reason,
          mutation_date: new Date().toISOString().slice(0, 10),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memproses mutasi/keluar")
        return
      }

      setStudents((currentStudents) =>
        currentStudents.filter((student) => student.id !== mutationStudent.id)
      )
      toast.success(
        mutationForm.status === "mutasi"
          ? "Siswa berhasil dimutasi"
          : "Siswa berhasil ditandai keluar"
      )
      setMutationStudent(null)
      setMutationForm({ status: "mutasi", mutation_reason: "" })
    } catch (error) {
      console.error("Error mutating student:", error)
      toast.error("Terjadi kesalahan saat memproses mutasi/keluar")
    } finally {
      setIsMutating(false)
    }
  }

  const handleDeleteStudent = async () => {
    if (!deletingStudent) return

    setIsDeleting(true)
    try {
      const response = await fetch("/api/students", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingStudent.id }),
      })

      if (!response.ok) {
        toast.error("Gagal menghapus siswa")
        return
      }

      setStudents((currentStudents) =>
        currentStudents.filter((student) => student.id !== deletingStudent.id)
      )
      toast.success("Siswa berhasil dihapus")
      setDeletingStudent(null)
    } catch (error) {
      console.error("Error deleting student:", error)
      toast.error("Terjadi kesalahan saat menghapus siswa")
    } finally {
      setIsDeleting(false)
    }
  }

  const validImportRows = useMemo(
    () => importRows.filter((row) => row.valid),
    [importRows]
  )

  async function handleImportFile(file: File | null) {
    if (!file) return

    setImportFileName(file.name)
    try {
      const rows = await readStudentExcel(file, sortedClassrooms)
      setImportRows(rows)
      if (rows.length > 0) {
        toast.success(
          `Berhasil membaca ${rows.length.toLocaleString("id-ID")} baris dari Excel`
        )
      }
    } catch (error) {
      console.error(error)
      setImportRows([])
      toast.error("Gagal membaca file Excel")
    }
  }

  async function downloadImportTemplate() {
    const { default: ExcelJS } = await import("exceljs")
    const { saveAs } = await import("file-saver")
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet("Template Import Siswa")

    worksheet.columns = [
      { header: "nama", key: "nama", width: 32 },
      { header: "nis", key: "nis", width: 18 },
      { header: "nisn", key: "nisn", width: 18 },
      { header: "jenis_kelamin", key: "jenis_kelamin", width: 16 },
      { header: "tempat_lahir", key: "tempat_lahir", width: 20 },
      { header: "tanggal_lahir", key: "tanggal_lahir", width: 16 },
      { header: "no_hp", key: "no_hp", width: 18 },
      { header: "kelas", key: "kelas", width: 24 },
    ]
    worksheet.addRow({
      nama: "Contoh Nama Siswa",
      nis: "12345",
      nisn: "0012345678",
      jenis_kelamin: "L",
      tempat_lahir: "Jakarta",
      tanggal_lahir: "2008-01-15",
      no_hp: "081234567890",
      kelas: sortedClassrooms[0]?.name || "X MIPA 1",
    })
    worksheet.getRow(1).font = { bold: true }

    const buffer = await workbook.xlsx.writeBuffer()
    saveAs(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      "template-import-siswa.xlsx"
    )
  }

  function openQrModal(student: Student) {
    setQrStudent(student)
    setQrPreviewUrl("")
    if (!student.nis || !student.nis.trim()) {
      setQrLoading(false)
      return
    }
    setQrLoading(true)
    fetch(`/api/students/qrcode?student_id=${student.id}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error || "Gagal membuat QR code")
        }
        const blob = await res.blob()
        setQrPreviewUrl(URL.createObjectURL(blob))
      })
      .catch((err) => {
        toast.error(err instanceof Error ? err.message : "Gagal membuat QR")
        setQrStudent(null)
      })
      .finally(() => setQrLoading(false))
  }

  function downloadStudentQr(student: Student) {
    if (!student.nis || !student.nis.trim()) {
      toast.error("Siswa ini belum memiliki NIS")
      return
    }
    const anchor = document.createElement("a")
    anchor.href = `/api/students/qrcode?student_id=${student.id}`
    anchor.download = `${student.nis}-${student.name}.png`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  }

  function closeQrModal() {
    if (qrPreviewUrl) URL.revokeObjectURL(qrPreviewUrl)
    setQrPreviewUrl("")
    setQrStudent(null)
  }

  function downloadStudentQrCodes() {
    const params = new URLSearchParams()
    params.set("classroom_id", classroomFilter === "ALL" ? "ALL" : classroomFilter)

    const anchor = document.createElement("a")
    anchor.href = `/api/students/qrcode?${params.toString()}`
    anchor.download = "qr-nis.zip"
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()

    toast.success(
      classroomFilter === "ALL"
        ? "Menyiapkan QR untuk semua siswa (semua kelas)..."
        : "Menyiapkan QR untuk kelas terpilih..."
    )
  }

  function exportStudentsKtp() {
    const params = new URLSearchParams()
    if (searchTerm.trim()) params.set("q", searchTerm.trim())
    if (classroomFilter !== "ALL") params.set("classroom_id", classroomFilter)
    if (genderFilter !== "ALL") params.set("gender", genderFilter)

    const anchor = document.createElement("a")
    anchor.href = `/api/students/export-ktp?${params.toString()}`
    anchor.download = "data-ktp-siswa.xlsx"
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()

    toast.success("Menyiapkan export data KTP (per kelas)...")
  }

  function exportStudentsToExcel() {
    const params = new URLSearchParams()
    if (searchTerm.trim()) params.set("q", searchTerm.trim())
    if (classroomFilter !== "ALL") params.set("classroom_id", classroomFilter)
    if (genderFilter !== "ALL") params.set("gender", genderFilter)
    if (roleFilter !== "ALL") params.set("role", roleFilter)

    const anchor = document.createElement("a")
    anchor.href = `/api/students/export?${params.toString()}`
    anchor.download = "data-siswa.xlsx"
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()

    toast.success(
      `Berhasil mengekspor ${filteredStudents.length.toLocaleString("id-ID")} siswa`
    )
  }

  async function handleImportSubmit() {
    setIsImporting(true)
    try {
      const students = validImportRows.map((row) => ({
        name: row.name,
        nis: row.nis || undefined,
        nisn: row.nisn || undefined,
        phone: row.phone || undefined,
        gender: row.gender || undefined,
        pob: row.pob || undefined,
        dob: row.dob || undefined,
        classroom_id: row.classroomId || undefined,
      }))

      const response = await fetch("/api/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ students }),
      })

      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal mengimport data siswa")
        return
      }

      toast.success(
        `Berhasil mengimport ${Number(data.imported).toLocaleString("id-ID")} siswa`
      )

      const studentsResponse = await fetch("/api/students")
      if (studentsResponse.ok) {
        setStudents(await studentsResponse.json())
      }

      setImportRows([])
      setImportFileName("")
      setIsImportOpen(false)
    } catch (error) {
      console.error("Error importing students:", error)
      toast.error("Terjadi kesalahan saat mengimport data siswa")
    } finally {
      setIsImporting(false)
    }
  }

  const validNisnImportRows = useMemo(
    () => nisnImportRows.filter((row) => row.valid),
    [nisnImportRows]
  )

  async function downloadNisnUpdateTemplate() {
    const { default: ExcelJS } = await import("exceljs")
    const { saveAs } = await import("file-saver")
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet("Update NISN")

    worksheet.columns = [
      { header: "nis", key: "nis", width: 18 },
      { header: "nama", key: "nama", width: 32 },
      { header: "nisn", key: "nisn", width: 18 },
    ]

    const sorted = [...students]
      .filter((s) => s.nis)
      .sort((a, b) => {
        const kelasA = classroomMap.get(a.classroom_id || 0) || ""
        const kelasB = classroomMap.get(b.classroom_id || 0) || ""
        return kelasA.localeCompare(kelasB, "id", {
          numeric: true,
          sensitivity: "base",
        })
      })

    for (const s of sorted) {
      worksheet.addRow({
        nis: s.nis || "",
        nama: s.name,
        nisn: s.nisn || "",
      })
    }

    worksheet.getRow(1).font = { bold: true }
    const buffer = await workbook.xlsx.writeBuffer()
    saveAs(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      "template-update-nisn.xlsx"
    )
  }

  async function handleNisnImportFile(file: File | null) {
    if (!file) return

    setNisnImportFileName(file.name)
    try {
      const { default: ExcelJS } = await import("exceljs")
      const workbook = new ExcelJS.Workbook()
      await workbook.xlsx.load(await file.arrayBuffer())
      const worksheet = workbook.worksheets[0]
      if (!worksheet) {
        setNisnImportRows([])
        toast.error("File Excel kosong")
        return
      }

      const rows: NisnUpdateRow[] = []
      worksheet.eachRow((row, rowNumber) => {
        const values = row.values as Array<unknown>
        const nis = getCellText(values[1])
        const nama = getCellText(values[2])
        const nisn = getCellText(values[3])

        if (rowNumber === 1 && normalize(nis) === "nis") return
        if (!nis && !nisn) return

        const existing = students.find((s) => s.nis === nis)
        const errors: string[] = []
        if (!nis) errors.push("NIS kosong")
        if (!nisn) errors.push("NISN kosong")
        if (nis && !existing) errors.push("NIS tidak ditemukan")

        rows.push({
          nis: nis || "",
          nisn: nisn || "",
          name: existing?.name || nama || "-",
          valid: errors.length === 0,
          error: errors.join(", "),
        })
      })

      setNisnImportRows(rows)
      if (rows.length > 0) {
        toast.success(
          `Berhasil membaca ${rows.length.toLocaleString("id-ID")} baris dari Excel`
        )
      }
    } catch (error) {
      console.error(error)
      setNisnImportRows([])
      toast.error("Gagal membaca file Excel")
    }
  }

  async function handleNisnImportSubmit() {
    setIsNisnImporting(true)
    try {
      const data = validNisnImportRows.map((row) => ({
        nis: row.nis,
        nisn: row.nisn,
      }))

      const response = await fetch("/api/students/update-nisn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data }),
      })

      const result = await response.json()

      if (!response.ok) {
        toast.error(result.error || "Gagal mengupdate NISN")
        return
      }

      let msg = `${result.updated} NISN berhasil diupdate`
      if (result.notFound > 0) msg += `, ${result.notFound} NIS tidak ditemukan`
      toast.success(msg)

      const studentsResponse = await fetch("/api/students")
      if (studentsResponse.ok) {
        setStudents(await studentsResponse.json())
      }

      setNisnImportRows([])
      setNisnImportFileName("")
      setIsNisnImportOpen(false)
    } catch (error) {
      console.error("Error updating NISN:", error)
      toast.error("Terjadi kesalahan saat mengupdate NISN")
    } finally {
      setIsNisnImporting(false)
    }
  }

  const validNisImportRows = useMemo(
    () => nisImportRows.filter((row) => row.valid),
    [nisImportRows]
  )

  async function downloadNisUpdateTemplate() {
    const { default: ExcelJS } = await import("exceljs")
    const { saveAs } = await import("file-saver")
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet("Update NIS")

    worksheet.columns = [
      { header: "nisn", key: "nisn", width: 18, style: { numFmt: "@" } },
      { header: "nama", key: "nama", width: 32 },
      { header: "nis", key: "nis", width: 18, style: { numFmt: "@" } },
    ]

    const sorted = [...students]
      .filter((s) => s.nisn && !s.nis)
      .sort((a, b) => a.name.localeCompare(b.name, "id"))

    for (const s of sorted) {
      worksheet.addRow({
        nisn: s.nisn || "",
        nama: s.name,
        nis: s.nis || "",
      })
    }

    worksheet.getRow(1).font = { bold: true }
    const buffer = await workbook.xlsx.writeBuffer()
    saveAs(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      "template-update-nis.xlsx"
    )
  }

  async function handleNisImportFile(file: File | null) {
    if (!file) return

    setNisImportFileName(file.name)
    try {
      const { default: ExcelJS } = await import("exceljs")
      const workbook = new ExcelJS.Workbook()
      await workbook.xlsx.load(await file.arrayBuffer())
      const worksheet = workbook.worksheets[0]
      if (!worksheet) {
        setNisImportRows([])
        toast.error("File Excel kosong")
        return
      }

      const rows: NisUpdateRow[] = []
      worksheet.eachRow((row, rowNumber) => {
        const values = row.values as Array<unknown>
        const nisn = getCellText(values[1])
        const nama = getCellText(values[2])
        const nis = getCellText(values[3])

        if (rowNumber === 1 && normalize(nisn) === "nisn") return
        if (!nisn && !nis) return

        const existing = students.find((s) => s.nisn === nisn)
        const errors: string[] = []
        if (!nisn) errors.push("NISN kosong")
        if (!nis) errors.push("NIS kosong")
        if (nisn && !existing) errors.push("NISN tidak ditemukan")

        rows.push({
          nisn: nisn || "",
          nis: nis || "",
          name: existing?.name || nama || "-",
          valid: errors.length === 0,
          error: errors.join(", "),
        })
      })

      setNisImportRows(rows)
      if (rows.length > 0) {
        toast.success(
          `Berhasil membaca ${rows.length.toLocaleString("id-ID")} baris dari Excel`
        )
      }
    } catch (error) {
      console.error(error)
      setNisImportRows([])
      toast.error("Gagal membaca file Excel")
    }
  }

  async function handleNisImportSubmit() {
    setIsNisImporting(true)
    try {
      const data = validNisImportRows.map((row) => ({
        nisn: row.nisn,
        nis: row.nis,
      }))

      const response = await fetch("/api/students/update-nis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data }),
      })

      const result = await response.json()

      if (!response.ok) {
        toast.error(result.error || "Gagal mengupdate NIS")
        return
      }

      let msg = `${result.updated} NIS berhasil diupdate`
      if (result.notFound > 0)
        msg += `, ${result.notFound} NISN tidak ditemukan`
      toast.success(msg)

      const studentsResponse = await fetch("/api/students")
      if (studentsResponse.ok) {
        setStudents(await studentsResponse.json())
      }

      setNisImportRows([])
      setNisImportFileName("")
      setIsNisImportOpen(false)
    } catch (error) {
      console.error("Error updating NIS:", error)
      toast.error("Terjadi kesalahan saat mengupdate NIS")
    } finally {
      setIsNisImporting(false)
    }
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Data Siswa
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola data identitas, kelas, status, dan peran siswa aktif &amp;
            non-aktif.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Siswa"
            value={stats.total}
            description="Total siswa terdaftar (aktif & non-aktif)"
            icon={UsersIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Laki-laki"
            value={stats.male}
            description="Total siswa laki-laki"
            icon={UserRoundIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Perempuan"
            value={stats.female}
            description="Total siswa perempuan"
            icon={UserRoundIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Kelas Terisi"
            value={stats.classes}
            description="Kelas dengan siswa aktif"
            icon={SchoolIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
        </section>

        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as "active" | "deleted")
            setSelectedIds(new Set())
            setActiveSelectedIds(new Set())
          }}
        >
          <TabsList variant="line">
            <TabsTrigger value="active">Aktif</TabsTrigger>
            <TabsTrigger value="deleted">Non Aktif</TabsTrigger>
          </TabsList>

          <TabsContent value="active">
            <Card>
              <CardHeader className="border-b">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <CardTitle>Daftar Siswa</CardTitle>
                      <Badge variant="secondary" className="font-normal">
                        {filteredStudents.length} hasil
                      </Badge>
                    </div>
                    <CardDescription>
                      Cari dan filter siswa berdasarkan kelas, jenis kelamin,
                      atau peran.
                    </CardDescription>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row md:shrink-0">
                    {activeSelectedIds.size > 0 ? (
                      <>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" className="gap-2">
                              <UserCheckIcon className="size-4" />
                              Ubah Peran ({activeSelectedIds.size})
                              <ChevronDownIcon className="size-3.5 opacity-50" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                setBulkRoleTarget("sekretaris")
                                setBulkRoleOpen(true)
                              }}
                            >
                              <ShieldIcon className="size-4" />
                              Jadikan Sekretaris
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setBulkRoleTarget("osis")
                                setBulkRoleOpen(true)
                              }}
                            >
                              <UsersIcon className="size-4" />
                              Jadikan OSIS
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setBulkRoleTarget("none")
                                setBulkRoleOpen(true)
                              }}
                            >
                              <UserXIcon className="size-4" />
                              Hapus Peran
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                        <Button
                          variant="destructive"
                          className="gap-2"
                          onClick={() => setActiveBulkDeleteOpen(true)}
                        >
                          <Trash2Icon className="size-4" />
                          Hapus ({activeSelectedIds.size})
                        </Button>
                      </>
                    ) : null}
                    <Button className="gap-2" onClick={openCreateForm}>
                      <PlusIcon className="size-4" />
                      Tambah Siswa
                    </Button>
                    <div className="ml-auto">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="destructive" size="icon">
                            <EllipsisVerticalIcon className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={exportStudentsToExcel}>
                            <DownloadIcon className="size-4" />
                            Export Excel
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={downloadStudentQrCodes}>
                            <QrCodeIcon className="size-4" />
                            Download QR NIS (ZIP)
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={exportStudentsKtp}>
                            <DownloadIcon className="size-4" />
                            Download Data KTP (Excel)
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setIsNisImportOpen(true)}
                          >
                            <UploadIcon className="size-4" />
                            Import NIS
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setIsNisnImportOpen(true)}
                          >
                            <UploadIcon className="size-4" />
                            Import NISN
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setIsImportOpen(true)}
                          >
                            <UploadIcon className="size-4" />
                            Import Excel
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-12">
                  <div className="relative md:col-span-4">
                    <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Cari nama, NIS, kelas..."
                      value={searchTerm}
                      onChange={(event) =>
                        handleSearchChange(event.target.value)
                      }
                      className="pl-8"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <Select
                      value={classroomFilter}
                      onValueChange={handleClassroomFilterChange}
                    >
                      <SelectTrigger className="w-full">
                        <div className="flex items-center gap-2 truncate">
                          <FilterIcon className="size-4 text-muted-foreground" />
                          <SelectValue placeholder="Semua Kelas" />
                        </div>
                      </SelectTrigger>
                      <SelectContent align="start">
                        <SelectItem value="ALL">Semua Kelas</SelectItem>
                        {sortedClassrooms.map((classroom) => (
                          <SelectItem
                            key={classroom.id}
                            value={String(classroom.id)}
                          >
                            {classroom.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="md:col-span-2">
                    <Select
                      value={genderFilter}
                      onValueChange={handleGenderFilterChange}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Gender" />
                      </SelectTrigger>
                      <SelectContent align="start">
                        <SelectItem value="ALL">Semua Gender</SelectItem>
                        <SelectItem value="L">Laki-laki</SelectItem>
                        <SelectItem value="P">Perempuan</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="md:col-span-2">
                    <Select
                      value={roleFilter}
                      onValueChange={handleRoleFilterChange}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Peran" />
                      </SelectTrigger>
                      <SelectContent align="start">
                        <SelectItem value="ALL">Semua Peran</SelectItem>
                        <SelectItem value="sekretaris">Sekretaris</SelectItem>
                        <SelectItem value="osis">OSIS</SelectItem>
                        <SelectItem value="none">Tidak ada</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="md:col-span-1">
                    <Button
                      variant="outline"
                      className="w-full gap-2"
                      onClick={resetFilters}
                      disabled={!hasActiveFilter}
                    >
                      <RotateCcwIcon className="size-4" />
                      <span className="sr-only md:not-sr-only">Reset</span>
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-hidden rounded-sm border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableHead className="w-10">
                          <Checkbox
                            checked={
                              paginatedStudents.length > 0 &&
                              activeSelectedIds.size ===
                                paginatedStudents.length
                            }
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setActiveSelectedIds(
                                  new Set(paginatedStudents.map((s) => s.id))
                                )
                              } else {
                                setActiveSelectedIds(new Set())
                              }
                            }}
                            aria-label="Pilih semua"
                          />
                        </TableHead>
                        <TableHead className="w-12 text-center">#</TableHead>
                        <TableHead>Nama</TableHead>
                        <TableHead>NIS</TableHead>
                        <TableHead>NISN</TableHead>
                        <TableHead>No HP</TableHead>
                        <TableHead>Alamat</TableHead>
                        <TableHead>Gender</TableHead>
                        <TableHead>Kelas</TableHead>
                        <TableHead className="w-32 text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading ? (
                        <TableRow>
                          <TableCell colSpan={10} className="h-32 text-center">
                            <div className="flex items-center justify-center gap-2 text-muted-foreground">
                              <Loader2Icon className="size-4 animate-spin" />
                              Memuat data...
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : filteredStudents.length === 0 ? (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={10} className="h-48 text-center">
                            <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                              <div className="rounded-full bg-muted p-4">
                                <GraduationCapIcon className="size-7" />
                              </div>
                              <div className="space-y-1">
                                <div className="font-medium text-foreground">
                                  {hasActiveFilter
                                    ? "Tidak ada hasil yang cocok"
                                    : "Belum ada data siswa"}
                                </div>
                                <p className="text-sm">
                                  {hasActiveFilter
                                    ? "Coba ubah kata kunci atau atur ulang filter."
                                    : "Tambahkan data siswa untuk mulai."}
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
                        paginatedStudents.map((student, index) => {
                          return (
                            <TableRow
                              key={student.id}
                              className="transition-colors hover:bg-muted/40"
                            >
                              <TableCell>
                                <Checkbox
                                  checked={activeSelectedIds.has(student.id)}
                                  onCheckedChange={(checked) => {
                                    setActiveSelectedIds((prev) => {
                                      const next = new Set(prev)
                                      if (checked) next.add(student.id)
                                      else next.delete(student.id)
                                      return next
                                    })
                                  }}
                                  aria-label={`Pilih ${student.name}`}
                                />
                              </TableCell>
                              <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                                {(safeCurrentPage - 1) * pageSize + index + 1}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={
                                      student.photo
                                        ? () =>
                                            setPhotoViewer({
                                              url: student.photo!,
                                              name: student.name,
                                            })
                                        : undefined
                                    }
                                    aria-label={
                                      student.photo
                                        ? `Lihat foto ${student.name}`
                                        : undefined
                                    }
                                    className={
                                      student.photo
                                        ? "cursor-zoom-in rounded-full transition active:scale-95"
                                        : "cursor-default"
                                    }
                                  >
                                    <Avatar size="sm">
                                      {student.photo ? (
                                        <AvatarImage
                                          src={student.photo}
                                          alt={student.name}
                                        />
                                      ) : null}
                                      <AvatarFallback
                                        className={cn(
                                          "text-xs font-medium",
                                          student.gender === "L"
                                            ? "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                                            : "bg-pink-500/15 text-pink-700 dark:text-pink-300"
                                        )}
                                      >
                                        {getInitials(student.name)}
                                      </AvatarFallback>
                                    </Avatar>
                                  </button>
                                  <div className="min-w-0">
                                    <p className="truncate font-medium">
                                      {student.name}
                                    </p>
                                    <p className="truncate text-xs text-muted-foreground">
                                      {(() => {
                                        const isOsis = student.is_osis
                                        const isSekretaris = student.is_chief
                                        if (!isOsis && !isSekretaris) return "-"
                                        return (
                                          <span className="inline-flex flex-wrap gap-0.5">
                                            {isOsis ? (
                                              <Badge
                                                variant="secondary"
                                                className="mt-0.5 inline-flex bg-blue-500/10 font-normal text-blue-700 dark:text-blue-300"
                                              >
                                                OSIS
                                              </Badge>
                                            ) : null}
                                            {isSekretaris ? (
                                              <Badge
                                                variant="secondary"
                                                className="mt-0.5 inline-flex bg-orange-500/10 font-normal text-orange-700 dark:text-orange-300"
                                              >
                                                Sekretaris
                                              </Badge>
                                            ) : null}
                                          </span>
                                        )
                                      })()}
                                    </p>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="font-mono text-xs text-muted-foreground">
                                {student.nis || "-"}
                              </TableCell>
                              <TableCell className="font-mono text-xs text-muted-foreground">
                                {student.nisn || "-"}
                              </TableCell>
                              <TableCell className="font-mono text-xs text-muted-foreground">
                                {student.phone || "-"}
                              </TableCell>
                              <TableCell className="w-[240px] min-w-[200px] align-top text-xs text-muted-foreground">
                                {student.address ? (
                                  <span className="block [overflow-wrap:anywhere] whitespace-normal">
                                    {student.address}
                                  </span>
                                ) : (
                                  "-"
                                )}
                              </TableCell>
                              <TableCell>
                                <GenderBadge gender={student.gender} />
                              </TableCell>
                              <TableCell>
                                {student.classroom_id ? (
                                  <Badge
                                    variant="outline"
                                    className="font-normal"
                                  >
                                    {classroomMap.get(student.classroom_id) ||
                                      `Kelas ${student.classroom_id}`}
                                  </Badge>
                                ) : (
                                  <span className="text-sm text-muted-foreground">
                                    -
                                  </span>
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="flex justify-end gap-1.5">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => openQrModal(student)}
                                    title="QR NIS"
                                  >
                                    <QrCodeIcon className="size-4" />
                                    <span className="sr-only">QR NIS</span>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => openEditForm(student)}
                                  >
                                    <PencilIcon className="size-4" />
                                    <span className="sr-only">Edit</span>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => openMutationForm(student)}
                                  >
                                    <UserXIcon className="size-4" />
                                    <span className="sr-only">
                                      Mutasi/Keluar
                                    </span>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    onClick={() => setDeletingStudent(student)}
                                  >
                                    <Trash2Icon className="size-4" />
                                    <span className="sr-only">Hapus</span>
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          )
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>

                <div className="mt-4 flex flex-col items-center justify-between gap-3 md:flex-row">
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
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="deleted">
            <Card>
              <CardHeader className="border-b">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <CardTitle>Data Non Aktif</CardTitle>
                      <Badge variant="secondary" className="font-normal">
                        {deletedFilteredStudents.length} data
                      </Badge>
                    </div>
                    <CardDescription>
                      Data siswa yang sudah dihapus (soft delete).
                    </CardDescription>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row md:shrink-0">
                    {selectedIds.size > 0 ? (
                      <Button
                        variant="default"
                        className="gap-2"
                        onClick={() => handleRestore([...selectedIds])}
                        disabled={isRestoring}
                      >
                        {isRestoring ? (
                          <Loader2Icon className="size-4 animate-spin" />
                        ) : (
                          <RotateCcwIcon className="size-4" />
                        )}
                        Kembalikan ({selectedIds.size})
                      </Button>
                    ) : null}
                    {selectedIds.size > 0 ? (
                      <Button
                        variant="destructive"
                        className="gap-2"
                        onClick={() => setBulkDeleteOpen(true)}
                      >
                        <Trash2Icon className="size-4" />
                        Hapus Permanen ({selectedIds.size})
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-12">
                  <div className="relative md:col-span-5">
                    <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Cari nama, NIS..."
                      value={deletedSearchTerm}
                      onChange={(e) => {
                        setDeletedSearchTerm(e.target.value)
                        setDeletedCurrentPage(1)
                      }}
                      className="pl-8"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <Select
                      value={deletedClassroomFilter}
                      onValueChange={(v) => {
                        setDeletedClassroomFilter(v || "ALL")
                        setDeletedCurrentPage(1)
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <div className="flex items-center gap-2 truncate">
                          <FilterIcon className="size-4 shrink-0 text-muted-foreground" />
                          <SelectValue placeholder="Semua Kelas" />
                        </div>
                      </SelectTrigger>
                      <SelectContent align="start">
                        <SelectItem value="ALL">Semua Kelas</SelectItem>
                        {sortedClassrooms.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="md:col-span-3">
                    <Button
                      variant="outline"
                      className="w-full gap-2"
                      onClick={() => {
                        setDeletedSearchTerm("")
                        setDeletedClassroomFilter("ALL")
                        setDeletedCurrentPage(1)
                      }}
                      disabled={
                        deletedSearchTerm.trim() === "" &&
                        deletedClassroomFilter === "ALL"
                      }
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
                        <TableHead className="w-10">
                          <Checkbox
                            checked={
                              deletedPaginatedStudents.length > 0 &&
                              selectedIds.size ===
                                deletedPaginatedStudents.length
                            }
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedIds(
                                  new Set(
                                    deletedPaginatedStudents.map((s) => s.id)
                                  )
                                )
                              } else {
                                setSelectedIds(new Set())
                              }
                            }}
                            aria-label="Pilih semua"
                          />
                        </TableHead>
                        <TableHead className="w-12 text-center">#</TableHead>
                        <TableHead>Nama</TableHead>
                        <TableHead>NIS</TableHead>
                        <TableHead>NISN</TableHead>
                        <TableHead>Gender</TableHead>
                        <TableHead>Kelas</TableHead>
                        <TableHead>Dihapus Pada</TableHead>
                        <TableHead className="w-40 text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading ? (
                        <TableRow>
                          <TableCell colSpan={8} className="h-32 text-center">
                            <div className="flex items-center justify-center gap-2 text-muted-foreground">
                              <Loader2Icon className="size-4 animate-spin" />
                              Memuat data...
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : deletedFilteredStudents.length === 0 ? (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={8} className="h-48 text-center">
                            <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                              <div className="rounded-full bg-muted p-4">
                                <GraduationCapIcon className="size-7" />
                              </div>
                              <div className="space-y-1">
                                <div className="font-medium text-foreground">
                                  {deletedSearchTerm.trim()
                                    ? "Tidak ada hasil yang cocok"
                                    : "Tidak ada data non aktif"}
                                </div>
                                <p className="text-sm">
                                  {deletedSearchTerm.trim()
                                    ? "Coba ubah kata kunci."
                                    : "Data yang dihapus akan muncul di sini."}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        deletedPaginatedStudents.map((student, index) => (
                          <TableRow
                            key={student.id}
                            className="transition-colors hover:bg-muted/40"
                          >
                            <TableCell>
                              <Checkbox
                                checked={selectedIds.has(student.id)}
                                onCheckedChange={(checked) => {
                                  setSelectedIds((prev) => {
                                    const next = new Set(prev)
                                    if (checked) next.add(student.id)
                                    else next.delete(student.id)
                                    return next
                                  })
                                }}
                                aria-label={`Pilih ${student.name}`}
                              />
                            </TableCell>
                            <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                              {(deletedSafePage - 1) * deletedPageSize +
                                index +
                                1}
                            </TableCell>
                            <TableCell className="font-medium">
                              {student.name}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {student.nis || "-"}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {student.nisn || "-"}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="secondary"
                                className={cn(
                                  "font-normal",
                                  student.gender === "L"
                                    ? "bg-blue-500/10 text-blue-700 dark:text-blue-300"
                                    : "bg-pink-500/10 text-pink-700 dark:text-pink-300"
                                )}
                              >
                                {student.gender === "L"
                                  ? "Laki-laki"
                                  : "Perempuan"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {classroomMap.get(student.classroom_id || 0) ||
                                "-"}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {student.deleted_at
                                ? new Date(
                                    student.deleted_at
                                  ).toLocaleDateString("id-ID", {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  })
                                : "-"}
                            </TableCell>
                            <TableCell>
                              <div className="flex justify-end gap-1.5">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  title="Kembalikan"
                                  onClick={() => handleRestore([student.id])}
                                  disabled={isRestoring}
                                >
                                  <RotateCcwIcon className="size-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                  title="Hapus permanen"
                                  onClick={() => {
                                    setSelectedIds(new Set([student.id]))
                                    setBulkDeleteOpen(true)
                                  }}
                                  disabled={isDeleting}
                                >
                                  <Trash2Icon className="size-4" />
                                </Button>
                              </div>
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
                        {deletedPaginationFrom}
                      </span>
                      –
                      <span className="font-medium text-foreground">
                        {deletedPaginationTo}
                      </span>{" "}
                      dari{" "}
                      <span className="font-medium text-foreground">
                        {deletedFilteredStudents.length}
                      </span>{" "}
                      entri
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        Per halaman
                      </span>
                      <Select
                        value={String(deletedPageSize)}
                        onValueChange={(v) => {
                          if (!v) return
                          setDeletedPageSize(
                            Number(v) as (typeof PAGE_SIZE_OPTIONS)[number]
                          )
                          setDeletedCurrentPage(1)
                        }}
                      >
                        <SelectTrigger className="h-8 w-[80px]">
                          <SelectValue placeholder={String(deletedPageSize)} />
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
                  {deletedTotalPages > 1 ? (
                    <Pagination className="mx-0 w-auto">
                      <PaginationContent>
                        <PaginationItem>
                          <PaginationPrevious
                            href="#"
                            text="Sebelumnya"
                            className={
                              deletedSafePage === 1
                                ? "pointer-events-none opacity-50"
                                : undefined
                            }
                            onClick={(event) => {
                              event.preventDefault()
                              setDeletedCurrentPage((page) =>
                                Math.max(1, page - 1)
                              )
                            }}
                          />
                        </PaginationItem>
                        {deletedPageRange.map((page, index) =>
                          page === "..." ? (
                            <PaginationItem key={`deleted-ellipsis-${index}`}>
                              <PaginationEllipsis />
                            </PaginationItem>
                          ) : (
                            <PaginationItem key={page}>
                              <PaginationLink
                                href="#"
                                isActive={page === deletedSafePage}
                                onClick={(event) => {
                                  event.preventDefault()
                                  setDeletedCurrentPage(page)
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
                              deletedSafePage === deletedTotalPages
                                ? "pointer-events-none opacity-50"
                                : undefined
                            }
                            onClick={(event) => {
                              event.preventDefault()
                              setDeletedCurrentPage((page) =>
                                Math.min(deletedTotalPages, page + 1)
                              )
                            }}
                          />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Modal QR NIS per siswa */}
      <Dialog
        open={Boolean(qrStudent)}
        onOpenChange={(open) => {
          if (!open) closeQrModal()
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>QR Code NIS</DialogTitle>
            <DialogDescription>
              {qrStudent
                ? `${qrStudent.name}${qrStudent.nis ? ` · NIS ${qrStudent.nis}` : ""}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center gap-3 py-2">
            {qrLoading ? (
              <div className="flex h-56 w-56 items-center justify-center rounded-xl border border-dashed border-border">
                <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
              </div>
            ) : qrPreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrPreviewUrl}
                alt="QR Code NIS"
                className="size-56 rounded-xl border border-border bg-white p-2"
              />
            ) : (
              <div className="flex h-56 w-56 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-4 text-center">
                <QrCodeIcon className="size-6 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">
                  Siswa ini belum memiliki NIS — QR tidak bisa dibuat.
                </p>
              </div>
            )}
            {qrStudent?.nis && !qrLoading ? (
              <p className="font-mono text-xs text-muted-foreground">
                {qrStudent.nis}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeQrModal}>
              Tutup
            </Button>
            <Button
              className="gap-2"
              disabled={!qrStudent?.nis || qrLoading}
              onClick={() => qrStudent && downloadStudentQr(qrStudent)}
            >
              <DownloadIcon className="size-4" />
              Download PNG
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open)
          if (!open) setEditingStudent(null)
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <form onSubmit={handleSubmitStudent} className="space-y-3">
            <DialogHeader className="space-y-1">
              <DialogTitle>
                {editingStudent ? "Edit Siswa" : "Tambah Siswa"}
              </DialogTitle>
              <DialogDescription>
                Isi data siswa sesuai identitas dan kelas aktif.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3 sm:grid-cols-2">
              {formError ? (
                <div className="rounded-sm border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive sm:col-span-2">
                  {formError}
                </div>
              ) : null}

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="name">Nama Lengkap</Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Nama lengkap siswa"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nis">NIS</Label>
                <Input
                  id="nis"
                  value={form.nis}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      nis: event.target.value,
                    }))
                  }
                  placeholder="Nomor induk siswa"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nisn">NISN</Label>
                <Input
                  id="nisn"
                  value={form.nisn}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      nisn: event.target.value,
                    }))
                  }
                  placeholder="Nomor induk siswa nasional"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">No. HP</Label>
                <Input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  value={form.phone}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      phone: event.target.value,
                    }))
                  }
                  placeholder="08xxxxxxxxxx"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Jenis Kelamin</Label>
                <Select
                  value={form.gender}
                  onValueChange={(value) =>
                    setForm((current) => ({ ...current, gender: value || "" }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih jenis kelamin" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="L">Laki-laki</SelectItem>
                    <SelectItem value="P">Perempuan</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pob">Tempat Lahir</Label>
                <Input
                  id="pob"
                  value={form.pob}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      pob: event.target.value,
                    }))
                  }
                  placeholder="Tempat lahir"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dob">Tanggal Lahir</Label>
                <Input
                  id="dob"
                  type="date"
                  value={form.dob}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      dob: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label>Agama</Label>
                <Select
                  value={form.agama || "none"}
                  onValueChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      agama: value === "none" ? "" : value || "",
                    }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih agama" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-</SelectItem>
                    {[
                      "Islam",
                      "Kristen",
                      "Katolik",
                      "Hindu",
                      "Buddha",
                      "Konghucu",
                    ].map((agama) => (
                      <SelectItem key={agama} value={agama}>
                        {agama}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Kelas</Label>
                <Select
                  value={form.classroom_id || "none"}
                  onValueChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      classroom_id: value === "none" ? "" : value || "",
                    }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Belum ada kelas</SelectItem>
                    {sortedClassrooms.map((classroom) => (
                      <SelectItem
                        key={classroom.id}
                        value={String(classroom.id)}
                      >
                        {classroom.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="address">Alamat</Label>
                <Textarea
                  id="address"
                  rows={2}
                  value={form.address}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      address: event.target.value,
                    }))
                  }
                  placeholder="mis. Desa Cigaleuh, Kec. Lemahsugih, Kab. Majalengka"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label>Peran Siswa</Label>
                <div className="flex flex-wrap gap-6">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={form.is_osis}
                      onCheckedChange={(checked) =>
                        setForm((current) => ({
                          ...current,
                          is_osis: Boolean(checked),
                        }))
                      }
                    />
                    OSIS
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={form.is_chief}
                      onCheckedChange={(checked) =>
                        setForm((current) => ({
                          ...current,
                          is_chief: Boolean(checked),
                        }))
                      }
                    />
                    Sekretaris
                  </label>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFormOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                {isSubmitting ? "Menyimpan..." : "Simpan Siswa"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(mutationStudent)}
        onOpenChange={(open) => {
          if (!open) setMutationStudent(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleMutationStudent} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Mutasi/Keluar Siswa</DialogTitle>
              <DialogDescription>
                Ubah status{" "}
                {mutationStudent?.name ? `"${mutationStudent.name}"` : "siswa"}{" "}
                menjadi mutasi atau keluar.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={mutationForm.status}
                  onValueChange={(value) =>
                    setMutationForm((current) => ({
                      ...current,
                      status: value || "mutasi",
                    }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mutasi">Mutasi</SelectItem>
                    <SelectItem value="keluar">Keluar</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="mutation_reason">Alasan</Label>
                <Textarea
                  id="mutation_reason"
                  value={mutationForm.mutation_reason}
                  onChange={(event) =>
                    setMutationForm((current) => ({
                      ...current,
                      mutation_reason: event.target.value,
                    }))
                  }
                  placeholder="Tuliskan alasan mutasi/keluar"
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setMutationStudent(null)}
                disabled={isMutating}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isMutating}>
                {isMutating ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                {isMutating ? "Memproses..." : "Simpan Status"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingStudent)}
        onOpenChange={(open) => {
          if (!open) setDeletingStudent(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2Icon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>Hapus siswa?</AlertDialogTitle>
            <AlertDialogDescription>
              Data siswa{" "}
              {deletingStudent?.name ? `"${deletingStudent.name}"` : "ini"} akan
              dihapus dari daftar aktif. Aksi ini perlu dikonfirmasi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive/10 text-destructive hover:bg-destructive/20"
              disabled={isDeleting}
              onClick={handleDeleteStudent}
            >
              {isDeleting ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              {isDeleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={bulkDeleteOpen}
        onOpenChange={(open) => {
          if (!open) setBulkDeleteOpen(false)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2Icon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>Hapus permanen?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedIds.size} siswa akan dihapus permanen. Data yang sudah
              dihapus permanen tidak dapat dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive/10 text-destructive hover:bg-destructive/20"
              disabled={isDeleting}
              onClick={handlePermanentDelete}
            >
              {isDeleting ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              {isDeleting ? "Menghapus..." : "Hapus Permanen"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={activeBulkDeleteOpen}
        onOpenChange={(open) => {
          if (!open) setActiveBulkDeleteOpen(false)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2Icon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>Hapus siswa?</AlertDialogTitle>
            <AlertDialogDescription>
              {activeSelectedIds.size} siswa akan dihapus dari daftar aktif.
              Data dapat dikembalikan dari tab Non Aktif.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive/10 text-destructive hover:bg-destructive/20"
              disabled={isDeleting}
              onClick={handleBulkSoftDelete}
            >
              {isDeleting ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              {isDeleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={bulkRoleOpen}
        onOpenChange={(open) => {
          if (!open) setBulkRoleOpen(false)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-primary/10 text-primary">
              <UserCheckIcon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>Ubah peran siswa?</AlertDialogTitle>
            <AlertDialogDescription>
              {activeSelectedIds.size} siswa akan diubah perannya menjadi{" "}
              <strong>
                {bulkRoleTarget === "sekretaris"
                  ? "Sekretaris"
                  : bulkRoleTarget === "osis"
                    ? "OSIS"
                    : "Tidak ada (hapus peran)"}
              </strong>
              .
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBulkRoleUpdating}>
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isBulkRoleUpdating}
              onClick={handleBulkSetRole}
            >
              {isBulkRoleUpdating ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              {isBulkRoleUpdating ? "Menyimpan..." : "Simpan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={isImportOpen}
        onOpenChange={(open) => {
          setIsImportOpen(open)
          if (!open) {
            setImportRows([])
            setImportFileName("")
          }
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Import Data Siswa</DialogTitle>
            <DialogDescription>
              Upload file Excel untuk mengimport data siswa secara massal.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 rounded-sm border p-4 md:grid-cols-[1fr_auto] md:items-end">
              <div className="space-y-2">
                <Label htmlFor="import-file">File Excel</Label>
                <Input
                  id="import-file"
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(event) =>
                    handleImportFile(event.target.files?.[0] ?? null)
                  }
                />
              </div>
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                onClick={downloadImportTemplate}
              >
                <DownloadIcon className="size-4" />
                Unduh Template
              </Button>
            </div>

            {importFileName ? (
              <Badge variant="secondary" className="w-fit font-normal">
                {importFileName}
              </Badge>
            ) : null}

            <p className="text-xs text-muted-foreground">
              Format kolom: nama, nis, nisn, jenis_kelamin (L/P), tempat_lahir,
              tanggal_lahir (YYYY-MM-DD), no_hp, kelas. Nama kelas harus sesuai
              dengan data kelas yang sudah ada. Baris pertama (header) akan
              dilewati.
            </p>

            <ImportPreview rows={importRows} totalRows={importRows.length} />

            {importRows.some((row) => !row.valid) ? (
              <Alert>
                <AlertDescription>
                  Beberapa baris tidak valid dan tidak akan diimport. Perbaiki
                  data dan upload ulang.
                </AlertDescription>
              </Alert>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setImportRows([])
                setImportFileName("")
                setIsImportOpen(false)
              }}
              disabled={isImporting}
            >
              Batal
            </Button>
            <Button
              type="button"
              className="gap-2"
              disabled={validImportRows.length === 0 || isImporting}
              onClick={handleImportSubmit}
            >
              {isImporting ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <FileSpreadsheetIcon className="size-4" />
              )}
              {isImporting
                ? "Mengimport..."
                : `Import ${validImportRows.length.toLocaleString("id-ID")} Siswa`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isNisnImportOpen}
        onOpenChange={(open) => {
          setIsNisnImportOpen(open)
          if (!open) {
            setNisnImportRows([])
            setNisnImportFileName("")
          }
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Import Update NISN</DialogTitle>
            <DialogDescription>
              Upload file Excel untuk mengupdate NISN siswa berdasarkan NIS.
              Unduh template terlebih dahulu, isi kolom NISN, lalu upload
              kembali.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 rounded-sm border p-4 md:grid-cols-[1fr_auto] md:items-end">
              <div className="space-y-2">
                <Label htmlFor="nisn-import-file">File Excel</Label>
                <Input
                  id="nisn-import-file"
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(event) =>
                    handleNisnImportFile(event.target.files?.[0] ?? null)
                  }
                />
              </div>
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                onClick={downloadNisnUpdateTemplate}
              >
                <DownloadIcon className="size-4" />
                Unduh Template
              </Button>
            </div>

            {nisnImportFileName ? (
              <Badge variant="secondary" className="w-fit font-normal">
                {nisnImportFileName}
              </Badge>
            ) : null}

            <p className="text-xs text-muted-foreground">
              Format kolom: nis, nama, nisn. Kolom nis digunakan untuk
              mencocokkan siswa. Baris pertama (header) akan dilewati.
            </p>

            <div className="overflow-hidden rounded-sm border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>NIS</TableHead>
                    <TableHead>NISN</TableHead>
                    <TableHead>Nama</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nisnImportRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="h-24 text-center text-muted-foreground"
                      >
                        Upload file Excel untuk melihat preview.
                      </TableCell>
                    </TableRow>
                  ) : (
                    nisnImportRows.slice(0, 50).map((row, index) => (
                      <TableRow
                        key={`${row.nis}-${index}`}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {row.nis || "-"}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {row.nisn || "-"}
                        </TableCell>
                        <TableCell className="font-medium">
                          {row.name}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={row.valid ? "secondary" : "destructive"}
                            className="font-normal"
                          >
                            {row.valid ? "Siap diupdate" : row.error}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              {nisnImportRows.length > 50 ? (
                <p className="border-t p-2 text-center text-xs text-muted-foreground">
                  Menampilkan 50 dari{" "}
                  {nisnImportRows.length.toLocaleString("id-ID")} baris
                </p>
              ) : null}
            </div>

            {nisnImportRows.some((row) => !row.valid) ? (
              <Alert>
                <AlertDescription>
                  Beberapa baris tidak valid dan tidak akan diupdate. Perbaiki
                  data dan upload ulang.
                </AlertDescription>
              </Alert>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setNisnImportRows([])
                setNisnImportFileName("")
                setIsNisnImportOpen(false)
              }}
              disabled={isNisnImporting}
            >
              Batal
            </Button>
            <Button
              type="button"
              className="gap-2"
              disabled={validNisnImportRows.length === 0 || isNisnImporting}
              onClick={handleNisnImportSubmit}
            >
              {isNisnImporting ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <FileSpreadsheetIcon className="size-4" />
              )}
              {isNisnImporting
                ? "Mengupdate..."
                : `Update ${validNisnImportRows.length.toLocaleString("id-ID")} NISN`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isNisImportOpen}
        onOpenChange={(open) => {
          setIsNisImportOpen(open)
          if (!open) {
            setNisImportRows([])
            setNisImportFileName("")
          }
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Import Update NIS</DialogTitle>
            <DialogDescription>
              Upload file Excel untuk mengupdate NIS siswa berdasarkan NISN.
              Unduh template terlebih dahulu, isi kolom NIS, lalu upload
              kembali.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 rounded-sm border p-4 md:grid-cols-[1fr_auto] md:items-end">
              <div className="space-y-2">
                <Label htmlFor="nis-import-file">File Excel</Label>
                <Input
                  id="nis-import-file"
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(event) =>
                    handleNisImportFile(event.target.files?.[0] ?? null)
                  }
                />
              </div>
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                onClick={downloadNisUpdateTemplate}
              >
                <DownloadIcon className="size-4" />
                Unduh Template
              </Button>
            </div>

            {nisImportFileName ? (
              <Badge variant="secondary" className="w-fit font-normal">
                {nisImportFileName}
              </Badge>
            ) : null}

            <p className="text-xs text-muted-foreground">
              Format kolom: nisn, nama, nis. Kolom nisn digunakan untuk
              mencocokkan siswa. Baris pertama (header) akan dilewati.
            </p>

            <div className="overflow-hidden rounded-sm border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>NISN</TableHead>
                    <TableHead>NIS</TableHead>
                    <TableHead>Nama</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nisImportRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="h-24 text-center text-muted-foreground"
                      >
                        Upload file Excel untuk melihat preview.
                      </TableCell>
                    </TableRow>
                  ) : (
                    nisImportRows.slice(0, 50).map((row, index) => (
                      <TableRow
                        key={`${row.nisn}-${index}`}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {row.nisn || "-"}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {row.nis || "-"}
                        </TableCell>
                        <TableCell className="font-medium">
                          {row.name}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={row.valid ? "secondary" : "destructive"}
                            className="font-normal"
                          >
                            {row.valid ? "Siap diupdate" : row.error}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              {nisImportRows.length > 50 ? (
                <p className="border-t p-2 text-center text-xs text-muted-foreground">
                  Menampilkan 50 dari{" "}
                  {nisImportRows.length.toLocaleString("id-ID")} baris
                </p>
              ) : null}
            </div>

            {nisImportRows.some((row) => !row.valid) ? (
              <Alert>
                <AlertDescription>
                  Beberapa baris tidak valid dan tidak akan diupdate. Perbaiki
                  data dan upload ulang.
                </AlertDescription>
              </Alert>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setNisImportRows([])
                setNisImportFileName("")
                setIsNisImportOpen(false)
              }}
              disabled={isNisImporting}
            >
              Batal
            </Button>
            <Button
              type="button"
              className="gap-2"
              disabled={validNisImportRows.length === 0 || isNisImporting}
              onClick={handleNisImportSubmit}
            >
              {isNisImporting ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <FileSpreadsheetIcon className="size-4" />
              )}
              {isNisImporting
                ? "Mengupdate..."
                : `Update ${validNisImportRows.length.toLocaleString("id-ID")} NIS`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Viewer foto profil besar */}
      <Dialog
        open={Boolean(photoViewer)}
        onOpenChange={(open) => {
          if (!open) setPhotoViewer(null)
        }}
      >
        <DialogContent
          showCloseButton
          className="max-w-sm rounded-2xl p-3 sm:p-4"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>Foto profil {photoViewer?.name}</DialogTitle>
            <DialogDescription>{photoViewer?.name}</DialogDescription>
          </DialogHeader>
          {photoViewer ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={photoViewer.url}
              alt={`Foto profil ${photoViewer.name}`}
              className="mx-auto aspect-square w-full max-w-[360px] rounded-xl object-cover"
            />
          ) : null}
          <p className="pt-2 text-center text-sm font-semibold">
            {photoViewer?.name}
          </p>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  )
}

function ImportPreview({
  rows,
  totalRows,
}: {
  rows: ImportRow[]
  totalRows: number
}) {
  return (
    <div className="overflow-hidden rounded-sm border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead>Nama</TableHead>
            <TableHead>NIS</TableHead>
            <TableHead>NISN</TableHead>
            <TableHead>No HP</TableHead>
            <TableHead>Gender</TableHead>
            <TableHead>Kelas</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={7}
                className="h-24 text-center text-muted-foreground"
              >
                Upload file Excel untuk melihat preview.
              </TableCell>
            </TableRow>
          ) : (
            rows.slice(0, 50).map((row, index) => (
              <TableRow
                key={`${row.nis}-${index}`}
                className="transition-colors hover:bg-muted/40"
              >
                <TableCell className="font-medium">{row.name}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {row.nis || "-"}
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {row.nisn || "-"}
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {row.phone || "-"}
                </TableCell>
                <TableCell>
                  {row.gender === "L"
                    ? "Laki-laki"
                    : row.gender === "P"
                      ? "Perempuan"
                      : "-"}
                </TableCell>
                <TableCell>{row.classroomName || "-"}</TableCell>
                <TableCell>
                  <Badge
                    variant={row.valid ? "secondary" : "destructive"}
                    className="font-normal"
                  >
                    {row.valid ? "Valid" : row.error}
                  </Badge>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      {totalRows > 50 ? (
        <p className="border-t p-2 text-center text-xs text-muted-foreground">
          Menampilkan 50 dari {totalRows.toLocaleString("id-ID")} baris
        </p>
      ) : null}
    </div>
  )
}

async function readStudentExcel(
  file: File,
  classrooms: Classroom[]
): Promise<ImportRow[]> {
  const { default: ExcelJS } = await import("exceljs")
  const workbook = new ExcelJS.Workbook()
  const buffer = await file.arrayBuffer()
  await workbook.xlsx.load(buffer)

  const worksheet = workbook.worksheets[0]
  if (!worksheet) return []

  const classroomMap = new Map(
    classrooms.map((item) => [normalize(item.name), item])
  )

  const rows: ImportRow[] = []
  worksheet.eachRow((row, rowNumber) => {
    const values = row.values as Array<unknown>
    const name = getCellText(values[1])
    const nis = getCellText(values[2])
    const nisn = getCellText(values[3])
    let gender = getCellText(values[4])
    const normalizedGender = normalize(gender)
    if (normalizedGender === "laki-laki") gender = "L"
    else if (normalizedGender === "perempuan") gender = "P"
    const pob = getCellText(values[5])
    const dob = getCellText(values[6])
    const phone = getCellText(values[7])
    const className = getCellText(values[8])

    if (rowNumber === 1 && normalize(name) === "nama") return
    if (!name && !nis && !className) return

    const classroom = className
      ? classroomMap.get(normalize(className))
      : undefined

    const errors: string[] = []
    if (!name) errors.push("Nama kosong")
    if (gender && gender !== "L" && gender !== "P")
      errors.push("Gender harus L/P")
    if (className && !classroom) errors.push("Kelas tidak ditemukan")

    const error = errors.join(", ")

    rows.push({
      name,
      nis,
      nisn,
      phone,
      gender,
      pob,
      dob,
      className,
      classroomId: classroom?.id ?? null,
      classroomName: classroom?.name ?? (className || ""),
      valid: !error,
      error,
    })
  })

  return rows
}

function getCellText(value: unknown) {
  if (value == null) return ""
  if (typeof value === "object" && "text" in value) {
    return String((value as { text?: unknown }).text || "").trim()
  }
  if (typeof value === "object" && "result" in value) {
    return String((value as { result?: unknown }).result || "").trim()
  }
  return String(value).trim()
}

function normalize(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim()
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

type StatCardProps = {
  label: string
  value: number
  description: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  ringClass: string
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  accent,
  ringClass,
}: StatCardProps) {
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

function getGenderLabel(gender: string | null) {
  if (!gender) return "-"
  return gender === "L" ? "Laki-laki" : "Perempuan"
}

function getOrganizationRoleLabel(role: StudentOrganizationRole) {
  if (role === "osis,sekretaris") return "OSIS Sekretaris"
  if (role === "sekretaris") return "Sekretaris"
  if (role === "osis") return "OSIS"
  return "Tidak ada"
}

function getStudentOrganizationRole(student: Student): StudentOrganizationRole {
  const isSekretaris = student.is_chief
  const isOsis = student.is_osis
  if (isSekretaris && isOsis)
    return "osis,sekretaris" as StudentOrganizationRole
  if (isOsis) return "osis"
  if (isSekretaris) return "sekretaris"
  return "none"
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
