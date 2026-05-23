import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

const settingsSelect = `
  id, latitude, longitude, radius, is_gps_active, start_time,
  end_time, deadline_time, is_holiday_block_enabled,
  created_at, updated_at, deleted_at
`

const defaultSettings = {
  latitude: "-6.917464",
  longitude: "107.619123",
  radius: 100,
  is_gps_active: true,
  start_time: "06:30",
  end_time: "15:00",
  deadline_time: "07:00",
  is_holiday_block_enabled: true,
}

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT ${settingsSelect}
      FROM attendance_settings
      WHERE deleted_at IS NULL
      ORDER BY id ASC
      LIMIT 1
    `)

    return NextResponse.json(result.rows[0] ?? null)
  } catch (error) {
    console.error("Error fetching attendance settings:", error)
    return NextResponse.json(
      { error: "Failed to fetch attendance settings" },
      { status: 500 }
    )
  }
}

export async function POST() {
  try {
    const existing = await pool.query(`
      SELECT ${settingsSelect}
      FROM attendance_settings
      WHERE deleted_at IS NULL
      ORDER BY id ASC
      LIMIT 1
    `)

    if (existing.rows[0]) {
      return NextResponse.json(existing.rows[0])
    }

    const result = await pool.query(
      `
        INSERT INTO attendance_settings (
          latitude, longitude, radius, is_gps_active, start_time,
          end_time, deadline_time, is_holiday_block_enabled
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING ${settingsSelect}
      `,
      [
        defaultSettings.latitude,
        defaultSettings.longitude,
        defaultSettings.radius,
        defaultSettings.is_gps_active,
        defaultSettings.start_time,
        defaultSettings.end_time,
        defaultSettings.deadline_time,
        defaultSettings.is_holiday_block_enabled,
      ]
    )

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error("Error seeding attendance settings:", error)
    return NextResponse.json(
      { error: "Failed to seed attendance settings" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const id = body.id ? Number(body.id) : null
    const radius = Number(body.radius)

    if (Number.isNaN(radius)) {
      return NextResponse.json(
        { error: "Radius wajib berupa angka" },
        { status: 400 }
      )
    }

    const values = [
      body.latitude ? String(body.latitude).trim() : null,
      body.longitude ? String(body.longitude).trim() : null,
      radius,
      Boolean(body.is_gps_active),
      body.start_time ? String(body.start_time) : null,
      body.end_time ? String(body.end_time) : null,
      body.deadline_time ? String(body.deadline_time) : null,
      Boolean(body.is_holiday_block_enabled),
    ]

    let result

    if (id) {
      result = await pool.query(
        `
          UPDATE attendance_settings
          SET
            latitude = $1,
            longitude = $2,
            radius = $3,
            is_gps_active = $4,
            start_time = $5,
            end_time = $6,
            deadline_time = $7,
            is_holiday_block_enabled = $8,
            updated_at = now()
          WHERE id = $9 AND deleted_at IS NULL
          RETURNING ${settingsSelect}
        `,
        [...values, id]
      )
    } else {
      const existing = await pool.query(`
        SELECT id
        FROM attendance_settings
        WHERE deleted_at IS NULL
        ORDER BY id ASC
        LIMIT 1
      `)

      if (existing.rows[0]?.id) {
        result = await pool.query(
          `
            UPDATE attendance_settings
            SET
              latitude = $1,
              longitude = $2,
              radius = $3,
              is_gps_active = $4,
              start_time = $5,
              end_time = $6,
              deadline_time = $7,
              is_holiday_block_enabled = $8,
              updated_at = now()
            WHERE id = $9
            RETURNING ${settingsSelect}
          `,
          [...values, existing.rows[0].id]
        )
      } else {
        result = await pool.query(
          `
            INSERT INTO attendance_settings (
              latitude, longitude, radius, is_gps_active, start_time,
              end_time, deadline_time, is_holiday_block_enabled
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING ${settingsSelect}
          `,
          values
        )
      }
    }

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Konfigurasi presensi tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error saving attendance settings:", error)
    return NextResponse.json(
      { error: "Failed to save attendance settings" },
      { status: 500 }
    )
  }
}
