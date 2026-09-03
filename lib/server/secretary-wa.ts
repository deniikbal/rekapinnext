import { pool } from "@/lib/server/db"
import { sendWhatsAppMessage } from "@/lib/server/whatsapp"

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

export type ClassroomResult =
  | { classroom_id: number; classroom_name: string; skipped: true; reason: string }
  | {
      classroom_id: number
      classroom_name: string
      skipped?: false
      sent_to: Array<{ name: string; phone: string }>
      failed: Array<{ name: string; phone: string; error: string }>
      pending_count: number
    }

export async function sendSecretaryWAForClassroom(
  date: string,
  classroomId: number
): Promise<ClassroomResult> {
  const classRes = await pool.query(
    `SELECT id, name FROM classrooms WHERE id = $1 AND deleted_at IS NULL`,
    [classroomId]
  )
  if (classRes.rows.length === 0) {
    return {
      classroom_id: classroomId,
      classroom_name: "?",
      skipped: true,
      reason: "Kelas tidak ditemukan",
    }
  }
  const classroom = classRes.rows[0] as { id: number; name: string }

  const secRes = await pool.query(
    `
    SELECT s.id, s.name, s.phone, s.organization_role
    FROM students s
    WHERE s.classroom_id = $1
      AND s.deleted_at IS NULL
      AND s.status = 'aktif'
      AND s.organization_role IN ('sekretaris', 'osis,sekretaris')
      AND s.phone IS NOT NULL
      AND length(regexp_replace(s.phone, '[^0-9]', '', 'g')) >= 8
    ORDER BY s.organization_role DESC, s.name ASC
    `,
    [classroomId]
  )

  if (secRes.rows.length === 0) {
    return {
      classroom_id: classroomId,
      classroom_name: classroom.name,
      skipped: true,
      reason: "Tidak ada sekretaris dengan nomor WA",
    }
  }
  const secretaries = secRes.rows as Array<{
    id: number
    name: string
    phone: string
    organization_role: string
  }>

  const dayOfWeek = getDayOfWeek(date)
  const missingRes = await pool.query(
    `
    SELECT t.nama AS teacher_name, ts.subject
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
    return {
      classroom_id: classroomId,
      classroom_name: classroom.name,
      skipped: true,
      reason: "Tidak ada guru yang belum diabsen",
    }
  }

  const dateLabel = formatIdDate(date)
  const buildMessage = (recipientName: string) => [
    `*Pengingat Rekap Kehadiran Guru*`,
    `📅 ${dateLabel}`,
    `🏫 Kelas: ${classroom.name}`,
    `👤 Kepada: ${recipientName} (Sekretaris)`,
    ``,
    `Mohon bantu laporkan kehadiran guru berikut di web rekapin :`,
    ``,
    ...(missingRes.rows as { teacher_name: string; subject: string | null }[]).map(
      (t) => `• ${t.teacher_name}${t.subject ? ` (${t.subject})` : ""}`
    ),
    ``,
    `Terima kasih 🙏`,
  ]

  const sent: Array<{ name: string; phone: string }> = []
  const failed: Array<{ name: string; phone: string; error: string }> = []

  for (const sec of secretaries) {
    const message = buildMessage(sec.name).join("\n")
    try {
      await sendWhatsAppMessage(message, sec.phone)
      sent.push({ name: sec.name, phone: sec.phone })
    } catch (err) {
      failed.push({
        name: sec.name,
        phone: sec.phone,
        error: err instanceof Error ? err.message : "unknown",
      })
    }
  }

  return {
    classroom_id: classroomId,
    classroom_name: classroom.name,
    sent_to: sent,
    failed,
    pending_count: missingRes.rows.length,
  }
}
