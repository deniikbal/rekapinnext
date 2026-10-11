import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"

// GET /api/students/photo?id=<student_id>
// Mengambil foto siswa dari penyimpanan eksternal (Google Drive dsb.) LEWAT server,
// lalu mengirimkannya same-origin ke browser. Ini menghindari kegagalan muat foto
// eksternal di HP (redirect/cookie/kuota) yang membuat foto kosong di kartu.
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MAX_BYTES = 8 * 1024 * 1024

// Cache in-memory sederhana supaya tidak bolak-balik ke Google.
const cache = new Map<string, { body: Buffer; type: string; at: number }>()
const TTL_MS = 30 * 60 * 1000

function googleDriveCandidates(url: string) {
  const list = [url]
  // Siapkan beberapa bentuk URL alternatif dari Google Drive.
  const idMatch =
    url.match(/[?&]id=([\w-]{10,})/) || url.match(/\/d\/([\w-]{10,})/)
  const id = idMatch?.[1]
  if (id) {
    list.push(
      `https://drive.google.com/thumbnail?id=${id}&sz=w800`,
      `https://lh3.googleusercontent.com/d/${id}=s800`,
      `https://drive.google.com/uc?export=view&id=${id}`
    )
  }
  return [...new Set(list)]
}

export async function GET(request: NextRequest) {
  const id = Number(request.nextUrl.searchParams.get("id"))
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "id tidak valid" }, { status: 400 })
  }

  try {
    const { rows } = await pool.query<{ photo: string | null }>(
      `SELECT photo FROM students WHERE id = $1`,
      [id]
    )

    const photo = rows[0]?.photo?.trim()
    if (!photo) {
      return NextResponse.json({ error: "Siswa tidak punya foto" }, { status: 404 })
    }

    // Kalau fotonya sudah lokal (di aplikasi), teruskan lewat redirect.
    if (photo.startsWith("/") || photo.startsWith("data:")) {
      return NextResponse.redirect(new URL(photo, request.url))
    }

    const cached = cache.get(photo)
    if (cached && Date.now() - cached.at < TTL_MS) {
      return new NextResponse(new Uint8Array(cached.body), {
        headers: {
          "Content-Type": cached.type,
          "Cache-Control": "public, max-age=86400",
        },
      })
    }

    let lastError: unknown = null
    for (const candidate of googleDriveCandidates(photo)) {
      try {
        const res = await fetch(candidate, {
          redirect: "follow",
          headers: {
            // Beberapa endpoint Drive menolak UA kosong.
            "User-Agent":
              "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36",
            Accept: "image/avif,image/webp,image/jpeg,image/png,*/*",
          },
          signal: AbortSignal.timeout(20000),
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)

        const type = res.headers.get("content-type") || ""
        if (!type.startsWith("image/")) {
          throw new Error(`Bukan gambar (${type})`)
        }

        const body = Buffer.from(await res.arrayBuffer())
        if (body.byteLength === 0 || body.byteLength > MAX_BYTES) {
          throw new Error(`Ukuran tidak wajar (${body.byteLength})`)
        }

        cache.set(photo, { body, type, at: Date.now() })

        return new NextResponse(new Uint8Array(body), {
          headers: {
            "Content-Type": type,
            "Cache-Control": "public, max-age=86400",
          },
        })
      } catch (error) {
        lastError = error
      }
    }

    console.error("Gagal mengambil foto siswa:", photo, lastError)
    return NextResponse.json(
      { error: "Gagal mengambil foto" },
      { status: 502 }
    )
  } catch (error) {
    console.error("Error foto siswa:", error)
    return NextResponse.json({ error: "Terjadi kesalahan" }, { status: 500 })
  }
}
