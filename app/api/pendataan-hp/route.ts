import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"

export const runtime = "nodejs"

// GET /api/pendataan-hp?kelas=X
//   Ringkasan + daftar siswa yang sudah/belum mengisi No. HP dan Alamat.
//   Default: kelas X saja.
//   status: all | belum | sudah | belum-hp | belum-alamat
export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams
    // default kelas X (nama kelas: "X 1" ... "X 12")
    const kelas = (params.get("kelas") || "X").trim()
    const status = (params.get("status") || "all").trim()
    const q = (params.get("q") || "").trim()

    const values: unknown[] = []
    const where: string[] = [
      "s.deleted_at IS NULL",
      "(s.status = 'aktif' OR s.status IS NULL)",
    ]

    // Filter kelas: "X" -> prefix "X " (menghindari menangkap "XI"/"XII")
    if (kelas && kelas.toUpperCase() !== "ALL") {
      if (kelas.toUpperCase() === "X") {
        where.push(`c.name LIKE 'X %'`)
      } else {
        values.push(kelas)
        where.push(`c.name = $${values.length}`)
      }
    }

    if (q) {
      values.push(`%${q}%`)
      where.push(
        `(s.name ILIKE $${values.length} OR coalesce(s.nis,'') ILIKE $${values.length})`
      )
    }

    const whereSql = where.join(" AND ")

    const rowsQuery = `
      SELECT s.id, s.name, s.nis, c.name AS classroom_name,
             NULLIF(btrim(coalesce(s.phone, '')), '') AS phone,
             NULLIF(btrim(coalesce(s.address, '')), '') AS address,
             s.data_verified_at IS NOT NULL AS verified,
             to_char(s.data_verified_at, 'YYYY-MM-DD HH24:MI') AS verified_at,
             s.data_verified_by AS verified_by
      FROM students s
      LEFT JOIN classrooms c ON c.id = s.classroom_id
      WHERE ${whereSql}
      ORDER BY
        NULLIF(regexp_replace(c.name, '[^0-9]', '', 'g'), '')::int ASC NULLS LAST,
        c.name ASC NULLS LAST,
        s.name ASC
    `

    const { rows } = await pool.query<{
      id: number
      name: string
      nis: string | null
      classroom_name: string | null
      phone: string | null
      address: string | null
      verified: boolean
      verified_at: string | null
      verified_by: string | null
    }>(rowsQuery, values)

    const withFlags = rows.map((row) => ({
      ...row,
      has_phone: Boolean(row.phone),
      has_address: Boolean(row.address),
      lengkap: Boolean(row.phone) && Boolean(row.address),
    }))

    // Ringkasan dihitung dari seluruh kelas (sebelum filter pencarian/status),
    // supaya angka di kartu tidak berubah saat mencari.
    const { rows: summaryRows } = await pool.query<{
      classroom_name: string | null
      total: string
      ada_hp: string
      ada_alamat: string
      lengkap: string
      verified: string
    }>(
      `SELECT c.name AS classroom_name,
              count(*) AS total,
              count(*) FILTER (WHERE s.phone IS NOT NULL AND btrim(s.phone) <> '') AS ada_hp,
              count(*) FILTER (WHERE s.address IS NOT NULL AND btrim(s.address) <> '') AS ada_alamat,
              count(*) FILTER (WHERE (s.phone IS NOT NULL AND btrim(s.phone) <> '')
                                AND (s.address IS NOT NULL AND btrim(s.address) <> '')) AS lengkap,
              count(*) FILTER (WHERE s.data_verified_at IS NOT NULL) AS verified
       FROM students s
       LEFT JOIN classrooms c ON c.id = s.classroom_id
       WHERE s.deleted_at IS NULL
         AND (s.status = 'aktif' OR s.status IS NULL)
         AND c.name LIKE 'X %'
       GROUP BY c.name
       ORDER BY
         NULLIF(regexp_replace(c.name, '[^0-9]', '', 'g'), '')::int ASC NULLS LAST,
         c.name ASC`,
      []
    )

    const summary = summaryRows.map((r) => ({
      classroom_name: r.classroom_name ?? "-",
      total: Number(r.total),
      ada_hp: Number(r.ada_hp),
      ada_alamat: Number(r.ada_alamat),
      lengkap: Number(r.lengkap),
      verified: Number(r.verified),
    }))

    const totals = summary.reduce(
      (acc, item) => ({
        total: acc.total + item.total,
        ada_hp: acc.ada_hp + item.ada_hp,
        ada_alamat: acc.ada_alamat + item.ada_alamat,
        lengkap: acc.lengkap + item.lengkap,
        verified: acc.verified + item.verified,
      }),
      { total: 0, ada_hp: 0, ada_alamat: 0, lengkap: 0, verified: 0 }
    )

    const filtered = withFlags.filter((row) => {
      if (status === "sudah") return row.lengkap
      if (status === "belum") return !row.lengkap
      if (status === "belum-hp") return !row.has_phone
      if (status === "belum-alamat") return !row.has_address
      if (status === "sudah-diperiksa") return row.verified
      if (status === "belum-diperiksa") return !row.verified
      return true
    })

    return NextResponse.json({
      kelas,
      status,
      summary,
      totals: {
        ...totals,
        belum_lengkap: totals.total - totals.lengkap,
        belum_diperiksa: totals.total - totals.verified,
        persen_diperiksa:
          totals.total > 0
            ? Math.round((totals.verified / totals.total) * 1000) / 10
            : 0,
        persen_lengkap:
          totals.total > 0
            ? Math.round((totals.lengkap / totals.total) * 1000) / 10
            : 0,
      },
      list: filtered,
      counts: {
        all: withFlags.length,
        lengkap: withFlags.filter((r) => r.lengkap).length,
        belum: withFlags.filter((r) => !r.lengkap).length,
        belum_hp: withFlags.filter((r) => !r.has_phone).length,
        belum_alamat: withFlags.filter((r) => !r.has_address).length,
        verified: withFlags.filter((r) => r.verified).length,
        unverified: withFlags.filter((r) => !r.verified).length,
      },
    })
  } catch (error) {
    console.error("Error GET /api/pendataan-hp:", error)
    return NextResponse.json(
      { error: "Gagal memuat data pendataan." },
      { status: 500 }
    )
  }
}
