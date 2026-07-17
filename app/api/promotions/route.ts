import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { writeActivityLog } from "@/lib/server/activity-log"

type PromotionAction =
  | "graduate-xii"
  | "map-xi-xii"
  | "import-x-xi"
  | "reassign"
  | "reassign-batch"

type MappingPayload = {
  fromClassroomId?: number | string
  toClassroomId?: number | string
}

type ImportPayload = {
  nis?: string | null
  classroomId?: number | string
}

async function ensureTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS academic_years (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(20) NOT NULL UNIQUE,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ NULL,
      CONSTRAINT academic_years_date_order CHECK (start_date <= end_date)
    );

    CREATE TABLE IF NOT EXISTS student_classroom_history (
      id BIGSERIAL PRIMARY KEY,
      student_id BIGINT NOT NULL REFERENCES students(id),
      classroom_id BIGINT NULL REFERENCES classrooms(id),
      academic_year_id BIGINT NOT NULL REFERENCES academic_years(id),
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      started_at DATE NOT NULL,
      ended_at DATE NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT student_classroom_history_status_check CHECK (status IN ('active', 'promoted', 'graduated', 'moved')),
      CONSTRAINT student_classroom_history_date_order CHECK (ended_at IS NULL OR started_at <= ended_at),
      CONSTRAINT student_classroom_history_unique_year UNIQUE (student_id, academic_year_id)
    );
  `)
}

async function getYear(id: number) {
  const result = await pool.query(
    `SELECT id, name, start_date, end_date FROM academic_years WHERE id = $1 AND deleted_at IS NULL`,
    [id]
  )
  return result.rows[0] as
    | { id: string; name: string; start_date: string; end_date: string }
    | undefined
}

export async function POST(request: NextRequest) {
  const client = await pool.connect()

  try {
    await ensureTables()
    const body = (await request.json()) as {
      action?: PromotionAction
      sourceYearId?: number | string
      targetYearId?: number | string
      mappings?: MappingPayload[]
      imports?: ImportPayload[]
      nis?: string
      newClassroomId?: number | string
    }

    const action = body.action
    const sourceYearId = Number(body.sourceYearId)
    const targetYearId = Number(body.targetYearId)

    if (
      !action ||
      ![
        "graduate-xii",
        "map-xi-xii",
        "import-x-xi",
        "reassign",
        "reassign-batch",
      ].includes(action)
    ) {
      return NextResponse.json(
        { error: "Jenis proses kenaikan kelas tidak valid" },
        { status: 400 }
      )
    }

    if (
      !["reassign", "reassign-batch"].includes(action) &&
      (!sourceYearId || Number.isNaN(sourceYearId))
    ) {
      return NextResponse.json(
        { error: "Tahun ajaran asal wajib dipilih" },
        { status: 400 }
      )
    }

    if (
      action !== "graduate-xii" &&
      (!targetYearId || Number.isNaN(targetYearId))
    ) {
      return NextResponse.json(
        { error: "Tahun ajaran tujuan wajib dipilih" },
        { status: 400 }
      )
    }

    const needsSourceYear = !["reassign", "reassign-batch"].includes(action)
    const sourceYear = needsSourceYear ? await getYear(sourceYearId) : null
    const targetYear =
      action === "graduate-xii" ? null : await getYear(targetYearId)

    if (
      (needsSourceYear && !sourceYear) ||
      (action !== "graduate-xii" && !targetYear)
    ) {
      return NextResponse.json(
        { error: "Tahun ajaran tidak ditemukan" },
        { status: 404 }
      )
    }

    await client.query("BEGIN")

    if (action === "graduate-xii") {
      const students = await client.query(`
        SELECT s.id
        FROM students s
        JOIN classrooms c ON c.id = s.classroom_id
        WHERE s.deleted_at IS NULL
          AND s.status = 'aktif'
          AND c.deleted_at IS NULL
          AND upper(c.name) LIKE 'XII%'
      `)
      const studentIds = students.rows.map((row) => Number(row.id))

      if (studentIds.length) {
        await client.query(
          `
            INSERT INTO student_classroom_history (student_id, classroom_id, academic_year_id, status, started_at)
            SELECT s.id, s.classroom_id, $1, 'active', $2::date
            FROM students s
            WHERE s.id = ANY($3::bigint[])
              AND s.deleted_at IS NULL
              AND s.classroom_id IS NOT NULL
            ON CONFLICT (student_id, academic_year_id) DO NOTHING
          `,
          [sourceYearId, sourceYear!.start_date, studentIds]
        )

        await client.query(
          `
            UPDATE student_classroom_history
            SET status = 'graduated', ended_at = $2::date, updated_at = now()
            WHERE academic_year_id = $1 AND student_id = ANY($3::bigint[])
          `,
          [sourceYearId, sourceYear!.end_date, studentIds]
        )

        await client.query(
          `
            UPDATE students
            SET status = 'lulus', classroom_id = NULL, updated_at = now()
            WHERE id = ANY($1::bigint[])
          `,
          [studentIds]
        )
      }

      await writeActivityLog({
        pool: client as unknown as typeof pool,
        request,
        action: "update",
        entity: "promotions",
        description: `Meluluskan ${studentIds.length} siswa kelas XII`,
        metadata: { action, sourceYearId, count: studentIds.length },
      })

      await client.query("COMMIT")
      return NextResponse.json({ success: true, count: studentIds.length })
    }

    if (action === "map-xi-xii") {
      const mappings = (body.mappings || [])
        .map((item) => ({
          fromClassroomId: Number(item.fromClassroomId),
          toClassroomId: Number(item.toClassroomId),
        }))
        .filter(
          (item) =>
            item.fromClassroomId &&
            !Number.isNaN(item.fromClassroomId) &&
            item.toClassroomId &&
            !Number.isNaN(item.toClassroomId)
        )

      if (!mappings.length) {
        await client.query("ROLLBACK")
        return NextResponse.json(
          { error: "Mapping kelas XI ke XII belum diisi" },
          { status: 400 }
        )
      }

      let count = 0
      for (const mapping of mappings) {
        const students = await client.query(
          `
            SELECT id
            FROM students
            WHERE deleted_at IS NULL AND status = 'aktif' AND classroom_id = $1
          `,
          [mapping.fromClassroomId]
        )
        const studentIds = students.rows.map((row) => Number(row.id))
        count += studentIds.length

        if (!studentIds.length) continue

        await client.query(
          `
            INSERT INTO student_classroom_history (student_id, classroom_id, academic_year_id, status, started_at)
            SELECT id, classroom_id, $1, 'active', $2::date
            FROM students
            WHERE deleted_at IS NULL AND status = 'aktif' AND classroom_id = $3
            ON CONFLICT (student_id, academic_year_id) DO NOTHING
          `,
          [sourceYearId, sourceYear!.start_date, mapping.fromClassroomId]
        )

        await client.query(
          `
            UPDATE student_classroom_history
            SET status = 'promoted', ended_at = $2::date, updated_at = now()
            WHERE academic_year_id = $1 AND student_id = ANY($3::bigint[])
          `,
          [sourceYearId, sourceYear!.end_date, studentIds]
        )

        await client.query(
          `
            INSERT INTO student_classroom_history (
              student_id, classroom_id, academic_year_id, status, started_at
            )
            SELECT unnest($1::bigint[]), $2, $3, 'active', $4::date
            ON CONFLICT (student_id, academic_year_id)
            DO UPDATE SET classroom_id = EXCLUDED.classroom_id, status = 'active', started_at = EXCLUDED.started_at, ended_at = NULL, updated_at = now()
          `,
          [
            studentIds,
            mapping.toClassroomId,
            targetYearId,
            targetYear?.start_date,
          ]
        )

        await client.query(
          `UPDATE students SET classroom_id = $1, updated_at = now() WHERE id = ANY($2::bigint[])`,
          [mapping.toClassroomId, studentIds]
        )
      }

      await writeActivityLog({
        pool: client as unknown as typeof pool,
        request,
        action: "update",
        entity: "promotions",
        description: `Memproses mapping XI ke XII untuk ${count} siswa`,
        metadata: { action, sourceYearId, targetYearId, mappings, count },
      })

      await client.query("COMMIT")
      return NextResponse.json({ success: true, count })
    }

    if (action === "reassign") {
      const nis = String(body.nis || "").trim()
      const newClassroomId = Number(body.newClassroomId)

      if (!nis) {
        await client.query("ROLLBACK")
        return NextResponse.json(
          { error: "NIS siswa wajib diisi" },
          { status: 400 }
        )
      }
      if (!newClassroomId || Number.isNaN(newClassroomId)) {
        await client.query("ROLLBACK")
        return NextResponse.json(
          { error: "Kelas tujuan wajib dipilih" },
          { status: 400 }
        )
      }
      if (!targetYear || !targetYearId) {
        await client.query("ROLLBACK")
        return NextResponse.json(
          { error: "Tahun ajaran tujuan wajib dipilih" },
          { status: 400 }
        )
      }

      const student = await client.query(
        `SELECT s.id, s.name, c.name AS classroom_name
         FROM students s
         LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
         WHERE s.deleted_at IS NULL AND s.status = 'aktif' AND s.nis = $1
         LIMIT 1`,
        [nis]
      )
      if (!student.rows[0]) {
        await client.query("ROLLBACK")
        return NextResponse.json(
          { error: `Siswa dengan NIS ${nis} tidak ditemukan` },
          { status: 404 }
        )
      }

      const studentId = Number(student.rows[0].id)
      const fromName = student.rows[0].classroom_name ?? "(tanpa kelas)"

      const classroom = await client.query(
        `SELECT id, name FROM classrooms WHERE id = $1 AND deleted_at IS NULL`,
        [newClassroomId]
      )
      if (!classroom.rows[0]) {
        await client.query("ROLLBACK")
        return NextResponse.json(
          { error: "Kelas tujuan tidak ditemukan" },
          { status: 404 }
        )
      }

      const history = await client.query(
        `UPDATE student_classroom_history
         SET classroom_id = $1, updated_at = now()
         WHERE student_id = $2 AND academic_year_id = $3
         RETURNING id`,
        [newClassroomId, studentId, targetYearId]
      )

      await client.query(
        `UPDATE students SET classroom_id = $1, updated_at = now() WHERE id = $2`,
        [newClassroomId, studentId]
      )

      await writeActivityLog({
        pool: client as unknown as typeof pool,
        request,
        action: "update",
        entity: "promotions",
        description: `Koreksi kelas ${student.rows[0].name}: ${fromName} → ${classroom.rows[0].name} (${targetYear.name})`,
        metadata: { action, nis, targetYearId, newClassroomId, studentId },
      })

      await client.query("COMMIT")
      return NextResponse.json({
        success: true,
        count: history.rowCount ?? 0,
        studentName: student.rows[0].name,
        newClassroom: classroom.rows[0].name,
      })
    }

    if (action === "reassign-batch") {
      const batchImports = (body.imports || [])
        .map((item) => ({
          nis: String(item.nis || "").trim(),
          classroomId: Number(item.classroomId),
        }))
        .filter(
          (item) =>
            item.nis && item.classroomId && !Number.isNaN(item.classroomId)
        )

      if (!batchImports.length) {
        await client.query("ROLLBACK")
        return NextResponse.json(
          { error: "Data koreksi batch belum diisi" },
          { status: 400 }
        )
      }

      const results: Array<{
        nis: string
        success: boolean
        studentName?: string
        classroomName?: string
        error?: string
      }> = []

      for (const item of batchImports) {
        const student = await client.query(
          `SELECT s.id, s.name, c.name AS classroom_name
           FROM students s
           LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
           WHERE s.deleted_at IS NULL AND s.status = 'aktif' AND s.nis = $1
           LIMIT 1`,
          [item.nis]
        )
        if (!student.rows[0]) {
          results.push({
            nis: item.nis,
            success: false,
            error: "NIS tidak ditemukan",
          })
          continue
        }

        const classroom = await client.query(
          `SELECT id, name FROM classrooms WHERE id = $1 AND deleted_at IS NULL`,
          [item.classroomId]
        )
        if (!classroom.rows[0]) {
          results.push({
            nis: item.nis,
            success: false,
            error: "Kelas tidak ditemukan",
          })
          continue
        }

        const studentId = Number(student.rows[0].id)
        const fromName = student.rows[0].classroom_name ?? "(tanpa kelas)"

        await client.query(
          `UPDATE student_classroom_history
           SET classroom_id = $1, updated_at = now()
           WHERE student_id = $2 AND academic_year_id = $3`,
          [item.classroomId, studentId, targetYearId]
        )

        await client.query(
          `UPDATE students SET classroom_id = $1, updated_at = now() WHERE id = $2`,
          [item.classroomId, studentId]
        )

        results.push({
          nis: item.nis,
          success: true,
          studentName: student.rows[0].name,
          classroomName: classroom.rows[0].name,
        })
      }

      const successCount = results.filter((r) => r.success).length

      await writeActivityLog({
        pool: client as unknown as typeof pool,
        request,
        action: "update",
        entity: "promotions",
        description: `Koreksi batch ${successCount}/${results.length} siswa`,
        metadata: { action, targetYearId, results },
      })

      await client.query("COMMIT")
      return NextResponse.json({ success: true, results })
    }

    const imports = (body.imports || [])
      .map((item) => ({
        nis: String(item.nis || "").trim(),
        classroomId: Number(item.classroomId),
      }))
      .filter(
        (item) =>
          item.nis && item.classroomId && !Number.isNaN(item.classroomId)
      )

    if (!imports.length) {
      await client.query("ROLLBACK")
      return NextResponse.json(
        { error: "Data import X ke XI belum diisi" },
        { status: 400 }
      )
    }

    let count = 0
    for (const item of imports) {
      const student = await client.query(
        `SELECT id FROM students WHERE deleted_at IS NULL AND status = 'aktif' AND nis = $1 LIMIT 1`,
        [item.nis]
      )
      const sid = student.rows[0]?.id
      if (!sid) continue
      count += 1
      const studentId = Number(sid)

      await client.query(
        `
          INSERT INTO student_classroom_history (student_id, classroom_id, academic_year_id, status, started_at)
          SELECT id, classroom_id, $1, 'active', $2::date
          FROM students
          WHERE deleted_at IS NULL AND status = 'aktif' AND id = $3
          ON CONFLICT (student_id, academic_year_id) DO NOTHING
        `,
        [sourceYearId, sourceYear!.start_date, studentId]
      )

      await client.query(
        `
          UPDATE student_classroom_history
          SET status = 'promoted', ended_at = $2::date, updated_at = now()
          WHERE academic_year_id = $1 AND student_id = $3
        `,
        [sourceYearId, sourceYear!.end_date, studentId]
      )

      await client.query(
        `
          INSERT INTO student_classroom_history (
            student_id, classroom_id, academic_year_id, status, started_at
          )
          VALUES ($1, $2, $3, 'active', $4::date)
          ON CONFLICT (student_id, academic_year_id)
          DO UPDATE SET classroom_id = EXCLUDED.classroom_id, status = 'active', started_at = EXCLUDED.started_at, ended_at = NULL, updated_at = now()
        `,
        [studentId, item.classroomId, targetYearId, targetYear?.start_date]
      )

      await client.query(
        `UPDATE students SET classroom_id = $1, updated_at = now() WHERE id = $2`,
        [item.classroomId, studentId]
      )
    }

    await writeActivityLog({
      pool: client as unknown as typeof pool,
      request,
      action: "update",
      entity: "promotions",
      description: `Mengimport kenaikan X ke XI untuk ${count} siswa`,
      metadata: { action, sourceYearId, targetYearId, count },
    })

    await client.query("COMMIT")
    return NextResponse.json({ success: true, count })
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error processing promotion:", error)
    return NextResponse.json(
      { error: "Gagal memproses kenaikan kelas" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}
