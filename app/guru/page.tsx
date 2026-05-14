"use client"

import { useEffect, useMemo, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import {
  AlertCircleIcon,
  CalendarCheckIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardCheckIcon,
  ClockIcon,
  HistoryIcon,
  HomeIcon,
  Loader2Icon,
  LogOutIcon,
  SparklesIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
  XCircleIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const storageKey = "rekapin-teacher-session"

const SCHOOL_INFO = {
  name: "SMAN 1 BANTARUJEG",
}

type TeacherSession = {
  id: number
  name: string
  nip: string
  classroom_id: number | null
  classroom_name: string | null
}

type StudentStatus = {
  id: number
  name: string
  nis: string | null
  status: string | null
  attendance_time: string | null
}

type TeacherTab = "home" | "rekap" | "poin" | "profile"

type Status = "hadir" | "sakit" | "izin" | "alfa"

const statusConfig: Record<
  Status,
  {
    label: string
    short: string
    text: string
    bg: string
    ring: string
    solid: string
  }
> = {
  hadir: {
    label: "Hadir",
    short: "H",
    text: "text-attendance-present",
    bg: "bg-attendance-present/10",
    ring: "ring-attendance-present/20",
    solid: "bg-attendance-present text-attendance-present-foreground",
  },
  sakit: {
    label: "Sakit",
    short: "S",
    text: "text-primary-foreground dark:text-primary",
    bg: "bg-primary/10",
    ring: "ring-primary/20",
    solid: "bg-primary text-primary-foreground",
  },
  izin: {
    label: "Izin",
    short: "I",
    text: "text-attendance-permission",
    bg: "bg-attendance-permission/10",
    ring: "ring-attendance-permission/20",
    solid: "bg-attendance-permission text-attendance-permission-foreground",
  },
  alfa: {
    label: "Alfa",
    short: "A",
    text: "text-destructive",
    bg: "bg-destructive/10",
    ring: "ring-destructive/20",
    solid: "bg-destructive text-destructive-foreground",
  },
}

export default function GuruPage() {
  const [session, setSession] = useState<TeacherSession | null>(null)
  const [nip, setNip] = useState("")
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)

  useEffect(() => {
    let cancelled = false

    void Promise.resolve().then(() => {
      if (cancelled) return
      const saved = localStorage.getItem(storageKey)
      if (saved) setSession(JSON.parse(saved))
      setCheckingSession(false)
    })

    return () => {
      cancelled = true
    }
  }, [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    if (!nip.trim()) return
    setIsLoggingIn(true)

    try {
      const res = await fetch("/api/guru-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nip: nip.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      localStorage.setItem(storageKey, JSON.stringify(data))
      setSession(data)
      toast.success(`Selamat datang, ${data.name}!`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Login gagal")
    } finally {
      setIsLoggingIn(false)
    }
  }

  function handleLogout() {
    localStorage.removeItem(storageKey)
    setSession(null)
    setNip("")
  }

  if (checkingSession) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-muted/40">
        <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
      </main>
    )
  }

  if (!session) {
    return (
      <main className="relative flex h-svh overflow-hidden bg-background font-sans text-foreground">
        <div className="pointer-events-none absolute -top-32 left-1/2 size-80 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-28 bottom-10 size-72 rounded-full bg-accent/50 blur-3xl" />

        <section className="relative mx-auto flex h-svh w-full max-w-5xl flex-col px-5 pt-0 pb-4 md:grid md:grid-cols-[1.05fr_0.95fr] md:items-center md:gap-10 md:px-8 md:py-8 lg:px-10">
          <div className="order-2 flex flex-1 flex-col justify-start gap-3 text-center md:order-1 md:justify-center md:gap-5 md:text-left">
            <Badge className="mx-auto w-fit rounded-full bg-primary/10 px-3 py-1 text-primary hover:bg-primary/10 md:mx-0">
              <CalendarCheckIcon className="size-3.5" />
              Presensi Wali Kelas
            </Badge>

            <div className="space-y-2">
              <h1 className="text-2xl font-black tracking-tight md:text-5xl">
                Rekapin Wali Kelas
              </h1>
              <p className="mx-auto max-w-md text-xs leading-5 text-muted-foreground md:mx-0 md:text-base md:leading-6">
                Masuk menggunakan NIP untuk mengelola absensi, rekap, dan poin
                siswa kelas Anda.
              </p>
            </div>

            <form
              onSubmit={handleLogin}
              className="mx-auto w-full max-w-sm space-y-3 md:mx-0 md:space-y-4"
            >
              <div className="space-y-2 text-left">
                <label
                  htmlFor="nip-input"
                  className="text-xs font-black tracking-wider text-muted-foreground uppercase"
                >
                  Nomor Induk Pegawai (NIP)
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="nip-input"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    inputMode="numeric"
                    autoComplete="username"
                    placeholder=""
                    className="h-12 rounded-2xl bg-muted/60 pl-9 text-center text-base font-bold tracking-wide shadow-sm md:h-13"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoggingIn}
                className="h-12 w-full rounded-2xl text-base font-black shadow-lg shadow-primary/20 active:scale-[0.98] md:h-13"
              >
                {isLoggingIn ? (
                  <span className="flex items-center gap-2">
                    <Loader2Icon className="size-4 animate-spin" />
                    Memverifikasi...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    Masuk
                    <ChevronRightIcon className="size-4" />
                  </span>
                )}
              </Button>
            </form>

            <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-1.5 md:mx-0 md:items-start md:gap-3">
              <div className="flex items-center gap-2 text-[11px] font-bold text-muted-foreground">
                <CheckCircle2Icon className="size-3.5 text-primary" />
                Data tersinkron otomatis setelah login
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 rounded-full text-xs font-bold text-muted-foreground"
                asChild
              >
                <Link href="/">
                  <ChevronLeftIcon className="size-3.5" />
                  Kembali ke halaman Siswa
                </Link>
              </Button>
            </div>

            <div className="hidden grid-cols-3 gap-2 pt-1 md:grid">
              {[
                { icon: ClipboardCheckIcon, label: "Absensi" },
                { icon: HistoryIcon, label: "Rekap" },
                { icon: TrophyIcon, label: "Poin" },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.label}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-muted/50 px-2 py-3 text-xs font-black text-muted-foreground"
                  >
                    <Icon className="size-4 text-primary" />
                    {item.label}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="order-1 -mx-5 flex h-[28svh] shrink-0 flex-col px-5 pt-3 pb-0 md:order-2 md:mx-0 md:h-auto md:min-h-[640px] md:p-0">
            <div className="relative z-10 flex items-center justify-between md:hidden">
              <span className="inline-flex items-center gap-2 text-xs font-black tracking-tight">
                <Image
                  src="/logo.png"
                  alt="Logo sekolah"
                  width={24}
                  height={24}
                  className="size-6"
                />
                {SCHOOL_INFO.name}
              </span>
              <LoginClock />
            </div>

            <div className="relative -mx-5 flex w-[calc(100%+2.5rem)] justify-center overflow-hidden">
              <div className="pointer-events-none absolute top-1/2 left-1/2 size-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-3xl md:size-96" />
              <div className="pointer-events-none absolute inset-x-10 bottom-2 h-10 rounded-full bg-foreground/10 blur-2xl" />
              <Image
                src="/img/login-guru.png"
                alt="Ilustrasi Portal Guru"
                width={900}
                height={1080}
                sizes="(min-width: 768px) 44vw, 100vw"
                className="relative -mt-20 h-auto w-full max-w-[460px] object-contain drop-shadow-2xl sm:-mt-24 md:mt-0 md:max-w-[680px]"
                priority
              />
            </div>
          </div>
        </section>
      </main>
    )
  }

  return <TeacherPortal session={session} onLogout={handleLogout} />
}

function LoginClock() {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const parts = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now)
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00"
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00"
  const second = parts.find((part) => part.type === "second")?.value ?? "00"

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 py-1 text-[10px] font-black tabular-nums text-foreground shadow-sm">
      <ClockIcon className="size-3" />
      {hour}:{minute}:{second}
    </span>
  )
}

function SchoolHeroInfo() {
  return (
    <Badge className="mb-4 w-fit rounded-full bg-background/30 px-5 py-3 text-xs leading-none font-black tracking-tight text-primary-foreground shadow-lg shadow-foreground/20 backdrop-blur hover:bg-background/30">
      <Image
        src="/logo.png"
        alt="Logo sekolah"
        width={24}
        height={24}
        className="size-5 shrink-0"
      />
      {SCHOOL_INFO.name}
    </Badge>
  )
}

function TeacherPortal({
  session,
  onLogout,
}: {
  session: TeacherSession
  onLogout: () => void
}) {
  const [activeTab, setActiveTab] = useState<TeacherTab>("home")

  return (
    <main className="min-h-svh bg-muted/40 font-sans text-foreground">
      <div className="mx-auto flex min-h-svh w-full max-w-[430px] flex-col bg-background pb-20 sm:my-6 sm:min-h-[calc(100svh-3rem)] sm:rounded-[2.5rem] sm:border sm:shadow-2xl sm:shadow-foreground/10">
        {activeTab === "home" && <TeacherHomeTab session={session} />}
        {activeTab === "rekap" && <TeacherRekapTab session={session} />}
        {activeTab === "poin" && <TeacherPoinTab session={session} />}
        {activeTab === "profile" && (
          <TeacherProfileTab session={session} onLogout={onLogout} />
        )}

        <nav className="fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-[430px] justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
          <div className="flex w-full items-center gap-0.5 rounded-full border bg-card/90 p-1 shadow-xl shadow-foreground/10 backdrop-blur">
            {(
              [
                { key: "home", label: "Beranda", icon: HomeIcon },
                { key: "rekap", label: "Rekap", icon: HistoryIcon },
                { key: "poin", label: "Poin", icon: SparklesIcon },
                { key: "profile", label: "Profil", icon: UserIcon },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    "flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-1.5 text-[9px] font-black tracking-wide text-muted-foreground transition-all",
                    isActive &&
                      "bg-primary text-primary-foreground shadow-md shadow-primary/30"
                  )}
                >
                  <Icon className="size-4" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </nav>
      </div>
    </main>
  )
}

// ─── HOME TAB (with progress card) ───────────────────────
function TeacherHomeTab({ session }: { session: TeacherSession }) {
  const [students, setStudents] = useState<StudentStatus[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<number | null>(null)
  const [date, setDate] = useState(getJakartaDate)
  const [filter, setFilter] = useState<Status | "belum" | "all">("all")

  useEffect(() => {
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.classroom_id, date])

  async function loadData() {
    if (!session.classroom_id) return
    setIsLoading(true)
    try {
      const res = await fetch(
        `/api/guru-attendance?classroom_id=${session.classroom_id}&date=${date}`
      )
      if (res.ok) setStudents(await res.json())
    } catch {
      // silent
    } finally {
      setIsLoading(false)
    }
  }

  async function markStatus(studentId: number, status: Status) {
    setActionLoading(studentId)
    try {
      const res = await fetch("/api/guru-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student_id: studentId, status, date }),
      })
      if (!res.ok) throw new Error("Gagal")
      toast.success("Status diupdate")
      await loadData()
    } catch {
      toast.error("Gagal update status")
    } finally {
      setActionLoading(null)
    }
  }

  const stats = useMemo(() => {
    const s = {
      hadir: 0,
      sakit: 0,
      izin: 0,
      alfa: 0,
      belum: 0,
      total: students.length,
    }
    for (const st of students) {
      const key = st.status?.toLowerCase() as Status | undefined
      if (key && key in s) s[key]++
      else s.belum++
    }
    return s
  }, [students])

  const progress =
    stats.total > 0
      ? Math.round(((stats.total - stats.belum) / stats.total) * 100)
      : 0

  const filteredStudents = useMemo(() => {
    if (filter === "all") return students
    if (filter === "belum") return students.filter((s) => !s.status)
    return students.filter((s) => s.status?.toLowerCase() === filter)
  }, [students, filter])

  const greeting = getGreeting()

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-b-[2rem] bg-primary px-5 pt-6 pb-8 text-primary-foreground">
        <div className="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-foreground/5" />
        <div className="pointer-events-none absolute -right-6 -bottom-12 size-32 rounded-full bg-background/10" />
        <div className="relative">
          <SchoolHeroInfo />
          <p className="text-[11px] font-semibold opacity-90">{greeting} 👋</p>
          <h1 className="mt-0.5 text-lg font-black tracking-tight">
            {session.name}
          </h1>
          <div className="mt-2 flex items-center gap-2">
            <Badge className="rounded-full bg-background/20 px-2 py-0.5 text-[10px] font-black text-primary-foreground backdrop-blur hover:bg-background/20">
              <UsersIcon className="size-3" />
              {session.classroom_name || "Wali Kelas"}
            </Badge>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <input
              type="date"
              value={date}
              max={getJakartaDate()}
              onChange={(e) => setDate(e.target.value)}
              className="h-9 flex-1 rounded-xl border border-background/20 bg-background/15 px-3 text-xs font-bold text-primary-foreground [color-scheme:dark] backdrop-blur focus:outline-none"
            />
            <Button
              size="sm"
              className={cn(
                "h-9 rounded-xl border border-background/20 bg-background/15 px-3 text-[11px] font-black text-primary-foreground backdrop-blur hover:bg-background/25 hover:text-primary-foreground",
                date === getJakartaDate() && "bg-background/30"
              )}
              onClick={() => setDate(getJakartaDate())}
            >
              Hari ini
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5">
        {/* Progress Card */}
        <div className="overflow-hidden rounded-2xl border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black tracking-wider text-muted-foreground uppercase">
                Progres Absensi
              </p>
              <p className="text-xs font-bold text-muted-foreground">
                {stats.total - stats.belum} dari {stats.total} siswa
              </p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-black text-primary-foreground tabular-nums dark:text-primary">
                {progress}%
              </p>
            </div>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Stats chips (clickable filter) */}
        <div className="grid grid-cols-5 gap-1.5 rounded-2xl border bg-card p-2 shadow-sm">
          {(
            [
              { key: "hadir", label: "Hadir", count: stats.hadir },
              { key: "sakit", label: "Sakit", count: stats.sakit },
              { key: "izin", label: "Izin", count: stats.izin },
              { key: "alfa", label: "Alfa", count: stats.alfa },
              { key: "belum", label: "Belum", count: stats.belum },
            ] as const
          ).map((item) => {
            const cfg =
              item.key === "belum"
                ? {
                    text: "text-muted-foreground",
                    bg: "bg-muted",
                    ring: "ring-muted-foreground/20",
                  }
                : statusConfig[item.key as Status]
            const isActive = filter === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(isActive ? "all" : item.key)}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-xl py-2 transition",
                  isActive && cfg.bg + " shadow-sm ring-2 " + cfg.ring
                )}
              >
                <span
                  className={cn(
                    "text-base leading-none font-black tabular-nums",
                    cfg.text
                  )}
                >
                  {item.count}
                </span>
                <span
                  className={cn(
                    "text-[9px] font-black tracking-wider uppercase",
                    cfg.text
                  )}
                >
                  {item.label}
                </span>
              </button>
            )
          })}
        </div>

        {filter !== "all" ? (
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-muted-foreground">
              Filter: <span className="font-black uppercase">{filter}</span> ·{" "}
              {filteredStudents.length} siswa
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 rounded-full text-[11px] font-bold text-primary-foreground dark:text-primary"
              onClick={() => setFilter("all")}
            >
              Reset
            </Button>
          </div>
        ) : null}

        {/* Student list */}
        {isLoading ? (
          <div className="flex flex-col items-center gap-2 py-12">
            <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
            <p className="text-xs text-muted-foreground">Memuat data…</p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <UsersIcon className="size-5" />
            </div>
            <p className="text-sm font-bold">Tidak ada siswa</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {filteredStudents.map((s) => {
              const currentStatus = s.status?.toLowerCase() as
                | Status
                | undefined
              const cfg = currentStatus ? statusConfig[currentStatus] : null
              return (
                <li
                  key={s.id}
                  className="rounded-2xl border bg-card p-3 shadow-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-black",
                        cfg
                          ? cfg.bg + " " + cfg.text
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {s.name
                        .split(" ")
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join("")
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{s.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {s.nis}
                        {s.attendance_time ? ` · ${s.attendance_time} WIB` : ""}
                      </p>
                    </div>
                    {cfg ? (
                      <Badge
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold",
                          cfg.bg,
                          cfg.text
                        )}
                      >
                        {s.status}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {(["hadir", "sakit", "izin", "alfa"] as const).map(
                      (status) => {
                        const isActive = currentStatus === status
                        const sCfg = statusConfig[status]
                        return (
                          <button
                            key={status}
                            type="button"
                            disabled={actionLoading === s.id}
                            onClick={() => markStatus(s.id, status)}
                            className={cn(
                              "flex h-8 items-center justify-center rounded-lg text-[10px] font-black uppercase transition",
                              isActive
                                ? sCfg.solid + " shadow-md"
                                : "bg-muted text-muted-foreground hover:bg-muted/80"
                            )}
                          >
                            {actionLoading === s.id ? (
                              <Loader2Icon className="size-3 animate-spin" />
                            ) : (
                              sCfg.short
                            )}
                          </button>
                        )
                      }
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

// ─── REKAP TAB (with date range) ─────────────────────────
function TeacherRekapTab({ session }: { session: TeacherSession }) {
  const today = getJakartaDate()
  const firstOfMonth = today.slice(0, 8) + "01"
  const [startDate, setStartDate] = useState(firstOfMonth)
  const [endDate, setEndDate] = useState(today)
  const [data, setData] = useState<
    {
      id: number
      name: string
      nis: string
      hadir: number
      sakit: number
      izin: number
      alfa: number
    }[]
  >([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!session.classroom_id) return

    let cancelled = false

    async function loadRekap() {
      setIsLoading(true)
      try {
        const res = await fetch(
          `/api/guru-rekap?classroom_id=${session.classroom_id}&start_date=${startDate}&end_date=${endDate}`
        )
        const json = res.ok ? await res.json() : []
        if (!cancelled) setData(json)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void loadRekap()

    return () => {
      cancelled = true
    }
  }, [session.classroom_id, startDate, endDate])

  const totals = useMemo(() => {
    return data.reduce(
      (acc, s) => ({
        hadir: acc.hadir + s.hadir,
        sakit: acc.sakit + s.sakit,
        izin: acc.izin + s.izin,
        alfa: acc.alfa + s.alfa,
      }),
      { hadir: 0, sakit: 0, izin: 0, alfa: 0 }
    )
  }, [data])

  function setPreset(preset: "today" | "week" | "month") {
    const now = new Date(today + "T00:00:00+07:00")
    if (preset === "today") {
      setStartDate(today)
      setEndDate(today)
    } else if (preset === "week") {
      const d = new Date(now)
      d.setDate(d.getDate() - 6)
      setStartDate(d.toISOString().slice(0, 10))
      setEndDate(today)
    } else {
      setStartDate(firstOfMonth)
      setEndDate(today)
    }
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="relative overflow-hidden rounded-b-[2rem] bg-primary px-5 pt-6 pb-6 text-primary-foreground">
        <div className="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-foreground/5" />
        <div className="relative">
          <SchoolHeroInfo />
          <p className="text-[10px] font-black tracking-wider uppercase opacity-90">
            Rekap Absensi
          </p>
          <h1 className="mt-1 text-lg font-black tracking-tight">
            {session.classroom_name || "Kelas"}
          </h1>

          <div className="mt-3 flex gap-1.5">
            {(["today", "week", "month"] as const).map((p) => (
              <Button
                key={p}
                size="sm"
                className="h-8 flex-1 rounded-xl border border-background/20 bg-background/15 text-[10px] font-black text-primary-foreground backdrop-blur hover:bg-background/25 hover:text-primary-foreground"
                onClick={() => setPreset(p)}
              >
                {p === "today"
                  ? "Hari Ini"
                  : p === "week"
                    ? "7 Hari"
                    : "Bulan Ini"}
              </Button>
            ))}
          </div>

          <div className="mt-2 flex items-center gap-1.5">
            <input
              type="date"
              value={startDate}
              max={endDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 flex-1 rounded-xl border border-background/20 bg-background/15 px-3 text-xs font-bold text-primary-foreground [color-scheme:dark] backdrop-blur"
            />
            <span className="text-xs font-bold opacity-70">—</span>
            <input
              type="date"
              value={endDate}
              min={startDate}
              max={today}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 flex-1 rounded-xl border border-background/20 bg-background/15 px-3 text-xs font-bold text-primary-foreground [color-scheme:dark] backdrop-blur"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5">
        {/* Totals */}
        <div className="grid grid-cols-4 gap-2">
          {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
            const cfg = statusConfig[k]
            return (
              <div
                key={k}
                className={cn(
                  "rounded-2xl border bg-card p-2.5 text-center shadow-sm"
                )}
              >
                <p
                  className={cn(
                    "text-xl leading-none font-black tabular-nums",
                    cfg.text
                  )}
                >
                  {totals[k]}
                </p>
                <p
                  className={cn(
                    "mt-1 text-[9px] font-black uppercase",
                    cfg.text
                  )}
                >
                  {cfg.label}
                </p>
              </div>
            )
          })}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : data.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Belum ada data.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.map((s) => (
              <li
                key={s.id}
                className="rounded-2xl border bg-card p-3 shadow-sm"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 items-center justify-center rounded-full bg-muted text-xs font-black text-muted-foreground">
                    {s.name
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-black">{s.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      NIS {s.nis}
                    </p>
                  </div>
                  {(() => {
                    const total = s.hadir + s.sakit + s.izin + s.alfa
                    const pct = total > 0 ? (s.hadir / total) * 100 : 0
                    const tone =
                      pct >= 90
                        ? "bg-attendance-present/10 text-attendance-present"
                        : pct >= 75
                          ? "bg-primary/10 text-primary-foreground dark:text-primary"
                          : pct >= 50
                            ? "bg-primary/10 text-primary-foreground dark:text-primary"
                            : "bg-destructive/10 text-destructive"
                    return (
                      <Badge
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums",
                          tone
                        )}
                      >
                        {pct.toFixed(2)}%
                      </Badge>
                    )
                  })()}
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
                    const cfg = statusConfig[k]
                    return (
                      <div
                        key={k}
                        className={cn("rounded-lg p-1.5 text-center", cfg.bg)}
                      >
                        <p
                          className={cn(
                            "text-[9px] font-black uppercase",
                            cfg.text
                          )}
                        >
                          {cfg.short}
                        </p>
                        <p
                          className={cn(
                            "text-sm font-black tabular-nums",
                            cfg.text
                          )}
                        >
                          {s[k]}
                        </p>
                      </div>
                    )
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

// ─── POIN TAB (with detail drawer) ───────────────────────
type PointRow = {
  id: number
  name: string
  nis: string
  classroom: string
  violation_points: number
  reward_points: number
  total_points: number
}

type DetailEntry = { id: number; name: string; points: number; date: string }

function TeacherPoinTab({ session }: { session: TeacherSession }) {
  const [data, setData] = useState<PointRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [detailStudent, setDetailStudent] = useState<PointRow | null>(null)
  const [detail, setDetail] = useState<{
    violations: DetailEntry[]
    rewards: DetailEntry[]
  } | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  useEffect(() => {
    if (!session.classroom_id) return
    fetch(`/api/reports/points?classroom_id=${session.classroom_id}`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setData)
      .finally(() => setIsLoading(false))
  }, [session.classroom_id])

  const totals = useMemo(() => {
    return data.reduce(
      (acc, s) => ({
        violation: acc.violation + s.violation_points,
        reward: acc.reward + s.reward_points,
      }),
      { violation: 0, reward: 0 }
    )
  }, [data])

  async function openDetail(student: PointRow) {
    setDetailStudent(student)
    setLoadingDetail(true)
    setDetail(null)
    try {
      const res = await fetch(
        `/api/reports/student-detail?student_id=${student.id}`
      )
      if (res.ok) {
        const d = await res.json()
        setDetail({
          violations: [...d.violations].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          ),
          rewards: [...d.rewards].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          ),
        })
      }
    } catch {
      // silent
    } finally {
      setLoadingDetail(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="relative overflow-hidden rounded-b-[2rem] bg-primary px-5 pt-6 pb-6 text-primary-foreground">
        <div className="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-foreground/5" />
        <div className="relative">
          <SchoolHeroInfo />
          <p className="text-[10px] font-black tracking-wider uppercase opacity-90">
            Poin Siswa
          </p>
          <h1 className="mt-1 text-lg font-black tracking-tight">
            Pelanggaran & Reward
          </h1>
          <p className="mt-0.5 text-[11px] font-semibold opacity-90">
            Tap siswa untuk lihat rincian
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5">
        {/* Totals */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl border bg-card p-3 shadow-sm">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                <XCircleIcon className="size-4" />
              </div>
              <p className="text-[10px] font-black tracking-wider text-muted-foreground uppercase">
                Total Pelanggaran
              </p>
            </div>
            <p className="mt-2 text-2xl font-black text-destructive tabular-nums">
              {totals.violation}
            </p>
          </div>
          <div className="rounded-2xl border bg-card p-3 shadow-sm">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-attendance-present/10 text-attendance-present">
                <TrophyIcon className="size-4" />
              </div>
              <p className="text-[10px] font-black tracking-wider text-muted-foreground uppercase">
                Total Reward
              </p>
            </div>
            <p className="mt-2 text-2xl font-black text-attendance-present tabular-nums">
              {totals.reward}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : data.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Belum ada data.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => openDetail(s)}
                  className="flex w-full items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]"
                >
                  <div className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-xs font-black text-primary-foreground dark:text-primary">
                    {s.name
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{s.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      NIS {s.nis}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-black text-destructive tabular-nums">
                      -{s.violation_points}
                    </Badge>
                    <Badge className="rounded-full bg-attendance-present/10 px-2 py-0.5 text-[10px] font-black text-attendance-present tabular-nums">
                      +{s.reward_points}
                    </Badge>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Detail drawer */}
      <Drawer
        open={!!detailStudent}
        onOpenChange={(open) => !open && setDetailStudent(null)}
      >
        <DrawerContent className="max-h-[85vh]">
          <DrawerHeader>
            <DrawerTitle className="text-base font-black tracking-tight">
              {detailStudent?.name}
            </DrawerTitle>
            <p className="text-[11px] font-bold text-muted-foreground">
              NIS {detailStudent?.nis} · {detailStudent?.classroom}
            </p>
          </DrawerHeader>
          <div className="flex flex-col gap-3 overflow-y-auto px-4 pb-6">
            {loadingDetail ? (
              <div className="flex items-center justify-center py-8">
                <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {/* Violations */}
                <div>
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex size-6 items-center justify-center rounded-md bg-destructive/10 text-destructive">
                      <XCircleIcon className="size-3.5" />
                    </div>
                    <p className="text-[11px] font-black tracking-wider text-muted-foreground uppercase">
                      Pelanggaran ({detail?.violations.length ?? 0})
                    </p>
                  </div>
                  {detail?.violations.length ? (
                    <ul className="flex flex-col gap-1.5">
                      {detail.violations.map((v) => (
                        <li
                          key={v.id}
                          className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2 shadow-sm"
                        >
                          <AlertCircleIcon className="size-4 shrink-0 text-destructive" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold">
                              {v.name}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {formatDateID(v.date)}
                            </p>
                          </div>
                          <Badge className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-black text-destructive tabular-nums">
                            +{v.points}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-xl border border-dashed bg-muted/30 py-3 text-center text-[11px] font-bold text-muted-foreground">
                      Tidak ada pelanggaran
                    </p>
                  )}
                </div>

                {/* Rewards */}
                <div>
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex size-6 items-center justify-center rounded-md bg-attendance-present/10 text-attendance-present">
                      <TrophyIcon className="size-3.5" />
                    </div>
                    <p className="text-[11px] font-black tracking-wider text-muted-foreground uppercase">
                      Reward ({detail?.rewards.length ?? 0})
                    </p>
                  </div>
                  {detail?.rewards.length ? (
                    <ul className="flex flex-col gap-1.5">
                      {detail.rewards.map((r) => (
                        <li
                          key={r.id}
                          className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2 shadow-sm"
                        >
                          <TrophyIcon className="size-4 shrink-0 text-attendance-present" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold">
                              {r.name}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {formatDateID(r.date)}
                            </p>
                          </div>
                          <Badge className="rounded-full bg-attendance-present/10 px-2 py-0.5 text-[10px] font-black text-attendance-present tabular-nums">
                            -{r.points}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-xl border border-dashed bg-muted/30 py-3 text-center text-[11px] font-bold text-muted-foreground">
                      Tidak ada reward
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}

// ─── PROFILE TAB ─────────────────────────────────────────
function TeacherProfileTab({
  session,
  onLogout,
}: {
  session: TeacherSession
  onLogout: () => void
}) {
  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="relative overflow-hidden rounded-b-[2rem] bg-primary px-5 pt-6 pb-10 text-primary-foreground">
        <div className="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-foreground/5" />
        <div className="relative flex flex-col pt-4">
          <div className="-mt-4">
            <SchoolHeroInfo />
          </div>
          <div className="flex flex-col items-center">
            <div className="flex size-20 items-center justify-center rounded-full border-4 border-background/30 bg-background text-2xl font-black text-primary-foreground shadow-2xl dark:text-primary">
              {session.name
                .split(" ")
                .slice(0, 2)
                .map((w) => w[0])
                .join("")
                .toUpperCase()}
            </div>
            <h2 className="mt-3 text-lg font-black tracking-tight">
              {session.name}
            </h2>
            <p className="mt-0.5 text-[11px] font-semibold opacity-90">
              NIP {session.nip}
            </p>
            <Badge className="mt-2 rounded-full bg-background/20 px-3 py-0.5 text-[10px] font-black text-primary-foreground backdrop-blur hover:bg-background/20">
              <UsersIcon className="size-3" />
              {session.classroom_name || "-"}
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5">
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <header className="flex items-center gap-2 border-b border-border/60 bg-muted/30 px-3 py-2">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary-foreground dark:text-primary">
              <UserIcon className="size-3.5" />
            </div>
            <h3 className="text-xs font-black tracking-tight">Data Guru</h3>
          </header>
          <div className="divide-y divide-border/60">
            <div className="px-3 py-2.5">
              <p className="text-[10px] font-black text-muted-foreground uppercase">
                Nama
              </p>
              <p className="text-xs font-bold">{session.name}</p>
            </div>
            <div className="px-3 py-2.5">
              <p className="text-[10px] font-black text-muted-foreground uppercase">
                NIP
              </p>
              <p className="text-xs font-bold">{session.nip}</p>
            </div>
            <div className="px-3 py-2.5">
              <p className="text-[10px] font-black text-muted-foreground uppercase">
                Wali Kelas
              </p>
              <p className="text-xs font-bold">
                {session.classroom_name || "-"}
              </p>
            </div>
          </div>
        </section>

        <button
          type="button"
          onClick={onLogout}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 text-sm font-black text-destructive shadow-sm transition hover:bg-destructive/10"
        >
          <LogOutIcon className="size-4" />
          Keluar
        </button>
      </div>
    </div>
  )
}

// ─── Helpers ─────────────────────────────────────────────
function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

function getGreeting() {
  const h = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      hour12: false,
    })
      .formatToParts(new Date())
      .find((p) => p.type === "hour")?.value ?? "12"
  )
  if (h >= 3 && h < 11) return "Selamat Pagi"
  if (h >= 11 && h < 15) return "Selamat Siang"
  if (h >= 15 && h < 18) return "Selamat Sore"
  return "Selamat Malam"
}

function formatDateID(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value))
}
