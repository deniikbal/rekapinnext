"use client"

import { useCallback, useState } from "react"
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  IdCardIcon,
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

function formatTanggalLahir(dob: string | null, pob: string | null) {
  const tempat = (pob || "").trim()
  if (!dob) return tempat || DASH
  const date = new Date(dob)
  if (Number.isNaN(date.getTime())) return tempat || DASH
  const tanggal = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date)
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
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-10 md:py-16">
      {/* Judul — sederhana, tanpa gradasi */}
      <header className="space-y-1.5">
        <div className="flex items-center gap-2 text-muted-foreground">
          <IdCardIcon className="size-4" />
          <span className="text-[11px] font-medium tracking-[0.12em] uppercase">
            SMA Negeri 1 Bantarujeg
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Pendataan No. HP &amp; Alamat
        </h1>
        <p className="text-sm text-muted-foreground">
          Masukkan NIS untuk mengisi atau memperbarui data kamu.
        </p>
      </header>

      {/* Langkah 1 — NIS */}
      <section className="space-y-3">
        <Label htmlFor="nis" className="text-sm font-medium">
          NIS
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
            <h2 className="text-sm font-semibold">Data kamu</h2>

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
              <h2 className="text-sm font-semibold">No. HP &amp; Alamat</h2>
              {student.has_phone || student.has_address ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CheckCircle2Icon className="size-3.5 text-emerald-600" />
                  Tersimpan
                </span>
              ) : null}
            </div>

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
                  placeholder="Desa/Kelurahan, Kecamatan, Kabupaten"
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
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            </form>
          </section>

          <p className="text-xs text-muted-foreground">
            Data ini dipakai untuk administrasi sekolah dan ditampilkan pada
            kartu pelajar.
          </p>
        </>
      ) : null}
    </main>
  )
}
