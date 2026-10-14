import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import {
  ensureActivityLogsTable,
  getCurrentActor,
} from "@/lib/server/activity-log"

const validOrganizationRoles = new Set([
  "none",
  "class_captain",
  "sekretaris",
  "osis",
])

function normalizeOrganizationRole(value: unknown) {
  const role = typeof value === "string" ? value : "none"
  return validOrganizationRoles.has(role) ? role : "none"
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const students: Array<{
      name: string
      nis?: string
      nisn?: string
      phone?: string
      gender?: string
      pob?: string
      dob?: string
      classroom_id?: number | null
      organization_role?: string
    }> = body.students

    if (!Array.isArray(students) || students.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data siswa untuk diimport" },
        { status: 400 }
      )
    }

    const errors: Array<{ row: number; error: string }> = []
    const validStudents: Array<{
      name: string
      nis: string | null
      nisn: string | null
      phone: string | null
      gender: string | null
      pob: string | null
      dob: string | null
      classroom_id: number | null
      organization_role: string
    }> = []

    for (const [index, student] of students.entries()) {
      const rowNumber = index + 2
      const name = String(student.name || "").trim()

      if (!name) {
        errors.push({ row: rowNumber, error: "Nama lengkap wajib diisi" })
        continue
      }

      const organizationRole = normalizeOrganizationRole(
        student.organization_role
      )

      validStudents.push({
        name,
        nis: student.nis ? String(student.nis).trim() : null,
        nisn: student.nisn ? String(student.nisn).trim() : null,
        phone: student.phone ? String(student.phone).trim() : null,
        gender: student.gender || null,
        pob: student.pob ? String(student.pob).trim() : null,
        // Jangan lewat Date/toISOString(): untuk input "2009-05-23" itu bisa
        // menghasilkan "2009-05-22" karena pergeseran zona waktu.
        dob: student.dob ? String(student.dob).trim().slice(0, 10) : null,
        classroom_id:
          student.classroom_id != null ? Number(student.classroom_id) : null,
        organization_role: organizationRole,
      })
    }

    if (validStudents.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data valid untuk diimport", details: errors },
        { status: 400 }
      )
    }

    const cols = 10
    const placeholders = validStudents
      .map((_, i) => {
        const o = i * cols
        return `($${o + 1},$${o + 2},$${o + 3},$${o + 4},$${o + 5},$${o + 6},$${o + 7},$${o + 8},$${o + 9},$${o + 10},'aktif')`
      })
      .join(",")

    const values = validStudents.flatMap((s) => [
      s.name,
      s.nis,
      s.nisn,
      s.phone,
      s.gender,
      s.pob,
      s.dob,
      s.classroom_id,
      s.organization_role === "sekretaris",
      s.organization_role,
    ])

    const result = await pool.query(
      `INSERT INTO students (name, nis, nisn, phone, gender, pob, dob, classroom_id, is_chief, organization_role, status)
       VALUES ${placeholders}
       RETURNING id, name`,
      values
    )

    await ensureActivityLogsTable(pool)
    const actor = await getCurrentActor(pool, request)
    const forwardedFor = request.headers.get("x-forwarded-for")
    const ipAddress =
      forwardedFor?.split(",")[0]?.trim() || request.headers.get("x-real-ip")
    const userAgent = request.headers.get("user-agent")

    const logCols = 13
    const logPlaceholders = result.rows
      .map((row, i) => {
        const o = i * logCols
        return `($${o + 1},$${o + 2},$${o + 3},$${o + 4},$${o + 5},$${o + 6},$${o + 7},$${o + 8},$${o + 9},$${o + 10},$${o + 11},$${o + 12},$${o + 13})`
      })
      .join(",")

    const logValues = result.rows.flatMap((row) => [
      actor.id,
      actor.name,
      actor.email,
      actor.role,
      "create",
      "students",
      String(row.id),
      `Import siswa ${row.name}`,
      null,
      JSON.stringify(row),
      null,
      ipAddress,
      userAgent,
    ])

    await pool.query(
      `INSERT INTO activity_logs (
        actor_id, actor_name, actor_email, actor_role,
        action, entity, entity_id, description,
        before_data, after_data, metadata, ip_address, user_agent
      ) VALUES ${logPlaceholders}`,
      logValues
    )

    return NextResponse.json({
      success: true,
      imported: validStudents.length,
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error) {
    console.error("Error importing students:", error)
    return NextResponse.json(
      { error: "Gagal mengimport data siswa" },
      { status: 500 }
    )
  }
}
