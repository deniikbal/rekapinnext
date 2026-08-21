"use client"

import { useState, useCallback, useRef, useEffect } from "react"
import { FileDownIcon, Loader2Icon, SearchIcon } from "lucide-react"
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
import { generateSuratPerjanjian } from "@/lib/surat-perjanjian-pdf"

function getHari(tanggal: Date): string {
  const hari = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]
  return hari[tanggal.getDay()]
}

function getBulan(tanggal: Date): string {
  const bulan = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ]
  return bulan[tanggal.getMonth()]
}

function pad(n: number): string {
  return n.toString().padStart(2, "0")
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

export default function SuratPerjanjianPage() {
  const today = new Date()
  const [autoLoading, setAutoLoading] = useState(false)
  const [form, setForm] = useState({
    nama: "",
    nis: "",
    nisn: "",
    kelas: "",
    tempatLahir: "",
    tanggalLahir: "",
    poinSaatIni: 0,
    batasPoin: 10,
    masaBerlakuBulan: 2,
    kepalaSekolah: "Ading Rochendy, S.Pd., M.Pd",
    nipKepalaSekolah: "19710929 199512 1 002",
    orangTua: "",
    waliKelas: "",
    nipWaliKelas: "",
    wakasek: "Drs. M. Cucu Ansorulloh, M.Pd",
    nipWakasek: "197008152014101001",
    tempatTanggal: "Bantarujeg",
    tanggalPerjanjian: pad(today.getDate()),
    bulanPerjanjian: String(today.getMonth() + 1),
    tahunPerjanjian: String(today.getFullYear()),
    tanggalMulai: pad(today.getDate()),
    bulanMulai: String(today.getMonth() + 1),
    tahunMulai: String(today.getFullYear()),
    tanggalPembuatan: `${pad(today.getDate())} ${getBulan(today)} ${today.getFullYear()}`,
  })

  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<StudentResult[]>([])
  const [searching, setSearching] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchRef = useRef<HTMLDivElement>(null)

  const selectStudent = useCallback((student: StudentResult) => {
    setForm((prev) => ({
      ...prev,
      nama: student.name,
      nis: student.nis ?? "",
      nisn: student.nisn ?? "",
      kelas: student.classroom_name ?? "",
      tempatLahir: student.pob ?? "",
      tanggalLahir: student.dob
        ? new Date(student.dob).toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })
        : "",
      poinSaatIni: student.violation_points,
      waliKelas: student.wali_kelas ?? "",
      nipWaliKelas: student.nip_wali_kelas ?? "",
    }))
    setSearchQuery(student.name)
    setShowResults(false)
  }, [])

  const autoLoadStudent = useCallback(
    async (id: string) => {
      setAutoLoading(true)
      try {
        const res = await fetch(`/api/surat-perjanjian/student/${id}`)
        const data = res.ok ? await res.json() : null
        if (data?.student) selectStudent(data.student)
      } catch {
        // ignore
      } finally {
        setAutoLoading(false)
      }
    },
    [selectStudent]
  )

  const initialLoadDone = useRef(false)

  useEffect(() => {
    if (initialLoadDone.current) return
    const params = new URLSearchParams(window.location.search)
    const studentId = params.get("studentId")
    if (!studentId) return
    initialLoadDone.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect
    autoLoadStudent(studentId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const update = useCallback((key: string, value: string | number) => {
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

  const handleGenerate = useCallback(async () => {
    const tglPerjanjian = new Date(
      Number(form.tahunPerjanjian),
      Number(form.bulanPerjanjian) - 1,
      Number(form.tanggalPerjanjian)
    )
    const tglMulai = new Date(
      Number(form.tahunMulai),
      Number(form.bulanMulai) - 1,
      Number(form.tanggalMulai)
    )
    const tglSelesai = new Date(tglMulai)
    tglSelesai.setMonth(tglSelesai.getMonth() + form.masaBerlakuBulan)

    await generateSuratPerjanjian({
      nama: form.nama,
      nis: form.nis,
      nisn: form.nisn,
      kelas: form.kelas,
      tempatLahir: form.tempatLahir,
      tanggalLahir: form.tanggalLahir,
      hari: getHari(tglPerjanjian),
      tanggal: pad(tglPerjanjian.getDate()),
      bulan: getBulan(tglPerjanjian),
      tahun: String(tglPerjanjian.getFullYear()),
      poinSaatIni: Number(form.poinSaatIni),
      batasPoin: Number(form.batasPoin),
      masaBerlakuBulan: Number(form.masaBerlakuBulan),
      tanggalMulai: `${pad(tglMulai.getDate())} ${getBulan(tglMulai)} ${tglMulai.getFullYear()}`,
      tanggalSelesai: `${pad(tglSelesai.getDate())} ${getBulan(tglSelesai)} ${tglSelesai.getFullYear()}`,
      tanggalPembuatan: form.tanggalPembuatan,
      kepalaSekolah: form.kepalaSekolah,
      nipKepalaSekolah: form.nipKepalaSekolah,
      orangTua: form.orangTua,
      waliKelas: form.waliKelas,
      nipWaliKelas: form.nipWaliKelas,
      wakasek: form.wakasek,
      nipWakasek: form.nipWakasek,
      tempatTanggal: form.tempatTanggal,
    })
  }, [form])

  const bulanOptions = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ]

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Surat Perjanjian Kesiswaan
        </h1>
        <p className="text-sm text-muted-foreground">
          Cari siswa, lengkapi data perjanjian, lalu unduh PDF surat perjanjian.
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
                        {s.classroom_name} — Poin: {s.violation_points}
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
              >
                <FileDownIcon className="size-4" />
                Generate PDF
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
              Identitas siswa yang akan dicantumkan di surat.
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
              <Label htmlFor="nisn">NISN</Label>
              <Input
                id="nisn"
                value={form.nisn}
                onChange={(e) => update("nisn", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="nis">NIS</Label>
              <Input
                id="nis"
                value={form.nis}
                onChange={(e) => update("nis", e.target.value)}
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
              <Label htmlFor="tempatLahir">Tempat Lahir</Label>
              <Input
                id="tempatLahir"
                value={form.tempatLahir}
                onChange={(e) => update("tempatLahir", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="tanggalLahir">Tanggal Lahir</Label>
              <Input
                id="tanggalLahir"
                placeholder="cth: 26 Januari 2009"
                value={form.tanggalLahir}
                onChange={(e) => update("tanggalLahir", e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Data Perjanjian</CardTitle>
            <CardDescription>
              Tanggal pembuatan dan masa berlaku surat perjanjian.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="tanggalPerjanjian">Tanggal</Label>
              <Input
                id="tanggalPerjanjian"
                type="number"
                min={1}
                max={31}
                value={form.tanggalPerjanjian}
                onChange={(e) => update("tanggalPerjanjian", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="bulanPerjanjian">Bulan</Label>
              <Select
                value={form.bulanPerjanjian}
                onValueChange={(v) => update("bulanPerjanjian", v)}
              >
                <SelectTrigger id="bulanPerjanjian">
                  <SelectValue placeholder="Pilih bulan" />
                </SelectTrigger>
                <SelectContent>
                  {bulanOptions.map((b, i) => (
                    <SelectItem key={i} value={String(i + 1)}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="tahunPerjanjian">Tahun</Label>
              <Input
                id="tahunPerjanjian"
                type="number"
                value={form.tahunPerjanjian}
                onChange={(e) => update("tahunPerjanjian", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="tempatTanggal">Tempat</Label>
              <Input
                id="tempatTanggal"
                value={form.tempatTanggal}
                onChange={(e) => update("tempatTanggal", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="orangTua">Nama Orang Tua/Wali</Label>
              <Input
                id="orangTua"
                value={form.orangTua}
                onChange={(e) => update("orangTua", e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Detail Pelanggaran</CardTitle>
            <CardDescription>
              Poin pelanggaran dan periode masa berlaku perjanjian.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="poinSaatIni">Poin Saat Ini</Label>
              <Input
                id="poinSaatIni"
                type="number"
                value={form.poinSaatIni}
                onChange={(e) => update("poinSaatIni", Number(e.target.value))}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="batasPoin">Batas Maksimal Poin</Label>
              <Input
                id="batasPoin"
                type="number"
                value={form.batasPoin}
                onChange={(e) => update("batasPoin", Number(e.target.value))}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="masaBerlaku">Masa Berlaku (bulan)</Label>
              <Input
                id="masaBerlaku"
                type="number"
                value={form.masaBerlakuBulan}
                onChange={(e) =>
                  update("masaBerlakuBulan", Number(e.target.value))
                }
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="tanggalMulai">Tgl Mulai</Label>
              <Input
                id="tanggalMulai"
                type="number"
                min={1}
                max={31}
                value={form.tanggalMulai}
                onChange={(e) => update("tanggalMulai", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="bulanMulai">Bulan Mulai</Label>
              <Select
                value={form.bulanMulai}
                onValueChange={(v) => update("bulanMulai", v)}
              >
                <SelectTrigger id="bulanMulai">
                  <SelectValue placeholder="Pilih bulan" />
                </SelectTrigger>
                <SelectContent>
                  {bulanOptions.map((b, i) => (
                    <SelectItem key={i} value={String(i + 1)}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="tahunMulai">Tahun Mulai</Label>
              <Input
                id="tahunMulai"
                type="number"
                value={form.tahunMulai}
                onChange={(e) => update("tahunMulai", e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Pejabat & Saksi</CardTitle>
            <CardDescription>
              Data pejabat dan saksi yang menandatangani surat.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="waliKelas">Nama Wali Kelas</Label>
              <Input
                id="waliKelas"
                value={form.waliKelas}
                onChange={(e) => update("waliKelas", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="nipWaliKelas">NIP Wali Kelas</Label>
              <Input
                id="nipWaliKelas"
                value={form.nipWaliKelas}
                onChange={(e) => update("nipWaliKelas", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="kepalaSekolah">Kepala Sekolah</Label>
              <Input
                id="kepalaSekolah"
                value={form.kepalaSekolah}
                onChange={(e) => update("kepalaSekolah", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="nipKepalaSekolah">NIP Kepala Sekolah</Label>
              <Input
                id="nipKepalaSekolah"
                value={form.nipKepalaSekolah}
                onChange={(e) => update("nipKepalaSekolah", e.target.value)}
              />
            </div>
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
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
