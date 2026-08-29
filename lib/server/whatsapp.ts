import { pool } from "@/lib/server/db"

export interface WhatsAppSettings {
  id: number | null
  endpoint_url: string | null
  device_id: string | null
  username: string | null
  password: string | null
  is_automation_active: boolean
  target: string | null
  send_time: string | null
  secretary_group: string | null
  created_at?: string | Date | null
  updated_at?: string | Date | null
}

export interface WhatsAppGroup {
  name: string
  jid: string
  members?: number
}

export interface WhatsAppSettingsInput {
  id?: number | null
  endpoint_url?: string | null
  device_id?: string | null
  username?: string | null
  password?: string | null
  is_automation_active?: boolean
  target?: string | null
  send_time?: string | null
  secretary_group?: string | null
}

async function ensureWhatsAppSettingsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS whatsapp_settings (
      id BIGINT PRIMARY KEY,
      api_url VARCHAR(255) NOT NULL,
      device_id VARCHAR(255),
      username VARCHAR(255) NOT NULL,
      password VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT now(),
      updated_at TIMESTAMP DEFAULT now(),
      admin_wa_number VARCHAR(255),
      is_automation_active BOOLEAN DEFAULT false,
      recap_time VARCHAR(255) DEFAULT '08:00'
    )
  `)

  await pool.query(`
    ALTER TABLE whatsapp_settings
    ADD COLUMN IF NOT EXISTS secretary_group VARCHAR(255)
  `)
}

function normalizeText(value: unknown) {
  const text = typeof value === "string" ? value.trim() : ""
  return text || null
}

function normalizeSettings(
  row: WhatsAppSettings | undefined
): WhatsAppSettings | null {
  if (!row) {
    return null
  }

  return {
    ...row,
    send_time: row.send_time ? String(row.send_time).slice(0, 5) : null,
  }
}

function buildGatewayUrl(endpointUrl: string, pathname: string) {
  const url = new URL(endpointUrl)
  url.pathname = pathname
  url.search = ""
  url.hash = ""

  return url.toString()
}

function getSendMessageUrl(endpointUrl: string) {
  const cleanEndpoint = endpointUrl.replace(/\/+$/, "")

  if (cleanEndpoint.endsWith("/send/message")) {
    return cleanEndpoint
  }

  return buildGatewayUrl(cleanEndpoint, "/send/message")
}

function getSendFileUrl(endpointUrl: string) {
  const cleanEndpoint = endpointUrl.replace(/\/+$/, "")

  if (cleanEndpoint.endsWith("/send/file")) {
    return cleanEndpoint
  }

  return buildGatewayUrl(cleanEndpoint, "/send/file")
}

function normalizeWhatsAppDestination(value: string) {
  const trimmed = value.trim()

  if (trimmed.endsWith("@g.us")) return trimmed
  if (trimmed.endsWith("@s.whatsapp.net")) return trimmed

  const phone = trimmed.replace(/[^\d]/g, "")
  let cleanPhone = phone

  if (phone.startsWith("0")) {
    cleanPhone = `62${phone.slice(1)}`
  } else if (phone.startsWith("8")) {
    cleanPhone = `62${phone}`
  } else if (phone.startsWith("68")) {
    cleanPhone = `62${phone.slice(1)}`
  }

  return `${cleanPhone}@s.whatsapp.net`
}

function buildGatewayHeaders(settings: WhatsAppSettings): Record<string, string> {
  // Penting: jangan set Content-Type di sini. Caller akan set:
  // - application/json untuk sendWhatsAppMessage (JSON body)
  // - multipart/form-data (dengan boundary) untuk sendWhatsAppFile (FormData)
  // Browser/Node akan set Content-Type yang benar per body type.
  const headers: Record<string, string> = {}

  if (settings.username && settings.password) {
    headers.Authorization = `Basic ${Buffer.from(
      `${settings.username}:${settings.password}`
    ).toString("base64")}`
  }

  if (settings.device_id) {
    headers["X-Device-Id"] = settings.device_id
    headers["X-Session-Id"] = settings.device_id
  }

  return headers
}

function buildJsonHeaders(settings: WhatsAppSettings): Record<string, string> {
  return { ...buildGatewayHeaders(settings), "Content-Type": "application/json" }
}

export async function getWhatsAppSettings() {
  await ensureWhatsAppSettingsTable()

  const result = await pool.query<WhatsAppSettings>(`
    SELECT
      id::int,
      api_url AS endpoint_url,
      device_id,
      username,
      password,
      COALESCE(is_automation_active, false) AS is_automation_active,
      admin_wa_number AS target,
      recap_time AS send_time,
      secretary_group,
      created_at,
      updated_at
    FROM whatsapp_settings
    ORDER BY id ASC
    LIMIT 1
  `)

  return normalizeSettings(result.rows[0])
}

export async function saveWhatsAppSettings(data: WhatsAppSettingsInput) {
  await ensureWhatsAppSettingsTable()

  const values = [
    normalizeText(data.endpoint_url) || "",
    normalizeText(data.device_id),
    normalizeText(data.username) || "",
    normalizeText(data.password) || "",
    Boolean(data.is_automation_active),
    normalizeText(data.target),
    normalizeText(data.send_time),
    normalizeText(data.secretary_group),
  ]

  const id = data.id ? Number(data.id) : null
  let result

  if (id) {
    result = await pool.query<WhatsAppSettings>(
      `
        UPDATE whatsapp_settings
        SET
          api_url = $1,
          device_id = $2,
          username = $3,
          password = $4,
          is_automation_active = $5,
          admin_wa_number = $6,
          recap_time = $7,
          secretary_group = $8,
          updated_at = now()
        WHERE id = $9
        RETURNING
          id::int,
          api_url AS endpoint_url,
          device_id,
          username,
          password,
          COALESCE(is_automation_active, false) AS is_automation_active,
          admin_wa_number AS target,
          recap_time AS send_time,
          secretary_group,
          created_at,
          updated_at
      `,
      [...values, id]
    )
  } else {
    const existing = await pool.query<{ id: number }>(`
      SELECT id
      FROM whatsapp_settings
      ORDER BY id ASC
      LIMIT 1
    `)

    if (existing.rows[0]?.id) {
      result = await pool.query<WhatsAppSettings>(
        `
          UPDATE whatsapp_settings
          SET
            api_url = $1,
            device_id = $2,
            username = $3,
            password = $4,
            is_automation_active = $5,
            admin_wa_number = $6,
            recap_time = $7,
            secretary_group = $8,
            updated_at = now()
          WHERE id = $9
          RETURNING
            id::int,
            api_url AS endpoint_url,
            device_id,
            username,
            password,
            COALESCE(is_automation_active, false) AS is_automation_active,
            admin_wa_number AS target,
            recap_time AS send_time,
            secretary_group,
            created_at,
            updated_at
        `,
        [...values, existing.rows[0].id]
      )
    } else {
      result = await pool.query<WhatsAppSettings>(
        `
          INSERT INTO whatsapp_settings (
            id, api_url, device_id, username, password,
            is_automation_active, admin_wa_number, recap_time, secretary_group
          )
          VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING
            id::int,
            api_url AS endpoint_url,
            device_id,
            username,
            password,
            COALESCE(is_automation_active, false) AS is_automation_active,
            admin_wa_number AS target,
            recap_time AS send_time,
            secretary_group,
            created_at,
            updated_at
        `,
        values
      )
    }
  }

  return normalizeSettings(result.rows[0])
}

export async function getWhatsAppGroups() {
  const settings = await getWhatsAppSettings()

  if (!settings?.endpoint_url) {
    throw new Error("Endpoint gateway WhatsApp belum dikonfigurasi")
  }

  const response = await fetch(
    buildGatewayUrl(settings.endpoint_url, "/user/my/groups"),
    {
      method: "GET",
      headers: buildJsonHeaders(settings),
      cache: "no-store",
    }
  )

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const body =
      data?.error || data?.message || JSON.stringify(data) || "(no body)"
    throw new Error(`[${response.status}] ${body}`)
  }

  const groups = Array.isArray(data)
    ? data
    : data?.results?.data || data?.results || data?.groups || data?.data || []

  return groups
    .map((group: Record<string, unknown>) => ({
      name: String(
        group.Name ||
          group.name ||
          group.Subject ||
          group.subject ||
          group.title ||
          "Tanpa nama"
      ),
      jid: String(group.JID || group.jid || group.id || group.group_id || ""),
      members: Number(
        group.Members || group.members || group.participants_count || 0
      ),
    }))
    .filter((group: WhatsAppGroup) => group.jid) as WhatsAppGroup[]
}

export async function sendWhatsAppMessage(message: string, target?: string) {
  const settings = await getWhatsAppSettings()

  if (!settings?.endpoint_url) {
    throw new Error("Endpoint gateway WhatsApp belum dikonfigurasi")
  }

  const destination = target
    ? normalizeWhatsAppDestination(target)
    : settings.target

  if (!destination) {
    throw new Error("Nomor WA / Group JID tujuan belum dikonfigurasi")
  }

  const response = await fetch(getSendMessageUrl(settings.endpoint_url), {
    method: "POST",
    headers: buildJsonHeaders(settings),
    body: JSON.stringify({
      phone: destination,
      to: destination,
      jid: destination,
      message,
      text: message,
    }),
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const body =
      data?.error || data?.message || JSON.stringify(data) || "(no body)"
    throw new Error(`[${response.status}] ${body}`)
  }

  return data
}

// Kirim file (PDF/image) ke WhatsApp via gateway /send/file (multipart).
// Pakai Node.js FormData (built-in di Node 18+). Buffer PDF sudah ada di memory
// (hasil jsPDF.output('arraybuffer')), tidak perlu tulis ke disk dulu.
export async function sendWhatsAppFile(
  fileBuffer: Buffer,
  fileName: string,
  target: string,
  caption?: string,
) {
  const settings = await getWhatsAppSettings()

  if (!settings?.endpoint_url) {
    throw new Error("Endpoint gateway WhatsApp belum dikonfigurasi")
  }

  const destination = normalizeWhatsAppDestination(target)
  if (!destination) {
    throw new Error("Nomor WA / Group JID tujuan tidak valid")
  }

  const form = new FormData()
  form.set("phone", destination)
  form.set("to", destination)
  form.set("jid", destination)
  if (caption) {
    form.set("caption", caption)
    form.set("message", caption)
    form.set("text", caption)
  }
  // Blob di Node 18+ didukung oleh FormData global.
  const blob = new Blob([new Uint8Array(fileBuffer)], {
    type: "application/pdf",
  })
  form.set("file", blob, fileName)

  const response = await fetch(getSendFileUrl(settings.endpoint_url), {
    method: "POST",
    headers: buildGatewayHeaders(settings),
    body: form,
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const body = data?.error || data?.message || JSON.stringify(data) || "(no body)"
    throw new Error(`[${response.status}] ${body}`)
  }

  return data
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

function formatIndonesianDate(date: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${date}T00:00:00+07:00`))
}

export async function sendAllClassesMissingAttendanceRecap() {
  const date = getJakartaDate()
  const result = await pool.query<{
    classroom: string
    student_count: number
    attendance_count: number
  }>(
    `
      SELECT
        c.name AS classroom,
        COUNT(DISTINCT s.id)::int AS student_count,
        COUNT(DISTINCT a.student_id)::int AS attendance_count
      FROM classrooms c
      LEFT JOIN students s
        ON s.classroom_id = c.id
        AND s.deleted_at IS NULL
        AND (s.status = 'aktif' OR s.status IS NULL)
      LEFT JOIN attendance a
        ON a.student_id = s.id
        AND (a.date + interval '7 hours')::date = $1::date
        AND a.deleted_at IS NULL
      WHERE c.deleted_at IS NULL
      GROUP BY c.id, c.name
      HAVING COUNT(DISTINCT s.id) > COUNT(DISTINCT a.student_id)
      ORDER BY c.name ASC
    `,
    [date]
  )

  const title = `Rekap input presensi ${formatIndonesianDate(date)}`
  const rows = result.rows
  const collator = new Intl.Collator("id", { numeric: true })
  rows.sort((a, b) => collator.compare(a.classroom, b.classroom))

  const message = rows.length
    ? [
        `*${title}*`,
        "",
        "Kelas yang belum lengkap menginput presensi:",
        ...rows.map(
          (row, index) =>
            `${index + 1}. ${row.classroom}: ${row.attendance_count}/${row.student_count} siswa`
        ),
      ].join("\n")
    : [`*${title}*`, "", "Semua kelas sudah lengkap menginput presensi."].join(
        "\n"
      )

  const sendResult = await sendWhatsAppMessage(message)

  return {
    success: true,
    date,
    total_missing_classes: rows.length,
    message,
    result: sendResult,
  }
}
