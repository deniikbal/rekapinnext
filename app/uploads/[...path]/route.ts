import { NextRequest, NextResponse } from "next/server"
import { readFile } from "fs/promises"
import path from "path"

/*
 * Fallback dinamis untuk file upload yang dibuat SETELAH server boot.
 * `next start` hanya mengenali isi public/ saat proses start — file baru
 * (mis. foto absensi yang baru diunggah siswa) akan 404 sampai restart.
 * Route ini membaca file langsung dari disk per-request, jadi foto baru
 * langsung bisa ditampilkan tanpa restart. File lama tetap dilayani statis.
 */

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params
  if (!segments?.length || segments.some((s) => s.includes(".."))) {
    return new NextResponse("Not found", { status: 404 })
  }

  const rel = segments.join("/")
  const filePath = path.join(process.cwd(), "public", "uploads", rel)

  try {
    const buf = await readFile(filePath)
    const ext = (rel.split(".").pop() || "").toLowerCase()
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": MIME[ext] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    })
  } catch {
    return new NextResponse("Not found", { status: 404 })
  }
}
