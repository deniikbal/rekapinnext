import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

const bkReportSelect = `
  br.id,
  br.siswa_id,
  s.name AS nama_siswa,
  s.nis,
  c.id AS kelas_id,
  c.name AS kelas,
  br.tanggal,
  br.jam,
  br.jumlah_poin,
  br.deskripsi_masalah,
  br.penanganan,
  br.tindak_lanjut,
  br.keterangan,
  br.created_at,
  br.updated_at
`

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const tanggal = searchParams.get("tanggal")
    const kelasId = searchParams.get("kelas_id")

    const conditions = [
      "br.deleted_at IS NULL",
      "s.deleted_at IS NULL",
      "s.status = 'aktif'",
    ]
    const values: Array<string | number> = []

    if (tanggal) {
      values.push(tanggal)
      conditions.push(`br.tanggal = $${values.length}::date`)
    }

    if (kelasId && kelasId !== "all") {
      values.push(Number(kelasId))
      conditions.push(`s.classroom_id = $${values.length}`)
    }

    const result = await pool.query(
      `
        SELECT ${bkReportSelect}
        FROM bk_reports br
        JOIN students s ON s.id = br.siswa_id
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        WHERE ${conditions.join(" AND ")}
        ORDER BY br.tanggal DESC, br.jam DESC, br.created_at DESC
      `,
      values
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching BK reports:", error)
    return NextResponse.json(
      { error: "Gagal memuat laporan BK" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      siswa_id,
      tanggal,
      jam,
      jumlah_poin,
      deskripsi_masalah,
      penanganan,
      tindak_lanjut,
      keterangan,
    } = body

    if (!siswa_id) {
      return NextResponse.json(
        { error: "Siswa wajib dipilih" },
        { status: 400 }
      )
    }

    if (!tanggal) {
      return NextResponse.json(
        { error: "Tanggal wajib diisi" },
        { status: 400 }
      )
    }

    if (!jam) {
      return NextResponse.json({ error: "Jam wajib diisi" }, { status: 400 })
    }

    const result = await pool.query(
      `
        INSERT INTO bk_reports (siswa_id, tanggal, jam, jumlah_poin, deskripsi_masalah, penanganan, tindak_lanjut, keterangan)
        VALUES ($1, $2::date, $3::time, $4, $5, $6, $7, $8)
        RETURNING id
      `,
      [
        Number(siswa_id),
        tanggal,
        jam,
        Number(jumlah_poin) || 0,
        deskripsi_masalah || "",
        penanganan || "",
        tindak_lanjut || "",
        keterangan || "",
      ]
    )

    return NextResponse.json(
      { success: true, id: result.rows[0].id },
      { status: 201 }
    )
  } catch (error) {
    console.error("Error creating BK report:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan laporan BK" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      id,
      siswa_id,
      tanggal,
      jam,
      jumlah_poin,
      deskripsi_masalah,
      penanganan,
      tindak_lanjut,
      keterangan,
    } = body

    if (!id) {
      return NextResponse.json(
        { error: "ID laporan tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE bk_reports
        SET
          siswa_id = $1,
          tanggal = $2::date,
          jam = $3::time,
          jumlah_poin = $4,
          deskripsi_masalah = $5,
          penanganan = $6,
          tindak_lanjut = $7,
          keterangan = $8,
          updated_at = timezone('Asia/Jakarta', now())
        WHERE id = $9 AND deleted_at IS NULL
        RETURNING id
      `,
      [
        Number(siswa_id),
        tanggal,
        jam,
        Number(jumlah_poin) || 0,
        deskripsi_masalah || "",
        penanganan || "",
        tindak_lanjut || "",
        keterangan || "",
        Number(id),
      ]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Data laporan BK tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error updating BK report:", error)
    return NextResponse.json(
      { error: "Gagal memperbarui laporan BK" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json()
    const id = Number(body.id)

    if (!id) {
      return NextResponse.json(
        { error: "ID laporan tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE bk_reports
        SET deleted_at = timezone('Asia/Jakarta', now()), updated_at = timezone('Asia/Jakarta', now())
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Data laporan BK tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting BK report:", error)
    return NextResponse.json(
      { error: "Gagal menghapus laporan BK" },
      { status: 500 }
    )
  }
}
