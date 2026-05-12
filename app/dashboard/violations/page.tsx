"use client"

import { useEffect, useMemo, useState } from "react"
import {
  EditIcon,
  Loader2Icon,
  PlusIcon,
  SearchIcon,
  ShieldAlertIcon,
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
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
  DialogTrigger,
} from "@/components/ui/dialog"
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

type Violation = {
  id: string
  student_id: string
  student_name: string
  nis: string | null
  classroom_id: string | null
  classroom: string | null
  violation_type_id: string
  violation_name: string
  points: number
  level: string | null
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

type ViolationType = {
  id: string
  name: string
  points: number
  level: string | null
  category_id: string | null
  category_name: string | null
}

type Category = {
  id: string
  name: string
}

export default function ViolationsPage() {
  const [violations, setViolations] = useState<Violation[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [violationTypes, setViolationTypes] = useState<ViolationType[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [query, setQuery] = useState("")
  const [date, setDate] = useState(getTodayDateInJakarta())
  const [classroom, setClassroom] = useState(allClassrooms)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [editing, setEditing] = useState<Violation | null>(null)
  const [deleting, setDeleting] = useState<Violation | null>(null)
  const [currentPage, setCurrentPage] = useState(1)

  const loadData = async () => {
    setSyncing(true)
    try {
      const params = new URLSearchParams()
      if (date) params.set("date", date)
      if (classroom !== allClassrooms) params.set("classroom_id", classroom)

      const [
        violationsResponse,
        studentsResponse,
        classroomsResponse,
        typesResponse,
        categoriesResponse,
      ] = await Promise.all([
        fetch(`/api/violations?${params.toString()}`),
        fetch("/api/students"),
        fetch("/api/classrooms"),
        fetch("/api/violation-types"),
        fetch("/api/categories"),
      ])

      const [
        violationsData,
        studentsData,
        classroomsData,
        typesData,
        categoriesData,
      ] = await Promise.all([
        violationsResponse.json(),
        studentsResponse.json(),
        classroomsResponse.json(),
        typesResponse.json(),
        categoriesResponse.json(),
      ])

      if (!violationsResponse.ok)
        throw new Error(violationsData.error || "Gagal memuat pelanggaran")
      if (!studentsResponse.ok)
        throw new Error(studentsData.error || "Gagal memuat siswa")
      if (!classroomsResponse.ok)
        throw new Error(classroomsData.error || "Gagal memuat kelas")
      if (!typesResponse.ok)
        throw new Error(typesData.error || "Gagal memuat jenis pelanggaran")
      if (!categoriesResponse.ok)
        throw new Error(categoriesData.error || "Gagal memuat kategori")

      setViolations(violationsData)
      setStudents(studentsData)
      setClassrooms(classroomsData)
      setViolationTypes(typesData)
      setCategories(categoriesData)
    } catch (error) {
      console.error("Error loading violation page:", error)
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
    // Data pelanggaran harus disinkronkan ulang saat filter server berubah.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, classroom])

  const classroomMap = useMemo(
    () => new Map(classrooms.map((item) => [String(item.id), item.name])),
    [classrooms]
  )

  const filteredViolations = useMemo(() => {
    const keyword = query.toLowerCase()
    return violations.filter((item) =>
      `${item.student_name} ${item.nis ?? ""} ${item.classroom ?? ""} ${item.violation_name} ${item.category_name ?? ""}`
        .toLowerCase()
        .includes(keyword)
    )
  }, [query, violations])

  const totalPoints = useMemo(
    () =>
      violations.reduce((total, item) => total + Number(item.points || 0), 0),
    [violations]
  )

  const totalPages = Math.max(
    1,
    Math.ceil(filteredViolations.length / pageSize)
  )
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const paginatedViolations = filteredViolations.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )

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
              <ShieldAlertIcon className="size-3.5" />
              Data Kedisiplinan
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Data Pelanggaran
              </h1>
              <p className="text-muted-foreground">
                Kelola catatan pelanggaran siswa berdasarkan jenis pelanggaran,
                kategori, kelas, dan tanggal kejadian.
              </p>
            </div>
          </div>
          <ViolationFormDialog
            classrooms={classrooms}
            classroomMap={classroomMap}
            students={students}
            violationTypes={violationTypes}
            categories={categories}
            onSaved={loadData}
          />
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <StatCard
            title="Catatan Tanggal Ini"
            value={violations.length}
            description={`Data pelanggaran tanggal ${date}`}
          />
          <StatCard
            title="Poin Tanggal Ini"
            value={totalPoints}
            description="Akumulasi poin sesuai tanggal terpilih"
          />
          <StatCard
            title="Jenis Pelanggaran"
            value={violationTypes.length}
            description="Referensi aktif tersedia"
          />
        </section>

        <Card>
          <CardHeader className="gap-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
              <div>
                <CardTitle>Daftar Pelanggaran Siswa</CardTitle>
                <CardDescription>
                  Gunakan filter untuk melihat catatan pada tanggal atau kelas
                  tertentu.
                </CardDescription>
              </div>
              {syncing ? (
                <Badge variant="secondary" className="w-fit">
                  <Loader2Icon className="size-3.5 animate-spin" />
                  Memuat data
                </Badge>
              ) : null}
            </div>
            <div className="grid gap-3 md:grid-cols-[1fr_180px_180px_auto]">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setCurrentPage(1)
                  }}
                  placeholder="Cari siswa, kelas, jenis, atau kategori..."
                  className="pl-9"
                />
              </div>
              <Input
                type="date"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value)
                  setCurrentPage(1)
                }}
                aria-label="Filter tanggal"
              />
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
                  <SelectItem value={allClassrooms}>{allClassrooms}</SelectItem>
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
                  setDate(getTodayDateInJakarta())
                  setCurrentPage(1)
                }}
              >
                Hari Ini
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-lg border">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[28%]">Siswa</TableHead>
                    <TableHead className="w-24">Kelas</TableHead>
                    <TableHead className="w-[32%]">Pelanggaran</TableHead>
                    <TableHead className="w-32">Tanggal</TableHead>
                    <TableHead className="w-20 text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredViolations.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="h-32 text-center text-muted-foreground"
                      >
                        Tidak ada data pelanggaran.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedViolations.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="font-medium">{item.student_name}</div>
                          <div className="text-sm text-muted-foreground">
                            NIS {item.nis || "-"}
                          </div>
                        </TableCell>
                        <TableCell>{item.classroom || "-"}</TableCell>
                        <TableCell className="break-words whitespace-normal">
                          <div className="line-clamp-2 font-medium">
                            {item.violation_name}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {item.points} poin · {item.level || "-"}
                          </div>
                        </TableCell>
                        <TableCell>{formatDate(item.date)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setEditing(item)}
                            >
                              <EditIcon />
                              <span className="sr-only">Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive"
                              onClick={() => setDeleting(item)}
                            >
                              <Trash2Icon />
                              <span className="sr-only">Hapus</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Menampilkan {paginatedViolations.length} dari{" "}
              {filteredViolations.length} catatan pelanggaran.
            </p>
            <Pagination className="mx-0 w-fit">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    text="Sebelumnya"
                    onClick={(event) => {
                      event.preventDefault()
                      setCurrentPage((page) => Math.max(1, page - 1))
                    }}
                  />
                </PaginationItem>
                <PaginationItem>
                  <Badge variant="outline">
                    {safeCurrentPage}/{totalPages}
                  </Badge>
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext
                    href="#"
                    text="Berikutnya"
                    onClick={(event) => {
                      event.preventDefault()
                      setCurrentPage((page) => Math.min(totalPages, page + 1))
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </CardFooter>
        </Card>

        <EditViolationDialog
          violation={editing}
          classrooms={classrooms}
          classroomMap={classroomMap}
          students={students}
          violationTypes={violationTypes}
          categories={categories}
          onOpenChange={(open) => !open && setEditing(null)}
          onSaved={() => {
            setEditing(null)
            loadData()
          }}
        />
        <DeleteViolationDialog
          violation={deleting}
          onOpenChange={(open) => !open && setDeleting(null)}
          onDeleted={() => {
            setDeleting(null)
            loadData()
          }}
        />
      </main>
    </DashboardShell>
  )
}

function StatCard({
  title,
  value,
  description,
}: {
  title: string
  value: number
  description: string
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        {description}
      </CardContent>
    </Card>
  )
}

function ViolationFormDialog({
  classrooms,
  classroomMap,
  students,
  violationTypes,
  categories,
  onSaved,
}: {
  classrooms: Classroom[]
  classroomMap: Map<string, string>
  students: Student[]
  violationTypes: ViolationType[]
  categories: Category[]
  onSaved: () => void
}) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(getTodayDateInJakarta())
  const [classroomId, setClassroomId] = useState("")
  const [categoryId, setCategoryId] = useState(allCategories)
  const [violationTypeId, setViolationTypeId] = useState("")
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
      violationTypes.filter(
        (item) =>
          categoryId === allCategories ||
          String(item.category_id || "") === categoryId
      ),
    [categoryId, violationTypes]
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
      toast.error("Pilih tanggal pelanggaran")
      return
    }

    setSaving(true)
    try {
      const response = await fetch("/api/violations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          violation_type_id: violationTypeId,
          student_ids: selectedStudents,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal mencatat pelanggaran")
        return
      }

      toast.success(`${data.inserted || 0} pelanggaran berhasil dicatat`)
      setOpen(false)
      setSelectedStudents([])
      setViolationTypeId("")
      setCategoryId(allCategories)
      onSaved()
    } catch (error) {
      console.error("Error saving violation:", error)
      toast.error("Terjadi kesalahan saat mencatat pelanggaran")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon className="size-4" />
          Catat Pelanggaran
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Catat Pelanggaran</DialogTitle>
          <DialogDescription>
            Alur input: pilih kelas, centang siswa, pilih kategori dan jenis
            pelanggaran, lalu pilih tanggal.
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
            <Label>Kategori Pelanggaran (Opsional)</Label>
            <Select
              value={categoryId}
              onValueChange={(value) => {
                setCategoryId(value)
                setViolationTypeId("")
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
            <Label>Jenis Pelanggaran</Label>
            <Select value={violationTypeId} onValueChange={setViolationTypeId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih Jenis Pelanggaran" />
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
            <Label>Tanggal Kejadian</Label>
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
              !violationTypeId ||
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

function EditViolationDialog({
  violation,
  classrooms,
  classroomMap,
  students,
  violationTypes,
  categories,
  onOpenChange,
  onSaved,
}: {
  violation: Violation | null
  classrooms: Classroom[]
  classroomMap: Map<string, string>
  students: Student[]
  violationTypes: ViolationType[]
  categories: Category[]
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}) {
  const [date, setDate] = useState("")
  const [classroomId, setClassroomId] = useState("")
  const [categoryId, setCategoryId] = useState(allCategories)
  const [violationTypeId, setViolationTypeId] = useState("")
  const [studentQuery, setStudentQuery] = useState("")
  const [studentId, setStudentId] = useState("")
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
      violationTypes.filter(
        (item) =>
          categoryId === allCategories ||
          String(item.category_id || "") === categoryId
      ),
    [categoryId, violationTypes]
  )

  useEffect(() => {
    if (violation) {
      // Form edit perlu mengikuti data baris yang baru dipilih.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDate(toInputDate(violation.date))
      setClassroomId(String(violation.classroom_id || ""))
      setStudentId(String(violation.student_id))
      setCategoryId(
        violation.category_id ? String(violation.category_id) : allCategories
      )
      setViolationTypeId(String(violation.violation_type_id))
      setStudentQuery("")
    }
  }, [violation])

  const save = async () => {
    if (!violation) return
    setSaving(true)
    try {
      const response = await fetch("/api/violations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: violation.id,
          student_id: studentId,
          date,
          violation_type_id: violationTypeId,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memperbarui pelanggaran")
        return
      }

      toast.success("Pelanggaran berhasil diperbarui")
      onSaved()
    } catch (error) {
      console.error("Error updating violation:", error)
      toast.error("Terjadi kesalahan saat memperbarui pelanggaran")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={Boolean(violation)} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Edit Pelanggaran</DialogTitle>
          <DialogDescription>
            Perbarui siswa, jenis pelanggaran, dan tanggal kejadian.
          </DialogDescription>
        </DialogHeader>
        <div className="shrink-0 space-y-2">
          <Label>Pilih Kelas</Label>
          <Select
            value={classroomId}
            onValueChange={(value) => {
              setClassroomId(value)
              setStudentId("")
              setStudentQuery("")
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Pilih Kelas..." />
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
                    <TableHead className="w-10" />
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
                      <TableRow
                        key={student.id}
                        data-state={
                          studentId === String(student.id)
                            ? "selected"
                            : undefined
                        }
                      >
                        <TableCell>
                          <Checkbox
                            checked={studentId === String(student.id)}
                            onCheckedChange={(checked) =>
                              setStudentId(checked ? String(student.id) : "")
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
            <Label>Kategori Pelanggaran (Opsional)</Label>
            <Select
              value={categoryId}
              onValueChange={(value) => {
                setCategoryId(value)
                setViolationTypeId("")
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
            <Label>Jenis Pelanggaran</Label>
            <Select value={violationTypeId} onValueChange={setViolationTypeId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih Jenis Pelanggaran" />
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
            <Label>Tanggal Kejadian</Label>
            <Input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="shrink-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={save}
            disabled={
              saving || !classroomId || !studentId || !violationTypeId || !date
            }
          >
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : null}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DeleteViolationDialog({
  violation,
  onOpenChange,
  onDeleted,
}: {
  violation: Violation | null
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const deleteItem = async () => {
    if (!violation) return
    const response = await fetch("/api/violations", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: violation.id }),
    })
    const data = await response.json()

    if (!response.ok) {
      toast.error(data.error || "Gagal menghapus pelanggaran")
      return
    }

    toast.success("Pelanggaran berhasil dihapus")
    onDeleted()
  }

  return (
    <AlertDialog open={Boolean(violation)} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus data pelanggaran?</AlertDialogTitle>
          <AlertDialogDescription>
            Catatan pelanggaran{" "}
            {violation?.student_name
              ? `milik ${violation.student_name}`
              : "ini"}{" "}
            akan dihapus dari daftar aktif.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction onClick={deleteItem}>Hapus</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(addHours(date, 7))
}

function toInputDate(date: string) {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(addHours(date, 7))
}

function addHours(date: string, hours: number) {
  return new Date(new Date(date).getTime() + hours * 60 * 60 * 1000)
}
