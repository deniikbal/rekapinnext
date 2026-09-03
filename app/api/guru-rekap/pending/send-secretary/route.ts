import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { sendWhatsAppMessage } from "@/lib/server/whatsapp"

// Kirim ke nomor PRIBADI siswa sekretaris per kelas (bukan group).
// organization_role = "sekretaris" atau "osis,sekretaris".
// Tidak fire otomatis — hanya via tombol UI dengan konfirmasi manual.

function getDayOfWeek(dateStr: string): number {
  const d = new Date(dateStr + "T00:00:00+07:00")
  const day = d.getDay()
  return day === 0 ? 7 : day
}

function formatIdDate(dateStr: string) {
  return new Date(dateStr + "T00:00:00+07:00").toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const date = String(body.date || "").trim()
    const classroomId = Number(body.classroom_id)

    if (!date || !classroomId || Number.isNaN(classroomId)) {
      return NextResponse.json(
        { error: "Parameter date dan classroom_id wajib diisi" },
        { status: 400 }
      )
    }

    // 1. Cari data kelas + sekretaris (organization_role)
    const classRes = await pool.query(
      `
      SELECT
        c.id AS classroom_id,
        c.name AS classroom_name
      FROM classrooms c
      WHERE c.id = $1 AND c.deleted_at IS NULL
      `,
      [classroomId]
    )

    if (classRes.rows.length === 0) {
      return NextResponse.json(
        { error: "Kelas tidak ditemukan" },
        { status: 404 }
      )
    }

    const classroom = classRes.rows[0] as {
      classroom_id: number
      classroom_name: string
    }

    // 2. Cari sekretaris (organization_role)
    // is_chief di-maintain otomatis oleh trigger; organization_role lebih eksplisit.
    const secRes = await pool.query(
      `
      SELECT
        s.id, s.name, s.phone, s.organization_role
      FROM students s
      WHERE s.classroom_id = $1
        AND s.deleted_at IS NULL
        AND s.status = 'aktif'
        AND s.organization_role IN ('sekretaris', 'osis,sekretaris')
      ORDER BY s.organization_role DESC, s.name ASC
      LIMIT 1
      `,
      [classroomId]
    )

    if (secRes.rows.length === 0) {
      return NextResponse.json(
        {
          error: `Tidak ada siswa sekretaris di ${classroom.classroom_name}. Atur di Data Master > Siswa.`,
        },
        { status: 404 }
      )
    }

    const secretary = secRes.rows[0] as {
      id: number
      name: string
      phone: string | null
      organization_role: string
    }

    if (!secretary.phone || !secretary.phone.trim()) {
      return NextResponse.json(
        {
          error: `Sekretaris ${classroom.classroom_name} (${secretary.name}) belum punya nomor WhatsApp.`,
        },
        { status: 400 }
      )
    }

    // 3. Cari guru yang belum absen di kelas tsb (hanya hari sekolah)
    const dayOfWeek = getDayOfWeek(date)
    const missingRes = await pool.query(
      `
      SELECT
        t.nama AS teacher_name,
        ts.subject
      FROM teacher_schedules ts
      JOIN teachers t ON t.id = ts.teacher_id AND t.deleted_at IS NULL
      LEFT JOIN teacher_attendances ta
        ON ta.teacher_id = ts.teacher_id
        AND ta.classroom_id = ts.classroom_id
        AND ta.date = $1::date
        AND ta.deleted_at IS NULL
      WHERE ts.classroom_id = $2
        AND ts.day_of_week = $3
        AND ts.deleted_at IS NULL
        AND ta.id IS NULL
      ORDER BY t.nama ASC
      `,
      [date, classroomId, dayOfWeek]
    )

    if (missingRes.rows.length === 0) {
      return NextResponse.json(
        {
          error: `Tidak ada guru yang belum diabsen di ${classroom.classroom_name} pada tanggal ini.`,
        },
        { status: 400 }
      )
    }

    // 4. Susun pesan
    const dateLabel = formatIdDate(date)
    const lines = [
      `*Pengingat Rekap Kehadiran Guru*`,
      `📅 ${dateLabel}`,
      `🏫 Kelas: ${classroom.classroom_name}`,
      `👤 Kepada: ${secretary.name} (Sekretaris)`,
      ``,
      `Mohon bantu laporkan kehadiran guru berikut ke wali kelas via RekapIn:`,
      ``,
    ]

    for (const t of missingRes.rows as {
      teacher_name: string
      subject: string | null
    }[]) {
      lines.push(`• ${t.teacher_name}${t.subject ? ` (${t.subject})` : ""}`)
    }

    lines.push(
      ``,
      `Buka RekapIn: https://rekapin.sman1bantarujeg.sch.id/dashboard/rekap-guru`,
      ``,
      `Terima kasih 🙏`
    )

    // 5. Kirim via gateway
    await sendWhatsAppMessage(lines.join("\n"), secretary.phone)

    return NextResponse.json({
      success: true,
      message: `Pesan terkirim ke sekretaris ${classroom.classroom_name} (${secretary.name})`,
      sent: true,
      target: secretary.phone,
      secretary_name: secretary.name,
      classroom_name: classroom.classroom_name,
      pending_count: missingRes.rows.length,
    })
  } catch (error) {
    console.error("Error sending pending guru rekap to secretary:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim pesan WA ke sekretaris",
      },
      { status: 500 }
    )
  }
}
