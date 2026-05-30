import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

const invalidMessage = "Kode akses tidak valid atau belum terdaftar"

export async function GET(request: NextRequest) {
  try {
    await ensureCbtConfigTable()

    const { searchParams } = new URL(request.url)
    const code = normalizeCode(searchParams.get("code"))

    if (!code) {
      return NextResponse.json(
        { status: "error", message: invalidMessage },
        { status: 404 }
      )
    }

    const result = await pool.query(
      `
        SELECT url, exit_password
        FROM cbt_configs
        WHERE code = $1
        LIMIT 1
      `,
      [code]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { status: "error", message: invalidMessage },
        { status: 404 }
      )
    }

    return NextResponse.json({
      status: "success",
      url: result.rows[0].url,
      exit_password: result.rows[0].exit_password,
    })
  } catch (error) {
    console.error("Error fetching CBT config:", error)
    return NextResponse.json(
      { status: "error", message: invalidMessage },
      { status: 500 }
    )
  }
}

function normalizeCode(value: string | null) {
  return String(value || "")
    .trim()
    .toUpperCase()
}

async function ensureCbtConfigTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cbt_configs (
      id BIGSERIAL PRIMARY KEY,
      code VARCHAR(6) NOT NULL UNIQUE,
      url TEXT NOT NULL,
      exit_password TEXT NOT NULL,
      description TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT cbt_configs_code_format CHECK (code ~ '^[A-Z0-9]{1,6}$')
    );

    CREATE INDEX IF NOT EXISTS idx_cbt_configs_code
    ON cbt_configs (code);
  `)
}
