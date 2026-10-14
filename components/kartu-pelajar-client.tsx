"use client"

import { Fragment, useMemo, useState } from "react"
import { PrinterIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { KartuPelajarBelakang } from "@/components/kartu-pelajar-belakang"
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

export type KartuStudent = {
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
  name: ["SMA NEGERI 1", "BANTARUJEG"],
  address: [
    "Jln. Siliwangi No. 119 Bantarujeg Majalengka",
    "45464",
  ],
}

const DASH = "—"

// Komposisi latar kartu (hasil kalibrasi)
const BG_LAYOUT = { scale: 550, x: 52, y: 44 }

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

// Format "YYYY-MM-DD" -> "23 Mei 2009" secara manual (tanpa new Date),
// supaya tanggal tidak pernah bergeser karena perbedaan zona waktu.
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

export function KartuPelajarClient({
  students,
  classrooms,
}: {
  students: KartuStudent[]
  classrooms: Classroom[]
}) {
  const [selectedClassroom, setSelectedClassroom] = useState<string>("ALL")

  const sortedClassrooms = useMemo(
    () =>
      [...classrooms].sort((a, b) =>
        a.name.localeCompare(b.name, "id", {
          numeric: true,
          sensitivity: "base",
        })
      ),
    [classrooms]
  )

  const filteredStudents = useMemo(() => {
    if (selectedClassroom === "ALL") return students
    return students.filter(
      (student) => String(student.classroom_id) === selectedClassroom
    )
  }, [students, selectedClassroom])

  function onClassroomChange(value: string) {
    setSelectedClassroom(value)
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 md:px-6 lg:px-8">
      <style jsx global>{`
        @page {
          size: 100mm 157mm;
          margin: 0;
        }
        @media screen {
          .kartu-page {
            content-visibility: auto;
            contain-intrinsic-size: 404px 634px;
          }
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
          disabled={filteredStudents.length === 0}
        >
          <PrinterIcon className="size-4" />
          Cetak ({filteredStudents.length})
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
          <Select value={selectedClassroom} onValueChange={onClassroomChange}>
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="Pilih kelas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Kelas</SelectItem>
              {sortedClassrooms.map((classroom) => (
                <SelectItem key={classroom.id} value={String(classroom.id)}>
                  {classroom.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {filteredStudents.length} kartu ·{" "}
            {Math.max(1, Math.ceil(filteredStudents.length / 1))} halaman
          </p>
        </CardContent>
      </Card>

      {filteredStudents.length === 0 ? (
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
          {filteredStudents.map((student) => (
            <Fragment key={student.id}>
              <KartuPelajar student={student} exportId={`kartu-${student.id}`} />
              <KartuPelajarBelakang
                exportId={`kartu-${student.id}-belakang`}
                nis={student.nis}
              />
            </Fragment>
          ))}
        </div>
      )}
    </main>
  )
}

export function KartuPelajar({
  student,
  exportId,
}: {
  student: KartuStudent
  exportId?: string
}) {
  return (
    <div
      id={exportId}
      className="kartu-page relative shrink-0 overflow-hidden bg-[#e8e7e4] text-white shadow-md"
      style={{ width: "404px", height: "634px" }}
    >
      {/* HEADER SEKOLAH */}
      <header className="absolute inset-x-0 top-0 z-[2] h-[113px] bg-white px-4 pt-[18px] text-[#07365a]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-jabar.png"
          alt="Logo sekolah"
          className="absolute top-[19px] left-[17px] h-[61px] w-[57px] object-contain"
        />
        <div className="absolute top-[19px] left-[79px] w-[245px] text-center">
          <h1 className="m-0 text-[25px] leading-[27px] font-black tracking-[-0.6px]">
            {SCHOOL.name[0]}
            <br />
            {SCHOOL.name[1]}
          </h1>
          <p className="mt-[6px] text-[9.5px] leading-[12px] text-[#1f3a50]">
            {SCHOOL.address[0]}
            <br />
            {SCHOOL.address[1]}
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-sma.png"
          alt="Logo identitas sekolah"
          className="absolute top-[19px] right-[16px] h-[61px] w-[57px] object-contain"
        />
      </header>

      {/* GARIS PEMBATAS HEADER (zigzag) dengan list emas */}
      <div
        className="absolute top-[106px] left-[-5%] z-[3] h-[18px] bg-[#f2d675]"
        style={{
          width: "110%",
          clipPath:
            "polygon(0 30%, 50% 0, 100% 48%, 100% 100%, 50% 55%, 0 80%)",
          filter: "drop-shadow(0 4px 5px rgba(7, 54, 90, 0.55))",
        }}
      />
      <div
        className="absolute top-[107px] left-[-5%] z-[3] h-[14px] bg-[#06485a]"
        style={{
          width: "110%",
          clipPath:
            "polygon(0 30%, 50% 0, 100% 48%, 100% 100%, 50% 55%, 0 80%)",
        }}
      />

      {/* LATAR KARTU */}
      <div
        id={exportId ? `${exportId}-bg` : undefined}
        className="absolute inset-x-0 top-[113px] bottom-0 bg-[#c6c5c1]"
        style={{
          backgroundImage: "url('/background.png')",
          backgroundSize: `${BG_LAYOUT.scale}%`,
          backgroundPosition: `${BG_LAYOUT.x}% ${BG_LAYOUT.y}%`,
          backgroundRepeat: "no-repeat",
        }}
      />

      {/* LAPISAN BLUR PUTIH — lebih tebal di atas agar teks judul terbaca */}
      <div
        className="absolute inset-x-0 top-[113px] bottom-0 z-[1] backdrop-blur-[6px]"
        style={{
          maskImage:
            "linear-gradient(to bottom, black 0px, black 90px, transparent 150px)",
          WebkitMaskImage:
            "linear-gradient(to bottom, black 0px, black 90px, transparent 150px)",
        }}
      />
      <div
        className="absolute inset-x-0 top-[113px] bottom-0 z-[1]"
        style={{
          background:
            "linear-gradient(to bottom, rgba(255,255,255,0.72) 0px, rgba(255,255,255,0.28) 90px, rgba(255,255,255,0.25) 100%)",
        }}
      />

      {/* JUDUL */}
      <div className="absolute top-[122px] left-0 z-[2] w-full text-center">
        <h2
          className="text-[25px] font-black text-[#042f44] italic"
          style={{
            transform: "skew(-5deg)",
            letterSpacing: ".4px",
            textShadow: "0 1px 1px rgba(255, 255, 255, 0.55)",
          }}
        >
          KARTU PELAJAR
        </h2>
      </div>

      {/* FOTO SISWA */}
      <div className="absolute top-[168px] left-1/2 z-[3] h-[198px] w-[132px] -translate-x-1/2 rounded-[11px] bg-white p-[3px] shadow-[0_2px_5px_rgba(0,0,0,.12)]">
        <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-[8px] bg-[#b90020]">
          {student.photo ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={`/api/students/photo?id=${student.id}`}
              alt={student.name}
              className="h-full w-full object-cover"
              style={{ objectPosition: "center top" }}
            />
          ) : (
            <span className="px-2 text-center text-[8px] font-medium text-white/80">
              FOTO
            </span>
          )}
        </div>
      </div>

      {/* PANEL INFORMASI (gradient navy → teal → biru) */}
      <section
        className="absolute inset-x-0 top-[374px] bottom-[42px] z-[4] overflow-hidden px-5 pt-1.5 pb-1 text-white"
        style={{
          background:
            "linear-gradient(135deg, #07365a 0%, #06485a 38%, #60839b 100%)",
          boxShadow:
            "0 -6px 14px rgba(7, 54, 90, 0.55), 0 6px 14px rgba(7, 54, 90, 0.45)",
        }}
      >
        {/* Aksen garis emas di tepi atas panel */}
        <div
          className="absolute inset-x-0 top-0 h-[3px]"
          style={{
            background:
              "linear-gradient(90deg, #c9a227 0%, #f2d675 50%, #c9a227 100%)",
          }}
        />
        <div className="relative">
          <InfoRow label="NAMA" value={valueOrDash(student.name)} bold />
          <InfoRow
            label="NIS/NISN"
            value={`${valueOrDash(student.nis)}/${valueOrDash(student.nisn)}`}
          />
          <InfoRow
            label="TTL"
            value={formatTanggalLahir(student.dob, student.pob)}
          />
          <InfoRow label="KELAS" value={student.classroom_name || DASH} />
          <InfoRow label="AGAMA" value={valueOrDash(student.agama)} />
          <InfoRow label="JENIS KELAMIN" value={labelGender(student.gender)} />
          <InfoRow label="NO TELEPON" value={valueOrDash(student.phone)} />
          <InfoRow label="ALAMAT" value={valueOrDash(student.address)} />
        </div>
      </section>

      {/* ORNAMEN BAWAH (colorful: teal-navy + garis emas) */}
      <div className="absolute bottom-0 left-0 z-[5] h-[42px] w-full">
        <div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(90deg, #06485a 0%, #07365a 100%)",
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-[3px]"
          style={{
            background:
              "linear-gradient(90deg, #c9a227 0%, #f2d675 50%, #c9a227 100%)",
          }}
        />
      </div>

      {/* QR CODE */}
      <div className="absolute bottom-[10px] left-[9px] z-[6] h-[108px] w-[102px] rounded-[19px] border-4 border-[#c9a227] bg-white p-[2px]">
        <div className="h-full w-full overflow-hidden rounded-[13px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/students/qrcode?student_id=${student.id}`}
            alt={`QR NIS ${student.nis ?? ""}`}
            loading="lazy"
            decoding="async"
            className="block h-full w-full object-contain"
          />
        </div>
      </div>
    </div>
  )
}

function InfoRow({
  label,
  value,
  bold,
}: {
  label: string
  value: string
  bold?: boolean
}) {
  return (
    <div
      className="grid items-baseline text-[13.5px] leading-[16px]"
      style={{ gridTemplateColumns: "116px 10px minmax(0, 1fr)" }}
    >
      <span className="overflow-hidden font-medium whitespace-nowrap text-white/90">
        {label}
      </span>
      <span className="text-center">:</span>
      <span
        className={`min-w-0 [overflow-wrap:anywhere] ${bold ? "font-bold uppercase" : "font-semibold uppercase"}`}
      >
        {value}
      </span>
    </div>
  )
}
