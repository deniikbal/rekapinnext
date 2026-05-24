import { betterAuth } from "better-auth"
import { drizzle } from "drizzle-orm/node-postgres"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { pool } from "@/lib/server/db"
import { bearer } from "better-auth/plugins"

import * as schema from "@/lib/auth-schema"

const db = drizzle(pool, { schema })

const vercelUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : undefined
const configuredAppUrl =
  process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL
const appUrl =
  configuredAppUrl && !configuredAppUrl.includes("localhost")
    ? configuredAppUrl
    : vercelUrl || configuredAppUrl || "http://localhost:3000"
const trustedOrigins = Array.from(
  new Set(
    [appUrl, vercelUrl].filter((origin): origin is string => Boolean(origin))
  )
)

export const auth = betterAuth({
  baseURL: appUrl,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  trustedOrigins,
  plugins: [bearer()],
})

export type Session = typeof auth.$Infer.Session.session
export type User = typeof auth.$Infer.Session.user
