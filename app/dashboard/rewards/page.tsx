"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  AwardIcon,
  EditIcon,
  Loader2Icon,
  MoreHorizontalIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  Trash2Icon,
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
  PaginationItem,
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
const pageSize = 10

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
  const [classroomId, setClassroomId] = useState("")
  const [categoryId, setCategoryId] = useState(allCategories)
  const [rewardTypeId, setRewardTypeId] = useState("")
  const [studentQuery, setStudentQuery] = useState("")
  const [selectedStudents, setSelectedStudents] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const sortedClassrooms = useMemo(
    () =>
      [...classrooms].sort((a, b) =>
        a.name.localeCompare(b.name, "id", { numeric: true })
      ),
    [classrooms]
  )

  const filteredStudents = useMemo(
    () =>
      students
        .filter(
          (student) =>
            classroomId && String(student.classroom_id || "") === classroomId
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
    setSelectedStudents(
      checked ? filteredStudents.map((student) => String(student.id)) : []
    )
  }

  const save = async () => {
    if (!classroomId) {
      toast.error("Pilih kelas terlebih dahulu")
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

      toast.success(`${data.inserted || 0} penghargaan berhasil dicatat`)
      setOpen(false)
      setSelectedStudents([])
      setRewardTypeId("")
      setCategoryId(allCategories)
      onSaved()
    } catch (error) {
      console.error("Error saving reward:", error)
      toast.error("Terjadi kesalahan saat mencatat penghargaan")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon className="size-4" />
          Catat Penghargaan
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Catat Penghargaan</DialogTitle>
          <DialogDescription>
            Alur input: pilih kelas, centang siswa, pilih kategori dan jenis
            penghargaan, lalu pilih tanggal.
          </DialogDescription>
        </DialogHeader>
        <div className="shrink-0 space-y-2">
          <Label>Kelas</Label>
          <Select
            value={classroomId}
            onValueChange={(value) => {
              setClassroomId(value)
              setSelectedStudents([])
              setStudentQuery("")
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Pilih kelas" />
            </SelectTrigger>
            <SelectContent>
              {sortedClassrooms.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {classroomId ? (
          <div className="grid min-h-0 flex-1 gap-3">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={studentQuery}
                onChange={(event) => setStudentQuery(event.target.value)}
                placeholder="Cari nama siswa atau NIS..."
                className="pl-9"
              />
            </div>
            <div className="min-h-0 overflow-auto rounded-lg border">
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
          </div>
        ) : null}
        <div className="grid w-full shrink-0 gap-5">
          <div className="space-y-2">
            <Label>Kategori Penghargaan (Opsional)</Label>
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
          <div className="space-y-2">
            <Label>Tanggal Perolehan</Label>
            <Input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="shrink-0">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Batal
          </Button>
          <Button
            onClick={save}
            disabled={
              saving ||
              !classroomId ||
              !rewardTypeId ||
              selectedStudents.length === 0 ||
              !date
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

  const totalPages = Math.max(1, Math.ceil(filteredRewards.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const paginatedRewards = filteredRewards.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )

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
        <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <Badge variant="secondary" className="w-fit">
              <AwardIcon className="size-3.5" />
              Data Prestasi
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Data Penghargaan
              </h1>
              <p className="text-muted-foreground">
                Kelola catatan penghargaan siswa berdasarkan jenis penghargaan,
                kategori, kelas, dan tanggal perolehan.
              </p>
            </div>
          </div>
          <RewardFormDialog
            classrooms={classrooms}
            classroomMap={classroomMap}
            students={students}
            rewardTypes={rewardTypes}
            categories={categories}
            onSaved={loadData}
          />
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
                  <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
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
                          <SelectItem
                            key={student.id}
                            value={String(student.id)}
                          >
                            {student.name}{" "}
                            {student.nis ? `(${student.nis})` : ""}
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
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Catatan</CardDescription>
              <CardTitle className="text-3xl">{rewards.length}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Catatan pada filter aktif.
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Poin</CardDescription>
              <CardTitle className="text-3xl">+{totalPoints}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Akumulasi poin penghargaan.
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Jenis Penghargaan</CardDescription>
              <CardTitle className="text-3xl">{rewardTypes.length}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Referensi reward aktif.
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="gap-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <CardTitle>Daftar Penghargaan</CardTitle>
                <CardDescription>
                  Menampilkan {filteredRewards.length} data penghargaan.
                </CardDescription>
              </div>
              {syncing && (
                <Badge variant="outline" className="w-fit">
                  <Loader2Icon className="size-3.5 animate-spin" />
                  Memuat ulang
                </Badge>
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-[1fr_180px_220px_auto]">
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
              <Button variant="outline" onClick={() => setDate("")}>
                Semua Tanggal
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Siswa</TableHead>
                    <TableHead>Penghargaan</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead className="text-right">Poin</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRewards.length ? (
                    paginatedRewards.map((reward) => (
                      <TableRow key={reward.id}>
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
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="h-32 text-center text-muted-foreground"
                      >
                        Belum ada data penghargaan untuk filter ini.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <p className="text-sm text-muted-foreground">
              Halaman {safeCurrentPage} dari {totalPages}
            </p>
            <Pagination className="mx-0 w-fit">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    onClick={(event) => {
                      event.preventDefault()
                      setCurrentPage((page) => Math.max(1, page - 1))
                    }}
                    aria-disabled={safeCurrentPage === 1}
                  />
                </PaginationItem>
                <PaginationItem>
                  <span className="px-3 text-sm font-medium">
                    {safeCurrentPage}
                  </span>
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext
                    href="#"
                    onClick={(event) => {
                      event.preventDefault()
                      setCurrentPage((page) => Math.min(totalPages, page + 1))
                    }}
                    aria-disabled={safeCurrentPage === totalPages}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </CardFooter>
        </Card>
      </main>

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus data penghargaan?</AlertDialogTitle>
            <AlertDialogDescription>
              Data penghargaan untuk {deleting?.student_name} akan dihapus dari
              daftar aktif.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={isDeleting}>
              {isDeleting && <Loader2Icon className="animate-spin" />}
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}
