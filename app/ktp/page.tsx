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
      {/* Kepala halaman */}
      <div className="text-center">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <IdCardIcon className="size-6" />
        </div>
        <h1 className="text-xl font-black tracking-tight md:text-2xl">
          Pendataan No. HP &amp; Alamat Siswa
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          SMA Negeri 1 Bantarujeg — masukkan NIS untuk mengisi atau memperbarui
          nomor HP dan alamat kamu.
        </p>
      </div>

      {/* Form NIS */}
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base">Masukkan NIS</CardTitle>
          <CardDescription>
            NIS yang tertera pada kartu pelajar kamu.
          </CardDescription>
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
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={nis}
                onChange={(event) => setNis(event.target.value)}
                placeholder="Contoh: 242510005"
                inputMode="numeric"
                autoComplete="off"
                className="h-11 pl-9"
                aria-label="NIS"
              />
            </div>
            <Button type="submit" className="h-11 gap-2 sm:w-40" disabled={loading}>
              {loading ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <SearchIcon className="size-4" />
              )}
              Cari Data
            </Button>
          </form>

          {error ? (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {student ? (
        <>
          {/* Data sesuai kartu pelajar */}
          <Card>
            <CardHeader className="border-b">
              <CardTitle className="text-base">Data Kartu Pelajar</CardTitle>
              <CardDescription>
                Pastikan data di bawah sudah benar.
              </CardDescription>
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
                <dl className="grid flex-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-[130px_minmax(0,1fr)]">
                  <dt className="text-muted-foreground">Nama</dt>
                  <dd className="font-semibold">{student.name}</dd>

                  <dt className="text-muted-foreground">NIS / NISN</dt>
                  <dd className="font-mono">
                    {valueOrDash(student.nis)} / {valueOrDash(student.nisn)}
                  </dd>

                  <dt className="text-muted-foreground">Kelas</dt>
                  <dd>{valueOrDash(student.classroom_name)}</dd>

                  <dt className="text-muted-foreground">Tempat, Tgl Lahir</dt>
                  <dd>{formatTanggalLahir(student.dob, student.pob)}</dd>

                  <dt className="text-muted-foreground">Agama</dt>
                  <dd>{valueOrDash(student.agama)}</dd>

                  <dt className="text-muted-foreground">Jenis Kelamin</dt>
                  <dd>{labelGender(student.gender)}</dd>
                </dl>
              </div>
            </CardContent>
          </Card>

          {/* Form No. HP & Alamat */}
          <Card>
            <CardHeader className="border-b">
              <CardTitle className="text-base">
                Nomor HP &amp; Alamat
              </CardTitle>
              <CardDescription>
                {student.has_phone || student.has_address
                  ? "Data kamu sudah pernah tersimpan. Kamu bisa memperbaruinya di sini."
                  : "Isi nomor HP dan alamat kamu di bawah ini."}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              {(student.has_phone || student.has_address) && (
                <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0" />
                  <span>
                    Data sebelumnya sudah tersimpan dan ditampilkan di bawah.
                    Ubah jika perlu, lalu simpan.
                  </span>
                </div>
              )}

              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="phone" className="flex items-center gap-2">
                    <PhoneIcon className="size-3.5 text-muted-foreground" />
                    No. HP Siswa
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="h-11"
                  />
                  <p className="text-xs text-muted-foreground">
                    8-15 digit angka, tanpa spasi atau tanda baca.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address" className="flex items-center gap-2">
                    <MapPinIcon className="size-3.5 text-muted-foreground" />
                    Alamat
                  </Label>
                  <Textarea
                    id="address"
                    value={address}
                    onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
                      setAddress(event.target.value)
                    }
                    placeholder="mis. Desa Cigaleuh, Kec. Lemahsugih, Kab. Majalengka"
                    rows={3}
                  />
                  <p className="text-xs text-muted-foreground">
                    Maksimal 300 karakter.
                  </p>
                </div>

                <Button
                  type="submit"
                  className="h-11 w-full gap-2"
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
            Data ini dipakai untuk keperluan administrasi sekolah dan
            ditampilkan pada kartu pelajar.
          </p>
        </>
      ) : null}
    </main>
  )
}
