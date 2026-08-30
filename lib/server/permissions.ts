import { pool } from "@/lib/server/db"

export const PERMISSION_STATUS = {
  DIAJUKAN: "diajukan",
  MENUNGGU_MAPEL: "menunggu_mapel",
  MENUNGGU_WALIKELAS: "menunggu_walikelas",
  MENUNGGU_PIKET: "menunggu_piket",
  DIIZINKAN: "diizinkan",
  SELESAI: "selesai",
  PULANG: "pulang",
  DITOLAK: "ditolak",
} as const

export type PermissionStatus =
  (typeof PERMISSION_STATUS)[keyof typeof PERMISSION_STATUS]

export const PERMISSION_TYPE = {
  KELUAR: "keluar",
  PULANG: "pulang",
} as const

export type PermissionType = (typeof PERMISSION_TYPE)[keyof typeof PERMISSION_TYPE]

export const PERMISSION_REASON_CATEGORY = {
  SAKIT: "sakit",
  KEPENTINGAN_KELUARGA: "kepentingan_keluarga",
  KEPERLUAN_LAIN: "keperluan_lain",
  LAIN: "lain",
} as const

export type PermissionReasonCategory =
  (typeof PERMISSION_REASON_CATEGORY)[keyof typeof PERMISSION_REASON_CATEGORY]

export interface PermissionRequest {
  id: number
  student_id: number
  classroom_id: number
  type: PermissionType
  reason: string
  reason_category: PermissionReasonCategory | null
  planned_return_at: string | null
  status: PermissionStatus
  mapel_token: string | null
  wali_token: string | null
  piket_token: string | null
  mapel_approved_at: string | null
  mapel_actor_id: string | null
  mapel_actor_name: string | null
  mapel_note: string | null
  wali_approved_at: string | null
  wali_actor_id: string | null
  wali_actor_name: string | null
  wali_note: string | null
  piket_approved_at: string | null
  piket_actor_id: string | null
  piket_actor_name: string | null
  piket_note: string | null
  rejection_reason: string | null
  rejected_by: "mapel" | "wali" | "piket" | null
  exit_code: string | null
  exit_code_expires_at: string | null
  exited_at: string | null
  returned_at: string | null
  created_at: string
  updated_at: string
}

export async function ensurePermissionTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS permission_requests (
      id BIGSERIAL PRIMARY KEY,
      student_id BIGINT NOT NULL REFERENCES students(id),
      classroom_id BIGINT NOT NULL REFERENCES classrooms(id),
      type VARCHAR(16) NOT NULL CHECK (type IN ('keluar', 'pulang')),
      reason TEXT NOT NULL,
      reason_category VARCHAR(32) NULL,
      planned_return_at TIMESTAMPTZ NULL,
      status VARCHAR(24) NOT NULL DEFAULT 'diajukan',
      mapel_token VARCHAR(48) NULL,
      wali_token VARCHAR(48) NULL,
      piket_token VARCHAR(48) NULL,
      mapel_approved_at TIMESTAMPTZ NULL,
      mapel_actor_id TEXT NULL,
      mapel_actor_name TEXT NULL,
      mapel_note TEXT NULL,
      wali_approved_at TIMESTAMPTZ NULL,
      wali_actor_id TEXT NULL,
      wali_actor_name TEXT NULL,
      wali_note TEXT NULL,
      piket_approved_at TIMESTAMPTZ NULL,
      piket_actor_id TEXT NULL,
      piket_actor_name TEXT NULL,
      piket_note TEXT NULL,
      rejection_reason TEXT NULL,
      rejected_by VARCHAR(8) NULL,
      exit_code VARCHAR(6) NULL,
      exit_code_expires_at TIMESTAMPTZ NULL,
      exited_at TIMESTAMPTZ NULL,
      returned_at TIMESTAMPTZ NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_permission_student
    ON permission_requests (student_id, created_at DESC)
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_permission_classroom_status
    ON permission_requests (classroom_id, status, created_at DESC)
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_permission_status_created
    ON permission_requests (status, created_at DESC)
  `)
}

// Insert izin baru. Generate 3 token random (1x pakai, 24 jam). Return inserted row.
export async function createPermissionRequest(input: {
  studentId: number
  classroomId: number
  type: PermissionType
  reason: string
  reasonCategory: PermissionReasonCategory | null
  plannedReturnAt: Date | null
}): Promise<PermissionRequest> {
  await ensurePermissionTables()
  // Status awal: langsung MENUNGGU_WALIKELAS.
  // Tahap 1: skip approval guru mapel (banyak izin di luar jam KBM,
  // wali kelas jadi gatekeeper). Tahap 2: tambah logic jika di jam KBM
  // -> butuh approval mapel dulu.
  const mapelToken = randomToken()
  const waliToken = randomToken()
  const piketToken = randomToken()
  const result = await pool.query<PermissionRequest>(
    `
    INSERT INTO permission_requests
      (student_id, classroom_id, type, reason, reason_category,
       planned_return_at, status, mapel_token, wali_token, piket_token)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *
    `,
    [
      input.studentId,
      input.classroomId,
      input.type,
      input.reason,
      input.reasonCategory,
      input.plannedReturnAt,
      PERMISSION_STATUS.MENUNGGU_WALIKELAS,
      mapelToken,
      waliToken,
      piketToken,
    ],
  )
  return result.rows[0]
  }

export async function getPermissionById(id: number): Promise<PermissionRequest | null> {
  await ensurePermissionTables()
  const r = await pool.query<PermissionRequest>(
    `SELECT * FROM permission_requests WHERE id = $1`,
    [id],
  )
  return r.rows[0] ?? null
}

export async function getPermissionByToken(
  id: number,
  token: string,
  role: "mapel" | "wali" | "piket",
): Promise<PermissionRequest | null> {
  await ensurePermissionTables()
  const col = `${role}_token`
  const r = await pool.query<PermissionRequest>(
    `SELECT * FROM permission_requests WHERE id = $1 AND ${col} = $2`,
    [id, token],
  )
  return r.rows[0] ?? null
}

export async function listPermissionsForStudent(
  studentId: number,
  limit: number = 50,
): Promise<PermissionRequest[]> {
  await ensurePermissionTables()
  const r = await pool.query<PermissionRequest>(
    `SELECT * FROM permission_requests
     WHERE student_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [studentId, limit],
  )
  return r.rows
}

export async function listPermissionsForClassroom(
  classroomId: number,
  options: { status?: PermissionStatus; limit?: number } = {},
): Promise<PermissionRequest[]> {
  await ensurePermissionTables()
  const params: unknown[] = [classroomId]
  let where = "classroom_id = $1"
  if (options.status) {
    params.push(options.status)
    where += ` AND status = $${params.length}`
  }
  params.push(options.limit ?? 100)
  const r = await pool.query<PermissionRequest>(
    `SELECT * FROM permission_requests
     WHERE ${where}
     ORDER BY created_at DESC
     LIMIT $${params.length}`,
    params,
  )
  return r.rows
}

export async function listPermissionsForRole(options: {
  status?: PermissionStatus
  limit?: number
}): Promise<PermissionRequest[]> {
  await ensurePermissionTables()
  const params: unknown[] = []
  let where = "1=1"
  if (options.status) {
    params.push(options.status)
    where = `status = $${params.length}`
  }
  params.push(options.limit ?? 100)
  const r = await pool.query<PermissionRequest>(
    `SELECT * FROM permission_requests
     WHERE ${where}
     ORDER BY created_at DESC
     LIMIT $${params.length}`,
    params,
  )
  return r.rows
}

// Approve step. Returns updated row.
export async function approvePermissionStep(
  id: number,
  role: "mapel" | "wali" | "piket",
  input: {
    actorId: string | null
    actorName: string | null
    note: string | null
  },
): Promise<PermissionRequest> {
  await ensurePermissionTables()
  // Map role -> next status
  const nextStatus: Record<typeof role, PermissionStatus | null> = {
    mapel: PERMISSION_STATUS.MENUNGGU_WALIKELAS,
    wali: PERMISSION_STATUS.MENUNGGU_PIKET,
    piket: PERMISSION_STATUS.DIIZINKAN, // final, lalu di-handle caller jika type=pulang
  }
  // Hapus token role ini (1x pakai). Set timestamp + actor.
  const result = await pool.query<PermissionRequest>(
    `
    UPDATE permission_requests
    SET
      ${role}_approved_at = now(),
      ${role}_actor_id = $2,
      ${role}_actor_name = $3,
      ${role}_note = $4,
      ${role}_token = NULL,
      status = $5,
      updated_at = now()
    WHERE id = $1
    RETURNING *
    `,
    [id, input.actorId, input.actorName, input.note, nextStatus[role]],
  )
  return result.rows[0]
}

export async function rejectPermission(
  id: number,
  role: "mapel" | "wali" | "piket",
  input: {
    actorId: string | null
    actorName: string | null
    reason: string
  },
): Promise<PermissionRequest> {
  await ensurePermissionTables()
  const result = await pool.query<PermissionRequest>(
    `
    UPDATE permission_requests
    SET
      status = 'ditolak',
      rejection_reason = $2,
      rejected_by = $3,
      ${role}_actor_id = $4,
      ${role}_actor_name = $5,
      ${role}_token = NULL,
      updated_at = now()
    WHERE id = $1
    RETURNING *
    `,
    [id, input.reason, role, input.actorId, input.actorName],
  )
  return result.rows[0]
}

// Finalize after piket approve:
// - if type='pulang' -> status=pulang
// - else keep status=diizinkan (menunggu siswa kembali)
export async function finalizeAfterPiket(id: number): Promise<PermissionRequest> {
  await ensurePermissionTables()
  const result = await pool.query<PermissionRequest>(
    `
    UPDATE permission_requests
    SET
      status = CASE WHEN type = 'pulang' THEN 'pulang' ELSE 'diizinkan' END,
      updated_at = now()
    WHERE id = $1
    RETURNING *
    `,
    [id],
  )
  return result.rows[0]
}

// Catat siswa kembali (untuk type='keluar')
export async function markPermissionReturned(
  id: number,
  input: { note?: string | null } = {},
): Promise<PermissionRequest> {
  await ensurePermissionTables()
  const result = await pool.query<PermissionRequest>(
    `
    UPDATE permission_requests
    SET
      status = 'selesai',
      returned_at = now(),
      wali_note = COALESCE(wali_note, '') || CASE WHEN $2::text IS NOT NULL THEN E'\\nKembali: ' || $2 ELSE '' END,
      updated_at = now()
    WHERE id = $1 AND status = 'diizinkan' AND type = 'keluar'
    RETURNING *
    `,
    [id, input.note ?? null],
  )
  return result.rows[0]
}

function randomToken(): string {
  // 24 char URL-safe (base64-like, no padding)
  const bytes = new Uint8Array(18)
  crypto.getRandomValues(bytes)
  // base64 url-safe
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
    .slice(0, 24)
}
