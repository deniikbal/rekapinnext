import { Pool } from "pg"

// Query data siswa untuk cetak kartu pelajar (dipakai server component).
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

const globalForPg = globalThis as typeof globalThis & {
  rekapinKartuPool?: Pool
}

function getPool() {
  if (!globalForPg.rekapinKartuPool) {
    globalForPg.rekapinKartuPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 600000,
      connectionTimeoutMillis: 60000,
    })
  }
  return globalForPg.rekapinKartuPool
}

export async function fetchKartuStudents(
  classroomId: string | number | null
): Promise<KartuStudent[]> {
  const pool = getPool()
  const params: unknown[] = []
  let where =
    "WHERE s.deleted_at IS NULL AND s.status = 'aktif' AND s.nis IS NOT NULL AND btrim(s.nis) <> ''"

  if (classroomId !== null && String(classroomId) !== "ALL") {
    const parsed = Number(classroomId)
    if (Number.isInteger(parsed) && parsed > 0) {
      params.push(parsed)
      where += ` AND s.classroom_id = $${params.length}`
    }
  }

  const { rows } = await pool.query<KartuStudent>(
    `SELECT s.id, s.name, s.nis, s.nisn, s.pob,
            to_char(s.dob, 'YYYY-MM-DD') AS dob,
            s.gender,
            s.phone, s.address, s.agama, s.photo,
            s.classroom_id, c.name AS classroom_name
     FROM students s
     LEFT JOIN classrooms c ON c.id = s.classroom_id
     ${where}
     ORDER BY c.name ASC NULLS LAST, s.name ASC`,
    params
  )

  return rows
}

export async function fetchClassroomsForKartu() {
  const pool = getPool()
  const { rows } = await pool.query<{ id: number; name: string }>(
    `SELECT id, name FROM classrooms ORDER BY name ASC`
  )
  return rows
}
