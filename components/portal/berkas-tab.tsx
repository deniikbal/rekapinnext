"use client"

import { useEffect, useRef, useState } from "react"
import {
  ChevronLeftIcon,
  FileTextIcon,
  Loader2Icon,
  UploadIcon,
  XIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import type { StudentPortal } from "@/types/portal"
import { berkasKategoriLabel, formatBerkasSize } from "@/lib/berkas-siswa"

type BerkasItem = {
  id: number
  category: string
  title: string | null
  drive_file_name: string
  mime_type: string | null
  size_bytes: number | string | null
  uploaded_by_name: string | null
  created_at: string
  updated_at: string | null
}

function formatDateID(value: string | null) {
  if (!value) return "-"
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value))
}

export function BerkasTab({
  portal,
  onBack,
}: {
  portal: StudentPortal
  onBack: () => void
}) {
  const [items, setItems] = useState<BerkasItem[] | null>(null)
  const [loadError, setLoadError] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(
    null
  )
  const [preview, setPreview] = useState<BerkasItem | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const studentId = portal.student.id

  async function load() {
    try {
      const res = await fetch(
        `/api/student-portal/berkas?student_id=${studentId}`
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal memuat berkas")
      setItems(data.items ?? [])
      setLoadError("")
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Gagal memuat berkas"
      )
      setItems([])
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId])

  async function onUpload() {
    if (!file) {
      setNotice({ ok: false, text: "Pilih berkas PDF terlebih dahulu" })
      return
    }
    setUploading(true)
    setNotice(null)
    try {
      const form = new FormData()
      form.append("student_id", String(studentId))
      form.append("file", file)
      const res = await fetch("/api/student-portal/berkas", {
        method: "POST",
        body: form,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal mengunggah berkas")
      setNotice({
        ok: true,
        text: data.replaced
          ? "Berkas berhasil diperbarui."
          : "Berkas berhasil diunggah.",
      })
      setFile(null)
      if (inputRef.current) inputRef.current.value = ""
      await load()
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : "Gagal mengunggah berkas",
      })
    } finally {
      setUploading(false)
    }
  }

  function fileUrl(item: BerkasItem, download = false) {
    return `/api/student-portal/berkas?student_id=${studentId}&file_id=${item.id}${download ? "&download=1" : ""}`
  }

  // Browser mobile & WebView tidak bisa merender PDF di iframe — pakai
  // Google Docs Viewer supaya dokumen langsung tampil di dalam modal.
  function previewUrl(item: BerkasItem) {
    const absolute = `${window.location.origin}${fileUrl(item)}`
    return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(absolute)}`
  }

  const unggahan = items?.find((item) => item.category === "unggahan_siswa")

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-3 pb-24">
      {/* Topbar */}
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke beranda"
          className="flex size-9 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <p className="text-[15px] font-bold tracking-tight text-foreground">
          Berkas Siswa
        </p>
        <span className="a-mono shrink-0 rounded-md border border-border px-1.5 py-1 text-[10px] font-semibold text-muted-foreground">
          {portal.student.classroom}
        </span>
      </header>

      {/* Unggah */}
      <section className="a-card">
        <div className="px-5 pt-[15px] pb-4">
          <p className="a-lbl">Unggah Berkas</p>
          <p className="mt-1.5 text-[15px] font-bold tracking-tight text-foreground">
            Berkas PDF milik {portal.student.name}
          </p>
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            Format PDF maksimal 2 MB. Mengunggah lagi akan mengganti berkas
            sebelumnya.
          </p>
        </div>
        <div className="a-perf" />
        <div className="flex flex-col gap-2.5 px-5 py-4">
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full rounded-[10px] border border-border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary"
          />
          <button
            type="button"
            onClick={onUpload}
            disabled={uploading || !file}
            className={cn(
              "flex h-11 items-center justify-center gap-2 rounded-[10px] text-sm font-bold tracking-tight transition-colors",
              uploading || !file
                ? "cursor-not-allowed bg-muted text-muted-foreground"
                : "bg-primary text-primary-foreground active:scale-[0.99]"
            )}
          >
            {uploading ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <UploadIcon className="size-4" />
            )}
            {uploading ? "Mengunggah..." : "Unggah Berkas"}
          </button>
          {notice ? (
            <p
              className={cn(
                "rounded-[10px] px-3 py-2 text-xs font-medium",
                notice.ok
                  ? "bg-emerald-500/10 text-emerald-700"
                  : "bg-destructive/10 text-destructive"
              )}
            >
              {notice.text}
            </p>
          ) : null}
        </div>
      </section>

      {/* Daftar berkas */}
      <section className="a-card">
        <div className="px-5 pt-[15px] pb-4">
          <p className="a-lbl">Berkas Tersimpan</p>
          <p className="mt-1.5 text-[15px] font-bold tracking-tight text-foreground">
            {items ? `${items.length} berkas` : "Memuat..."}
          </p>
        </div>
        <div className="a-perf" />
        <div className="px-3 py-2">
          {loadError ? (
            <p className="px-2 py-4 text-center text-xs font-medium text-destructive">
              {loadError}
            </p>
          ) : items === null ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
              <Loader2Icon className="size-4 animate-spin" />
              Memuat berkas...
            </div>
          ) : items.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs font-medium text-muted-foreground">
              Belum ada berkas. Unggah berkas pertamamu di atas.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 px-2 py-3">
                  <span className="a-ico size-10 shrink-0 a-ico-blue">
                    <FileTextIcon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold tracking-tight text-foreground">
                      {berkasKategoriLabel(item.category)}
                      {item.category === "unggahan_siswa" ? " (milikmu)" : ""}
                    </p>
                    <p className="truncate text-[11px] font-medium text-muted-foreground">
                      {formatBerkasSize(item.size_bytes)} ·{" "}
                      {formatDateID(item.updated_at ?? item.created_at)}
                      {item.uploaded_by_name ? ` · ${item.uploaded_by_name}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreview(item)}
                    className="shrink-0 rounded-[8px] border border-border px-3 py-1.5 text-[11px] font-bold text-primary transition-colors hover:bg-muted"
                  >
                    Lihat
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {unggahan ? (
        <p className="px-1 text-center text-[11px] font-medium text-muted-foreground">
          Berkas terakhir diunggah{" "}
          {formatDateID(unggahan.updated_at ?? unggahan.created_at)} — guru &
          TU bisa melihatnya di dashboard.
        </p>
      ) : null}

      {/* Modal pratinjau berkas */}
      {preview ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau ${berkasKategoriLabel(preview.category)}`}
          className="fixed inset-0 z-50 flex flex-col bg-black/80 backdrop-blur-sm"
        >
          <header className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white">
                {berkasKategoriLabel(preview.category)}
              </p>
              <p className="truncate text-[11px] text-white/70">
                {formatBerkasSize(preview.size_bytes)} ·{" "}
                {formatDateID(preview.updated_at ?? preview.created_at)}
              </p>
            </div>
            <a
              href={fileUrl(preview, true)}
              className="shrink-0 rounded-[8px] border border-white/25 px-3 py-1.5 text-[11px] font-bold text-white"
            >
              Unduh
            </a>
            <button
              type="button"
              onClick={() => setPreview(null)}
              aria-label="Tutup pratinjau"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white"
            >
              <XIcon className="size-4" />
            </button>
          </header>
          <iframe
            src={previewUrl(preview)}
            title={`Pratinjau ${preview.drive_file_name}`}
            className="min-h-0 w-full flex-1 bg-white"
          />
          <p className="px-4 py-2 text-center text-[10px] text-white/70">
            Jika dokumen tidak tampil, gunakan tombol Unduh.
          </p>
        </div>
      ) : null}
    </div>
  )
}
