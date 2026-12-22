"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  FolderOpenIcon,
  Loader2Icon,
  SearchIcon,
  Trash2Icon,
  UploadIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import {
  BERKAS_ACCEPT,
  BERKAS_KATEGORI,
  BERKAS_MAX_SIZE,
  berkasKategoriLabel,
  formatBerkasSize,
} from "@/lib/berkas-siswa"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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

type OverviewStudent = {
  id: number
  name: string
  nis: string | null
  classroom_id: number | null
  classroom_name: string
  public_file_id: number | null
  public_file_name: string | null
  public_mime: string | null
  public_size: number | null
  public_uploaded_at: string | null
  total_files: number
  sudah_unggah: boolean
  expected_file_name: string
}

type OverviewResponse = {
  summary: { total: number; uploaded: number; missing: number }
  classrooms: { id: number; name: string }[]
  students: OverviewStudent[]
}

type StudentFile = {
  id: number
  category: string
  title: string
  drive_file_name: string
  mime_type: string
  size_bytes: number
  uploaded_by_name: string | null
  created_at: string
}

type Filter = "semua" | "sudah" | "belum"

const PAGE_SIZE = 20

function formatTanggal(value: string | null): string {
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
  const [overview, setOverview] = useState<OverviewResponse | null>(null)
  const [loadState, setLoadState] = useState<"loading" | "done" | "error">(
    "loading"
  )
  const [filter, setFilter] = useState<Filter>("semua")
  const [query, setQuery] = useState("")
  const [classroomId, setClassroomId] = useState("ALL")
  const [page, setPage] = useState(1)

  const [active, setActive] = useState<OverviewStudent | null>(null)
  const [files, setFiles] = useState<StudentFile[]>([])
  const [loadingFiles, setLoadingFiles] = useState(false)
  const [category, setCategory] = useState("kartu_keluarga")
  const [title, setTitle] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [deleteTarget, setDeleteTarget] = useState<{
    id: number
    label: string
  } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [preview, setPreview] = useState<{
    id: number
    name: string
    mimeType: string | null
  } | null>(null)

  const loadOverview = useCallback(
    async (options?: { silent?: boolean }) => {
      try {
        if (!options?.silent) setLoadState("loading")
        const params = new URLSearchParams()
        if (classroomId !== "ALL") params.set("classroom_id", classroomId)
        if (query.trim()) params.set("q", query.trim())
        const res = await fetch(
          `/api/student-files/overview?${params.toString()}`
        )
        const data = await res.json().catch(() => null)
        if (!res.ok) {
          toast.error(data?.error ?? "Gagal memuat data berkas")
          setLoadState("error")
          return
        }
        setOverview(data as OverviewResponse)
        setLoadState("done")
      } catch {
        toast.error("Gagal memuat data berkas")
        setLoadState("error")
      }
    },
    [classroomId, query]
  )

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadOverview()
    }, 300)
    return () => clearTimeout(timer)
  }, [loadOverview])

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

  function openManage(student: OverviewStudent) {
    setActive(student)
    setFiles([])
    setCategory("kartu_keluarga")
    setTitle("")
    setFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
    void loadFiles(student.id)
  }

  function closeManage() {
    setActive(null)
    setFiles([])
    setFile(null)
    setTitle("")
  }

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!active) return
    if (!file) {
      toast.error("Pilih berkas yang akan diunggah")
      return
    }
    if (file.size > BERKAS_MAX_SIZE) {
      toast.error("Ukuran berkas maksimal 10 MB")
      return
    }

    const form = new FormData()
    form.append("student_id", String(active.id))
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
      await loadFiles(active.id)
      void loadOverview({ silent: true })
    } catch {
      toast.error("Gagal mengunggah berkas")
    } finally {
      setUploading(false)
    }
  }

  async function deleteById(id: number) {
    setDeleting(true)
    try {
      const res = await fetch(`/api/student-files?id=${id}`, {
        method: "DELETE",
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(data?.error ?? "Gagal menghapus berkas")
        return
      }
      toast.success("Berkas dihapus dari Google Drive")
      setDeleteTarget(null)
      if (preview?.id === id) setPreview(null)
      if (active) await loadFiles(active.id)
      void loadOverview({ silent: true })
    } catch {
      toast.error("Gagal menghapus berkas")
    } finally {
      setDeleting(false)
    }
  }

  const rows = useMemo(() => {
    const list = overview?.students ?? []
    if (filter === "sudah") return list.filter((row) => row.sudah_unggah)
    if (filter === "belum") return list.filter((row) => !row.sudah_unggah)
    return list
  }, [overview, filter])

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageRows = rows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

  const summary = overview?.summary ?? { total: 0, uploaded: 0, missing: 0 }
  const persenSudah =
    summary.total > 0 ? Math.round((summary.uploaded / summary.total) * 100) : 0

  const exportParams = new URLSearchParams({ status: "belum" })
  if (classroomId !== "ALL") exportParams.set("classroom_id", classroomId)
  if (query.trim()) exportParams.set("q", query.trim())
  const exportUrl = `/api/student-files/export?${exportParams.toString()}`

  const previewIsImage = Boolean(preview?.mimeType?.startsWith("image/"))

  const statCards: {
    key: Filter
    label: string
    value: number
    hint: string
    accent: string
  }[] = [
    {
      key: "semua",
      label: "Total Siswa",
      value: summary.total,
      hint: "Semua siswa aktif",
      accent: "text-foreground",
    },
    {
      key: "sudah",
      label: "Sudah Unggah",
      value: summary.uploaded,
      hint: `${persenSudah}% dari total`,
      accent: "text-primary",
    },
    {
      key: "belum",
      label: "Belum Unggah",
      value: summary.missing,
      hint: "Perlu ditindaklanjuti",
      accent: summary.missing ? "text-destructive" : "text-muted-foreground",
    },
  ]

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Berkas Siswa
        </h1>
        <p className="text-muted-foreground">
          Pantau status unggahan berkas siswa per kelas, lalu kelola berkasnya.
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {statCards.map((card) => {
          const isActive = filter === card.key
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setFilter(card.key)
                setPage(1)
              }}
              aria-pressed={isActive}
              className={cn(
                "flex flex-col gap-1 rounded-lg border bg-card p-4 text-left transition-colors",
                "hover:border-primary/50 hover:bg-accent/40",
                isActive
                  ? "border-primary ring-1 ring-primary/30"
                  : "border-border"
              )}
            >
              <span className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
                {card.label}
                <span className="flex size-6 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  {card.key === "sudah" ? (
                    <CheckCircle2Icon className="size-3.5" />
                  ) : card.key === "belum" ? (
                    <ClockIcon className="size-3.5" />
                  ) : (
                    <UsersIcon className="size-3.5" />
                  )}
                </span>
              </span>
              <span className={cn("text-2xl font-semibold", card.accent)}>
                {card.value.toLocaleString("id-ID")}
              </span>
              <span className="text-xs text-muted-foreground">
                {card.hint}
              </span>
            </button>
          )
        })}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Daftar Berkas per Siswa</CardTitle>
          <CardDescription>
            Klik kartu statistik di atas untuk memfilter tabel. Siswa mengunggah
            sendiri lewat tautan publik <span className="font-mono">/berkas</span>.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setPage(1)
                }}
                placeholder="Cari nama, NIS, atau NISN..."
                className="pl-9"
              />
            </div>
            <Select
              value={classroomId}
              onValueChange={(value) => {
                setClassroomId(value)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full sm:w-56">
                <SelectValue placeholder="Semua kelas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua kelas</SelectItem>
                {(overview?.classrooms ?? []).map((classroom) => (
                  <SelectItem key={classroom.id} value={String(classroom.id)}>
                    {classroom.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button asChild variant="outline" className="gap-2">
              <a href={exportUrl} download>
                <DownloadIcon className="size-4" />
                Export PDF Belum Unggah ({summary.missing})
              </a>
            </Button>
          </div>

          {loadState === "loading" ? (
            <div className="flex items-center justify-center py-12">
              <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : loadState === "error" ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <FolderOpenIcon className="size-6 text-muted-foreground/50" />
              <p className="text-sm font-medium">Gagal memuat data berkas</p>
              <p className="text-xs text-muted-foreground">
                Periksa koneksi lalu muat ulang halaman.
              </p>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <FolderOpenIcon className="size-6 text-muted-foreground/50" />
              <p className="text-sm font-medium">Tidak ada data</p>
              <p className="text-xs text-muted-foreground">
                {filter === "sudah"
                  ? "Belum ada siswa yang mengunggah berkas."
                  : filter === "belum"
                    ? "Semua siswa pada cakupan ini sudah mengunggah berkas."
                    : "Coba ubah kata kunci atau pilih kelas lain."}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-56">Siswa</TableHead>
                      <TableHead>Kelas</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Unggahan Siswa</TableHead>
                      <TableHead className="text-center">Berkas</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-sm font-medium">
                              {row.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {row.nis ? `NIS ${row.nis}` : "NIS -"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {row.classroom_name}
                        </TableCell>
                        <TableCell>
                          {row.sudah_unggah ? (
                            <Badge variant="secondary">Sudah</Badge>
                          ) : (
                            <Badge variant="outline">Belum</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {row.sudah_unggah ? (
                            <div className="flex flex-col">
                              <span className="text-sm">
                                {formatTanggal(row.public_uploaded_at)}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {row.public_file_name} ·{" "}
                                {formatBerkasSize(row.public_size)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Belum ada — {row.expected_file_name}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-center text-sm text-muted-foreground">
                          {row.total_files}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            {row.public_file_id ? (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Pratinjau berkas ${row.name}`}
                                  onClick={() =>
                                    setPreview({
                                      id: row.public_file_id as number,
                                      name: row.name,
                                      mimeType: row.public_mime,
                                    })
                                  }
                                >
                                  <EyeIcon className="size-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Hapus berkas ${row.name}`}
                                  className="text-destructive hover:text-destructive"
                                  onClick={() =>
                                    setDeleteTarget({
                                      id: row.public_file_id as number,
                                      label: `${row.name} (${row.public_file_name ?? "berkas"})`,
                                    })
                                  }
                                >
                                  <Trash2Icon className="size-4" />
                                </Button>
                              </>
                            ) : null}
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-2"
                              onClick={() => openManage(row)}
                            >
                              <UploadIcon className="size-4" />
                              Kelola
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  Menampilkan {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, rows.length)} dari{" "}
                  {rows.length} siswa
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    <ChevronLeftIcon className="size-4" />
                    Sebelumnya
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {currentPage} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Berikutnya
                    <ChevronRightIcon className="size-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Dialog kelola berkas per siswa */}
      <Dialog
        open={Boolean(active)}
        onOpenChange={(open) => {
          if (!open) closeManage()
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Kelola Berkas</DialogTitle>
            <DialogDescription>
              {active ? `${active.name} · ${active.classroom_name}` : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              Siswa juga bisa mengunggah sendiri lewat tautan publik{" "}
              <span className="font-mono">/berkas</span> — nama file otomatis{" "}
              <span className="font-mono">
                {active?.expected_file_name ?? "-"}
              </span>
              .
            </p>

            <form onSubmit={handleUpload} className="flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="kelola-kategori">Jenis berkas</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger id="kelola-kategori" className="w-full">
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
                  <Label htmlFor="kelola-judul">Keterangan (opsional)</Label>
                  <Input
                    id="kelola-judul"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Contoh: KK tahun 2024"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="kelola-file">Berkas</Label>
                <Input
                  id="kelola-file"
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

              <Button type="submit" className="gap-2" disabled={uploading}>
                {uploading ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <UploadIcon className="size-4" />
                )}
                {uploading ? "Mengunggah..." : "Unggah ke Google Drive"}
              </Button>
            </form>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">Berkas tersimpan</p>
              {loadingFiles ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
                </div>
              ) : files.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
                  Belum ada berkas untuk siswa ini.
                </p>
              ) : (
                <div className="overflow-hidden rounded-lg border border-border">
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
                            <div className="flex flex-col">
                              <span className="text-sm font-medium">
                                {item.title ||
                                  berkasKategoriLabel(item.category)}
                              </span>
                              <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <Badge variant="secondary">
                                  {berkasKategoriLabel(item.category)}
                                </Badge>
                                {formatTanggal(item.created_at)}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatBerkasSize(item.size_bytes)}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Pratinjau berkas ${
                                  item.title ||
                                  berkasKategoriLabel(item.category)
                                }`}
                                onClick={() =>
                                  setPreview({
                                    id: item.id,
                                    name: `${
                                      active?.name ?? ""
                                    } · ${
                                      item.title ||
                                      berkasKategoriLabel(item.category)
                                    }`,
                                    mimeType: item.mime_type,
                                  })
                                }
                              >
                                <EyeIcon className="size-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Hapus berkas"
                                className="text-destructive hover:text-destructive"
                                onClick={() =>
                                  setDeleteTarget({
                                    id: item.id,
                                    label: `${active?.name ?? "Siswa"} (${
                                      item.title ||
                                      berkasKategoriLabel(item.category)
                                    })`,
                                  })
                                }
                              >
                                <Trash2Icon className="size-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal pratinjau berkas (PDF / gambar) */}
      <Dialog
        open={Boolean(preview)}
        onOpenChange={(open) => {
          if (!open) setPreview(null)
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="top-0 left-0 flex h-[100dvh] max-h-none w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none bg-muted p-0 ring-0 sm:top-1/2 sm:left-1/2 sm:h-[88dvh] sm:max-h-none sm:w-[min(92vw,860px)] sm:max-w-none sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl"
        >
          <DialogTitle className="sr-only">
            Pratinjau berkas {preview?.name ?? "siswa"}
          </DialogTitle>

          {preview ? (
            previewIsImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- berkas di-stream server sendiri, next/image tidak bisa optimasi
              <img
                key={preview.id}
                src={`/api/student-files/${preview.id}/download`}
                alt={`Berkas ${preview.name}`}
                className="block min-h-0 w-full flex-1 bg-black object-contain"
              />
            ) : (
              <iframe
                key={preview.id}
                src={`/api/student-files/${preview.id}/download`}
                title={`Berkas ${preview.name}`}
                className="block min-h-0 w-full flex-1 border-0 bg-muted"
              />
            )
          ) : null}

          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2">
            <span className="pointer-events-auto max-w-[58%] truncate rounded-full bg-background/90 px-3 py-1.5 text-[11px] font-bold text-foreground shadow-sm backdrop-blur">
              {preview?.name}
            </span>
            <span className="pointer-events-auto flex items-center gap-1.5">
              {preview ? (
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      id: preview.id,
                      label: preview.name,
                    })
                  }
                  aria-label="Hapus berkas"
                  className="flex size-9 items-center justify-center rounded-full bg-background/90 text-destructive shadow-sm backdrop-blur transition active:scale-95"
                >
                  <Trash2Icon className="size-4" />
                </button>
              ) : null}
              {preview ? (
                <a
                  href={`/api/student-files/${preview.id}/download`}
                  download
                  aria-label="Unduh berkas"
                  className="flex size-9 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm backdrop-blur transition active:scale-95"
                >
                  <DownloadIcon className="size-4" />
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Tutup pratinjau"
                className="flex size-9 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm backdrop-blur transition active:scale-95"
              >
                <XIcon className="size-4" />
              </button>
            </span>
          </div>
        </DialogContent>
      </Dialog>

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
              <span className="font-medium">{deleteTarget?.label}</span> akan
              dihapus langsung dari Google Drive (file di Drive ikut terhapus)
              dan tidak bisa dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                if (deleteTarget) void deleteById(deleteTarget.id)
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
