"use client"

import { useState, useCallback, useRef, useEffect } from "react"
import { CloudUploadIcon, FileDownIcon, Loader2Icon, SearchIcon } from "lucide-react"
import { toast } from "sonner"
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

import { generateSuratPemanggilan, type SuratPemanggilanData } from "@/lib/surat-pemanggilan-pdf"

const BK_GURU = [
  { nama: "Muhammad Heru Haerudin, S.Pd", nip: "198404192022211010" },
  { nama: "Nisha Hanifatul Fauziah, S.Pd", nip: "199708112020122017" },
  { nama: "Andi Candra Irawan, S.Pd", nip: "198610282019031007" },
]

function getBkByClass(className: string) {
  const prefix = className.split(/[\s-]/)[0]
  if (prefix === "X") return BK_GURU[2]
  if (prefix === "XI") return BK_GURU[1]
  if (prefix === "XII") return BK_GURU[0]
  return null
}

function getBulan(tanggal: Date): string {
  const bulan = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ]
  return bulan[tanggal.getMonth()]
}

function getHari(tanggal: Date): string {
  const hari = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]
  return hari[tanggal.getDay()]
}

function pad(n: number): string {
  return n.toString().padStart(2, "0")
}

function getTodayFormatted(): string {
  const today = new Date()
  return `${pad(today.getDate())} ${getBulan(today)} ${today.getFullYear()}`
}

function getHariTanggalFormatted(date: Date): string {
  return `${getHari(date)}, ${pad(date.getDate())} ${getBulan(date)} ${date.getFullYear()}`
}

type StudentResult = {
  id: number
  name: string
  nisn: string | null
  nis: string | null
  pob: string | null
  dob: string | null
  classroom_name: string | null
  wali_kelas: string | null
  nip_wali_kelas: string | null
  violation_points: number
}

export default function SuratPemanggilanPage() {
  const today = new Date()
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  const [autoLoading, setAutoLoading] = useState(false)
  const [form, setForm] = useState({
    tanggalSurat: getTodayFormatted(),
    nomor: "...../PK.03.03/SMAN-Btrg/2026",
    nama: "",
    kelas: "",
    hariTanggal: getHariTanggalFormatted(tomorrow),
    waktu: "08.00 WIB s.d. selesai",
    tempat: "Kampus SMA Negeri 1 Bantarujeg",
    wakasek: "Drs. M. Cucu Ansorulloh, M.Pd",
    nipWakasek: "197008152014101001",
    guruBk: "",
    nipGuruBk: "",
  })

  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<StudentResult[]>([])
  const [searching, setSearching] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchRef = useRef<HTMLDivElement>(null)

  function toTitleCase(str: string): string {
    return str.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
  }

  const selectStudent = useCallback(
    (student: StudentResult) => {
      const titleName = toTitleCase(student.name)
      const kelas = student.classroom_name ?? ""
      const bk = getBkByClass(kelas)
      setForm((prev) => ({
        ...prev,
        nama: titleName,
        kelas,
        guruBk: bk?.nama ?? "",
        nipGuruBk: bk?.nip ?? "",
      }))
      setSearchQuery(titleName)
      setShowResults(false)
    },
    []
  )

  const initialLoadDone = useRef(false)

  useEffect(() => {
    if (initialLoadDone.current) return
    const params = new URLSearchParams(window.location.search)
    const studentId = params.get("studentId")
    if (!studentId) return
    initialLoadDone.current = true

    async function load() {
      setAutoLoading(true)
      try {
        const res = await fetch(`/api/surat-perjanjian/student/${studentId}`)
        const data = res.ok ? await res.json() : null
        if (data?.student) selectStudent(data.student)
      } catch {
        // ignore
      } finally {
        setAutoLoading(false)
      }
    }
    void load()
  }, [selectStudent])

  const update = useCallback((key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }, [])

  const searchStudents = useCallback(async (q: string) => {
    if (q.length < 2) {
      setSearchResults([])
      setShowResults(false)
      return
    }
    setSearching(true)
    try {
      const res = await fetch(
        `/api/surat-perjanjian/student?q=${encodeURIComponent(q)}`
      )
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

  const [uploading, setUploading] = useState(false)

  const handleGenerate = useCallback(async () => {
    if (!form.nama || !form.nomor) {
      toast.error("Nama siswa dan nomor surat harus diisi")
      return
    }

    setUploading(true)
    try {
      const data: SuratPemanggilanData = {
        tanggalSurat: form.tanggalSurat,
        nomor: form.nomor,
        nama: form.nama,
        kelas: form.kelas,
        hariTanggal: form.hariTanggal,
        waktu: form.waktu,
        tempat: form.tempat,
        wakasek: form.wakasek,
        nipWakasek: form.nipWakasek,
        guruBk: form.guruBk,
        nipGuruBk: form.nipGuruBk,
      }

      const arrayBuffer = await generateSuratPemanggilan(data)

      const blob = new Blob([arrayBuffer], { type: "application/pdf" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `Surat_Pemanggilan_${form.nama.replace(/\s+/g, "_")}.pdf`
      a.click()
      URL.revokeObjectURL(url)

      const formData = new FormData()
      formData.append("pdf", blob, `Surat_Pemanggilan_${form.nama.replace(/\s+/g, "_")}.pdf`)
      formData.append("studentName", form.nama)
      formData.append("studentClass", form.kelas)
      formData.append("suratDate", form.tanggalSurat)
      formData.append("suratNumber", form.nomor)

      const res = await fetch("/api/surat-pemanggilan", {
        method: "POST",
        body: formData,
      })

      if (!res.ok) {
        const err = (await res.json()) as { error?: string }
        throw new Error(err.error || "Gagal upload ke Google Drive")
      }

      toast.success("Surat berhasil diupload ke Google Drive")
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memproses surat"
      )
    } finally {
      setUploading(false)
    }
  }, [form])

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Surat Pemanggilan Orang Tua
        </h1>
        <p className="text-sm text-muted-foreground">
          Cari siswa, lengkapi data pemanggilan, lalu unduh PDF surat pemanggilan.
        </p>
      </section>

      <Card className="overflow-visible">
        <CardHeader className="border-b">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <SearchIcon className="size-4 text-muted-foreground" />
              <CardTitle>Cari Siswa</CardTitle>
            </div>
            <CardDescription>
              Ketik nama siswa minimal 2 huruf untuk mengisi data otomatis.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div ref={searchRef} className="relative w-full max-w-xl">
              <Label htmlFor="searchSiswa">Nama Siswa</Label>
              <Input
                id="searchSiswa"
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
                        {s.classroom_name}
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
            {autoLoading ? (
              <Button
                size="default"
                className="w-full shrink-0 sm:w-auto"
                disabled
              >
                <Loader2Icon className="size-4 animate-spin" />
                Memuat data...
              </Button>
            ) : (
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
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="border-b">
            <CardTitle>Data Siswa</CardTitle>
            <CardDescription>
              Identitas siswa yang akan dipanggil.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="nama">Nama Lengkap</Label>
              <Input
                id="nama"
                value={form.nama}
                onChange={(e) => update("nama", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="kelas">Kelas</Label>
              <Input
                id="kelas"
                value={form.kelas}
                onChange={(e) => update("kelas", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="nomor">Nomor Surat</Label>
              <Input
                id="nomor"
                placeholder="cth: 422/038/SMAN.1.BRJ/VII/2026"
                value={form.nomor}
                onChange={(e) => update("nomor", e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Jadwal Pemanggilan</CardTitle>
            <CardDescription>
              Hari, tanggal, waktu, dan tempat pertemuan.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="tanggalSurat">Tanggal Surat</Label>
              <Input
                id="tanggalSurat"
                placeholder="cth: 22 Juli 2026"
                value={form.tanggalSurat}
                onChange={(e) => update("tanggalSurat", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="hariTanggal">Hari / Tanggal</Label>
              <Input
                id="hariTanggal"
                placeholder="cth: Rabu, 22 Juli 2026"
                value={form.hariTanggal}
                onChange={(e) => update("hariTanggal", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="waktu">Waktu</Label>
              <Input
                id="waktu"
                placeholder="cth: 08.00 WIB s.d. selesai"
                value={form.waktu}
                onChange={(e) => update("waktu", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="tempat">Tempat</Label>
              <Input
                id="tempat"
                placeholder="cth: Ruang Wakasek Kesiswaan"
                value={form.tempat}
                onChange={(e) => update("tempat", e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Pejabat Penandatangan</CardTitle>
            <CardDescription>
              Data Wakasek Kesiswaan dan Guru BK yang menandatangani surat.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="wakasek">Wakasek Kesiswaan</Label>
              <Input
                id="wakasek"
                value={form.wakasek}
                onChange={(e) => update("wakasek", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="nipWakasek">NIP Wakasek Kesiswaan</Label>
              <Input
                id="nipWakasek"
                value={form.nipWakasek}
                onChange={(e) => update("nipWakasek", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="guruBk">Guru BK</Label>
              <Select
                value={form.guruBk}
                onValueChange={(value) => {
                  const selected = BK_GURU.find((g) => g.nama === value)
                  setForm((prev) => ({
                    ...prev,
                    guruBk: selected?.nama || "",
                    nipGuruBk: selected?.nip || "",
                  }))
                }}
              >
                <SelectTrigger id="guruBk">
                  <SelectValue placeholder="Pilih Guru BK" />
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
              <Label htmlFor="nipGuruBk">NIP Guru BK</Label>
              <Input
                id="nipGuruBk"
                value={form.nipGuruBk}
                readOnly
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
