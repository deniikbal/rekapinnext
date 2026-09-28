"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  AwardIcon,
  CalendarDaysIcon,
  EditIcon,
  LayersIcon,
  Loader2Icon,
  MoreHorizontalIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  StarIcon,
  Trash2Icon,
  XIcon,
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
import { Checkbox } from "@/components/ui/checkbox"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const allClassrooms = "Semua Kelas"
const allCategories = "Semua Kategori"
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

function getTodayDateInJakarta() {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).format(new Date())
}

function toInputDate(value: string) {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).format(new Date(value))
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(value))
}

type Reward = {
  id: string
  student_id: string
  student_name: string
  nis: string | null
  classroom_id: string | null
  classroom: string | null
  reward_type_id: string
  reward_name: string
  points: number
  category_id: string | null
  category_name: string | null
  date: string
  created_by_name: string | null
}

type Student = {
  id: string
  name: string
  nis: string | null
  classroom_id: string | null
}

type Classroom = {
  id: string
  name: string
}

type RewardType = {
  id: string
  name: string
  points: number
  category_id: string | null
  category_name: string | null
}

type Category = {
  id: string
  name: string
}

const initialForm = {
  student_id: "",
  category_id: allCategories,
  reward_type_id: "",
  date: getTodayDateInJakarta(),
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

function RewardFormDialog({
  classrooms,
  classroomMap,
  students,
  rewardTypes,
  categories,
  onSaved,
}: {
  classrooms: Classroom[]
  classroomMap: Map<string, string>
  students: Student[]
  rewardTypes: RewardType[]
  categories: Category[]
  onSaved: () => void
}) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(getTodayDateInJakarta())
  const [classroomId, setClassroomId] = useState<string>(allClassrooms)
  const [categoryId, setCategoryId] = useState(allCategories)
  const [rewardTypeId, setRewardTypeId] = useState("")
  const [studentQuery, setStudentQuery] = useState("")
  const [selectedStudents, setSelectedStudents] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const selectedType = useMemo(
    () => rewardTypes.find((item) => String(item.id) === rewardTypeId) || null,
    [rewardTypeId, rewardTypes]
  )

  const studentMap = useMemo(
    () => new Map(students.map((item) => [String(item.id), item])),
    [students]
  )

  const filteredStudents = useMemo(
    () =>
      students
        .filter(
          (student) =>
            classroomId === allClassrooms ||
            String(student.classroom_id || "") === classroomId
        )
        .filter((student) =>
          `${student.name} ${student.nis ?? ""}`
            .toLowerCase()
            .includes(studentQuery.toLowerCase())
        )
        .sort((a, b) => a.name.localeCompare(b.name, "id", { numeric: true })),
    [classroomId, studentQuery, students]
  )

  const filteredTypes = useMemo(
    () =>
      rewardTypes.filter(
        (item) =>
          categoryId === allCategories ||
          String(item.category_id || "") === categoryId
      ),
    [categoryId, rewardTypes]
  )

  const toggleStudent = (id: string, checked: boolean) => {
    setSelectedStudents((current) =>
      checked ? [...current, id] : current.filter((item) => item !== id)
    )
  }

  const toggleAll = (checked: boolean) => {
    setSelectedStudents((current) => {
      const visibleIds = filteredStudents.map((student) => String(student.id))
      if (checked) {
        return Array.from(new Set([...current, ...visibleIds]))
      }
      return current.filter((id) => !visibleIds.includes(id))
    })
  }

  const resetAndClose = () => {
    setOpen(false)
    setSelectedStudents([])
    setRewardTypeId("")
    setCategoryId(allCategories)
    setClassroomId(allClassrooms)
    setStudentQuery("")
    setDate(getTodayDateInJakarta())
  }

  const save = async () => {
    if (!rewardTypeId) {
      toast.error("Pilih jenis penghargaan terlebih dahulu")
      return
    }

    if (selectedStudents.length === 0) {
      toast.error("Pilih minimal satu siswa")
      return
    }

    if (!date) {
      toast.error("Pilih tanggal penghargaan")
      return
    }

    setSaving(true)
    try {
      const response = await fetch("/api/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          reward_type_id: rewardTypeId,
          student_ids: selectedStudents,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal mencatat penghargaan")
        return
      }

      toast.success(
        `${data.inserted || 0} penghargaan "${selectedType?.name ?? ""}" berhasil dicatat`
      )
      resetAndClose()
      onSaved()
    } catch (error) {
      console.error("Error saving reward:", error)
      toast.error("Terjadi kesalahan saat mencatat penghargaan")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose()
        else setOpen(true)
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <PlusIcon className="size-4" />
          Catat Penghargaan
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Catat Penghargaan Massal</DialogTitle>
          <DialogDescription>
            Alur input: pilih jenis penghargaan, lalu centang siswa penerima
            (bisa lintas kelas), lalu tentukan tanggal.
          </DialogDescription>
        </DialogHeader>

        {/* Step 1: Jenis penghargaan */}
        <div className="grid w-full shrink-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Kategori Penghargaan</Label>
            <Select
              value={categoryId}
              onValueChange={(value) => {
                setCategoryId(value)
                setRewardTypeId("")
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Semua Kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={allCategories}>{allCategories}</SelectItem>
                {categories.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Jenis Penghargaan</Label>
            <Select value={rewardTypeId} onValueChange={setRewardTypeId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih Jenis Penghargaan" />
              </SelectTrigger>
              <SelectContent>
                {filteredTypes.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.name} · {item.points} poin
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Step 2: Pilih siswa (aktif setelah jenis dipilih) */}
        {rewardTypeId ? (
          <div className="grid min-h-0 flex-1 gap-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={studentQuery}
                  onChange={(event) => setStudentQuery(event.target.value)}
                  placeholder="Cari nama siswa atau NIS..."
                  className="pl-9"
                />
              </div>
              <Select value={classroomId} onValueChange={setClassroomId}>
                <SelectTrigger className="w-44">
                  <SelectValue placeholder="Semua Kelas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={allClassrooms}>Semua Kelas</SelectItem>
                  {classrooms.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-h-0 overflow-auto rounded-sm border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={
                          filteredStudents.length > 0 &&
                          filteredStudents.every((student) =>
                            selectedStudents.includes(String(student.id))
                          )
                        }
                        onCheckedChange={(checked) =>
                          toggleAll(Boolean(checked))
                        }
                      />
                    </TableHead>
                    <TableHead>Siswa</TableHead>
                    <TableHead className="w-28">Kelas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={3}
                        className="h-28 text-center text-muted-foreground"
                      >
                        Tidak ada siswa yang cocok dengan pencarian.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredStudents.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell>
                          <Checkbox
                            checked={selectedStudents.includes(
                              String(student.id)
                            )}
                            onCheckedChange={(checked) =>
                              toggleStudent(
                                String(student.id),
                                Boolean(checked)
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{student.name}</span>
                            <span className="text-sm text-muted-foreground">
                              NIS {student.nis || "-"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {classroomMap.get(String(student.classroom_id)) ||
                            "-"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Chips siswa terpilih — tetap terlihat walau ganti filter */}
            {selectedStudents.length > 0 ? (
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Terpilih ({selectedStudents.length}):
                </span>
                {selectedStudents.slice(0, 8).map((id) => {
                  const student = studentMap.get(id)
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleStudent(id, false)}
                      title="Klik untuk hapus"
                      className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/5 px-2 py-0.5 text-[11px] font-medium text-primary transition-colors hover:bg-destructive/10 hover:text-destructive"
                    >
                      {student?.name ?? `#${id}`}
                      <XIcon className="size-3" />
                    </button>
                  )
                })}
                {selectedStudents.length > 8 ? (
                  <span className="text-[11px] text-muted-foreground">
                    +{selectedStudents.length - 8} lainnya
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => setSelectedStudents([])}
                  className="ml-1 text-[11px] font-semibold text-muted-foreground underline-offset-2 hover:text-destructive hover:underline"
                >
                  Bersihkan
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="grid flex-1 place-items-center rounded-sm border border-dashed py-12 text-center">
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">
                Pilih jenis penghargaan terlebih dahulu
              </p>
              <p className="text-xs text-muted-foreground">
                Daftar siswa akan tampil setelah penghargaan dipilih.
              </p>
            </div>
          </div>
        )}

        {/* Step 3: Tanggal */}
        <div className="grid w-full shrink-0 gap-3 sm:grid-cols-[180px_1fr] sm:items-end">
          <div className="space-y-2">
            <Label>Tanggal Perolehan</Label>
            <Input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          {selectedType ? (
            <p className="text-xs text-muted-foreground">
              Setiap siswa akan menerima{" "}
              <span className="font-semibold text-foreground">
                +{selectedType.points} poin
              </span>{" "}
              dari &ldquo;{selectedType.name}&rdquo;.
            </p>
          ) : null}
        </div>

        <DialogFooter className="shrink-0">
          <Button variant="outline" onClick={resetAndClose}>
            Batal
          </Button>
          <Button
            onClick={save}
            disabled={
              saving || !rewardTypeId || selectedStudents.length === 0 || !date
            }
          >
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : null}
            Simpan{" "}
            {selectedStudents.length ? `(${selectedStudents.length})` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function RewardsPage() {
  const [rewards, setRewards] = useState<Reward[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [rewardTypes, setRewardTypes] = useState<RewardType[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [query, setQuery] = useState("")
  const [date, setDate] = useState("")
  const [classroom, setClassroom] = useState(allClassrooms)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<Reward | null>(null)
  const [deleting, setDeleting] = useState<Reward | null>(null)
  const [form, setForm] = useState(initialForm)
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)

  const loadData = async () => {
    setSyncing(true)
    try {
      const params = new URLSearchParams()
      if (date) params.set("date", date)
      if (classroom !== allClassrooms) params.set("classroom_id", classroom)

      const [
        rewardsResponse,
        studentsResponse,
        classroomsResponse,
        typesResponse,
        categoriesResponse,
      ] = await Promise.all([
        fetch(`/api/rewards?${params.toString()}`),
        fetch("/api/students"),
        fetch("/api/classrooms"),
        fetch("/api/reward-types"),
        fetch("/api/categories"),
      ])

      const [
        rewardsData,
        studentsData,
        classroomsData,
        typesData,
        categoriesData,
      ] = await Promise.all([
        rewardsResponse.json(),
        studentsResponse.json(),
        classroomsResponse.json(),
        typesResponse.json(),
        categoriesResponse.json(),
      ])

      if (!rewardsResponse.ok)
        throw new Error(rewardsData.error || "Gagal memuat penghargaan")
      if (!studentsResponse.ok)
        throw new Error(studentsData.error || "Gagal memuat siswa")
      if (!classroomsResponse.ok)
        throw new Error(classroomsData.error || "Gagal memuat kelas")
      if (!typesResponse.ok)
        throw new Error(typesData.error || "Gagal memuat jenis penghargaan")
      if (!categoriesResponse.ok)
        throw new Error(categoriesData.error || "Gagal memuat kategori")

      setRewards(rewardsData)
      setStudents(studentsData)
      setClassrooms(classroomsData)
      setRewardTypes(typesData)
      setCategories(categoriesData)
    } catch (error) {
      console.error("Error loading reward page:", error)
      toast.error(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat memuat data"
      )
    } finally {
      setLoading(false)
      setSyncing(false)
    }
  }

  useEffect(() => {
    // Data penghargaan mengikuti filter tanggal dan kelas di server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, classroom])

  const classroomMap = useMemo(
    () => new Map(classrooms.map((item) => [String(item.id), item.name])),
    [classrooms]
  )

  const filteredRewards = useMemo(() => {
    const keyword = query.toLowerCase()
    return rewards.filter((item) =>
      `${item.student_name} ${item.nis ?? ""} ${item.classroom ?? ""} ${item.reward_name} ${item.category_name ?? ""}`
        .toLowerCase()
        .includes(keyword)
    )
  }, [query, rewards])

  const totalPoints = useMemo(
    () => rewards.reduce((total, item) => total + Number(item.points || 0), 0),
    [rewards]
  )

  const filteredRewardTypes = useMemo(
    () =>
      rewardTypes.filter(
        (type) =>
          form.category_id === allCategories ||
          String(type.category_id ?? "") === form.category_id
      ),
    [form.category_id, rewardTypes]
  )

  const stats = useMemo(
    () => ({
      total: rewards.length,
      points: totalPoints,
      students: new Set(rewards.map((item) => item.student_id)).size,
      types: rewardTypes.length,
    }),
    [rewards, rewardTypes.length, totalPoints]
  )

  const totalPages = Math.max(1, Math.ceil(filteredRewards.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedRewards = filteredRewards.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )
  const paginationFrom =
    filteredRewards.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * pageSize,
    filteredRewards.length
  )
  const hasActiveFilter =
    query.trim() !== "" || date !== "" || classroom !== allClassrooms

  const handlePageSizeChange = (value: string | null) => {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setCurrentPage(1)
  }

  const resetFilters = () => {
    setQuery("")
    setDate("")
    setClassroom(allClassrooms)
    setCurrentPage(1)
  }

  const openEditForm = (reward: Reward) => {
    setEditing(reward)
    setForm({
      student_id: String(reward.student_id),
      category_id: reward.category_id
        ? String(reward.category_id)
        : allCategories,
      reward_type_id: String(reward.reward_type_id),
      date: toInputDate(reward.date),
    })
    setFormError("")
    setIsFormOpen(true)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError("")
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/rewards", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing?.id,
          student_id: form.student_id,
          reward_type_id: form.reward_type_id,
          date: form.date,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        const message = data.error || "Gagal menyimpan penghargaan"
        setFormError(message)
        toast.error(message)
        return
      }

      setIsFormOpen(false)
      setEditing(null)
      setForm(initialForm)
      await loadData()
      toast.success(
        editing ? "Data penghargaan diperbarui" : "Data penghargaan ditambahkan"
      )
    } catch (error) {
      console.error("Error saving reward:", error)
      toast.error("Terjadi kesalahan saat menyimpan penghargaan")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setIsDeleting(true)

    try {
      const response = await fetch("/api/rewards", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleting.id }),
      })

      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal menghapus penghargaan")
        return
      }

      setDeleting(null)
      await loadData()
      toast.success("Data penghargaan dihapus")
    } catch (error) {
      console.error("Error deleting reward:", error)
      toast.error("Terjadi kesalahan saat menghapus penghargaan")
    } finally {
      setIsDeleting(false)
    }
  }

  if (loading) {
    return (
      <DashboardShell>
        <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
          <Skeleton className="h-28" />
          <Skeleton className="h-32" />
          <Skeleton className="h-[520px]" />
        </main>
      </DashboardShell>
    )
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Data Penghargaan
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola catatan penghargaan siswa berdasarkan jenis, kategori, kelas,
            dan tanggal perolehan.
          </p>
        </section>

        <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
          <DialogContent className="sm:max-w-2xl">
            <form onSubmit={handleSubmit} className="space-y-5">
              <DialogHeader>
                <DialogTitle>Edit Penghargaan</DialogTitle>
                <DialogDescription>
                  Perbarui siswa, jenis penghargaan, dan tanggal perolehan.
                </DialogDescription>
              </DialogHeader>

              {formError && (
                <div className="rounded-sm bg-destructive/10 p-3 text-sm text-destructive">
                  {formError}
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="student">Nama Siswa</Label>
                  <Select
                    value={form.student_id}
                    onValueChange={(value) =>
                      setForm((current) => ({
                        ...current,
                        student_id: value,
                      }))
                    }
                  >
                    <SelectTrigger id="student" className="w-full">
                      <SelectValue placeholder="Pilih siswa" />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {students.map((student) => (
                        <SelectItem key={student.id} value={String(student.id)}>
                          {student.name} {student.nis ? `(${student.nis})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="category">Kategori</Label>
                  <Select
                    value={form.category_id}
                    onValueChange={(value) =>
                      setForm((current) => ({
                        ...current,
                        category_id: value,
                        reward_type_id: "",
                      }))
                    }
                  >
                    <SelectTrigger id="category" className="w-full">
                      <SelectValue placeholder="Semua kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={allCategories}>
                        Semua Kategori
                      </SelectItem>
                      {categories.map((category) => (
                        <SelectItem
                          key={category.id}
                          value={String(category.id)}
                        >
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reward-type">Jenis Penghargaan</Label>
                  <Select
                    value={form.reward_type_id}
                    onValueChange={(value) =>
                      setForm((current) => ({
                        ...current,
                        reward_type_id: value,
                      }))
                    }
                  >
                    <SelectTrigger id="reward-type" className="w-full">
                      <SelectValue placeholder="Pilih penghargaan" />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {filteredRewardTypes.map((type) => (
                        <SelectItem key={type.id} value={String(type.id)}>
                          {type.name} (+{type.points} poin)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="date">Tanggal Perolehan</Label>
                  <Input
                    id="date"
                    type="date"
                    value={form.date}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        date: event.target.value,
                      }))
                    }
                    required
                  />
                </div>
              </div>

              <DialogFooter>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Loader2Icon className="animate-spin" />}
                  Simpan Perubahan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Catatan"
            value={stats.total}
            description="Catatan pada filter aktif"
            icon={AwardIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Total Poin"
            value={stats.points}
            description="Akumulasi poin penghargaan"
            icon={StarIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Siswa Tercatat"
            value={stats.students}
            description="Siswa mendapat reward"
            icon={CalendarDaysIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Jenis Aktif"
            value={stats.types}
            description="Referensi reward aktif"
            icon={LayersIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
        </section>

        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle>Daftar Penghargaan</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredRewards.length} hasil
                  </Badge>
                  {syncing && (
                    <Badge variant="outline" className="w-fit">
                      <Loader2Icon className="size-3.5 animate-spin" />
                      Memuat ulang
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  Cari dan filter data penghargaan berdasarkan tanggal atau
                  kelas.
                </CardDescription>
              </div>
              <RewardFormDialog
                classrooms={classrooms}
                classroomMap={classroomMap}
                students={students}
                rewardTypes={rewardTypes}
                categories={categories}
                onSaved={loadData}
              />
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-[1fr_180px_220px_auto_auto]">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari siswa, kelas, atau penghargaan..."
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setCurrentPage(1)
                  }}
                  className="pl-9"
                />
              </div>
              <Input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
              <Select value={classroom} onValueChange={setClassroom}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih kelas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={allClassrooms}>Semua Kelas</SelectItem>
                  {classrooms.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                onClick={() => {
                  setDate("")
                  setCurrentPage(1)
                }}
              >
                Semua Tanggal
              </Button>
              <Button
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
            <div className="overflow-hidden rounded-sm border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>Siswa</TableHead>
                    <TableHead>Penghargaan</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Penginput</TableHead>
                    <TableHead className="text-right">Poin</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRewards.length ? (
                    paginatedRewards.map((reward, index) => (
                      <TableRow
                        key={reward.id}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                          {(safeCurrentPage - 1) * pageSize + index + 1}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {reward.student_name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {reward.nis || "Tanpa NIS"}{" "}
                            {reward.classroom ? `• ${reward.classroom}` : ""}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 font-medium">
                            <StarIcon className="size-4 text-muted-foreground" />
                            {reward.reward_name}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {reward.category_name || "Tanpa kategori"}
                          </Badge>
                        </TableCell>
                        <TableCell>{formatDate(reward.date)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {reward.created_by_name || "—"}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          +{reward.points}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreHorizontalIcon />
                                <span className="sr-only">Aksi</span>
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => openEditForm(reward)}
                              >
                                <EditIcon />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() => setDeleting(reward)}
                              >
                                <Trash2Icon />
                                Hapus
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={7} className="h-48 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                          <div className="rounded-full bg-muted p-4">
                            <AwardIcon className="size-7" />
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium text-foreground">
                              {hasActiveFilter
                                ? "Tidak ada hasil yang cocok"
                                : "Belum ada data penghargaan"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau atur ulang filter."
                                : "Catat penghargaan untuk mulai."}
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
                  {filteredRewards.length}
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

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2Icon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>Hapus data penghargaan?</AlertDialogTitle>
            <AlertDialogDescription>
              Data penghargaan untuk {deleting?.student_name} akan dihapus dari
              daftar aktif.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive/10 text-destructive hover:bg-destructive/20"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting && <Loader2Icon className="animate-spin" />}
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}
