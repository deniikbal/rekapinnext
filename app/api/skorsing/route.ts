import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

let ensureSkorsingTablePromise: Promise<void> | null = null

function ensureSkorsingTable() {
  ensureSkorsingTablePromise ??= pool
    .query(
      `CREATE TABLE IF NOT EXISTS skorsing (
        id BIGSERIAL PRIMARY KEY,
        siswa_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        tanggal_mulai DATE NOT NULL,
        tanggal_selesai DATE NOT NULL,
        jumlah_poin INTEGER NOT NULL DEFAULT 0,
        alasan TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('Asia/Jakarta', now()),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('Asia/Jakarta', now()),
        deleted_at TIMESTAMPTZ
      );
      CREATE INDEX IF NOT EXISTS idx_skorsing_siswa_id ON skorsing(siswa_id);
      CREATE INDEX IF NOT EXISTS idx_skorsing_tanggal_mulai ON skorsing(tanggal_mulai);
      CREATE INDEX IF NOT EXISTS idx_skorsing_deleted_at ON skorsing(deleted_at);`
    )
    .then(() => undefined)
    .catch((err) => {
      console.warn("ensureSkorsingTable warning:", err?.message || err)
      // Jangan simpan kegagalan: percobaan berikutnya harus mencoba lagi.
      ensureSkorsingTablePromise = null
    })

  return ensureSkorsingTablePromise
}

const skorsingSelect = `
  sk.id,
  sk.siswa_id,
  s.name AS nama_siswa,
  s.nis,
  s.gender,
  c.id AS kelas_id,
  c.name AS kelas,
  sk.tanggal_mulai,
  sk.tanggal_selesai,
  sk.jumlah_poin,
  sk.alasan,
  sk.created_at
`

export async function GET(request: NextRequest) {
  try {
    await ensureSkorsingTable()

    const { searchParams } = new URL(request.url)
    const dateFrom = searchParams.get("date_from")
    const dateTo = searchParams.get("date_to")
    const kelasId = searchParams.get("kelas_id")

    const conditions = ["sk.deleted_at IS NULL", "s.deleted_at IS NULL"]
    const values: Array<string | number> = []

    // Rentang filter menangkap skorsing yang berlangsung di dalam rentang tersebut.
    if (dateFrom) {
      values.push(dateFrom)
      conditions.push(`sk.tanggal_selesai >= $${values.length}::date`)
    }

    if (dateTo) {
      values.push(dateTo)
      conditions.push(`sk.tanggal_mulai <= $${values.length}::date`)
    }

    if (kelasId && kelasId !== "all") {
      values.push(Number(kelasId))
      conditions.push(`s.classroom_id = $${values.length}`)
    }

    const result = await pool.query(
      `
        SELECT ${skorsingSelect}
        FROM skorsing sk
        JOIN students s ON s.id = sk.siswa_id
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        WHERE ${conditions.join(" AND ")}
        ORDER BY sk.tanggal_mulai DESC, sk.id DESC
      `,
      values
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching skorsing:", error)
    return NextResponse.json(
      { error: "Gagal memuat laporan skorsing" },
      { status: 500 }
    )
  }
}

type SkorsingPayload = {
  siswa_id?: number | string
  tanggal_mulai?: string
  tanggal_selesai?: string
  jumlah_poin?: number | string
  alasan?: string
}

function validateSkorsing(body: SkorsingPayload) {
  if (!body.siswa_id) return "Siswa wajib dipilih"
  if (!body.tanggal_mulai) return "Tanggal mulai wajib diisi"
  if (!body.tanggal_selesai) return "Tanggal selesai wajib diisi"
  if (body.tanggal_selesai < body.tanggal_mulai)
    return "Tanggal selesai tidak boleh sebelum tanggal mulai"
  if (!String(body.alasan || "").trim()) return "Alasan skorsing wajib diisi"
  return null
}

export async function POST(request: NextRequest) {
  try {
    await ensureSkorsingTable()

    const body = (await request.json()) as SkorsingPayload
    const error = validateSkorsing(body)
    if (error) {
      return NextResponse.json({ error }, { status: 400 })
    }

    const jumlahPoin = Number(body.jumlah_poin) || 0
    const result = await pool.query(
      `
        INSERT INTO skorsing (siswa_id, tanggal_mulai, tanggal_selesai, jumlah_poin, alasan)
        VALUES ($1, $2::date, $3::date, $4, $5)
        RETURNING id
      `,
      [
        Number(body.siswa_id),
        body.tanggal_mulai,
        body.tanggal_selesai,
        Math.max(0, jumlahPoin),
        String(body.alasan || "").trim(),
      ]
    )

    return NextResponse.json(
      { success: true, id: result.rows[0].id },
      { status: 201 }
    )
  } catch (error) {
    console.error("Error creating skorsing:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan data skorsing" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureSkorsingTable()

    const body = (await request.json()) as SkorsingPayload & { id?: number }
    if (!body.id) {
      return NextResponse.json(
        { error: "ID skorsing tidak valid" },
        { status: 400 }
      )
    }

    const error = validateSkorsing(body)
    if (error) {
      return NextResponse.json({ error }, { status: 400 })
    }

    const jumlahPoin = Number(body.jumlah_poin) || 0
    const result = await pool.query(
      `
        UPDATE skorsing
        SET
          siswa_id = $1,
          tanggal_mulai = $2::date,
          tanggal_selesai = $3::date,
          jumlah_poin = $4,
          alasan = $5,
          updated_at = timezone('Asia/Jakarta', now())
        WHERE id = $6 AND deleted_at IS NULL
        RETURNING id
      `,
      [
        Number(body.siswa_id),
        body.tanggal_mulai,
        body.tanggal_selesai,
        Math.max(0, jumlahPoin),
        String(body.alasan || "").trim(),
        Number(body.id),
      ]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Data skorsing tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error updating skorsing:", error)
    return NextResponse.json(
      { error: "Gagal memperbarui data skorsing" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureSkorsingTable()

    const body = (await request.json()) as { id?: number }
    const id = Number(body.id)

    if (!id) {
      return NextResponse.json(
        { error: "ID skorsing tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE skorsing
        SET deleted_at = timezone('Asia/Jakarta', now()), updated_at = timezone('Asia/Jakarta', now())
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Data skorsing tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting skorsing:", error)
    return NextResponse.json(
      { error: "Gagal menghapus data skorsing" },
      { status: 500 }
    )
  }
}
