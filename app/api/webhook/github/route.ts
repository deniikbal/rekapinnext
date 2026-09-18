import { NextRequest, NextResponse } from "next/server"
import { createHmac, timingSafeEqual } from "crypto"
import { spawn } from "child_process"

export const dynamic = "force-dynamic"
export const maxDuration = 300 // 5 menit — build Next.js butuh waktu

const APP_DIR = "/var/www/rekapin"
const ALLOWED_BRANCH = "master"

function ts() {
  return new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })
}

function verifySignature(payload: string, signature: string | null, secret: string) {
  if (!signature || !signature.startsWith("sha256=")) return false
  const expected = "sha256=" + createHmac("sha256", secret).update(payload).digest("hex")
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

// Singleton state proses deploy (persist antar request di proses yang sama)
type DeployTask = {
  status: "idle" | "running" | "done" | "error"
  startedAt: number | null
  finishedAt: number | null
  log: string[]
  head?: string
}
const globalForDeploy = globalThis as unknown as { __ghDeployTask?: DeployTask }
const task: DeployTask =
  globalForDeploy.__ghDeployTask ??
  (globalForDeploy.__ghDeployTask = {
    status: "idle",
    startedAt: null,
    finishedAt: null,
    log: [],
  })

const DEPLOY_SCRIPT = [
  "git fetch origin master",
  "git reset --hard origin/master",
  "npm run build",
  "pm2 restart rekapin --update-env",
].join(" && ")

export async function POST(request: NextRequest) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET
  if (!secret) {
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 })
  }

  const signature = request.headers.get("x-hub-signature-256")
  const event = request.headers.get("x-github-event")
  const payloadText = await request.text()

  if (!verifySignature(payloadText, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
  }

  // Ping event saat webhook pertama dibuat di GitHub
  if (event === "ping") {
    return NextResponse.json({ message: "pong" })
  }

  if (event !== "push") {
    return NextResponse.json({ message: `Ignored event: ${event}` })
  }

  let payload: { ref?: string; head_commit?: { id?: string; message?: string } }
  try {
    payload = JSON.parse(payloadText)
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const ref = payload.ref
  if (ref !== `refs/heads/${ALLOWED_BRANCH}`) {
    return NextResponse.json({ message: `Ignored branch: ${ref}` })
  }

  // Tolak kalau sedang running
  if (task.status === "running") {
    return NextResponse.json(
      { message: "Deploy sedang berjalan, skip", status: task.status },
      { status: 409 }
    )
  }

  task.status = "running"
  task.startedAt = Date.now()
  task.finishedAt = null
  task.log = [`[${ts()}] Mulai deploy (head ${payload.head_commit?.id?.slice(0, 7) ?? "?"})`]
  task.head = payload.head_commit?.id?.slice(0, 7)

  // Spawn child process detached supaya tidak dibunuh saat request selesai
  const child = spawn("bash", ["-c", DEPLOY_SCRIPT], {
    cwd: APP_DIR,
    detached: true,
    stdio: "ignore",
  })
  child.unref()

  child.on("error", (err) => {
    task.log.push(`[${ts()}] spawn error: ${err.message}`)
    task.status = "error"
    task.finishedAt = Date.now()
  })
  child.on("exit", (code) => {
    task.log.push(`[${ts()}] selesai code=${code}`)
    task.status = code === 0 ? "done" : "error"
    task.finishedAt = Date.now()
  })

  return NextResponse.json({
    message: "Deploy dimulai",
    head: task.head,
    startedAt: new Date(task.startedAt).toISOString(),
  })
}

export async function GET() {
  // Status deploy untuk monitoring manual
  return NextResponse.json({
    status: task.status,
    head: task.head ?? null,
    startedAt: task.startedAt ? new Date(task.startedAt).toISOString() : null,
    finishedAt: task.finishedAt ? new Date(task.finishedAt).toISOString() : null,
    log: task.log.slice(-50),
  })
}
