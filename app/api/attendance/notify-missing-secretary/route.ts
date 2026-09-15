import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { getWhatsAppSettings } from "@/lib/server/whatsapp"
import {
  computeMissingForSecretaries,
  sendMissingToSecretaries,
} from "@/lib/server/secretary-attendance-wa"

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

// GET = PREVIEW murni (tanpa side effect) — untuk modal konfirmasi.
export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const sp = request.nextUrl.searchParams
    const date = String(sp.get("date") || getJakartaDate()).slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Parameter date wajib (YYYY-MM-DD)" }, { status: 400 })
    }

    const { targets, skipped } = await computeMissingForSecretaries(date)
    return NextResponse.json({
      date,
      total_classes: targets.length,
      total_students: targets.reduce((sum, t) => sum + t.missing.length, 0),
      total_recipients: targets.reduce((sum, t) => sum + t.secretaries.length, 0),
      per_class: targets.map((t) => ({
        classroom_id: t.classroom_id,
        classroom: t.classroom,
        missing: t.missing.length,
        secretaries: t.secretaries,
      })),
      skipped,
    })
  } catch (error) {
    console.error("Error previewing secretary WA:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal memuat preview" },
      { status: 500 },
    )
  }
}

// POST = KIRIM. Butuh body.send === true (lapis-1), role admin (lapis-2).
export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const roleRes = await pool.query(`SELECT role FROM "user" WHERE id = $1 LIMIT 1`, [
      session.user.id,
    ])
    if (String(roleRes.rows[0]?.role).toLowerCase() !== "admin") {
      return NextResponse.json({ error: "Forbidden: role admin required" }, { status: 403 })
    }

    const body = await request.json().catch(() => ({}))
    if (body.send !== true) {
      return NextResponse.json(
        { error: "Konfirmasi dibutuhkan: kirim ulang dengan send=true" },
        { status: 400 },
      )
    }
    const date = String(body.date || getJakartaDate()).slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Parameter date wajib (YYYY-MM-DD)" }, { status: 400 })
    }
    const classroomId = body.classroom_id ? Number(body.classroom_id) : null

    let testTarget: string | null = null
    if (body.test_mode) {
      const settings = await getWhatsAppSettings()
      testTarget = settings?.target || null
      if (!testTarget) {
        return NextResponse.json(
          { error: "Nomor target test belum dikonfigurasi (WhatsApp Configuration > Automation)." },
          { status: 400 },
        )
      }
    }

    const { results, skipped } = await sendMissingToSecretaries(date, classroomId, testTarget)
    const sent = results.reduce((sum, r) => sum + r.sent_to.length, 0)
    const failed = results.reduce((sum, r) => sum + r.failed.length, 0)

    return NextResponse.json({
      success: sent > 0,
      date,
      test_mode: Boolean(testTarget),
      classes: results.length,
      sent,
      failed,
      skipped_classes: skipped.length,
      results,
      skipped,
    })
  } catch (error) {
    console.error("Error sending secretary WA:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal mengirim notifikasi sekretaris" },
      { status: 500 },
    )
  }
}
