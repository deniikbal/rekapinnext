"use client"

import { useRouter } from "next/navigation"
import { PrinterIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type KartuStudent = {
  id: number
  name: string
  nis: string | null
  nisn: string | null
  pob: string | null
  dob: string | null
  gender: string | null
  phone: string | null
  address: string | null
  agama: string | null
  photo: string | null
  classroom_id: number | null
  classroom_name: string | null
}

type Classroom = { id: number; name: string }

const SCHOOL = {
  name: "SMA NEGERI 1 BANTARUJEG",
  address: "Jln. Siliwangi No. 119 Bantarujeg Majalengka, 45464",
}

const DASH = "—"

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

export function KartuPelajarClient({
  students,
  classrooms,
  classroomId,
}: {
  students: KartuStudent[]
  classrooms: Classroom[]
  classroomId: string
}) {
  const router = useRouter()

  function onClassroomChange(value: string) {
    const query = value === "ALL" ? "" : `?classroom_id=${value}`
    router.push(`/dashboard/kartu-pelajar${query}`)
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 md:px-6 lg:px-8">
      <style jsx global>{`
        @page {
          size: 100mm 157mm;
          margin: 0;
        }
        @media print {
          body {
            background: #fff !important;
          }
          .kartu-no-print {
            display: none !important;
          }
          .kartu-sheet {
            display: block !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .kartu-page {
            page-break-after: always;
            break-after: page;
            box-shadow: none !important;
            margin: 0 !important;
          }
          .kartu-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>

      <section className="kartu-no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold tracking-[0.22em] text-muted-foreground uppercase">
            Kesiswaan · Administrasi
          </p>
          <h1 className="text-xl font-bold tracking-tight text-balance md:text-2xl">
            Kartu Pelajar
          </h1>
          <p className="max-w-xl text-[13px] leading-snug text-muted-foreground">
            Pratinjau kartu siap cetak (portrait, 100 × 157 mm). Klik Cetak lalu
            pilih &quot;Save as PDF&quot;, atau cetak langsung ke printer.
          </p>
        </div>
        <Button
          className="shrink-0 gap-2"
          onClick={() => window.print()}
          disabled={students.length === 0}
        >
          <PrinterIcon className="size-4" />
          Cetak ({students.length})
        </Button>
      </section>

      <Card className="kartu-no-print">
        <CardHeader className="border-b">
          <CardTitle>Filter Kelas</CardTitle>
          <CardDescription>
            Cetak kartu untuk satu kelas, atau semua kelas sekaligus.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3 pt-4">
          <Select value={classroomId} onValueChange={onClassroomChange}>
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="Pilih kelas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Kelas</SelectItem>
              {classrooms.map((classroom) => (
                <SelectItem key={classroom.id} value={String(classroom.id)}>
                  {classroom.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {students.length} kartu ·{" "}
            {Math.max(1, Math.ceil(students.length / 1))} halaman
          </p>
        </CardContent>
      </Card>

      {students.length === 0 ? (
        <Card className="kartu-no-print">
          <CardContent className="py-16 text-center">
            <p className="text-sm font-medium">
              Tidak ada siswa dengan NIS pada filter ini.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Pastikan siswa punya NIS dan berstatus aktif.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="kartu-sheet flex flex-wrap gap-6">
          {students.map((student) => (
            <KartuPelajar key={student.id} student={student} />
          ))}
        </div>
      )}
    </main>
  )
}

function KartuPelajar({ student }: { student: KartuStudent }) {
  const kelas = student.classroom_name || ""

  return (
    <div
      className="kartu-page relative shrink-0 overflow-hidden bg-[#f1f3f5] shadow-md"
      style={{ width: "404px", height: "634px" }}
    >
      {/* Ornamen latar geometris */}
      <div
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          backgroundImage:
            "repeating-linear-gradient(135deg, rgba(96,131,155,0.10) 0 10px, transparent 10px 20px)",
        }}
      />

      {/* Garis lengkung navy bawah */}
      <div className="pointer-events-none absolute -bottom-24 -left-10 h-52 w-[520px] rounded-[50%] bg-[#07365A]" />
      <div className="pointer-events-none absolute -bottom-16 -left-6 h-40 w-[500px] rounded-[50%] bg-[#60839B] opacity-70" />

      <div className="relative flex h-full flex-col">
        {/* Header sekolah */}
        <div className="flex items-start justify-between gap-2 bg-white px-4 pt-3 pb-2">
          <div className="flex items-start gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-sekolah.png"
              alt="Logo sekolah"
              className="mt-0.5 size-9 shrink-0 object-contain"
            />
            <div className="leading-tight">
              <p className="text-[10.5px] font-bold tracking-tight text-[#07365A]">
                {SCHOOL.name}
              </p>
              <p className="mt-0.5 max-w-[220px] text-[6.5px] leading-snug text-[#4b5563]">
                {SCHOOL.address}
              </p>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-jabar.png"
            alt="Logo Jawa Barat"
            className="mt-0.5 size-9 shrink-0 object-contain"
          />
        </div>

        {/* Garis navy + judul */}
        <div className="relative">
          <div className="h-[3px] w-full bg-[#07365A]" />
          <div className="bg-[#07365A] py-1">
            <p className="text-center text-[13px] font-bold tracking-[0.18em] text-white">
              KARTU PELAJAR
            </p>
          </div>
        </div>

        {/* Foto siswa */}
        <div className="flex justify-center pt-4">
          <div className="rounded-md border-[3px] border-white bg-[#c0392b] shadow-md">
            <div className="m-[3px] flex size-[104px] items-center justify-center overflow-hidden bg-[#c0392b]">
              {student.photo ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={student.photo}
                  alt={student.name}
                  className="size-full object-cover"
                />
              ) : (
                <span className="px-2 text-center text-[8px] font-medium text-white/80">
                  FOTO
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Nama + NIS/NISN */}
        <div className="mt-3 px-6 text-center">
          <p className="text-[13px] font-bold tracking-tight text-[#07365A] uppercase">
            {student.name}
          </p>
          <p className="mt-1 text-[9px] font-medium text-[#374151]">
            NIS {valueOrDash(student.nis)} · NISN {valueOrDash(student.nisn)}
          </p>
          {kelas ? (
            <p className="mt-0.5 text-[8.5px] text-[#4b5563]">Kelas {kelas}</p>
          ) : null}
        </div>

        {/* Panel informasi */}
        <div className="mx-5 mt-3 rounded-md bg-[#60839B] px-3.5 py-2.5 shadow-sm">
          <dl className="space-y-[5px]">
            <InfoRow
              label="Tempat, Tgl Lahir"
              value={formatTanggalLahir(student.dob, student.pob)}
            />
            <InfoRow label="Agama" value={valueOrDash(student.agama)} />
            <InfoRow label="Jenis Kelamin" value={labelGender(student.gender)} />
            <InfoRow label="No. Telepon" value={valueOrDash(student.phone)} />
            <InfoRow label="Alamat" value={valueOrDash(student.address)} />
          </dl>
        </div>

        {/* QR kiri bawah */}
        <div className="mt-auto flex items-end justify-start px-5 pb-5">
          <div className="rounded-sm bg-white p-1 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/students/qrcode?student_id=${student.id}`}
              alt={`QR NIS ${student.nis ?? ""}`}
              className="size-14 object-contain"
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2 text-[8.5px] leading-snug text-white">
      <dt className="w-[86px] shrink-0 font-medium text-white/85">{label}</dt>
      <dd className="min-w-0 flex-1 font-semibold break-words">{value}</dd>
    </div>
  )
}
