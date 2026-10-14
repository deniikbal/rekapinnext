import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { writeActivityLog } from "@/lib/server/activity-log"

const studentSelect = `
  id, name, nis, nisn, phone, email, classroom_id, gender, address, agama,
  created_at, updated_at, deleted_at, is_chief, is_osis, organization_role,
  status, photo, mutation_reason, mutation_date, pob, dob
`

const validOrganizationRoles = new Set([
  "none",
  "class_captain",
  "sekretaris",
  "osis",
  "osis,sekretaris",
])

let ensureOrganizationRoleColumnPromise: Promise<void> | null = null

function ensureOrganizationRoleColumn() {
  ensureOrganizationRoleColumnPromise ??= pool
    .query(
      `ALTER TABLE students
       ADD COLUMN IF NOT EXISTS organization_role text DEFAULT 'none';`
    )
    .then(() => undefined)
    .catch((err) => {
      console.warn("ensureOrganizationRoleColumn warning:", err?.message || err)
    })

  return ensureOrganizationRoleColumnPromise
}

let ensureIsOsisColumnPromise: Promise<void> | null = null

function ensureIsOsisColumn() {
  ensureIsOsisColumnPromise ??= pool
    .query(
      `ALTER TABLE students ADD COLUMN IF NOT EXISTS is_osis boolean DEFAULT false;`
    )
    .then(() => undefined)
    .catch((err) => {
      console.warn("ensureIsOsisColumn warning:", err?.message || err)
    })

  return ensureIsOsisColumnPromise
}

let ensurePhoneColumnPromise: Promise<void> | null = null

function ensurePhoneColumn() {
  ensurePhoneColumnPromise ??= pool
    .query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS phone text;`)
    .then(() => undefined)
    .catch((err) => {
      console.warn("ensurePhoneColumn warning:", err?.message || err)
    })

  return ensurePhoneColumnPromise
}

function normalizeOrganizationRole(value: unknown, isChief: boolean) {
  const role =
    typeof value === "string" ? value : isChief ? "sekretaris" : "none"

  return validOrganizationRoles.has(role) ? role : "none"
}

export async function GET(request: NextRequest) {
  try {
    void ensureOrganizationRoleColumn()
    void ensureIsOsisColumn()
    void ensurePhoneColumn()

    const showDeleted = request.nextUrl.searchParams.get("deleted") === "true"

    const result = await pool.query(
      showDeleted
        ? `SELECT s.id, s.name, s.nis, s.nisn, s.phone, s.email, s.classroom_id, s.gender,
             s.created_at, s.updated_at, s.deleted_at, s.is_chief, s.is_osis, s.organization_role,
             s.status, s.photo, s.mutation_reason, s.mutation_date, s.pob,
             to_char(s.dob, 'YYYY-MM-DD') AS dob,
             s.address, s.agama,
             0::int AS late_count,
             0::int AS total_points
           FROM students s
           WHERE s.deleted_at IS NOT NULL
           ORDER BY s.deleted_at DESC`
        : `WITH violation_points AS (
             SELECT v.student_id, COALESCE(SUM(COALESCE(v.points, vt.points)), 0)::int AS total
             FROM violations v
             JOIN violation_types vt ON vt.id = v.violation_type_id AND vt.deleted_at IS NULL
             WHERE v.deleted_at IS NULL
             GROUP BY v.student_id
           ),
           reward_points AS (
             SELECT r.student_id, COALESCE(SUM(COALESCE(r.points, rt.points)), 0)::int AS total
             FROM rewards r
             JOIN reward_types rt ON rt.id = r.reward_type_id AND rt.deleted_at IS NULL
             WHERE r.deleted_at IS NULL
             GROUP BY r.student_id
           ),
           late_counts AS (
             SELECT v.student_id, COUNT(*)::int AS total_late
             FROM violations v
             JOIN violation_types vt ON vt.id = v.violation_type_id AND vt.deleted_at IS NULL
             WHERE v.deleted_at IS NULL
               AND (v.violation_type_id = 1 OR lower(vt.name) LIKE '%terlambat%')
             GROUP BY v.student_id
           )
           SELECT s.id, s.name, s.nis, s.nisn, s.phone, s.email, s.classroom_id, s.gender,
                s.created_at, s.updated_at, s.deleted_at, s.is_chief, s.is_osis, s.organization_role,
                s.status, s.photo, s.mutation_reason, s.mutation_date, s.pob,
                to_char(s.dob, 'YYYY-MM-DD') AS dob,
                s.address, s.agama,
                COALESCE(late_counts.total_late, 0)::int AS late_count,
                (COALESCE(vp.total, 0) - COALESCE(rp.total, 0))::int AS total_points
           FROM students s
           LEFT JOIN late_counts ON late_counts.student_id = s.id
           LEFT JOIN violation_points vp ON vp.student_id = s.id
           LEFT JOIN reward_points rp ON rp.student_id = s.id
           WHERE s.deleted_at IS NULL AND s.status = 'aktif'
           ORDER BY s.created_at DESC`
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching students:", error)
    return NextResponse.json(
      { error: "Failed to fetch students" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const name = String(body.name || "").trim()

    if (!name) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi" },
        { status: 400 }
      )
    }

    await ensureOrganizationRoleColumn()
    await ensureIsOsisColumn()
    await ensurePhoneColumn()

    const organizationRole = normalizeOrganizationRole(
      body.organization_role,
      Boolean(body.is_chief)
    )

    const result = await pool.query(
      `
        INSERT INTO students (
          name, nis, nisn, phone, gender, pob, dob, address, agama, classroom_id, is_chief, is_osis, organization_role, status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'aktif')
        RETURNING ${studentSelect}
      `,
      [
        name,
        body.nis ? String(body.nis).trim() : null,
        body.nisn ? String(body.nisn).trim() : null,
        body.phone ? String(body.phone).trim() : null,
        body.gender || null,
        body.pob ? String(body.pob).trim() : null,
        body.dob || null,
        body.address ? String(body.address).trim() : null,
        body.agama ? String(body.agama).trim() : null,
        body.classroom_id ? Number(body.classroom_id) : null,
        Boolean(body.is_chief),
        Boolean(body.is_osis),
        organizationRole,
      ]
    )

    await writeActivityLog({
      pool,
      request,
      action: "create",
      entity: "students",
      entityId: result.rows[0].id,
      description: `Membuat siswa ${result.rows[0].name}`,
      after: result.rows[0],
    })

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error("Error creating student:", error)
    return NextResponse.json(
      { error: "Failed to create student" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const id = Number(body.id)
    const name = String(body.name || "").trim()

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    if (!name) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi" },
        { status: 400 }
      )
    }

    await ensureOrganizationRoleColumn()
    await ensureIsOsisColumn()
    await ensurePhoneColumn()

    const organizationRole = normalizeOrganizationRole(
      body.organization_role,
      Boolean(body.is_chief)
    )

    const beforeResult = await pool.query(
      `SELECT ${studentSelect} FROM students WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

    const result = await pool.query(
      `
        UPDATE students
        SET
          name = $1,
          nis = $2,
          nisn = $3,
          phone = $4,
          gender = $5,
          pob = $6,
          dob = $7,
          address = $8,
          agama = $9,
          classroom_id = $10,
          is_chief = $11,
          is_osis = $12,
          organization_role = $13,
          status = COALESCE($14, status),
          mutation_reason = COALESCE($15, mutation_reason),
          mutation_date = COALESCE($16, mutation_date),
          updated_at = now()
        WHERE id = $17 AND deleted_at IS NULL
        RETURNING ${studentSelect}
      `,
      [
        name,
        body.nis ? String(body.nis).trim() : null,
        body.nisn ? String(body.nisn).trim() : null,
        body.phone ? String(body.phone).trim() : null,
        body.gender || null,
        body.pob ? String(body.pob).trim() : null,
        body.dob || null,
        body.address ? String(body.address).trim() : null,
        body.agama ? String(body.agama).trim() : null,
        body.classroom_id ? Number(body.classroom_id) : null,
        Boolean(body.is_chief),
        Boolean(body.is_osis),
        organizationRole,
        body.status || null,
        body.mutation_reason ? String(body.mutation_reason).trim() : null,
        body.mutation_date || null,
        id,
      ]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "students",
      entityId: id,
      description: `Mengubah siswa ${result.rows[0].name}`,
      before: beforeResult.rows[0],
      after: result.rows[0],
    })

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error updating student:", error)
    return NextResponse.json(
      { error: "Failed to update student" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureOrganizationRoleColumn()
    await ensureIsOsisColumn()
    await ensurePhoneColumn()

    const permanent = request.nextUrl.searchParams.get("permanent") === "true"
    const body = await request.json()
    const ids: number[] = body.ids
      ? (body.ids as number[]).map(Number).filter((n) => n > 0)
      : body.id
        ? [Number(body.id)]
        : []

    if (ids.length === 0) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    const nameResult = await pool.query(
      `SELECT id, name FROM students WHERE id = ANY($1)`,
      [ids]
    )
    const names = nameResult.rows.map((r: { name: string }) => r.name)

    if (permanent) {
      const result = await pool.query(
        `DELETE FROM students WHERE id = ANY($1) RETURNING id`,
        [ids]
      )

      await writeActivityLog({
        pool,
        request,
        action: "delete",
        entity: "students",
        entityId: ids[0],
        description:
          ids.length > 1
            ? `Menghapus permanen ${result.rowCount} siswa: ${names.slice(0, 5).join(", ")}${names.length > 5 ? ` dan ${names.length - 5} lainnya` : ""}`
            : `Menghapus permanen siswa ${names[0] || ids[0]}`,
      })

      return NextResponse.json({ success: true, count: result.rowCount })
    }

    // Soft delete
    const result = await pool.query(
      `UPDATE students
       SET deleted_at = now(), updated_at = now()
       WHERE id = ANY($1) AND deleted_at IS NULL
       RETURNING id`,
      [ids]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }

    const deletedIds = result.rows.map((r: { id: number }) => r.id)

    await writeActivityLog({
      pool,
      request,
      action: "delete",
      entity: "students",
      entityId: deletedIds[0],
      description:
        ids.length > 1
          ? `Menghapus ${deletedIds.length} siswa: ${names.slice(0, 5).join(", ")}${names.length > 5 ? ` dan ${names.length - 5} lainnya` : ""}`
          : `Menghapus siswa ${names[0] || ids[0]}`,
    })

    return NextResponse.json({ success: true, count: deletedIds.length })
  } catch (error) {
    console.error("Error deleting student(s):", error)
    return NextResponse.json(
      { error: "Failed to delete student(s)" },
      { status: 500 }
    )
  }
}

// Restore soft-deleted students
export async function PATCH(request: NextRequest) {
  try {
    await ensureOrganizationRoleColumn()
    await ensureIsOsisColumn()
    await ensurePhoneColumn()

    const body = await request.json()

    // Bulk set role
    if (body.action === "set_role") {
      const ids: number[] = (body.ids as number[])
        .map(Number)
        .filter((n) => n > 0)
      const role = normalizeOrganizationRole(
        body.role,
        body.role === "sekretaris"
      )

      if (ids.length === 0) {
        return NextResponse.json(
          { error: "ID siswa tidak valid" },
          { status: 400 }
        )
      }

      const isChief = role === "sekretaris" || role === "osis,sekretaris"
      const isOsis = role === "osis" || role === "osis,sekretaris"
      const result = await pool.query(
        `UPDATE students
         SET organization_role = $1, is_chief = $2, is_osis = $3, updated_at = now()
         WHERE id = ANY($4) AND deleted_at IS NULL
         RETURNING id, name`,
        [role, isChief, isOsis, ids]
      )

      if (!result.rowCount) {
        return NextResponse.json(
          { error: "Siswa tidak ditemukan" },
          { status: 404 }
        )
      }

      const roleLabel =
        role === "sekretaris"
          ? "Sekretaris"
          : role === "osis"
            ? "OSIS"
            : "Tidak ada"
      await writeActivityLog({
        pool,
        request,
        action: "update",
        entity: "students",
        entityId: ids[0],
        description: `Mengubah peran ${result.rowCount} siswa menjadi ${roleLabel}`,
      })

      return NextResponse.json({ success: true, count: result.rowCount, role })
    }

    // Restore
    const ids: number[] = body.ids
      ? (body.ids as number[]).map(Number).filter((n) => n > 0)
      : body.id
        ? [Number(body.id)]
        : []

    if (ids.length === 0) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `UPDATE students
       SET deleted_at = NULL, updated_at = now()
       WHERE id = ANY($1) AND deleted_at IS NOT NULL
       RETURNING id, name`,
      [ids]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }

    const names = result.rows.map((r: { name: string }) => r.name)

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "students",
      entityId: ids[0],
      description:
        ids.length > 1
          ? `Mengembalikan ${result.rowCount} siswa: ${names.slice(0, 5).join(", ")}${names.length > 5 ? ` dan ${names.length - 5} lainnya` : ""}`
          : `Mengembalikan siswa ${names[0] || ids[0]}`,
    })

    return NextResponse.json({ success: true, count: result.rowCount })
  } catch (error) {
    console.error("Error restoring student(s):", error)
    return NextResponse.json(
      { error: "Failed to restore student(s)" },
      { status: 500 }
    )
  }
}
