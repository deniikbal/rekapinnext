import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { sendSecretaryWAForClassroom } from "@/lib/server/secretary-wa"

// Kirim ke SEMUA kelas yang punya guru belum diabsen pada tanggal tertentu.
// Loop berurutan per kelas. Return laporan per-kelas.

function getDayOfWeek(dateStr: string): number {
  const d = new Date(dateStr + "T00:00:00+07:00")
  const day = d.getDay()
  return day === 0 ? 7 : day
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const date = String(body.date || "").trim()
    if (!date) {
      return NextResponse.json(
        { error: "Parameter date wajib diisi" },
        { status: 400 }
      )
    }

    const dayOfWeek = getDayOfWeek(date)

    // Ambil semua kelas yang punya minimal 1 guru belum absen pada tanggal tsb
    const pendingClasses = await pool.query(
      `
      SELECT DISTINCT ts.classroom_id, c.name AS classroom_name
      FROM teacher_schedules ts
      JOIN classrooms c ON c.id = ts.classroom_id AND c.deleted_at IS NULL
      LEFT JOIN teacher_attendances ta
        ON ta.teacher_id = ts.teacher_id
        AND ta.classroom_id = ts.classroom_id
        AND ta.date = $1::date
        AND ta.deleted_at IS NULL
      WHERE ts.day_of_week = $2
        AND ts.deleted_at IS NULL
        AND ta.id IS NULL
      ORDER BY c.name ASC
      `,
      [date, dayOfWeek]
    )

    if (pendingClasses.rows.length === 0) {
      return NextResponse.json({
        success: true,
        message: "Tidak ada kelas yang perlu dikirim pengingat.",
        sent: 0,
        skipped: 0,
        total_classes: 0,
        results: [],
      })
    }

    const results: Array<{
      classroom_id: number
      classroom_name: string
      status: "sent" | "partial" | "skipped"
      reason?: string
      sent_count?: number
      failed_count?: number
    }> = []

    let totalSent = 0
    let totalFailed = 0

    for (const cls of pendingClasses.rows as Array<{
      classroom_id: number
      classroom_name: string
    }>) {
      const r = await sendSecretaryWAForClassroom(date, cls.classroom_id)
      if (r.skipped) {
        results.push({
          classroom_id: r.classroom_id,
          classroom_name: r.classroom_name,
          status: "skipped",
          reason: r.reason,
        })
        continue
      }
      totalSent += r.sent_to.length
      totalFailed += r.failed.length
      results.push({
        classroom_id: r.classroom_id,
        classroom_name: r.classroom_name,
        status: r.failed.length === 0 ? "sent" : "partial",
        sent_count: r.sent_to.length,
        failed_count: r.failed.length,
      })
    }

    const sentClasses = results.filter((r) => r.status === "sent").length
    const partialClasses = results.filter((r) => r.status === "partial").length
    const skippedClasses = results.filter((r) => r.status === "skipped").length

    let summary: string
    if (totalFailed === 0 && sentClasses === pendingClasses.rows.length) {
      summary = `Berhasil mengirim ke ${sentClasses} kelas (${totalSent} sekretaris).`
    } else {
      summary = `Selesai: ${sentClasses} kelas OK, ${partialClasses} sebagian, ${skippedClasses} dilewati. Total ${totalSent} pesan terkirim, ${totalFailed} gagal.`
    }

    return NextResponse.json({
      success: totalFailed === 0,
      message: summary,
      sent: totalSent,
      failed: totalFailed,
      total_classes: pendingClasses.rows.length,
      sent_classes: sentClasses,
      partial_classes: partialClasses,
      skipped_classes: skippedClasses,
      results,
    })
  } catch (error) {
    console.error("Error sending bulk secretary WA:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim pengingat bulk",
      },
      { status: 500 }
    )
  }
}
