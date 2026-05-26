import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

const holidaySelect = `
  id,
  to_char(holiday_date, 'YYYY-MM-DD') AS holiday_date,
  name,
  source,
  is_active,
  created_at,
  updated_at,
  deleted_at
`

const holidayApiUrl = "https://api-hari-libur.vercel.app/api"

type ApiHoliday = {
  date?: string
  description?: string
  name?: string
  holiday_name?: string
}

export async function GET(request: NextRequest) {
  try {
    await ensureNationalHolidaysTable()

    const { searchParams } = new URL(request.url)
    const year = searchParams.get("year")

    const result = year
      ? await pool.query(
          `
            SELECT ${holidaySelect}
            FROM national_holidays
            WHERE deleted_at IS NULL
              AND holiday_date >= $1::date
              AND holiday_date < ($1::date + interval '1 year')
            ORDER BY holiday_date ASC
          `,
          [`${year}-01-01`]
        )
      : await pool.query(`
          SELECT ${holidaySelect}
          FROM national_holidays
          WHERE deleted_at IS NULL
          ORDER BY holiday_date DESC
        `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching national holidays:", error)
    return NextResponse.json(
      { error: "Gagal memuat data hari libur" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureNationalHolidaysTable()

    const body = await request.json()

    if (body.action === "import") {
      return importHolidays(Number(body.year) || new Date().getFullYear())
    }

    const holidayDate = String(body.holiday_date || "").trim()
    const name = String(body.name || "").trim()
    const source = String(body.source || "manual").trim() || "manual"
    const isActive = body.is_active !== false

    if (!isValidDate(holidayDate)) {
      return NextResponse.json(
        { error: "Tanggal hari libur tidak valid" },
        { status: 400 }
      )
    }

    if (!name) {
      return NextResponse.json(
        { error: "Nama hari libur wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        INSERT INTO national_holidays (holiday_date, name, source, is_active)
        VALUES ($1::date, $2, $3, $4)
        ON CONFLICT (holiday_date) DO UPDATE SET
          name = EXCLUDED.name,
          source = EXCLUDED.source,
          is_active = EXCLUDED.is_active,
          deleted_at = NULL,
          updated_at = now()
        RETURNING ${holidaySelect}
      `,
      [holidayDate, name, source, isActive]
    )

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error("Error creating national holiday:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan hari libur" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureNationalHolidaysTable()

    const body = await request.json()
    const id = Number(body.id)
    const holidayDate = String(body.holiday_date || "").trim()
    const name = String(body.name || "").trim()
    const source = String(body.source || "manual").trim() || "manual"
    const isActive = body.is_active !== false

    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }

    if (!isValidDate(holidayDate)) {
      return NextResponse.json(
        { error: "Tanggal hari libur tidak valid" },
        { status: 400 }
      )
    }

    if (!name) {
      return NextResponse.json(
        { error: "Nama hari libur wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE national_holidays
        SET holiday_date = $1::date,
            name = $2,
            source = $3,
            is_active = $4,
            updated_at = now()
        WHERE id = $5 AND deleted_at IS NULL
        RETURNING ${holidaySelect}
      `,
      [holidayDate, name, source, isActive, id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Hari libur tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error updating national holiday:", error)
    return NextResponse.json(
      { error: "Gagal memperbarui hari libur" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureNationalHolidaysTable()

    const body = await request.json()
    const id = Number(body.id)

    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }

    const result = await pool.query(
      `
        UPDATE national_holidays
        SET deleted_at = now(), updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Hari libur tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting national holiday:", error)
    return NextResponse.json(
      { error: "Gagal menghapus hari libur" },
      { status: 500 }
    )
  }
}

async function importHolidays(year: number) {
  const response = await fetch(`${holidayApiUrl}?year=${year}`, {
    cache: "no-store",
  })

  if (!response.ok) {
    return NextResponse.json(
      { error: "Gagal mengambil data dari API hari libur" },
      { status: 502 }
    )
  }

  const data = await response.json()
  const holidays = Array.isArray(data) ? data : data?.data

  if (!Array.isArray(holidays)) {
    return NextResponse.json(
      { error: "Format data API hari libur tidak sesuai" },
      { status: 502 }
    )
  }

  const normalized = holidays
    .map((holiday: ApiHoliday) => ({
      date: holiday.date,
      name: holiday.description || holiday.holiday_name || holiday.name,
    }))
    .filter((holiday): holiday is { date: string; name: string } =>
      Boolean(holiday.date && holiday.name && isValidDate(holiday.date))
    )

  if (normalized.length === 0) {
    return NextResponse.json(
      { error: "Tidak ada data hari libur yang bisa diimport" },
      { status: 400 }
    )
  }

  const client = await pool.connect()

  try {
    await client.query("BEGIN")

    for (const holiday of normalized) {
      await client.query(
        `
          INSERT INTO national_holidays (holiday_date, name, source, is_active)
          VALUES ($1::date, $2, 'api-hari-libur', true)
          ON CONFLICT (holiday_date) DO UPDATE SET
            name = EXCLUDED.name,
            source = EXCLUDED.source,
            is_active = true,
            deleted_at = NULL,
            updated_at = now()
        `,
        [holiday.date, holiday.name]
      )
    }

    await client.query("COMMIT")
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    client.release()
  }

  const result = await pool.query(
    `
      SELECT ${holidaySelect}
      FROM national_holidays
      WHERE deleted_at IS NULL
        AND holiday_date >= $1::date
        AND holiday_date < ($1::date + interval '1 year')
      ORDER BY holiday_date ASC
    `,
    [`${year}-01-01`]
  )

  return NextResponse.json({ imported: normalized.length, data: result.rows })
}

async function ensureNationalHolidaysTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS national_holidays (
      id SERIAL PRIMARY KEY,
      holiday_date DATE NOT NULL UNIQUE,
      name TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ
    )
  `)
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const date = new Date(`${value}T00:00:00.000Z`)
  return (
    !Number.isNaN(date.getTime()) && value === date.toISOString().slice(0, 10)
  )
}
