import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { sendWhatsAppMessage } from "@/lib/server/whatsapp"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const { classroom_id, students } = body

    if (!classroom_id) {
      return NextResponse.json(
        { error: "classroom_id wajib diisi" },
        { status: 400 }
      )
    }

    if (!students || !Array.isArray(students) || students.length === 0) {
      return NextResponse.json(
        {
          error:
            "students wajib berupa array nama siswa dan tidak boleh kosong",
        },
        { status: 400 }
      )
    }

    // 1. Ambil data kelas dari database
    const classResult = await pool.query(
      `SELECT name, wa_group_id FROM classrooms WHERE id = $1 AND deleted_at IS NULL`,
      [classroom_id]
    )

    if (classResult.rows.length === 0) {
      return NextResponse.json(
        { error: "Kelas tidak ditemukan" },
        { status: 404 }
      )
    }

    const classroom = classResult.rows[0]
    const target = classroom.wa_group_id

    // 2. Validasi nomor WA
    if (!target) {
      return NextResponse.json(
        {
          error: `Kelas ${classroom.name} belum memiliki nomor WhatsApp wali kelas`,
        },
        { status: 400 }
      )
    }

    if (target.endsWith("@g.us")) {
      return NextResponse.json(
        {
          error: `Nomor WhatsApp kelas ${classroom.name} berupa ID Grup WA. Pengiriman ke grup dilewati.`,
        },
        { status: 400 }
      )
    }

    // 3. Buat format tanggal hari ini (Asia/Jakarta)
    const dateStr = new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date())

    // 4. Rangkai isi pesan laporan
    const listSiswa = students
      .map((name, i) => `${i + 1}. ${String(name).trim().toUpperCase()}`)
      .join("\n")

    const message =
      `🚨 LAPORAN SISWA TERLAMBAT\n` +
      `🏫 Kelas: ${classroom.name}\n` +
      `📅 Tanggal: ${dateStr}\n\n` +
      `Berikut adalah daftar siswa yang terlambat hari ini:\n\n` +
      `${listSiswa}\n\n` +
      `Mohon Bapak/Ibu Guru Walikelas untuk menjemputnya di gerbang sekolah. Haturnuhun\n\n` +
      `Pesan otomatis PIKET OSIS`

    // 5. Kirim pesan WA melalui server helper
    await sendWhatsAppMessage(message, target)

    return NextResponse.json({
      success: true,
      message: `Berhasil mengirim rekap keterlambatan kelas ${classroom.name} ke Wali Kelas`,
    })
  } catch (error) {
    console.error("Error in send-late-recap API:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Terjadi kesalahan internal",
      },
      { status: 500 }
    )
  }
}
