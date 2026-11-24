"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  CloudUploadIcon,
  DownloadIcon,
  EyeIcon,
  Loader2Icon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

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
import { generateSuratSkorsing, type SuratSkorsingData } from "@/lib/surat-skorsing-pdf"

const BK_GURU = [
  { nama: "Muhammad Heru Haerudin, S.Pd", nip: "198404192022211010" },
  { nama: "Nisha Hanifatul Fauziah, S.Pd", nip: "199708112020122017" },
  { nama: "Andi Candra Irawan, S.Pd", nip: "198610282019031007" },
]

const WAKASEK_DEFAULT = {
  nama: "Drs. M. Cucu Ansorulloh, M.Pd",
  nip: "197008152014101001",
}

function getBkByClass(className: string) {
  const prefix = className.split(/[\s-]/)[0]
  if (prefix === "X") return BK_GURU[2]
  if (prefix === "XI") return BK_GURU[1]
  if (prefix === "XII") return BK_GURU[0]
  return null
}

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
]
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]

function pad(n: number) {
  return n.toString().padStart(2, "0")
}

function formatTanggal(date: Date) {
  return `${pad(date.getDate())} ${BULAN[date.getMonth()]} ${date.getFullYear()}`
}

function formatHariTanggal(date: Date) {
  return `${HARI[date.getDay()]}, ${pad(date.getDate())} ${BULAN[date.getMonth()]} ${date.getFullYear()}`
}

function toInputDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function dariInputDate(value: string) {
  const [tahun, bulan, tanggal] = value.split("-").map(Number)
  return new Date(tahun, (bulan ?? 1) - 1, tanggal ?? 1)
}

function selisihHari(mulai: string, selesai: string) {
  if (!mulai || !selesai) return ""
  const diff = Math.round(
    (dariInputDate(selesai).getTime() - dariInputDate(mulai).getTime()) / 86400000
  )
  return diff >= 0 ? String(diff + 1) : ""
}

type StudentResult = {
  id: number
  name: string
  nis: string | null
  gender: string | null
  classroom_name: string | null
}

type ArsipSurat = {
  id: number
  student_name: string
  student_class: string
  surat_date: string
  surat_number: string
  drive_file_id: string
  drive_file_name: string
  created_by_name: string | null
  created_at: string
}

function labelGender(gender: string | null) {
  if (!gender) return ""
  if (gender.toUpperCase() === "L") return "Laki-laki"
  if (gender.toUpperCase() === "P") return "Perempuan"
  return gender
}

export function SkorsingSuratSection() {
  const hariIni = new Date()
  const [form, setForm] = useState({
    tanggalSurat: formatTanggal(hariIni),
    nomor: "...../PK.03.03/SMAN-Btrg/2026",
    nama: "",
    kelas: "",
    nis: "",
    jenisKelamin: "",
    mulai: toInputDate(hariIni),
    selesai: toInputDate(new Date(hariIni.getTime() + 2 * 86400000)),
    lamaHari: "3",
    wakasek: WAKASEK_DEFAULT.nama,
    nipWakasek: WAKASEK_DEFAULT.nip,
    guruPembimbing: "",
    nipGuruPembimbing: "",
  })

  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<StudentResult[]>([])
  const [searching, setSearching] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [arsip, setArsip] = useState<ArsipSurat[]>([])
  const [memuatArsip, setMemuatArsip] = useState(true)
  const [menghapus, setMenghapus] = useState<number | null>(null)
  const [preview, setPreview] = useState<ArsipSurat | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const muatArsip = useCallback(async () => {
    setMemuatArsip(true)
    try {
      const res = await fetch("/api/surat-skorsing?limit=20")
      const data = res.ok ? await res.json() : { data: [] }
      setArsip(data.data ?? [])
    } catch {
      setArsip([])
    } finally {
      setMemuatArsip(false)
    }
  }, [])

  useEffect(() => {
    void muatArsip()
  }, [muatArsip])

  const update = useCallback((key: string, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value }
      if (key === "mulai" || key === "selesai") {
        const lama = selisihHari(next.mulai, next.selesai)
        if (lama) next.lamaHari = lama
      }
      return next
    })
  }, [])

  const selectStudent = useCallback((student: StudentResult) => {
    const nama = student.name
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())
    const kelas = student.classroom_name ?? ""
    const bk = getBkByClass(kelas)
    setForm((prev) => ({
      ...prev,
      nama,
      kelas,
      nis: student.nis ?? "",
      jenisKelamin: labelGender(student.gender),
      guruPembimbing: bk?.nama ?? prev.guruPembimbing,
      nipGuruPembimbing: bk?.nip ?? prev.nipGuruPembimbing,
    }))
    setSearchQuery(nama)
    setShowResults(false)
  }, [])

  const searchStudents = useCallback(async (q: string) => {
    if (q.length < 2) {
      setSearchResults([])
      setShowResults(false)
      return
    }
    setSearching(true)
    try {
      const res = await fetch(`/api/surat-perjanjian/student?q=${encodeURIComponent(q)}`)
      const data = await res.json()
      setSearchResults(data.students ?? [])
      setShowResults(true)
    } catch {
      setSearchResults([])
    } finally {
      setSearching(false)
    }
  }, [])

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchQuery(value)
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => searchStudents(value), 300)
    },
    [searchStudents]
  )

  const handleGenerate = useCallback(async () => {
    if (!form.nama || !form.nomor) {
      toast.error("Nama siswa dan nomor surat harus diisi")
      return
    }
    if (!form.mulai || !form.selesai) {
      toast.error("Tanggal mulai dan selesai skorsing harus diisi")
      return
    }

    setUploading(true)
    try {
      const data: SuratSkorsingData = {
        tanggalSurat: form.tanggalSurat,
        nomor: form.nomor,
        nama: form.nama,
        kelas: form.kelas,
        nis: form.nis,
        jenisKelamin: form.jenisKelamin,
        lamaHari: form.lamaHari,
        mulaiHariTanggal: formatHariTanggal(dariInputDate(form.mulai)),
        selesaiHariTanggal: formatHariTanggal(dariInputDate(form.selesai)),
        wakasek: form.wakasek,
        nipWakasek: form.nipWakasek,
        guruPembimbing: form.guruPembimbing,
        nipGuruPembimbing: form.nipGuruPembimbing,
      }

      const arrayBuffer = await generateSuratSkorsing(data)
      const namaFile = `Surat_Skorsing_${form.nama.replace(/\s+/g, "_")}.pdf`

      const blob = new Blob([arrayBuffer], { type: "application/pdf" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = namaFile
      a.click()
      URL.revokeObjectURL(url)

      const formData = new FormData()
      formData.append("pdf", blob, namaFile)
      formData.append("studentName", form.nama)
      formData.append("studentClass", form.kelas)
      formData.append("suratDate", form.tanggalSurat)
      formData.append("suratNumber", form.nomor)

      const res = await fetch("/api/surat-skorsing", {
        method: "POST",
        body: formData,
      })

      if (!res.ok) {
        const err = (await res.json()) as { error?: string }
        throw new Error(err.error || "Gagal upload ke Google Drive")
      }

      toast.success("Surat skorsing berhasil dibuat dan diupload ke Google Drive")
      void muatArsip()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memproses surat")
    } finally {
      setUploading(false)
    }
  }, [form, muatArsip])

  const handleDelete = useCallback(
    async (id: number) => {
      setMenghapus(id)
      try {
        const res = await fetch(`/api/surat-skorsing?id=${id}`, { method: "DELETE" })
        if (!res.ok) {
          const err = (await res.json()) as { error?: string }
          throw new Error(err.error || "Gagal menghapus surat")
        }
        toast.success("Surat skorsing dihapus")
        void muatArsip()
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Gagal menghapus surat")
      } finally {
        setMenghapus(null)
      }
    },
    [muatArsip]
  )

  return (
    <div className="flex flex-col gap-4">
      <Card className="overflow-visible">
        <CardHeader className="border-b">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <SearchIcon className="size-4 text-muted-foreground" />
              <CardTitle>Cari Siswa</CardTitle>
            </div>
            <CardDescription>
              Ketik nama siswa minimal 2 huruf untuk mengisi data surat otomatis.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="relative w-full max-w-xl">
              <Label htmlFor="cariSiswaSkorsing">Nama Siswa</Label>
              <Input
                id="cariSiswaSkorsing"
                className="mt-2"
                placeholder="Ketik minimal 2 huruf..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                onFocus={() => searchResults.length > 0 && setShowResults(true)}
                onBlur={() => setTimeout(() => setShowResults(false), 200)}
              />
              {searching && (
                <p className="mt-2 text-sm text-muted-foreground">Mencari...</p>
              )}
              {showResults && searchResults.length > 0 && (
                <div className="absolute top-full z-50 mt-1 max-h-60 w-full overflow-auto rounded-sm border bg-popover shadow-md">
                  {searchResults.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-accent"
                      onClick={() => selectStudent(s)}
                    >
                      <span className="font-medium">{s.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {s.classroom_name ?? "-"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {showResults &&
                searchResults.length === 0 &&
                searchQuery.length >= 2 &&
                !searching && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Tidak ditemukan siswa dengan nama &quot;{searchQuery}&quot;
                  </p>
                )}
            </div>
            <Button
              size="default"
              className="w-full shrink-0 sm:w-auto"
              onClick={handleGenerate}
              disabled={uploading}
            >
              {uploading ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <CloudUploadIcon className="size-4" />
              )}
              {uploading ? "Mengupload..." : "Generate & Upload"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="border-b">
            <CardTitle>Data Siswa</CardTitle>
            <CardDescription>Identitas siswa yang diskorsing.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="namaSkorsing">Nama Peserta Didik</Label>
              <Input
                id="namaSkorsing"
                value={form.nama}
                onChange={(e) => update("nama", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="kelasSkorsing">Kelas</Label>
              <Input
                id="kelasSkorsing"
                value={form.kelas}
                onChange={(e) => update("kelas", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="nisSkorsing">NIS</Label>
              <Input
                id="nisSkorsing"
                value={form.nis}
                onChange={(e) => update("nis", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="jkSkorsing">Jenis Kelamin</Label>
              <Input
                id="jkSkorsing"
                value={form.jenisKelamin}
                onChange={(e) => update("jenisKelamin", e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Data Skorsing</CardTitle>
            <CardDescription>
              Nomor surat, tanggal, dan rentang waktu skorsing.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="nomorSkorsing">Nomor Surat</Label>
              <Input
                id="nomorSkorsing"
                value={form.nomor}
                onChange={(e) => update("nomor", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="tanggalSuratSkorsing">Tanggal Surat</Label>
              <Input
                id="tanggalSuratSkorsing"
                value={form.tanggalSurat}
                onChange={(e) => update("tanggalSurat", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="mulaiSkorsing">Mulai</Label>
              <Input
                id="mulaiSkorsing"
                type="date"
                value={form.mulai}
                onChange={(e) => update("mulai", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="selesaiSkorsing">Selesai</Label>
              <Input
                id="selesaiSkorsing"
                type="date"
                value={form.selesai}
                onChange={(e) => update("selesai", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="lamaSkorsing">Lama Skorsing (hari)</Label>
              <Input
                id="lamaSkorsing"
                inputMode="numeric"
                value={form.lamaHari}
                onChange={(e) => update("lamaHari", e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Terisi otomatis dari tanggal mulai dan selesai, masih bisa diubah.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="border-b">
            <CardTitle>Penandatangan</CardTitle>
            <CardDescription>
              Wakasek Kesiswaan dan Guru Pembimbing yang menandatangani surat.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="wakasekSkorsing">Wakasek Kesiswaan</Label>
              <Input
                id="wakasekSkorsing"
                value={form.wakasek}
                onChange={(e) => update("wakasek", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="nipWakasekSkorsing">NIP Wakasek Kesiswaan</Label>
              <Input
                id="nipWakasekSkorsing"
                value={form.nipWakasek}
                onChange={(e) => update("nipWakasek", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="guruPembimbingSkorsing">Guru Pembimbing</Label>
              <Select
                value={form.guruPembimbing}
                onValueChange={(value) => {
                  const selected = BK_GURU.find((g) => g.nama === value)
                  setForm((prev) => ({
                    ...prev,
                    guruPembimbing: selected?.nama ?? "",
                    nipGuruPembimbing: selected?.nip ?? "",
                  }))
                }}
              >
                <SelectTrigger id="guruPembimbingSkorsing">
                  <SelectValue placeholder="Pilih Guru Pembimbing" />
                </SelectTrigger>
                <SelectContent>
                  {BK_GURU.map((g) => (
                    <SelectItem key={g.nip} value={g.nama}>
                      {g.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="nipGuruPembimbingSkorsing">NIP Guru Pembimbing</Label>
              <Input
                id="nipGuruPembimbingSkorsing"
                value={form.nipGuruPembimbing}
                readOnly
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="border-b">
          <CardTitle>Arsip Surat Skorsing</CardTitle>
          <CardDescription>
            20 surat terakhir yang diunggah ke Google Drive.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          {memuatArsip ? (
            <p className="text-sm text-muted-foreground">Memuat arsip...</p>
          ) : arsip.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada surat skorsing.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Siswa</TableHead>
                    <TableHead>Kelas</TableHead>
                    <TableHead>Nomor Surat</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Dibuat Oleh</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {arsip.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">{row.student_name}</TableCell>
                      <TableCell>{row.student_class || "-"}</TableCell>
                      <TableCell className="text-sm">{row.surat_number}</TableCell>
                      <TableCell className="text-sm">{row.surat_date}</TableCell>
                      <TableCell className="text-sm">
                        {row.created_by_name ?? "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setPreview(row)}
                            title="Pratinjau PDF"
                          >
                            <EyeIcon className="size-4" />
                            <span className="sr-only">Pratinjau PDF</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            asChild
                            title="Unduh PDF"
                          >
                            <a
                              href={`https://drive.google.com/uc?export=download&id=${row.drive_file_id}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <DownloadIcon className="size-4" />
                              <span className="sr-only">Unduh PDF</span>
                            </a>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            disabled={menghapus === row.id}
                            onClick={() => handleDelete(row.id)}
                            title="Hapus surat"
                          >
                            {menghapus === row.id ? (
                              <Loader2Icon className="size-4 animate-spin" />
                            ) : (
                              <Trash2Icon className="size-4" />
                            )}
                            <span className="sr-only">Hapus surat</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!preview} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {preview ? `Surat Skorsing - ${preview.student_name}` : "Pratinjau Surat"}
            </DialogTitle>
          </DialogHeader>
          {preview && (
            <iframe
              src={`https://drive.google.com/file/d/${preview.drive_file_id}/preview`}
              title="Pratinjau Surat Skorsing"
              className="h-[70vh] w-full rounded-sm border"
            />
          )}
          {preview && (
            <div className="flex justify-end">
              <Button asChild size="sm">
                <a
                  href={`https://drive.google.com/uc?export=download&id=${preview.drive_file_id}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <DownloadIcon className="size-4" />
                  Unduh PDF
                </a>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
