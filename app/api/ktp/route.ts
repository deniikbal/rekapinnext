import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { writeActivityLog } from "@/lib/server/activity-log"

export const runtime = "nodejs"

// ============================================================
//  API publik untuk pengisian No. HP & Alamat siswa (via /ktp)
//
//  GET  /api/ktp?nis=<NIS>
//       -> data siswa sesuai kartu pelajar (tanpa data sensitif)
//          + status apakah No. HP / Alamat sudah pernah diisi
//
//  PATCH /api/ktp   { nis, phone, address }
//       -> simpan No. HP & Alamat
//
//  Catatan: endpoint ini tanpa login (link publik untuk siswa),
//  jadi data yang dikembalikan sengaja dibatasi hanya yang
//  tampil di kartu pelajar + kolom yang boleh diisi siswa.
// ============================================================

type KartuRow = {
  id: number
  name: string
  nis: string | null
  nisn: string | null
  pob: string | null
  dob: string | null
  gender: string | null
  agama: string | null
  phone: string | null
  address: string | null
  photo: string | null
  classroom_name: string | null
}

function normalizeNis(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

function normalizePhone(value: unknown) {
  const raw = typeof value === "string" ? value.trim() : ""
  if (!raw) return { value: "", error: null as string | null }
  const digits = raw.replace(/[^\d]/g, "")
  if (digits.length < 8 || digits.length > 15) {
    return {
      value: "",
      error: "Nomor HP harus 8-15 digit angka.",
    }
  }
  return { value: digits, error: null as string | null }
}

const SELECT_FIELDS = `
  s.id, s.name, s.nis, s.nisn, s.pob,
  to_char(s.dob, 'YYYY-MM-DD') AS dob,
  s.gender, s.agama,
  s.phone, s.address, s.photo, c.name AS classroom_name
`

async function findStudentByNis(nis: string) {
  const { rows } = await pool.query<KartuRow>(
    `SELECT ${SELECT_FIELDS}
     FROM students s
     LEFT JOIN classrooms c ON c.id = s.classroom_id
     WHERE s.deleted_at IS NULL
       AND (s.status = 'aktif' OR s.status IS NULL)
       AND btrim(coalesce(s.nis, '')) = $1
     LIMIT 1`,
    [nis]
  )
  return rows[0] ?? null
}

function toPublicPayload(row: KartuRow) {
  return {
    id: row.id,
    name: row.name,
    nis: row.nis,
    nisn: row.nisn,
    pob: row.pob,
    dob: row.dob ?? null,
    gender: row.gender,
    agama: row.agama,
    classroom_name: row.classroom_name,
    photo: row.photo ? `/api/students/photo?id=${row.id}` : null,
    phone: row.phone ?? "",
    address: row.address ?? "",
    // penanda untuk UI: sudah pernah diisi atau belum
    has_phone: Boolean(row.phone && row.phone.trim()),
    has_address: Boolean(row.address && row.address.trim()),
  }
}

export async function GET(request: NextRequest) {
  try {
    const nis = normalizeNis(request.nextUrl.searchParams.get("nis"))

    if (!nis) {
      return NextResponse.json(
        { error: "NIS wajib diisi." },
        { status: 400 }
      )
    }

    const row = await findStudentByNis(nis)

    if (!row) {
      return NextResponse.json(
        { error: "NIS tidak ditemukan. Cek kembali NIS kamu." },
        { status: 404 }
      )
    }

    return NextResponse.json(toPublicPayload(row))
  } catch (error) {
    console.error("Error GET /api/ktp:", error)
    return NextResponse.json(
      { error: "Terjadi kesalahan. Coba lagi." },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const nis = normalizeNis(body.nis)

    if (!nis) {
      return NextResponse.json(
        { error: "NIS wajib diisi." },
        { status: 400 }
      )
    }

    const phone = normalizePhone(body.phone)
    if (phone.error) {
      return NextResponse.json({ error: phone.error }, { status: 400 })
    }

    const address =
      typeof body.address === "string" ? body.address.trim() : ""

    if (address.length > 300) {
      return NextResponse.json(
        { error: "Alamat terlalu panjang (maksimal 300 karakter)." },
        { status: 400 }
      )
    }

    const existing = await findStudentByNis(nis)
    if (!existing) {
      return NextResponse.json(
        { error: "NIS tidak ditemukan." },
        { status: 404 }
      )
    }

    const { rows } = await pool.query<KartuRow>(
      `UPDATE students
       SET phone = $1, address = $2, updated_at = now()
       WHERE id = $3 AND deleted_at IS NULL
       RETURNING id, name, nis, nisn, pob,
                 to_char(dob, 'YYYY-MM-DD') AS dob,
                 gender, agama,
                 phone, address, photo, NULL::text AS classroom_name`,
      [phone.value || null, address || null, existing.id]
    )

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "students",
      entityId: existing.id,
      description: `Siswa ${existing.name} mengisi No. HP & Alamat lewat link /ktp`,
      before: {
        phone: existing.phone,
        address: existing.address,
      },
      after: {
        phone: rows[0]?.phone ?? null,
        address: rows[0]?.address ?? null,
      },
    })

    return NextResponse.json({
      ...toPublicPayload({ ...existing, ...rows[0] }),
      classroom_name: existing.classroom_name,
      message: "Data berhasil disimpan.",
    })
  } catch (error) {
    console.error("Error PATCH /api/ktp:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan data. Coba lagi." },
      { status: 500 }
    )
  }
}
