import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { getCurrentActor, writeActivityLog } from "@/lib/server/activity-log"
import { deleteFromDrive, uploadToDrive } from "@/lib/server/google-drive"

async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS surat_skorsing (
      id BIGSERIAL PRIMARY KEY,
      student_name TEXT NOT NULL,
      student_class TEXT NOT NULL DEFAULT '',
      surat_date TEXT NOT NULL,
      surat_number TEXT NOT NULL,
      drive_file_id TEXT NOT NULL,
      drive_file_name TEXT NOT NULL DEFAULT '',
      created_by_id TEXT NULL,
      created_by_name TEXT NULL,
      created_by_email TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ NULL
    )
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_surat_skorsing_created_at
    ON surat_skorsing (created_at DESC)
  `)
}

function parsePagination(searchParams: URLSearchParams) {
  const requestedLimit = Number(searchParams.get("limit") || 10)
  const requestedPage = Number(searchParams.get("page") || 1)
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(Math.floor(requestedLimit), 1), 100)
    : 10
  const page = Number.isFinite(requestedPage)
    ? Math.max(Math.floor(requestedPage), 1)
    : 1
  return { limit, page, offset: (page - 1) * limit }
}

async function pastikanAkses(request: NextRequest) {
  const actor = await getCurrentActor(pool, request)
  const role = actor.role?.toLowerCase()
  const allowed = role === "admin" || role === "kesiswaan" || role === "guru_bk"
  return { actor, allowed }
}

export async function GET(request: NextRequest) {
  try {
    await ensureTable()

    const { allowed } = await pastikanAkses(request)
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const { limit, page, offset } = parsePagination(searchParams)

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total FROM surat_skorsing WHERE deleted_at IS NULL`
    )

    const result = await pool.query(
      `
        SELECT id, student_name, student_class, surat_date, surat_number,
               drive_file_id, drive_file_name, created_by_name, created_at
        FROM surat_skorsing
        WHERE deleted_at IS NULL
        ORDER BY created_at DESC
        LIMIT $1 OFFSET $2
      `,
      [limit, offset]
    )

    return NextResponse.json({
      data: result.rows,
      total: countResult.rows[0]?.total ?? 0,
      page,
      limit,
    })
  } catch (error) {
    console.error("Error fetching surat skorsing:", error)
    return NextResponse.json(
      { error: "Gagal mengambil data surat skorsing" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureTable()

    const { actor, allowed } = await pastikanAkses(request)
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const formData = await request.formData()
    const pdfFile = formData.get("pdf") as File | null
    const studentName = String(formData.get("studentName") ?? "")
    const studentClass = String(formData.get("studentClass") ?? "")
    const suratDate = String(formData.get("suratDate") ?? "")
    const suratNumber = String(formData.get("suratNumber") ?? "")

    if (!pdfFile || !studentName || !suratDate || !suratNumber) {
      return NextResponse.json({ error: "Data tidak lengkap" }, { status: 400 })
    }

    const pdfBuffer = Buffer.from(await pdfFile.arrayBuffer())
    const fileName = `Surat_Skorsing_${studentName.replace(/\s+/g, "_")}.pdf`

    let driveResult: { fileId: string; webViewLink: string }
    try {
      driveResult = await uploadToDrive(pdfBuffer, fileName)
    } catch (driveErr) {
      console.error("Google Drive upload error:", driveErr)
      return NextResponse.json(
        {
          error:
            driveErr instanceof Error
              ? driveErr.message
              : "Gagal upload ke Google Drive",
        },
        { status: 500 }
      )
    }

    const insertResult = await pool.query(
      `
        INSERT INTO surat_skorsing (
          student_name, student_class, surat_date, surat_number,
          drive_file_id, drive_file_name,
          created_by_id, created_by_name, created_by_email
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id, student_name, student_class, surat_date, surat_number,
                  drive_file_id, drive_file_name, created_at
      `,
      [
        studentName,
        studentClass ?? "",
        suratDate,
        suratNumber,
        driveResult.fileId,
        fileName,
        actor.id,
        actor.name,
        actor.email,
      ]
    )

    await writeActivityLog({
      pool,
      request,
      action: "create",
      entity: "surat_skorsing",
      entityId: insertResult.rows[0].id,
      description: `Membuat surat skorsing untuk ${studentName}`,
      after: insertResult.rows[0],
    })

    return NextResponse.json(
      { ...insertResult.rows[0], webViewLink: driveResult.webViewLink },
      { status: 201 }
    )
  } catch (error) {
    console.error("Error creating surat skorsing:", error)
    return NextResponse.json(
      { error: "Gagal membuat surat skorsing" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureTable()

    const { allowed } = await pastikanAkses(request)
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const id = Number(searchParams.get("id"))

    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ error: "ID surat tidak valid" }, { status: 400 })
    }

    const existing = await pool.query(
      `SELECT id, student_name, drive_file_id
       FROM surat_skorsing
       WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

    if (!existing.rowCount) {
      return NextResponse.json({ error: "Surat tidak ditemukan" }, { status: 404 })
    }

    const record = existing.rows[0]

    if (record.drive_file_id) {
      try {
        await deleteFromDrive(record.drive_file_id)
      } catch (driveErr) {
        console.error("Gagal hapus dari Drive:", driveErr)
      }
    }

    await pool.query(
      `UPDATE surat_skorsing
       SET deleted_at = timezone('Asia/Jakarta', now()), updated_at = timezone('Asia/Jakarta', now())
       WHERE id = $1`,
      [id]
    )

    await writeActivityLog({
      pool,
      request,
      action: "delete",
      entity: "surat_skorsing",
      entityId: id,
      description: `Menghapus surat skorsing untuk ${record.student_name}`,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting surat skorsing:", error)
    return NextResponse.json(
      { error: "Gagal menghapus surat skorsing" },
      { status: 500 }
    )
  }
}
