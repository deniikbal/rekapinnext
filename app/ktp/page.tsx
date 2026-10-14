"use client"

import { useCallback, useState } from "react"
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  Loader2Icon,
  SearchIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { KartuPelajar } from "@/components/kartu-pelajar-client"

const DASH = "—"

type KtpStudent = {
  id: number
  name: string
  nis: string | null
  nisn: string | null
  pob: string | null
  dob: string | null
  gender: string | null
  agama: string | null
  classroom_name: string | null
  photo: string | null
  phone: string
  address: string
  has_phone: boolean
  has_address: boolean
}

const BULAN_ID = [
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

// Format "YYYY-MM-DD" -> "23 Mei 2009" manual (tanpa new Date) agar
// tanggal tidak tergeser oleh zona waktu.
function formatTanggalLahir(dob: string | null, pob: string | null) {
  const tempat = (pob || "").trim()
  if (!dob) return tempat || DASH
  const dateStr = dob.slice(0, 10)
  const [y, m, d] = dateStr.split("-").map(Number)
  const namaBulan = m ? BULAN_ID[m - 1] : undefined
  if (!y || !namaBulan || !d) return tempat || DASH
  const tanggal = `${d} ${namaBulan} ${y}`
  return tempat ? `${tempat}, ${tanggal}` : tanggal
}

function labelGender(gender: string | null) {
  if (gender === "L") return "Laki-laki"
  if (gender === "P") return "Perempuan"
  return DASH
}

function valueOrDash(value: string | null | undefined) {
  const trimmed = (value ?? "").trim()
  return trimmed || DASH
}

// Judul langkah bergaya formulir resmi: nomor bulat + judul + garis.
function StepHeading({ step, title }: { step: number; title: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-foreground/25 text-[11px] font-semibold tabular-nums">
        {step}
      </span>
      <h2 className="text-[13px] font-semibold tracking-wide uppercase">
        {title}
      </h2>
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}

// Baris label–nilai yang tenang: label abu kecil, nilai tegas.
function Field({
  label,
  value,
  mono,
}: {
  label: string
  value: React.ReactNode
  mono?: boolean
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd
        className={`text-sm font-semibold ${mono ? "font-mono" : ""}`}
      >
        {value}
      </dd>
    </div>
  )
}

export default function KtpPage() {
  const [nis, setNis] = useState("")
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [student, setStudent] = useState<KtpStudent | null>(null)
  const [phone, setPhone] = useState("")
  const [address, setAddress] = useState("")

  const loadStudent = useCallback(async (nisValue: string) => {
    const value = nisValue.trim()
    if (!value) {
      setError("Masukkan NIS terlebih dahulu.")
      return
    }
    setLoading(true)
    setError("")
    try {
      const res = await fetch(`/api/ktp?nis=${encodeURIComponent(value)}`, {
        cache: "no-store",
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal memuat data")
      setStudent(data)
      setPhone(data.phone || "")
      setAddress(data.address || "")
    } catch (e) {
      setStudent(null)
      setError(e instanceof Error ? e.message : "Gagal memuat data")
    } finally {
      setLoading(false)
    }
  }, [])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!student) return

    if (phone.trim()) {
      const digits = phone.replace(/[^\d]/g, "")
      if (digits.length < 8 || digits.length > 15) {
        toast.error("Nomor HP harus 8-15 digit angka")
        return
      }
    }

    setSaving(true)
    try {
      const res = await fetch("/api/ktp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nis: student.nis, phone, address }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan")
      setStudent({ ...student, ...data })
      setPhone(data.phone || "")
      setAddress(data.address || "")
      toast.success("Data berhasil disimpan")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan data")
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-5 py-10 md:py-14">
      {/* Kop halaman — gaya dokumen resmi sekolah (tanpa gradasi) */}
      <header className="border-b border-border pb-5">
        <div className="flex items-center gap-3.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-sma.png"
            alt="Logo SMA Negeri 1 Bantarujeg"
            className="h-12 w-12 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="text-[10.5px] font-medium tracking-[0.1em] text-muted-foreground uppercase">
              Pemerintah Daerah Provinsi Jawa Barat
            </p>
            <p className="text-sm font-bold tracking-tight">
              SMA NEGERI 1 BANTARUJEG
            </p>
            <p className="text-[11px] text-muted-foreground">
              Jln. Siliwangi No. 119, Bantarujeg, Majalengka 45464
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-1">
          <h1 className="text-lg font-bold tracking-tight">
            Formulir Pendataan No. HP &amp; Alamat Siswa
          </h1>
          <p className="text-[13px] text-muted-foreground">
            Lengkapi data berikut untuk memperbarui informasi pada kartu
            pelajar.
          </p>
        </div>
      </header>

      {/* Langkah 1 — NIS */}
      <section className="space-y-3">
        <StepHeading step={1} title="Identitas Siswa" />
        <Label htmlFor="nis" className="text-sm font-medium">
          Nomor Induk Siswa (NIS)
        </Label>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            loadStudent(nis)
          }}
        >
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="nis"
              value={nis}
              onChange={(event) => setNis(event.target.value)}
              placeholder="Contoh: 242510005"
              inputMode="numeric"
              autoComplete="off"
              className="h-10 pl-9"
            />
          </div>
          <Button type="submit" className="h-10 gap-2" disabled={loading}>
            {loading ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <SearchIcon className="size-4" />
            )}
            Cari
          </Button>
        </form>

        {error ? (
          <p className="flex items-center gap-2 text-sm text-destructive">
            <AlertCircleIcon className="size-4 shrink-0" />
            {error}
          </p>
        ) : null}
      </section>

      {student ? (
        <>
          <hr className="border-border" />

          {/* Langkah 2 — data siswa, kartu pelajar + rincian */}
          <section className="space-y-4">
            <StepHeading step={2} title="Data Siswa" />
            <p className="text-[13px] text-muted-foreground">
              Periksa kembali data berikut sesuai kartu pelajar kamu.
            </p>

            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <div className="mx-auto shrink-0 sm:mx-0">
                <div
                  style={{ width: 404 * 0.44, height: 634 * 0.44 }}
                  className="overflow-hidden rounded-md ring-1 ring-border"
                >
                  <div
                    style={{
                      transform: "scale(0.44)",
                      transformOrigin: "top left",
                    }}
                  >
                    <KartuPelajar
                      student={{
                        id: student.id,
                        name: student.name,
                        nis: student.nis,
                        nisn: student.nisn,
                        pob: student.pob,
                        dob: student.dob,
                        gender: student.gender,
                        phone: phone || null,
                        address: address || null,
                        agama: student.agama,
                        photo: student.photo,
                        classroom_id: null,
                        classroom_name: student.classroom_name,
                      }}
                    />
                  </div>
                </div>
              </div>

              <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3.5">
                <div className="col-span-2">
                  <Field label="Nama" value={student.name} />
                </div>
                <Field
                  label="NIS / NISN"
                  mono
                  value={`${valueOrDash(student.nis)} / ${valueOrDash(student.nisn)}`}
                />
                <Field
                  label="Kelas"
                  value={valueOrDash(student.classroom_name)}
                />
                <div className="col-span-2">
                  <Field
                    label="Tempat, Tanggal Lahir"
                    value={formatTanggalLahir(student.dob, student.pob)}
                  />
                </div>
                <Field label="Agama" value={valueOrDash(student.agama)} />
                <Field
                  label="Jenis Kelamin"
                  value={labelGender(student.gender)}
                />
              </dl>
            </div>
          </section>

          <hr className="border-border" />

          {/* Langkah 3 — form HP & alamat */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <StepHeading step={3} title="No. HP & Alamat" />
              {student.has_phone || student.has_address ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-500">
                  <CheckCircle2Icon className="size-3.5" />
                  Data tersimpan
                </span>
              ) : null}
            </div>
            <p className="text-[13px] text-muted-foreground">
              {student.has_phone || student.has_address
                ? "Data sebelumnya sudah tersimpan. Perbarui bila ada perubahan, lalu simpan."
                : "Isi nomor HP dan alamat tempat tinggal kamu saat ini."}
            </p>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="phone">No. HP Siswa</Label>
                <Input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="h-10"
                />
                <p className="text-xs text-muted-foreground">
                  8–15 digit angka.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">Alamat</Label>
                <Textarea
                  id="address"
                  value={address}
                  onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setAddress(event.target.value)
                  }
                  placeholder="Nama desa/kelurahan, kecamatan, kabupaten"
                  rows={3}
                />
                <p className="text-xs text-muted-foreground">
                  Maksimal 300 karakter.
                </p>
              </div>

              <Button type="submit" className="h-10 w-full" disabled={saving}>
                {saving ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                {saving ? "Menyimpan..." : "Simpan Data"}
              </Button>
            </form>
          </section>

          <footer className="border-t border-border pt-4">
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              Data yang Anda isi digunakan untuk keperluan administrasi sekolah
              dan dicatat pada sistem. Data ditampilkan pada kartu pelajar
              siswa.
            </p>
          </footer>
        </>
      ) : null}
    </main>
  )
}
