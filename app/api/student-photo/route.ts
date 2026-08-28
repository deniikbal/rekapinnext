import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { uploadToDrive, deleteFromDrive } from "@/lib/server/google-drive"

const MAX_SIZE = 5 * 1024 * 1024 // 5 MB
const ALLOWED = ["image/jpeg", "image/png", "image/webp"]

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData()
    const studentId = Number(form.get("student_id"))
    const photo = form.get("photo")

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }
    if (!(photo instanceof File) || photo.size === 0) {
      return NextResponse.json({ error: "Foto wajib dipilih" }, { status: 400 })
    }
    if (!ALLOWED.includes(photo.type)) {
      return NextResponse.json(
        { error: "Format harus JPG, PNG, atau WebP" },
        { status: 400 }
      )
    }
    if (photo.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "Ukuran foto maksimal 5 MB" },
        { status: 400 }
      )
    }

    const before = await pool.query(
      `SELECT id, name, photo FROM students
       WHERE id = $1 AND deleted_at IS NULL AND (status = 'aktif' OR status IS NULL)`,
      [studentId]
    )
    if (!before.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }
    const oldPhoto: string | null = before.rows[0].photo

    const buffer = Buffer.from(await photo.arrayBuffer())
    const drive = await uploadToDrive(
      buffer,
      `profil_${studentId}_${Date.now()}.jpg`,
      photo.type
    )
    const thumbUrl = `https://drive.google.com/thumbnail?id=${drive.fileId}&sz=w400`

    await pool.query(
      `UPDATE students SET photo = $1, updated_at = now() WHERE id = $2`,
      [thumbUrl, studentId]
    )

    // Hapus file lama dari Drive bila masih milik kita (URL thumbnail lama)
    if (oldPhoto) {
      const m = oldPhoto.match(/[?&]id=([\w-]+)/)
      if (m) {
        try {
          await deleteFromDrive(m[1])
        } catch {
          // Gagal hapus lama tidak boleh gagalkan update baru
        }
      }
    }

    return NextResponse.json({ ok: true, photo: thumbUrl })
  } catch (e) {
    console.error("student-photo error:", e)
    return NextResponse.json(
      { error: "Gagal mengunggah foto profil" },
      { status: 500 }
    )
  }
}
