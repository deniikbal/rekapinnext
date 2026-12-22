"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  DownloadIcon,
  ExternalLinkIcon,
  FileTextIcon,
  FolderOpenIcon,
  Loader2Icon,
  SearchIcon,
  Trash2Icon,
  UploadIcon,
  UserRoundIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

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
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  BERKAS_ACCEPT,
  BERKAS_KATEGORI,
  BERKAS_MAX_SIZE,
  berkasKategoriLabel,
  formatBerkasSize,
} from "@/lib/berkas-siswa"

interface StudentOption {
  id: number
  name: string
  nis: string | null
  classroom_name: string
}

interface StudentFile {
  id: number
  category: string
  title: string
  drive_file_name: string
  mime_type: string
  size_bytes: number
  uploaded_by_name: string | null
  created_at: string
}

function formatTanggal(value: string): string {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "-"
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function BerkasSiswaClient() {
  const [query, setQuery] = useState("")
  const [options, setOptions] = useState<StudentOption[]>([])
  const [searching, setSearching] = useState(false)
  const [student, setStudent] = useState<StudentOption | null>(null)

  const [files, setFiles] = useState<StudentFile[]>([])
  const [loadingFiles, setLoadingFiles] = useState(false)

  const [category, setCategory] = useState<string>("kartu_keluarga")
  const [title, setTitle] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [deleteTarget, setDeleteTarget] = useState<StudentFile | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const trimmed = query.trim()
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      if (!trimmed) {
        setOptions([])
        setSearching(false)
        return
      }
      setSearching(true)
      try {
        const res = await fetch(
          `/api/public/students?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        )
        if (res.ok) {
          setOptions((await res.json()) as StudentOption[])
        }
      } catch {
        // diabaikan: request dibatalkan karena query berubah
      } finally {
        if (!controller.signal.aborted) setSearching(false)
      }
    }, 350)

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [query])

  const loadFiles = useCallback(async (studentId: number) => {
    setLoadingFiles(true)
    try {
      const res = await fetch(`/api/student-files?student_id=${studentId}`)
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(data?.error ?? "Gagal memuat berkas")
        setFiles([])
        return
      }
      setFiles(data as StudentFile[])
    } catch {
      toast.error("Gagal memuat berkas")
      setFiles([])
    } finally {
      setLoadingFiles(false)
    }
  }, [])

  function selectStudent(next: StudentOption) {
    setStudent(next)
    setQuery("")
    setOptions([])
    setTitle("")
    setFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
    void loadFiles(next.id)
  }

  function clearStudent() {
    setStudent(null)
    setFiles([])
  }

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!student) {
      toast.error("Pilih siswa terlebih dahulu")
      return
    }
    if (!file) {
      toast.error("Pilih berkas yang akan diunggah")
      return
    }
    if (file.size > BERKAS_MAX_SIZE) {
      toast.error("Ukuran berkas maksimal 10 MB")
      return
    }

    const form = new FormData()
    form.append("student_id", String(student.id))
    form.append("category", category)
    form.append("title", title)
    form.append("file", file)

    setUploading(true)
    try {
      const res = await fetch("/api/student-files", {
        method: "POST",
        body: form,
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(data?.error ?? "Gagal mengunggah berkas")
        return
      }
      toast.success("Berkas berhasil diunggah ke Google Drive")
      setTitle("")
      setFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ""
      await loadFiles(student.id)
    } catch {
      toast.error("Gagal mengunggah berkas")
    } finally {
      setUploading(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget || !student) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/student-files?id=${deleteTarget.id}`, {
        method: "DELETE",
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(data?.error ?? "Gagal menghapus berkas")
        return
      }
      toast.success("Berkas dihapus dari Google Drive")
      setDeleteTarget(null)
      await loadFiles(student.id)
    } catch {
      toast.error("Gagal menghapus berkas")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Berkas Siswa
        </h1>
        <p className="text-muted-foreground">
          Unggah dokumen siswa (KK, akta lahir, ijazah, dan lainnya). Berkas
          disimpan di Google Drive dan tetap bisa diunduh dari halaman ini.
        </p>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Pilih Siswa</CardTitle>
          <CardDescription>
            Cari berdasarkan nama, NIS, atau NISN untuk mulai mengunggah berkas.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {student ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <UserRoundIcon className="size-4" />
                </div>
                <div className="flex flex-col">
                  <span className="font-medium">{student.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {student.nis ? `NIS ${student.nis} · ` : ""}
                    {student.classroom_name}
                  </span>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={clearStudent}
              >
                <XIcon className="size-4" />
                Ganti siswa
              </Button>
            </div>
          ) : (
            <>
              <div className="relative">
                <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari nama siswa atau NIS..."
                  className="pl-9"
                />
                {searching ? (
                  <Loader2Icon className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                ) : null}
              </div>

              {options.length > 0 ? (
                <div className="flex max-h-64 flex-col divide-y divide-border overflow-y-auto rounded-lg border border-border">
                  {options.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => selectStudent(option)}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <span className="flex flex-col">
                        <span className="text-sm font-medium">{option.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {option.nis ?? "-"} · {option.classroom_name}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Pilih
                      </span>
                    </button>
                  ))}
                </div>
              ) : query.trim() && !searching ? (
                <p className="text-sm text-muted-foreground">
                  Siswa tidak ditemukan.
                </p>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      {student ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Form Unggah Berkas</CardTitle>
              <CardDescription>
                Format PDF, JPG, PNG, WebP, DOC, atau DOCX. Maksimal 10 MB per
                berkas.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleUpload}
                className="flex flex-col gap-4"
              >
                <div className="flex flex-col gap-2">
                  <Label htmlFor="berkas-category">Jenis berkas</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger id="berkas-category" className="w-full">
                      <SelectValue placeholder="Pilih jenis berkas" />
                    </SelectTrigger>
                    <SelectContent>
                      {BERKAS_KATEGORI.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="berkas-title">Keterangan (opsional)</Label>
                  <Input
                    id="berkas-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Contoh: KK tahun 2024"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="berkas-file">Berkas</Label>
                  <Input
                    id="berkas-file"
                    ref={fileInputRef}
                    type="file"
                    accept={BERKAS_ACCEPT}
                    onChange={(event) =>
                      setFile(event.target.files?.[0] ?? null)
                    }
                  />
                  {file ? (
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <FileTextIcon className="size-3.5" />
                      {file.name} · {formatBerkasSize(file.size)}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  className="gap-2"
                  disabled={uploading}
                >
                  {uploading ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <UploadIcon className="size-4" />
                  )}
                  {uploading ? "Mengunggah..." : "Unggah ke Google Drive"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Berkas Tersimpan</CardTitle>
              <CardDescription>
                {files.length > 0
                  ? `${files.length} berkas untuk ${student.name}.`
                  : `Belum ada berkas untuk ${student.name}.`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingFiles ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
                </div>
              ) : files.length === 0 ? (
                <Empty className="border-none">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <FolderOpenIcon />
                    </EmptyMedia>
                    <EmptyTitle>Belum ada berkas</EmptyTitle>
                    <EmptyDescription>
                      Unggah berkas pertama lewat form di samping.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Berkas</TableHead>
                      <TableHead>Ukuran</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {files.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <span className="text-sm font-medium">
                              {item.title || berkasKategoriLabel(item.category)}
                            </span>
                            <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              <Badge variant="secondary">
                                {berkasKategoriLabel(item.category)}
                              </Badge>
                              {formatTanggal(item.created_at)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatBerkasSize(item.size_bytes)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              asChild
                              variant="ghost"
                              size="icon"
                              aria-label="Buka berkas"
                            >
                              <a
                                href={`/api/student-files/${item.id}/download`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <ExternalLinkIcon className="size-4" />
                              </a>
                            </Button>
                            <Button
                              asChild
                              variant="ghost"
                              size="icon"
                              aria-label="Unduh berkas"
                            >
                              <a
                                href={`/api/student-files/${item.id}/download`}
                                download
                              >
                                <DownloadIcon className="size-4" />
                              </a>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Hapus berkas"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setDeleteTarget(item)}
                            >
                              <Trash2Icon className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus berkas ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Berkas{" "}
              <span className="font-medium">
                {deleteTarget
                  ? deleteTarget.title ||
                    berkasKategoriLabel(deleteTarget.category)
                  : ""}
              </span>{" "}
              akan dihapus dari Google Drive dan tidak bisa dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                void handleDelete()
              }}
              disabled={deleting}
            >
              {deleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}
