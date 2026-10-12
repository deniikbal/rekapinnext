"use client"

import { useCallback, useState } from "react"
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  IdCardIcon,
  Loader2Icon,
  MapPinIcon,
  PhoneIcon,
  SearchIcon,
  SparklesIcon,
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

// Label colorful bergaya chip — dipakai untuk semua label field.
const CHIP_TONES = {
  violet: "from-violet-500 to-purple-500",
  fuchsia: "from-fuchsia-500 to-pink-500",
  cyan: "from-cyan-500 to-sky-500",
  amber: "from-amber-500 to-orange-500",
  emerald: "from-emerald-500 to-teal-500",
  rose: "from-rose-500 to-red-500",
} as const

function LabelChip({
  tone,
  children,
}: {
  tone: keyof typeof CHIP_TONES
  children: React.ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r ${CHIP_TONES[tone]} px-2.5 py-1 text-[10.5px] font-black tracking-wide text-white uppercase shadow-sm`}
    >
      {children}
    </span>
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
      toast.success("Data berhasil disimpan. Terima kasih!")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan data")
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-8 md:py-12">
      {/* Kepala halaman — gradasi colorful + blob dekoratif */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-orange-400 p-[2px] shadow-lg shadow-fuchsia-500/20">
        <div className="relative overflow-hidden rounded-[22px] bg-white px-5 py-8 text-center dark:bg-zinc-950">
          {/* blob dekoratif */}
          <div className="pointer-events-none absolute -top-14 -left-10 size-40 rounded-full bg-violet-400/25 blur-2xl" />
          <div className="pointer-events-none absolute -right-12 -bottom-16 size-44 rounded-full bg-orange-300/30 blur-2xl" />
          <div className="pointer-events-none absolute top-8 right-16 size-20 rounded-full bg-cyan-300/25 blur-2xl" />

          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-3 py-1 text-[11px] font-bold tracking-wide text-white uppercase shadow-sm">
              <SparklesIcon className="size-3" />
              Isi Data Kamu
            </span>

            <div className="mx-auto mt-4 mb-3 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-orange-400 text-white shadow-lg shadow-fuchsia-500/30">
              <IdCardIcon className="size-7" />
            </div>
            <h1 className="text-2xl font-black tracking-tight md:text-3xl">
              <span className="bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 bg-clip-text text-transparent">
                Pendataan No. HP &amp; Alamat
              </span>
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              SMA Negeri 1 Bantarujeg — masukkan NIS untuk mengisi atau
              memperbarui nomor HP dan alamat kamu. Cepet, cuma 1 menit! ⚡
            </p>
          </div>
        </div>
      </div>

      {/* Form NIS */}
      <Card className="overflow-hidden rounded-3xl border-violet-200/60 shadow-md shadow-violet-500/10 dark:border-violet-500/20">
        <CardHeader className="border-b border-violet-100 bg-gradient-to-r from-violet-500/10 via-fuchsia-500/10 to-transparent dark:border-violet-500/15">
          <div className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-sm">
              <SearchIcon className="size-4" />
            </span>
            <div>
              <CardTitle className="text-base">
                1. Masukkan NIS Kamu
              </CardTitle>
              <CardDescription>
                NIS yang tertera pada kartu pelajar.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-5">
          <form
            className="flex flex-col gap-3 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault()
              loadStudent(nis)
            }}
          >
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-violet-500" />
              <Input
                value={nis}
                onChange={(event) => setNis(event.target.value)}
                placeholder="Contoh: 242510005"
                inputMode="numeric"
                autoComplete="off"
                className="h-12 rounded-xl border-violet-200 pl-9 text-base font-semibold focus-visible:ring-violet-500/40 dark:border-violet-500/25"
                aria-label="NIS"
              />
            </div>
            <Button
              type="submit"
              className="h-12 gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 font-bold shadow-md shadow-fuchsia-500/25 hover:from-violet-700 hover:to-fuchsia-700 sm:w-44"
              disabled={loading}
            >
              {loading ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <SearchIcon className="size-4" />
              )}
              Cari Data
            </Button>
          </form>

          {error ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-300/50 bg-rose-50 p-3 text-sm font-medium text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400">
              <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {student ? (
        <>
          {/* Data sesuai kartu pelajar */}
          <Card className="overflow-hidden rounded-3xl border-cyan-200/60 shadow-md shadow-cyan-500/10 dark:border-cyan-500/20">
            <CardHeader className="border-b border-cyan-100 bg-gradient-to-r from-cyan-500/10 via-sky-500/10 to-transparent dark:border-cyan-500/15">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-sky-500 text-white shadow-sm">
                  <IdCardIcon className="size-4" />
                </span>
                <div>
                  <CardTitle className="text-base">
                    2. Cek Data Kamu
                  </CardTitle>
                  <CardDescription>
                    Pastikan data di bawah sudah benar.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-5">
              <div className="flex flex-col gap-5 sm:flex-row">
                {/* Pratinjau kartu */}
                <div className="hidden shrink-0 sm:block">
                  <div
                    style={{
                      width: 404 * 0.52,
                      height: 634 * 0.52,
                    }}
                  >
                    <div
                      style={{
                        transform: "scale(0.52)",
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

                {/* Rincian data */}
                <dl className="grid flex-1 gap-x-4 gap-y-4 text-sm sm:grid-cols-[138px_minmax(0,1fr)]">
                  <dt>
                    <LabelChip tone="violet">Nama</LabelChip>
                  </dt>
                  <dd className="self-center text-base font-black">
                    {student.name}
                  </dd>

                  <dt>
                    <LabelChip tone="fuchsia">NIS / NISN</LabelChip>
                  </dt>
                  <dd className="self-center font-mono font-semibold">
                    {valueOrDash(student.nis)} / {valueOrDash(student.nisn)}
                  </dd>

                  <dt>
                    <LabelChip tone="cyan">Kelas</LabelChip>
                  </dt>
                  <dd className="self-center">
                    <span className="inline-flex items-center rounded-lg bg-gradient-to-r from-cyan-500 to-sky-500 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
                      {valueOrDash(student.classroom_name)}
                    </span>
                  </dd>

                  <dt>
                    <LabelChip tone="amber">Tempat, Tgl Lahir</LabelChip>
                  </dt>
                  <dd className="self-center font-semibold">
                    {formatTanggalLahir(student.dob, student.pob)}
                  </dd>

                  <dt>
                    <LabelChip tone="emerald">Agama</LabelChip>
                  </dt>
                  <dd className="self-center font-semibold">
                    {valueOrDash(student.agama)}
                  </dd>

                  <dt>
                    <LabelChip tone="rose">Jenis Kelamin</LabelChip>
                  </dt>
                  <dd className="self-center">
                    <span
                      className={
                        student.gender === "L"
                          ? "inline-flex items-center rounded-lg bg-gradient-to-r from-blue-500 to-indigo-500 px-2.5 py-1 text-xs font-bold text-white shadow-sm"
                          : "inline-flex items-center rounded-lg bg-gradient-to-r from-pink-500 to-rose-500 px-2.5 py-1 text-xs font-bold text-white shadow-sm"
                      }
                    >
                      {labelGender(student.gender)}
                    </span>
                  </dd>
                </dl>
              </div>
            </CardContent>
          </Card>

          {/* Form No. HP & Alamat */}
          <Card className="overflow-hidden rounded-3xl border-emerald-200/60 shadow-md shadow-emerald-500/10 dark:border-emerald-500/20">
            <CardHeader className="border-b border-emerald-100 bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-transparent dark:border-emerald-500/15">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm">
                  <PhoneIcon className="size-4" />
                </span>
                <div>
                  <CardTitle className="text-base">
                    3. Isi No. HP &amp; Alamat
                  </CardTitle>
                  <CardDescription>
                    {student.has_phone || student.has_address
                      ? "Data kamu sudah pernah tersimpan. Kamu bisa memperbaruinya di sini."
                      : "Isi nomor HP dan alamat kamu di bawah ini."}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-5">
              {(student.has_phone || student.has_address) && (
                <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-300/60 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-cyan-500/10 p-3.5 text-sm font-semibold text-emerald-800 dark:border-emerald-500/30 dark:text-emerald-300">
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0" />
                  <span>
                    ✅ Data sebelumnya sudah tersimpan dan ditampilkan di bawah.
                    Ubah kalau perlu, lalu simpan lagi.
                  </span>
                </div>
              )}

              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="phone" className="flex items-center gap-2">
                    <LabelChip tone="emerald">
                      <PhoneIcon className="size-3" />
                      No. HP Siswa
                    </LabelChip>
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="h-12 rounded-xl border-emerald-200 text-base font-semibold focus-visible:ring-emerald-500/40 dark:border-emerald-500/25"
                  />
                  <p className="text-xs text-muted-foreground">
                    8-15 digit angka, tanpa spasi atau tanda baca.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address" className="flex items-center gap-2">
                    <LabelChip tone="amber">
                      <MapPinIcon className="size-3" />
                      Alamat
                    </LabelChip>
                  </Label>
                  <Textarea
                    id="address"
                    value={address}
                    onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
                      setAddress(event.target.value)
                    }
                    placeholder="mis. Desa Cigaleuh, Kec. Lemahsugih, Kab. Majalengka"
                    rows={3}
                    className="rounded-xl border-amber-200 font-medium focus-visible:ring-amber-500/40 dark:border-amber-500/25"
                  />
                  <p className="text-xs text-muted-foreground">
                    Maksimal 300 karakter.
                  </p>
                </div>

                <Button
                  type="submit"
                  className="h-12 w-full gap-2 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 text-base font-black shadow-lg shadow-emerald-500/25 hover:from-emerald-600 hover:via-teal-600 hover:to-cyan-600"
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <CheckCircle2Icon className="size-4" />
                  )}
                  {saving ? "Menyimpan..." : "Simpan Data"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <p className="text-center text-xs text-muted-foreground">
            🔒 Data ini dipakai untuk keperluan administrasi sekolah dan
            ditampilkan pada kartu pelajar.
          </p>
        </>
      ) : null}
    </main>
  )
}
