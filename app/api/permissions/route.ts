import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import {
  createPermissionRequest,
  type PermissionReasonCategory,
  type PermissionType,
  PERMISSION_REASON_CATEGORY,
  PERMISSION_TYPE,
} from "@/lib/server/permissions"

/**
 * Siswa mengajukan izin keluar/pulang.
 * POST body: { student_id, type, reason, reason_category?, planned_return_at? }
 * planned_return_at: ISO string, opsional. Untuk type='keluar' = jam rencana kembali.
 */
export async function POST(request: NextRequest) {
  let body: {
    student_id?: number
    type?: string
    reason?: string
    reason_category?: string
    planned_return_at?: string
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Body harus JSON" }, { status: 400 })
  }

  const studentId = Number(body.student_id)
  if (!studentId || Number.isNaN(studentId)) {
    return NextResponse.json(
      { error: "student_id wajib diisi" },
      { status: 400 },
    )
  }

  const type = body.type
  if (type !== PERMISSION_TYPE.KELUAR && type !== PERMISSION_TYPE.PULANG) {
    return NextResponse.json(
      { error: "type harus 'keluar' atau 'pulang'" },
      { status: 400 },
    )
  }

  const reason = String(body.reason ?? "").trim()
  if (!reason) {
    return NextResponse.json(
      { error: "Alasan izin wajib diisi" },
      { status: 400 },
    )
  }
  if (reason.length > 500) {
    return NextResponse.json(
      { error: "Alasan terlalu panjang (max 500 karakter)" },
      { status: 400 },
    )
  }

  let reasonCategory: PermissionReasonCategory | null = null
  if (body.reason_category) {
    if (
      body.reason_category !== PERMISSION_REASON_CATEGORY.SAKIT &&
      body.reason_category !== PERMISSION_REASON_CATEGORY.KEPENTINGAN_KELUARGA &&
      body.reason_category !== PERMISSION_REASON_CATEGORY.KEPERLUAN_LAIN &&
      body.reason_category !== PERMISSION_REASON_CATEGORY.LAIN
    ) {
      return NextResponse.json(
        { error: "reason_category tidak valid" },
        { status: 400 },
      )
    }
    reasonCategory = body.reason_category
  }

  let plannedReturnAt: Date | null = null
  if (body.planned_return_at) {
    const d = new Date(body.planned_return_at)
    if (Number.isNaN(d.getTime())) {
      return NextResponse.json(
        { error: "planned_return_at tidak valid" },
        { status: 400 },
      )
    }
    plannedReturnAt = d
  }
  if (type === PERMISSION_TYPE.KELUAR && !plannedReturnAt) {
    return NextResponse.json(
      { error: "Izin keluar wajib menyertakan planned_return_at" },
      { status: 400 },
    )
  }

  // Resolve classroom_id dari students
  const studentRow = await pool.query<{ id: number; classroom_id: number | null }>(
    `SELECT id, classroom_id FROM students WHERE id = $1 AND deleted_at IS NULL`,
    [studentId],
  )
  const student = studentRow.rows[0]
  if (!student || !student.classroom_id) {
    return NextResponse.json(
      { error: "Siswa tidak ditemukan atau belum punya kelas" },
      { status: 404 },
    )
  }

  // Rate limit: max 5 pengajuan per siswa per hari
  const todayCount = await pool.query<{ c: string }>(
    `
    SELECT count(*)::text AS c FROM permission_requests
    WHERE student_id = $1
      AND created_at >= (now() - interval '24 hours')
    `,
    [studentId],
  )
  if (Number(todayCount.rows[0]?.c ?? 0) >= 5) {
    return NextResponse.json(
      { error: "Terlalu banyak pengajuan (max 5 per 24 jam)" },
      { status: 429 },
    )
  }

  const created = await createPermissionRequest({
    studentId,
    classroomId: student.classroom_id,
    type: type as PermissionType,
    reason,
    reasonCategory,
    plannedReturnAt,
  })

  // Ambil data tambahan untuk respon & WA
  const detailRes = await pool.query<{
    student_name: string
    student_nis: string
    classroom_name: string
  }>(
    `
    SELECT s.name AS student_name, s.nis AS student_nis, c.name AS classroom_name
    FROM students s
    JOIN classrooms c ON c.id = $2
    WHERE s.id = $1
    `,
    [studentId, student.classroom_id],
  )
  const detail = detailRes.rows[0]

  // Resolve wali kelas untuk respon
  const waliRes = await pool.query<{ wali_name: string | null; wali_wa: string | null }>(
    `
    SELECT t.nama AS wali_name, c.wa_group_id AS wali_wa
    FROM classrooms c
    LEFT JOIN teachers t ON t.id = c.teacher_id
    WHERE c.id = $1
    `,
    [student.classroom_id],
  )
  const wali = waliRes.rows[0]

  // NOTE: WA trigger disabled di tahap development. Caller/admin bisa trigger
  // manual via dashboard atau cron. Untuk production, aktifkan sendWhatsAppMessage
  // di sini dengan target wali_wa (saat ini wali_wa = wa_group_id, untuk group,
  // harus dipecah per individu jika perlu).
  //
  // if (wali?.wali_wa) {
  //   const ctx: PermissionContext = { ... }
  //   const message = buildWaliRequestMessage(ctx)
  //   await sendWhatsAppMessage(message, wali.wali_wa)
  // }

  return NextResponse.json({
    success: true,
    permission_id: created.id,
    status: created.status,
    student: {
      name: detail?.student_name,
      nis: detail?.student_nis,
    },
    classroom: {
      name: detail?.classroom_name,
      wali_name: wali?.wali_name,
    },
  })
}

/**
 * List izin (admin only).
 * Query: ?status=&classroom_id=&student_id=&limit=
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  // TODO: require admin auth
  const status = url.searchParams.get("status")
  const classroomId = url.searchParams.get("classroom_id")
  const studentId = url.searchParams.get("student_id")
  const limit = Number(url.searchParams.get("limit")) || 50

  const params: unknown[] = []
  const where: string[] = ["1=1"]
  if (status) {
    params.push(status)
    where.push(`status = $${params.length}`)
  }
  if (classroomId) {
    params.push(classroomId)
    where.push(`classroom_id = $${params.length}`)
  }
  if (studentId) {
    params.push(studentId)
    where.push(`student_id = $${params.length}`)
  }
  params.push(Math.min(limit, 200))

  const r = await pool.query(
    `
    SELECT
      p.*,
      s.name AS student_name,
      s.nis AS student_nis,
      c.name AS classroom_name
    FROM permission_requests p
    JOIN students s ON s.id = p.student_id
    JOIN classrooms c ON c.id = p.classroom_id
    WHERE ${where.join(" AND ")}
    ORDER BY p.created_at DESC
    LIMIT $${params.length}
    `,
    params,
  )
  return NextResponse.json({ items: r.rows })
}
