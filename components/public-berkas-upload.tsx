"use client"

import { useEffect, useState } from "react"
import {
  CheckCircle2Icon,
  FileTextIcon,
  Loader2Icon,
  SchoolIcon,
  UploadIcon,
  UserRoundIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  BERKAS_PUBLIK_MAX_LABEL,
  BERKAS_PUBLIK_MAX_SIZE,
  formatBerkasSize,
} from "@/lib/berkas-siswa"

interface ClassroomOption {
  id: number
  name: string
}

interface StudentOption {
  id: number
  name: string
  nis: string | null
}

interface UploadResult {
  student_name: string
  classroom_name: string
  file_name: string
  replaced: boolean
}

export function PublicBerkasUpload() {
  const [classrooms, setClassrooms] = useState<ClassroomOption[]>([])
  const [loadingClassrooms, setLoadingClassrooms] = useState(true)
  const [classroomId, setClassroomId] = useState("")

  const [students, setStudents] = useState<StudentOption[]>([])
  const [loadingStudents, setLoadingStudents] = useState(false)
  const [studentId, setStudentId] = useState("")

  const [file, setFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<UploadResult | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/public/classrooms", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: ClassroomOption[]) => setClassrooms(data))
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setLoadingClassrooms(false)
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!classroomId) return
    const controller = new AbortController()
    fetch(`/api/public/students?classroom_id=${classroomId}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: StudentOption[]) => setStudents(data))
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setLoadingStudents(false)
      })
    return () => controller.abort()
  }, [classroomId])

  function handleClassChange(value: string) {
    setClassroomId(value)
    setStudentId("")
    setStudents([])
    setLoadingStudents(true)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!classroomId) {
      toast.error("Pilih kelas terlebih dahulu")
      return
    }
    if (!studentId) {
      toast.error("Pilih nama siswa terlebih dahulu")
      return
    }
    if (!file) {
      toast.error("Pilih berkas PDF yang akan diunggah")
      return
    }
    if (file.size > BERKAS_PUBLIK_MAX_SIZE) {
      toast.error(`Ukuran berkas maksimal ${BERKAS_PUBLIK_MAX_LABEL}`)
      return
    }

    const form = new FormData()
    form.append("student_id", studentId)
    form.append("file", file)

    setSubmitting(true)
    try {
      const res = await fetch("/api/public/berkas", {
        method: "POST",
        body: form,
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(data?.error ?? "Gagal mengunggah berkas")
        return
      }
      setResult(data as UploadResult)
      toast.success("Berkas berhasil diunggah")
    } catch {
      toast.error("Gagal mengunggah berkas")
    } finally {
      setSubmitting(false)
    }
  }

  function resetForm() {
    setResult(null)
    setFile(null)
    setStudentId("")
  }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-lg flex-col bg-background">
      <header className="sticky top-0 z-10 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-4">
          <div className="flex size-8 items-center justify-center rounded-sm bg-primary/10">
            <FileTextIcon className="size-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-bold tracking-tight text-foreground">
              Unggah Berkas Siswa
            </h1>
            <p className="truncate text-[11px] font-medium text-muted-foreground">
              SMAN 1 BANTARUJEG
            </p>
          </div>
        </div>
      </header>

      <section className="flex flex-1 flex-col gap-4 px-4 py-4">
        {result ? (
          <Card>
            <CardHeader className="items-center text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10">
                <CheckCircle2Icon className="size-7 text-primary" />
              </div>
              <CardTitle className="mt-2">Berkas terkirim</CardTitle>
              <CardDescription>
                {result.replaced
                  ? "Berkas sebelumnya dengan nama yang sama sudah diperbarui."
                  : "Berkas berhasil disimpan."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <dl className="flex flex-col gap-2 rounded-sm border border-border/60 bg-muted/30 p-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Nama</dt>
                  <dd className="text-right font-medium">
                    {result.student_name}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Kelas</dt>
                  <dd className="text-right font-medium">
                    {result.classroom_name}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Nama berkas</dt>
                  <dd className="max-w-[60%] truncate text-right font-mono text-xs">
                    {result.file_name}
                  </dd>
                </div>
              </dl>
              <Button type="button" onClick={resetForm} className="gap-2">
                <UploadIcon className="size-4" />
                Unggah berkas lain
              </Button>
            </CardContent>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Data Siswa</CardTitle>
                <CardDescription>
                  Pilih kelas, lalu pilih nama lengkap Anda.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="kelas" className="gap-2">
                    <SchoolIcon className="size-3.5 text-muted-foreground" />
                    Kelas
                  </Label>
                  <Select
                    value={classroomId}
                    onValueChange={handleClassChange}
                    disabled={loadingClassrooms}
                  >
                    <SelectTrigger id="kelas" className="w-full">
                      <SelectValue
                        placeholder={
                          loadingClassrooms
                            ? "Memuat daftar kelas..."
                            : "Pilih kelas"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {classrooms.map((classroom) => (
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

                <div className="flex flex-col gap-2">
                  <Label htmlFor="siswa" className="gap-2">
                    <UserRoundIcon className="size-3.5 text-muted-foreground" />
                    Nama siswa
                  </Label>
                  <Select
                    value={studentId}
                    onValueChange={setStudentId}
                    disabled={!classroomId || loadingStudents}
                  >
                    <SelectTrigger id="siswa" className="w-full">
                      <SelectValue
                        placeholder={
                          !classroomId
                            ? "Pilih kelas dulu"
                            : loadingStudents
                              ? "Memuat daftar siswa..."
                              : "Pilih nama"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {students.map((student) => (
                        <SelectItem key={student.id} value={String(student.id)}>
                          {student.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {classroomId &&
                  !loadingStudents &&
                  students.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Tidak ada siswa aktif di kelas ini.
                    </p>
                  ) : null}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Berkas PDF</CardTitle>
                <CardDescription>
                  Hanya file PDF maksimal {BERKAS_PUBLIK_MAX_LABEL}. Nama file
                  otomatis mengikuti nama lengkap siswa.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="berkas">Pilih berkas</Label>
                  <Input
                    id="berkas"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(event) =>
                      setFile(event.target.files?.[0] ?? null)
                    }
                    className="file:text-foreground"
                  />
                  {file ? (
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <FileTextIcon className="size-3.5" />
                      {file.name} · {formatBerkasSize(file.size)}
                    </p>
                  ) : null}
                </div>

                <Alert>
                  <FileTextIcon className="size-4" />
                  <AlertTitle>Perhatian</AlertTitle>
                  <AlertDescription>
                    Format wajib PDF, maksimal {BERKAS_PUBLIK_MAX_LABEL}. Kalau
                    mengunggah ulang untuk nama yang sama, berkas sebelumnya
                    akan diganti.
                  </AlertDescription>
                </Alert>

                <Button
                  type="submit"
                  className="w-full gap-2"
                  disabled={submitting}
                >
                  {submitting ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <UploadIcon className="size-4" />
                  )}
                  {submitting ? "Mengunggah..." : "Unggah Berkas"}
                </Button>
              </CardContent>
            </Card>
          </form>
        )}
      </section>

      <footer className="border-t border-border/50 px-4 py-3 text-center">
        <p className="text-[10px] text-muted-foreground">
          Berkas disimpan otomatis ke Google Drive sekolah. Hubungi TU bila ada
          kendala.
        </p>
      </footer>
    </main>
  )
}
