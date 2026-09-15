import { pool } from "@/lib/server/db"
import { sendWhatsAppMessage } from "@/lib/server/whatsapp"

// Kirim daftar "siswa belum absen" ke nomor pribadi SEKRETARIS kelas.
// Beda dengan /api/attendance/notify-missing yang kirim ke wali kelas/grup.
// Dipakai oleh: preview endpoint (read-only) + action endpoint (butuh send:true).

export type MissingStudent = { name: string; nis: string | null }
export type Secretary = { name: string; phone: string; role: string }

export type ClassTarget = {
  classroom_id: number
  classroom: string
  missing: MissingStudent[]
  secretaries: Secretary[]
}

export type SkippedClass = { classroom_id: number; classroom: string; reason: string; count: number }

function formatIdDate(dateStr: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${dateStr}T00:00:00+07:00`))
}

// Satu query besar dengan json_agg lebih rapuh; dua query kecil + group di Node.
export async function computeMissingForSecretaries(date: string): Promise<{
  targets: ClassTarget[]
  skipped: SkippedClass[]
}> {
  const sekRes = await pool.query<{
    classroom_id: number
    name: string
    phone: string
    role: string
  }>(
    `SELECT s.classroom_id, s.name, s.phone,
            CASE WHEN s.organization_role = 'osis,sekretaris' THEN 'OSIS+Sekretaris' ELSE 'Sekretaris' END AS role
     FROM students s
     WHERE s.deleted_at IS NULL
       AND (s.status = 'aktif' OR s.status IS NULL)
       AND s.organization_role IN ('sekretaris', 'osis,sekretaris')
       AND s.phone IS NOT NULL
       AND length(regexp_replace(s.phone, '[^0-9]', '', 'g')) >= 8
     ORDER BY s.organization_role DESC, s.name ASC`,
  )

  const missingRes = await pool.query<{
    classroom_id: number
    classroom: string
    name: string
    nis: string | null
  }>(
    `SELECT c.id AS classroom_id, c.name AS classroom, s.name, s.nis
     FROM classrooms c
     INNER JOIN students s
       ON s.classroom_id = c.id
       AND s.deleted_at IS NULL
       AND (s.status = 'aktif' OR s.status IS NULL)
     LEFT JOIN LATERAL (
       SELECT a2.student_id
       FROM attendance a2
       WHERE a2.student_id = s.id
         AND (a2.date + interval '7 hours')::date = $1::date
         AND a2.deleted_at IS NULL
       ORDER BY a2.updated_at DESC NULLS LAST, a2.created_at DESC NULLS LAST
       LIMIT 1
     ) a ON true
     WHERE c.deleted_at IS NULL
       AND a.student_id IS NULL
     ORDER BY c.name ASC, s.name ASC`,
    [date],
  )

  const sekByClass = new Map<number, Secretary[]>()
  for (const row of sekRes.rows) {
    const list = sekByClass.get(Number(row.classroom_id)) ?? []
    list.push({ name: row.name, phone: row.phone, role: row.role })
    sekByClass.set(Number(row.classroom_id), list)
  }

  const missingByClass = new Map<number, { classroom: string; students: MissingStudent[] }>()
  for (const row of missingRes.rows) {
    const cid = Number(row.classroom_id)
    const bucket = missingByClass.get(cid) ?? { classroom: row.classroom, students: [] }
    bucket.students.push({ name: row.name, nis: row.nis })
    missingByClass.set(cid, bucket)
  }

  const targets: ClassTarget[] = []
  const skipped: SkippedClass[] = []
  for (const [cid, bucket] of missingByClass) {
    const secretaries = sekByClass.get(cid) ?? []
    if (secretaries.length === 0) {
      skipped.push({
        classroom_id: cid,
        classroom: bucket.classroom,
        reason: "Sekretaris belum terdaftar / belum punya nomor WA",
        count: bucket.students.length,
      })
      continue
    }
    targets.push({ classroom_id: cid, classroom: bucket.classroom, missing: bucket.students, secretaries })
  }

  const collator = new Intl.Collator("id", { numeric: true })
  targets.sort((a, b) => collator.compare(a.classroom, b.classroom))
  skipped.sort((a, b) => collator.compare(a.classroom, b.classroom))
  return { targets, skipped }
}

// ponytail: list >40 dipotong biar pesan WA tetap kebaca. Upgrade path: kirim
// sebagai file/2 pesan kalau kelas besar sering terjadi.
const MAX_LINES = 40

export function buildSecretaryMessage(
  date: string,
  target: ClassTarget,
  sec: Secretary,
): string {
  const lines = target.missing
    .slice(0, MAX_LINES)
    .map((s, i) => `${i + 1}. ${s.name}${s.nis ? ` (${s.nis})` : ""}`)
  if (target.missing.length > MAX_LINES) {
    lines.push(`…dan ${target.missing.length - MAX_LINES} siswa lainnya`)
  }

  return [
    `*Pengingat Absensi Siswa*`,
    `📅 ${formatIdDate(date)}`,
    `🏫 Kelas: ${target.classroom}`,
    `👤 Kepada: ${sec.name} (${sec.role})`,
    ``,
    `Belum tercatat absen: ${target.missing.length} siswa.`,
    `Mohon bantu laporkan kehadiran siswa berikut di web rekapin :`,
    ``,
    ...lines,
    ``,
    `Terima kasih 🙏`,
  ].join("\n")
}

export type SendResult = {
  classroom_id: number
  classroom_name: string
  missing_count: number
  sent_to: Array<{ name: string; phone: string }>
  failed: Array<{ name: string; phone: string; error: string }>
}

export async function sendMissingToSecretaries(
  date: string,
  classroomId: number | null,
  testTarget: string | null,
): Promise<{ results: SendResult[]; skipped: SkippedClass[] }> {
  const { targets, skipped } = await computeMissingForSecretaries(date)
  const scoped = classroomId ? targets.filter((t) => t.classroom_id === Number(classroomId)) : targets
  const results: SendResult[] = []

  // Loop berurutan: 1 kelas gagal tidak menggugurkan sisanya.
  for (const target of scoped) {
    const sent_to: SendResult["sent_to"] = []
    const failed: SendResult["failed"] = []
    for (const sec of target.secretaries) {
      const message = buildSecretaryMessage(date, target, sec)
      const destination = testTarget ?? sec.phone
      try {
        await sendWhatsAppMessage(message, destination)
        sent_to.push({ name: sec.name, phone: destination })
      } catch (err) {
        failed.push({
          name: sec.name,
          phone: destination,
          error: err instanceof Error ? err.message : "unknown",
        })
      }
    }
    results.push({
      classroom_id: target.classroom_id,
      classroom_name: target.classroom,
      missing_count: target.missing.length,
      sent_to,
      failed,
    })
  }

  return { results, skipped }
}
