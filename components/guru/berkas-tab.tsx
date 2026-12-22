"use client"

import { useEffect, useMemo, useState } from "react"
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  ClockIcon,
  DownloadIcon,
  FileTextIcon,
  FolderOpenIcon,
  Loader2Icon,
  SearchIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { formatBerkasSize } from "@/lib/berkas-siswa"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog"
import type { TeacherSession } from "@/components/guru/shared"

type BerkasRow = {
  id: number
  name: string
  nis: string | null
  file_id: number | null
  drive_file_name: string | null
  size_bytes: number | null
  uploaded_at: string | null
  sudah_unggah: boolean
  expected_file_name: string
}

type BerkasResponse = {
  classroom: { id: number; name: string }
  summary: { total: number; uploaded: number; missing: number }
  students: BerkasRow[]
}

type Filter = "semua" | "sudah" | "belum"

function initialOf(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?"
}

function formatTanggal(value: string | null) {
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

export function TeacherBerkasTab({
  session,
  onBack,
}: {
  session: TeacherSession
  onBack: () => void
}) {
  const [data, setData] = useState<BerkasResponse | null>(null)
  const [loadState, setLoadState] = useState<"idle" | "loading" | "done" | "error">(
    session.classroom_id ? "loading" : "idle"
  )
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<Filter>("semua")
  const [preview, setPreview] = useState<BerkasRow | null>(null)

  useEffect(() => {
    if (!session.classroom_id) return
    let cancelled = false
    const url = `/api/guru-berkas?classroom_id=${session.classroom_id}&nip=${encodeURIComponent(
      session.nip ?? ""
    )}`
    fetch(url)
      .then(async (res) => {
        const body = await res.json().catch(() => null)
        if (!res.ok) throw new Error(body?.error ?? "Gagal memuat data")
        return body as BerkasResponse
      })
      .then((body) => {
        if (cancelled) return
        setData(body)
        setLoadState("done")
      })
      .catch((error: Error) => {
        if (cancelled) return
        setLoadState("error")
        toast.error(error.message)
      })
    return () => {
      cancelled = true
    }
  }, [session.classroom_id, session.nip])

  const students = useMemo(() => {
    const rows = data?.students ?? []
    const keyword = search.trim().toLowerCase()
    return rows.filter((row) => {
      if (filter === "sudah" && !row.sudah_unggah) return false
      if (filter === "belum" && row.sudah_unggah) return false
      if (!keyword) return true
      return (
        row.name.toLowerCase().includes(keyword) ||
        (row.nis ?? "").toLowerCase().includes(keyword)
      )
    })
  }, [data, filter, search])

  const downloadUrl = (fileId: number) =>
    `/api/guru-berkas/${fileId}/download?classroom_id=${session.classroom_id}&nip=${encodeURIComponent(
      session.nip ?? ""
    )}`

  return (
    <div className="guru-page flex min-h-svh flex-col">
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border/60 bg-card/95 px-4 py-3.5 backdrop-blur-xl">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-muted/50 text-foreground transition active:scale-95"
        >
          <ArrowLeftIcon className="size-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15.5px] font-black tracking-tight text-foreground">
            Berkas Siswa
          </h2>
          <p className="truncate text-[11px] font-semibold text-muted-foreground">
            {session.classroom_name
              ? `Wali Kelas ${session.classroom_name}`
              : "Belum ada kelas"}
          </p>
        </div>
      </header>

      <main className="flex-1 px-4 pt-3.5 pb-8">
        {!session.classroom_id ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border py-14 text-center">
            <FolderOpenIcon className="size-6 text-muted-foreground/50" />
            <p className="text-sm font-bold text-foreground">
              Anda bukan wali kelas
            </p>
            <p className="max-w-[250px] text-xs font-medium text-muted-foreground">
              Pemantauan berkas hanya tersedia untuk guru yang menjadi wali
              kelas.
            </p>
          </div>
        ) : loadState === "loading" ? (
          <div className="flex items-center justify-center py-14">
            <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : !data || loadState === "error" ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border py-14 text-center">
            <FileTextIcon className="size-6 text-muted-foreground/50" />
            <p className="text-sm font-bold text-foreground">
              Gagal memuat berkas
            </p>
            <p className="max-w-[250px] text-xs font-medium text-muted-foreground">
              Periksa koneksi lalu buka ulang halaman ini.
            </p>
          </div>
        ) : (
          <>
            {/* Ringkasan */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-border/60 bg-card px-3 py-2.5 text-center">
                <p className="text-[9.5px] font-bold uppercase text-muted-foreground">
                  Siswa
                </p>
                <p className="a-mono text-lg font-black">
                  {data.summary.total}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-card px-3 py-2.5 text-center">
                <p className="text-[9.5px] font-bold uppercase text-muted-foreground">
                  Sudah
                </p>
                <p className="a-mono text-lg font-black text-c-teal">
                  {data.summary.uploaded}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-card px-3 py-2.5 text-center">
                <p className="text-[9.5px] font-bold uppercase text-muted-foreground">
                  Belum
                </p>
                <p
                  className={cn(
                    "a-mono text-lg font-black",
                    data.summary.missing
                      ? "text-destructive"
                      : "text-muted-foreground/50"
                  )}
                >
                  {data.summary.missing}
                </p>
              </div>
            </div>

            {/* Filter */}
            <div className="a-seg mt-3 grid grid-cols-3 gap-2">
              {(
                [
                  { key: "semua", label: "Semua" },
                  { key: "sudah", label: "Sudah unggah" },
                  { key: "belum", label: "Belum unggah" },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setFilter(item.key)}
                  data-active={filter === item.key ? "true" : undefined}
                  className={cn(
                    "a-seg-btn rounded-xl border px-2 py-2 text-center text-[11px] font-black transition",
                    filter === item.key
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-card text-foreground"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Pencarian */}
            <div className="relative mt-3">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari nama siswa..."
                className="h-10 rounded-xl border-border/60 bg-card pl-9 text-xs font-semibold"
              />
            </div>

            {/* Daftar siswa */}
            <div className="mt-3 overflow-hidden rounded-2xl border border-border/60 bg-card">
              {students.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-12 text-center">
                  <FolderOpenIcon className="size-5 text-muted-foreground/50" />
                  <p className="text-xs font-semibold text-muted-foreground">
                    Tidak ada siswa pada filter ini.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border/60">
                  {students.map((row) => (
                    <li
                      key={row.id}
                      className="flex items-center gap-3 px-3 py-2.5"
                    >
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-full text-[11px] font-black",
                          row.sudah_unggah
                            ? "bg-c-teal/15 text-c-teal"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        {initialOf(row.name)}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-bold text-foreground">
                          {row.name}
                        </p>
                        <p className="truncate text-[10.5px] font-semibold text-muted-foreground">
                          {row.nis ? `NIS ${row.nis}` : "NIS -"}
                        </p>
                        {row.sudah_unggah ? (
                          <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] font-medium text-muted-foreground">
                            <ClockIcon className="size-3 shrink-0" />
                            {formatTanggal(row.uploaded_at)}
                            <span className="text-muted-foreground/50">·</span>
                            {formatBerkasSize(row.size_bytes)}
                          </p>
                        ) : (
                          <p className="mt-0.5 truncate text-[10px] font-medium text-muted-foreground/70">
                            Belum unggah — {row.expected_file_name}
                          </p>
                        )}
                      </div>

                      {row.sudah_unggah && row.file_id ? (
                        <button
                          type="button"
                          onClick={() => setPreview(row)}
                          aria-label={`Pratinjau berkas ${row.name}`}
                          className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-background text-primary transition active:scale-95"
                        >
                          <FileTextIcon className="size-4" />
                        </button>
                      ) : (
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-dashed border-border/70 text-muted-foreground/50">
                          <FileTextIcon className="size-4" />
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="mt-3 flex items-start gap-1.5 text-[10px] font-medium text-muted-foreground">
              <CheckCircle2Icon className="mt-0.5 size-3 shrink-0" />
              Siswa mengunggah sendiri lewat tautan publik
              <span className="a-mono">/berkas</span>
              (PDF, maks 2 MB). Nama file mengikuti nama lengkap siswa.
            </p>
          </>
        )}
      </main>

      {/* Pratinjau berkas — modal tanpa padding kiri/kanan/bawah */}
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

          {preview?.file_id ? (
            <iframe
              key={preview.file_id}
              src={downloadUrl(preview.file_id)}
              title={`Berkas ${preview.name}`}
              className="block min-h-0 w-full flex-1 border-0 bg-muted"
            />
          ) : null}

          {/* Kontrol mengambang di atas berkas */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2">
            <span className="pointer-events-auto max-w-[58%] truncate rounded-full bg-background/90 px-3 py-1.5 text-[11px] font-bold text-foreground shadow-sm backdrop-blur">
              {preview?.name}
            </span>
            <span className="pointer-events-auto flex items-center gap-1.5">
              {preview?.file_id ? (
                <a
                  href={downloadUrl(preview.file_id)}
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
    </div>
  )
}
