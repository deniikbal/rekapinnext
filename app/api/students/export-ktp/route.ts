import { NextRequest } from "next/server"
import ExcelJS from "exceljs"
import { headers } from "next/headers"

import { pool } from "@/lib/server/db"
import { auth } from "@/lib/auth"

export const runtime = "nodejs"

/**
 * Export data KTP siswa ke Excel.
 *
 * Berbeda dari `/api/students/export` yang memuat daftar siswa untuk keperluan
 * internal, berkas ini disusun untuk kebutuhan dokumen resmi (Kartu Tanda
 * Penduduk / kartu pelajar): kolom identitas lengkap, dan SEMUA isinya
 * ditulis huruf kapital karena data KTP dicetak kapital.
 *
 * Kolom NIS dan NISN dipisah. Alasannya: NIS terisi untuk semua siswa,
 * sedangkan NISN baru ada pada sebagian (kelas X dan XI sudah lengkap, kelas
 * XII belum diimpor semua). Kalau digabung, NISN yang sudah ada ikut
 * tersembunyi di balik NIS dan kolom itu isinya cuma NIS.
 *
 * Berkas dipisah per kelas: satu sheet untuk setiap kelas, ditambah sheet
 * "REKAP" berisi ringkasan jumlah siswa dan kelengkapan NISN per kelas.
 * Tujuannya tiap kelas bisa langsung dicetak atau diserahkan terpisah.
 */
interface StudentKtpRow {
  id: number
  name: string
  nis: string | null
  nisn: string | null
  pob: string | null
  dob: string | null
  gender: string | null
  phone: string | null
  agama: string | null
  address: string | null
  classroom_id: number | null
  classroom_name: string | null
}

interface ClassroomRow {
  id: number
  name: string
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

/** Nilai kosong memakai tanda hubung, bukan sel kosong: kolom KTP selalu terbaca. */
const KOSONG = "-"

/**
 * Nama sheet untuk Excel. Ada dua batas keras Excel: maksimal 31 karakter,
 * dan karakter `\ / ? * [ ]` tidak boleh dipakai. Nama kelas sekolah masih
 * jauh di bawah batasnya, tapi ini dijaga supaya tidak meledak kalau nanti
 * ada kelas dengan nama panjang.
 */
function namaSheet(value: string): string {
  return value.replace(/[\\/?*[\]]/g, "").slice(0, 31) || "Tanpa Kelas"
}

/**
 * Huruf kapital untuk seluruh isi sel. Data KTP dicetak kapital, jadi
 * "MAJALENGKA" dan "Islam" menjadi "MAJALENGKA" dan "ISLAM".
 * Spasi di dalam dan di tepi ikut dirapikan supaya tidak ada sel yang
 * terlihat kosong padahal isinya spasi.
 */
function kapital(value: string | null | undefined): string {
  const trimmed = (value ?? "").trim()
  return trimmed ? trimmed.toLocaleUpperCase("id-ID") : KOSONG
}

/**
 * TTL: "Tempat, Tanggal Lahir" (satu kolom, format KTP).
 * Tanggal dibaca sebagai string "YYYY-MM-DD" supaya tidak bergeser zona waktu.
 * Seluruh bagian kapital, termasuk nama bulan, karena data KTP dicetak kapital.
 */
function ttl(pob: string | null, dob: string | null): string {
  const tempat = (pob ?? "").trim()
  if (!dob) return tempat ? kapital(tempat) : KOSONG
  const dateStr = String(dob).slice(0, 10)
  const [y, m, d] = dateStr.split("-").map(Number)
  const namaBulan = m ? BULAN_ID[m - 1] : undefined
  if (!y || !d || !namaBulan) return tempat ? kapital(tempat) : KOSONG
  const tanggal = `${d} ${namaBulan.toLocaleUpperCase("id-ID")} ${y}`
  return tempat ? `${kapital(tempat)}, ${tanggal}` : tanggal
}

/** Kode L/P diubah ke label resmi: Laki-laki / Perempuan. */
function jenisKelamin(gender: string | null): string {
  if (gender === "L") return "LAKI-LAKI"
  if (gender === "P") return "PEREMPUAN"
  return KOSONG
}

export async function GET(request: NextRequest) {
  try {
    // Halaman ini di area dashboard, jadi berkasnya ikut butuh sesi login.
    // Route di bawah /api tidak otomatis tertangkap proxy, jadi penjaga
    // sesi ditulis eksplisit di sini.
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const keyword = searchParams.get("q")?.toLowerCase().trim() || ""
    const classroomFilter = searchParams.get("classroom_id") || "ALL"
    const genderFilter = searchParams.get("gender") || "ALL"

    const [studentsResult, classroomsResult] = await Promise.all([
      pool.query<StudentKtpRow>(
        `SELECT s.id, s.name, s.nis, s.nisn, s.pob,
                to_char(s.dob, 'YYYY-MM-DD') AS dob,
                s.gender, s.phone, s.agama, s.address, s.classroom_id,
                c.name AS classroom_name
         FROM students s
         LEFT JOIN classrooms c ON c.id = s.classroom_id
         WHERE s.deleted_at IS NULL AND s.status = 'aktif'
         ORDER BY c.name ASC, s.name ASC`
      ),
      pool.query<ClassroomRow>(
        `SELECT id, name FROM classrooms ORDER BY name ASC`
      ),
    ])

    const classroomMap = new Map(
      classroomsResult.rows.map((classroom) => [classroom.id, classroom.name])
    )

    const rows = studentsResult.rows.filter((student) => {
      if (
        classroomFilter !== "ALL" &&
        String(student.classroom_id) !== classroomFilter
      ) {
        return false
      }

      if (genderFilter !== "ALL" && student.gender !== genderFilter) {
        return false
      }

      if (!keyword) return true

      return [
        student.name,
        student.nis,
        student.nisn,
        student.phone,
        student.agama,
        student.address,
        classroomMap.get(student.classroom_id || 0),
        jenisKelamin(student.gender),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(keyword)
    })

    const workbook = new ExcelJS.Workbook()
    workbook.creator = "Rekapin"

    // Satu sheet per kelas, supaya tiap kelas bisa langsung dicetak atau
    // diserahkan terpisah tanpa perlu memfilter berkasnya lagi.
    // Sheet "REKAP" dibuat lebih dulu supaya menjadi sheet yang terbuka
    // saat berkas dibuka.
    const rekapSheet = workbook.addWorksheet("REKAP")
    const sheetRows = new Map<string, StudentKtpRow[]>()

    for (const student of rows) {
      const namaKelas = classroomMap.get(student.classroom_id || 0) || "TANPA KELAS"
      const daftar = sheetRows.get(namaKelas) ?? []
      daftar.push(student)
      sheetRows.set(namaKelas, daftar)
    }

    // Sheet per kelas, diurutkan dengan pembanding natural supaya kelas
    // bernomor urut (X 1, X 2, ... X 10) tidak tersusun sebagai X 1, X 10,
    // X 11, X 2. Sheet REKAP tetap yang pertama.
    const daftarKelas = [...sheetRows.keys()].sort((a, b) =>
      a.localeCompare(b, "id", { numeric: true, sensitivity: "base" })
    )

    for (const namaKelas of daftarKelas) {
      const daftar = sheetRows.get(namaKelas) ?? []
      const worksheet = workbook.addWorksheet(namaSheet(namaKelas))

      worksheet.columns = [
        { header: "NO", key: "no", width: 6 },
        { header: "NAMA LENGKAP", key: "nama", width: 32 },
        { header: "NIS", key: "nis", width: 16 },
        { header: "NISN", key: "nisn", width: 16 },
        { header: "TTL", key: "ttl", width: 30 },
        { header: "KELAS", key: "kelas", width: 14 },
        { header: "AGAMA", key: "agama", width: 12 },
        { header: "JENIS KELAMIN", key: "jenis_kelamin", width: 16 },
        { header: "NO TELEPON", key: "no_telepon", width: 18 },
        { header: "ALAMAT", key: "alamat", width: 46 },
      ]

      daftar.forEach((student, index) => {
        worksheet.addRow({
          no: index + 1,
          nama: kapital(student.name),
          // NIS dan NISN dipisah. NIS selalu terisi, sedangkan NISN belum ada
          // untuk kelas XII yang belum diimpor, jadi menyatukannya di satu
          // kolom membuat NISN yang sudah ada ikut tersembunyi di balik NIS.
          nis: kapital(student.nis),
          nisn: kapital(student.nisn),
          ttl: ttl(student.pob, student.dob),
          kelas: kapital(namaKelas),
          agama: kapital(student.agama),
          jenis_kelamin: jenisKelamin(student.gender),
          no_telepon: kapital(student.phone),
          alamat: kapital(student.address),
        })
      })

      // Baris judul: tebal, rata tengah, tinggi baris disesuaikan.
      const headerRow = worksheet.getRow(1)
      headerRow.font = { bold: true }
      headerRow.alignment = { horizontal: "center", vertical: "middle" }
      headerRow.height = 22
      worksheet.views = [{ state: "frozen", ySplit: 1 }]

      // Kolom No, NIS, NISN, KELAS, AGAMA, dan JENIS KELAMIN rata tengah;
      // sisanya rata kiri.
      worksheet.getColumn("no").alignment = { horizontal: "center" }
      worksheet.getColumn("nis").alignment = { horizontal: "center" }
      worksheet.getColumn("nisn").alignment = { horizontal: "center" }
      worksheet.getColumn("kelas").alignment = { horizontal: "center" }
      worksheet.getColumn("agama").alignment = { horizontal: "center" }
      worksheet.getColumn("jenis_kelamin").alignment = { horizontal: "center" }

      // Alamat boleh panjang: bungkus teks, dan tinggi baris menyesuaikan isi.
      worksheet.getColumn("alamat").alignment = {
        horizontal: "left",
        vertical: "top",
        wrapText: true,
      }
      worksheet.getColumn("nama").alignment = {
        horizontal: "left",
        vertical: "top",
        wrapText: true,
      }
      worksheet.getColumn("ttl").alignment = {
        horizontal: "left",
        vertical: "top",
        wrapText: true,
      }
      daftar.forEach((_student, index) => {
        worksheet.getRow(index + 2).alignment = { vertical: "top" }
      })
    }

    // Sheet rekap: satu baris per kelas berisi jumlah siswa, jumlah NISN
    // yang sudah terisi, dan yang NISN-nya masih kosong. Sheet iniGunanya
    // supaya了一眼inya kelas mana yang datanya belum lengkap.
    rekapSheet.columns = [
      { header: "KELAS", key: "kelas", width: 18 },
      { header: "JUMLAH SISWA", key: "jumlah", width: 16 },
      { header: "NISN TERISI", key: "nisn_terisi", width: 16 },
      { header: "NISN BELUM ADA", key: "nisn_kosong", width: 18 },
    ]

    for (const namaKelas of daftarKelas) {
      const daftar = sheetRows.get(namaKelas) ?? []
      const nisnTerisi = daftar.filter((s) => (s.nisn ?? "").trim() !== "").length
      rekapSheet.addRow({
        kelas: kapital(namaKelas),
        jumlah: daftar.length,
        nisn_terisi: nisnTerisi,
        nisn_kosong: daftar.length - nisnTerisi,
      })
    }

    const rekapHeader = rekapSheet.getRow(1)
    rekapHeader.font = { bold: true }
    rekapHeader.alignment = { horizontal: "center", vertical: "middle" }
    rekapHeader.height = 22
    rekapSheet.views = [{ state: "frozen", ySplit: 1 }]
    rekapSheet.getColumn("kelas").alignment = { horizontal: "left" }
    rekapSheet.getColumn("jumlah").alignment = { horizontal: "center" }
    rekapSheet.getColumn("nisn_terisi").alignment = { horizontal: "center" }
    rekapSheet.getColumn("nisn_kosong").alignment = { horizontal: "center" }

    const buffer = await workbook.xlsx.writeBuffer()

    return new Response(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          "attachment; filename=\"data-ktp-siswa.xlsx\"; filename*=UTF-8''data-ktp-siswa.xlsx",
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Error exporting KTP students:", error)
    return Response.json(
      { error: "Gagal mengekspor data KTP siswa" },
      { status: 500 }
    )
  }
}
