import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { sendWhatsAppMessage } from "@/lib/server/whatsapp"

export const runtime = "nodejs"
export const maxDuration = 300

// ============================================================
//  Kirim rekap "belum lengkap No. HP & Alamat" ke sekretaris kelas X
//
//  GET  /api/pendataan-hp/kirim-wa           -> daftar sekretaris (pratinjau)
//  POST /api/pendataan-hp/kirim-wa           -> kirim WA
//       body: { sekretaris_id?: number[]  -> hanya sekretaris tertentu
//               hanya_kelas?: string      -> batasi 1 kelas (mis. "X 1") }
//
//  Rekap berisi: per kelas, jumlah belum lengkap + daftar nama siswa.
// ============================================================

type Sekretaris = {
  id: number | string
  name: string
  phone: string | null
  classroom_name: string | null
}

type BelumLengkap = {
  classroom_name: string | null
  name: string
  has_phone: boolean
  has_address: boolean
}

function normalizePhone(value: string | null) {
  if (!value) return null
  const digits = value.replace(/[^\d]/g, "")
  if (digits.length < 8) return null
  return digits
}

async function fetchSekretaris(kelas?: string | null): Promise<Sekretaris[]> {
  const values: unknown[] = []
  let where = `s.deleted_at IS NULL
       AND (s.status = 'aktif' OR s.status IS NULL)
       AND s.is_chief = true
       AND c.name LIKE 'X %'`

  if (kelas) {
    values.push(kelas)
    where += ` AND c.name = $${values.length}`
  }

  const { rows } = await pool.query<Sekretaris>(
    `SELECT s.id, s.name, s.phone, c.name AS classroom_name
     FROM students s
     LEFT JOIN classrooms c ON c.id = s.classroom_id
     WHERE ${where}
     ORDER BY NULLIF(regexp_replace(c.name, '[^0-9]', '', 'g'), '')::int ASC NULLS LAST,
              c.name ASC, s.name ASC`,
    values
  )
  return rows
}

async function fetchBelumLengkap(
  kelas?: string | null
): Promise<BelumLengkap[]> {
  const values: unknown[] = []
  let where = `s.deleted_at IS NULL
       AND (s.status = 'aktif' OR s.status IS NULL)
       AND c.name LIKE 'X %'
       AND (
         s.phone IS NULL OR btrim(s.phone) = ''
         OR s.address IS NULL OR btrim(s.address) = ''
       )`

  if (kelas) {
    values.push(kelas)
    where += ` AND c.name = $${values.length}`
  }

  const { rows } = await pool.query<BelumLengkap>(
    `SELECT c.name AS classroom_name, s.name,
            (s.phone IS NOT NULL AND btrim(s.phone) <> '') AS has_phone,
            (s.address IS NOT NULL AND btrim(s.address) <> '') AS has_address
     FROM students s
     LEFT JOIN classrooms c ON c.id = s.classroom_id
     WHERE ${where}
     ORDER BY NULLIF(regexp_replace(c.name, '[^0-9]', '', 'g'), '')::int ASC NULLS LAST,
              c.name ASC, s.name ASC`,
    values
  )
  return rows
}

function groupByClass(rows: BelumLengkap[]) {
  const map = new Map<string, BelumLengkap[]>()
  for (const row of rows) {
    const key = row.classroom_name ?? "-"
    const list = map.get(key) ?? []
    list.push(row)
    map.set(key, list)
  }
  return map
}

function buildMessage(
  recipientName: string,
  classroomName: string | null,
  rows: BelumLengkap[]
) {
  const target = rows.filter(
    (r) => !classroomName || r.classroom_name === classroomName
  )

  if (!target.length) {
    return [
      `*Rekap Pendataan No. HP & Alamat*`,
      `Halo ${recipientName},`,
      ``,
      `Semua siswa ${classroomName ? `kelas ${classroomName} ` : ""}sudah melengkapi No. HP dan alamat. Terima kasih! 🙏`,
    ].join("\n")
  }

  const byClass = groupByClass(target)
  const lines: string[] = [
    `*Rekap Pendataan No. HP & Alamat*`,
    `SMA Negeri 1 Bantarujeg — Kelas X`,
    ``,
    `Halo ${recipientName},`,
    ``,
    `Mohon bantu mengingatkan siswa berikut yang belum melengkapi *No. HP dan Alamat*. Data diisi sendiri oleh siswa melalui link:`,
    `rekapin.sman1bantarujeg.sch.id/ktp`,
    ``,
  ]

  for (const [cls, list] of byClass) {
    lines.push(`*${cls}* — ${list.length} siswa belum lengkap`)
    let no = 1
    for (const s of list) {
      const kurang: string[] = []
      if (!s.has_phone) kurang.push("No. HP")
      if (!s.has_address) kurang.push("Alamat")
      lines.push(`${no}. ${s.name} — belum: ${kurang.join(" & ")}`)
      no += 1
    }
    lines.push(``)
  }

  lines.push(`Total: ${target.length} siswa belum lengkap.`)
  lines.push(``)
  lines.push(`Terima kasih 🙏`)

  return lines.join("\n")
}

export async function GET(request: NextRequest) {
  try {
    const kelas = request.nextUrl.searchParams.get("kelas")
    const [sekretaris, belum] = await Promise.all([
      fetchSekretaris(kelas),
      fetchBelumLengkap(kelas),
    ])

    return NextResponse.json({
      sekretaris: sekretaris.map((s) => ({
        ...s,
        id: Number(s.id),
        phone: s.phone ? `***${(s.phone || "").slice(-4)}` : null,
        wa_ok: Boolean(normalizePhone(s.phone)),
      })),
      total_belum_lengkap: belum.length,
      per_kelas: Array.from(groupByClass(belum).entries()).map(
        ([cls, list]) => ({ kelas: cls, jumlah: list.length })
      ),
    })
  } catch (error) {
    console.error("Error GET /api/pendataan-hp/kirim-wa:", error)
    return NextResponse.json(
      { error: "Gagal memuat data sekretaris." },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const ids: number[] = Array.isArray(body.sekretaris_id)
      ? body.sekretaris_id.map((v: unknown) => Number(v)).filter(Boolean)
      : []
    const kelas: string | null =
      typeof body.hanya_kelas === "string" && body.hanya_kelas.trim()
        ? body.hanya_kelas.trim()
        : null

    const [allSekretaris, belum] = await Promise.all([
      fetchSekretaris(kelas),
      fetchBelumLengkap(kelas),
    ])

    if (!allSekretaris.length) {
      return NextResponse.json(
        { error: "Tidak ada sekretaris kelas X yang terdaftar." },
        { status: 404 }
      )
    }

    // Kalau sekretaris tertentu dipilih, kirim HANYA rekap kelasnya sendiri.
    // Catatan: id dari DB bisa berupa string, jadi dibandingkan sebagai string.
    const idSet = new Set(ids.map((v) => String(v)))
    const targets = ids.length
      ? allSekretaris.filter((s) => idSet.has(String(s.id)))
      : allSekretaris

    if (!targets.length) {
      return NextResponse.json(
        { error: "Sekretaris yang dipilih tidak ditemukan." },
        { status: 404 }
      )
    }

    const sent: { name: string; kelas: string | null; wa: string }[] = []
    const failed: { name: string; error: string }[] = []
    const skipped: { name: string; reason: string }[] = []

    for (const sec of targets) {
      const phone = normalizePhone(sec.phone)
      if (!phone) {
        skipped.push({
          name: sec.name,
          reason: "Nomor HP sekretaris belum ada",
        })
        continue
      }

      // 1 sekretaris = rekap kelasnya; kalau sekretaris dipilih spesifik,
      // batasi ke kelasnya supaya tidak menerima data kelas lain.
      const kelasUntukPesan = ids.length ? sec.classroom_name : kelas
      const message = buildMessage(sec.name, kelasUntukPesan, belum)

      try {
        await sendWhatsAppMessage(message, phone)
        sent.push({
          name: sec.name,
          kelas: sec.classroom_name,
          wa: `***${phone.slice(-4)}`,
        })
      } catch (e) {
        failed.push({
          name: sec.name,
          error: e instanceof Error ? e.message : "gagal kirim",
        })
      }
    }

    return NextResponse.json({
      sent,
      failed,
      skipped,
      total_siswa_belum_lengkap: belum.length,
    })
  } catch (error) {
    console.error("Error POST /api/pendataan-hp/kirim-wa:", error)
    return NextResponse.json(
      { error: "Gagal mengirim WhatsApp." },
      { status: 500 }
    )
  }
}
