"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import {
  AlertCircleIcon,
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  BellIcon,
  CalendarDaysIcon,
  CalendarCheckIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ClockIcon,
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  HandIcon,
  HeartPulseIcon,
  HistoryIcon,
  HomeIcon,
  KeyRoundIcon,
  Loader2Icon,
  LogOutIcon,
  MailIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  SparklesIcon,
  Trash2Icon,
  TrophyIcon,
  UserIcon,
  UserRoundIcon,
  UsersIcon,
  XCircleIcon,
} from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

const storageKey = "rekapin-teacher-session"

const SCHOOL_INFO = {
  name: "SMAN 1 BANTARUJEG",
}

type TeacherSession = {
  id: string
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

type TeacherTab = "home" | "rekap" | "kegiatan" | "poin" | "cbt" | "profile"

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
    text: "text-attendance-sick",
    bg: "bg-attendance-sick/10",
    ring: "ring-attendance-sick/20",
    solid: "bg-attendance-sick text-attendance-sick-foreground",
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

  async function handleLogin(e: FormEvent) {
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
      <main className="guru-page flex min-h-svh items-center justify-center bg-muted/40">
        <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
      </main>
    )
  }

  if (!session) {
    return (
      <main className="guru-page min-h-svh bg-background font-sans text-foreground sm:px-4 sm:py-8">
        <div className="mx-auto flex min-h-svh w-full max-w-[430px] flex-col overflow-hidden bg-background sm:max-h-[920px] sm:min-h-[850px] sm:rounded-[2.5rem] sm:border sm:border-border/60 sm:shadow-2xl sm:shadow-foreground/10">
          {/* Header: logo + jam */}
          <div className="flex items-center justify-between px-6 pt-6 pb-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <Image
                src="/logo.png"
                alt=""
                width={24}
                height={24}
                className="size-6 shrink-0 object-contain"
              />
              <span className="truncate text-[11px] font-semibold tracking-tight text-muted-foreground">
                {SCHOOL_INFO.name} · Portal Guru
              </span>
            </div>
            <LoginClock />
          </div>

          {/* Editorial Hero */}
          <section className="relative flex flex-col px-6 pt-4 pb-8">
            <div className="relative -mx-6 min-h-[220px] flex-1">
              <Image
                src="/img/login-guru.webp"
                alt="Ilustrasi guru melakukan absensi"
                fill
                sizes="(max-width: 430px) 100vw, 430px"
                className="object-contain object-bottom"
                priority
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-card to-transparent" />
            </div>

            <div>
              <p className="text-[11px] font-medium tracking-[0.2em] text-primary uppercase">
                Absensi · Rekap · Poin
              </p>
              <h1 className="mt-3 text-[2.25rem] leading-[1.1] font-bold tracking-tight text-balance text-foreground">
                {SCHOOL_INFO.name}
              </h1>
              <p className="mt-3 max-w-[85%] text-sm leading-relaxed text-muted-foreground">
                Portal untuk mengelola absensi kelas, rekap, dan poin siswa —
                cepat dan akurat.
              </p>
              <span className="mt-5 inline-block text-xs font-medium text-muted-foreground">
                {new Intl.DateTimeFormat("id-ID", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                }).format(new Date())}
              </span>
            </div>
          </section>

          {/* Form */}
          <form
            onSubmit={handleLogin}
            className="flex flex-col gap-5 border-t bg-card px-6 pt-6 pb-7"
          >
            <div className="space-y-2">
              <label
                htmlFor="nip-input"
                className="block text-xs font-semibold tracking-wide text-foreground"
              >
                NIP Guru
              </label>
              <div className="relative">
                <UserRoundIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="nip-input"
                  aria-label="Masukkan NIP Anda"
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  inputMode="numeric"
                  autoComplete="username"
                  placeholder="Masukkan NIP"
                  className="h-13 rounded-lg border-border/70 bg-background pr-4 pl-10 text-base font-medium shadow-none placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-primary"
                  required
                />
              </div>
              <p className="text-[11px] font-medium text-muted-foreground">
                Gunakan NIP yang terdaftar.
              </p>
            </div>

            <Button
              id="guru-login-btn"
              type="submit"
              disabled={isLoggingIn}
              className="h-13 w-full rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-none transition-all hover:bg-primary/90 active:scale-[0.99]"
            >
              {isLoggingIn ? (
                <span className="flex items-center gap-2">
                  <Loader2Icon className="size-4 animate-spin" />
                  Memverifikasi...
                </span>
              ) : (
                "Masuk ke Portal"
              )}
            </Button>

            <div className="flex items-center justify-center pt-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-9 text-xs font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                asChild
              >
                <Link href="/" className="flex items-center gap-1.5">
                  <ChevronLeftIcon className="size-3.5" />
                  Kembali ke Portal Siswa
                </Link>
              </Button>
            </div>
          </form>
        </div>
      </main>
    )
  }

  return <TeacherPortal session={session} onLogout={handleLogout} />
}

function useClockTime() {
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
  const hour = parts.find((p) => p.type === "hour")?.value ?? "00"
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00"
  const second = parts.find((p) => p.type === "second")?.value ?? "00"
  return `${hour}:${minute}:${second}`
}

/** Versi mobile — standalone pill dengan icon */
function LoginClock() {
  const time = useClockTime()
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 py-1 text-[10px] font-black text-foreground tabular-nums shadow-sm">
      <ClockIcon className="size-3" />
      {time}
    </span>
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
    <main className="guru-page min-h-svh bg-muted/40 font-sans text-foreground">
      <div className="mx-auto flex min-h-svh w-full max-w-[430px] flex-col bg-background pb-20 sm:my-6 sm:min-h-[calc(100svh-3rem)] sm:rounded-[2.5rem] sm:border sm:shadow-2xl sm:shadow-foreground/10">
        {activeTab === "home" && <TeacherHomeTab session={session} />}
        {activeTab === "rekap" && <TeacherRekapTab session={session} />}
        {activeTab === "kegiatan" && <TeacherKegiatanTab session={session} />}
        {activeTab === "poin" && <TeacherPoinTab session={session} />}
        {activeTab === "cbt" && <TeacherCbtTab session={session} />}
        {activeTab === "profile" && (
          <TeacherProfileTab session={session} onLogout={onLogout} />
        )}

        <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-[430px] justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <div className="pointer-events-auto flex w-full items-center justify-around border border-border/60 bg-card/85 py-1 shadow-lg shadow-foreground/5 backdrop-blur-xl">
            {(
              [
                { key: "home", label: "Beranda", icon: HomeIcon },
                { key: "rekap", label: "Rekap", icon: HistoryIcon },
                { key: "kegiatan", label: "Kegiatan", icon: CalendarCheckIcon },
                { key: "poin", label: "Poin", icon: SparklesIcon },
                { key: "cbt", label: "CBT", icon: KeyRoundIcon },
                { key: "profile", label: "Profil", icon: UserIcon },
              ] as const
            )
              .filter((tab) => tab.key !== "cbt")
              .map((tab) => {
                const Icon = tab.icon
                const isActive = activeTab === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={cn(
                      "flex flex-col items-center gap-1 px-3 py-1.5 text-[10px] font-medium text-muted-foreground transition-colors active:scale-95",
                      isActive && "font-semibold text-primary"
                    )}
                    aria-pressed={isActive}
                  >
                    <span className="relative flex flex-col items-center gap-1">
                      {isActive ? (
                        <span className="absolute -top-1.5 h-0.5 w-6 rounded-full bg-primary" />
                      ) : null}
                      <Icon className="size-4" />
                    </span>
                    <span className="leading-none tracking-tight">
                      {tab.label}
                    </span>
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
  const [query, setQuery] = useState("")
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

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
    let list = students.filter((s) => s.status?.toLowerCase() === filter)
    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          String(s.nis ?? "")
            .toLowerCase()
            .includes(q)
      )
    }
    return list
  }, [students, filter, query])

  const initials = session.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()

  const homeSegments =
    stats.total > 0
      ? (["hadir", "sakit", "izin", "alfa"] as const).map((k) => ({
          key: k,
          color: statusBarColor(k),
          width: (stats[k] / stats.total) * 100,
        }))
      : []

  const { hour, minute, second } = useMemo(() => splitClock(now), [now])

  const allDone = stats.belum === 0 && stats.total > 0
  const statusPill = allDone
    ? { label: "Semua siswa sudah absen", icon: CheckCircle2Icon }
    : stats.total > 0
      ? { label: `${progress}% sudah absen`, icon: CheckCircle2Icon }
      : { label: "Belum ada absensi", icon: ClockIcon }

  const statusIcons: Record<Status, typeof CheckCircle2Icon> = {
    hadir: CheckCircle2Icon,
    sakit: HeartPulseIcon,
    izin: MailIcon,
    alfa: XCircleIcon,
  }

  return (
    <div className="flex flex-col gap-6 px-6 pt-4 pb-6">
      {/* GreetingHeader */}
      <header className="flex items-center gap-3 pt-3 pb-1">
        <button
          type="button"
          className="shrink-0 rounded-full transition active:scale-95"
        >
          <Avatar className="size-11 border border-border/70 shadow-sm">
            <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium tracking-[0.18em] text-muted-foreground uppercase">
            Selamat datang
          </p>
          <div className="mt-0.5 flex items-center gap-2">
            <h1 className="truncate text-lg font-bold tracking-tight text-foreground">
              {session.name}
            </h1>
            {session.classroom_name ? (
              <span className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {session.classroom_name}
              </span>
            ) : null}
          </div>
        </div>
        <Button
          variant="outline"
          size="icon"
          className="size-9 shrink-0 rounded-full border-border/60 bg-card/80 hover:bg-muted"
          aria-label="Notifikasi"
        >
          <BellIcon className="size-4 text-muted-foreground" />
        </Button>
      </header>

      {/* Hero: live state + progress ring */}
      <section className="overflow-hidden rounded-3xl border border-border/70 bg-card">
        <div className="flex items-start justify-between gap-4 border-b border-border/70 p-4 pb-3.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
              Absensi · {formatShortDate(date)}
            </p>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-attendance-present" />
              <h1 className="text-2xl leading-none font-black tracking-tight text-foreground">
                {statusPill.label}
              </h1>
            </div>
            <p className="mt-1.5 text-[11px] font-semibold text-muted-foreground tabular-nums">
              {stats.total - stats.belum} dari {stats.total} siswa tercatat
            </p>
          </div>
          <div className="relative flex size-16 shrink-0 items-center justify-center">
            <div className="absolute inset-0">
              <svg viewBox="0 0 40 40" className="size-full -rotate-90">
                <circle
                  cx="20"
                  cy="20"
                  r="17"
                  fill="none"
                  strokeWidth="4"
                  className="stroke-border/70"
                />
                <circle
                  cx="20"
                  cy="20"
                  r="17"
                  fill="none"
                  strokeWidth="4"
                  strokeLinecap="round"
                  className="stroke-primary transition-all duration-500"
                  strokeDasharray={`${(progress / 100) * 106.8} 106.8`}
                />
              </svg>
            </div>
            <div className="relative text-center">
              <p className="text-sm leading-none font-black tracking-tight text-foreground tabular-nums">
                {progress}%
              </p>
              <p className="mt-0.5 text-[9px] font-semibold text-muted-foreground uppercase">
                tercatat
              </p>
            </div>
          </div>
        </div>
        <div className="flex h-2.5 w-full">
          {homeSegments.map((seg) => (
            <div
              key={seg.key}
              className="h-full transition-all"
              style={{ width: `${seg.width}%`, backgroundColor: seg.color }}
            />
          ))}
        </div>
      </section>

      {/* Live clock */}
      <section className="flex items-center justify-between rounded-2xl border border-border/70 bg-card px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <span className="size-1.5 animate-pulse rounded-full bg-attendance-present" />
          Waktu Jakarta
        </div>
        <p className="text-lg leading-none font-black tracking-tight text-foreground tabular-nums">
          {hour}
          <span className="mx-0.5 text-muted-foreground">:</span>
          {minute}
          <span className="mx-0.5 text-muted-foreground">:</span>
          {second}
          <span className="ml-1.5 text-[10px] font-bold text-muted-foreground">
            WIB
          </span>
        </p>
      </section>

      {/* Stats strip */}
      <section className="grid grid-cols-4 divide-x divide-border/70 border-b border-border/80">
        {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
          const cfg = statusConfig[k]
          const isActive = filter === k
          return (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(isActive ? "all" : k)}
              className={cn("px-2 py-4 text-center", isActive && "bg-muted/40")}
            >
              <p
                className={cn(
                  "text-2xl leading-none font-black tracking-tight tabular-nums",
                  isActive ? cfg.text : "text-foreground"
                )}
              >
                {stats[k]}
              </p>
              <p
                className={cn(
                  "mt-1 text-[10px] font-semibold tracking-wide uppercase",
                  isActive ? cfg.text : "text-muted-foreground"
                )}
              >
                {cfg.label}
              </p>
            </button>
          )
        })}
      </section>

      {/* Date bar + search */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="date"
              value={date}
              max={getJakartaDate()}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 w-full rounded-xl border border-border/60 bg-card pr-3 pl-9 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              "h-11 rounded-xl border-border/60 px-3 text-xs font-semibold",
              date === getJakartaDate()
                ? "border-primary/40 text-primary hover:bg-primary/5"
                : "text-muted-foreground hover:text-foreground"
            )}
            onClick={() => setDate(getJakartaDate())}
          >
            Hari ini
          </Button>
        </div>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama / NIS"
            className="h-11 w-full rounded-xl border border-border/70 bg-card pr-3 pl-9 text-xs font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-primary/50 focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>
      </section>

      {/* Belum absen chip */}
      {stats.belum > 0 ? (
        <button
          type="button"
          onClick={() => setFilter(filter === "belum" ? "all" : "belum")}
          className={cn(
            "flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors",
            filter === "belum"
              ? "border-foreground bg-foreground text-background"
              : "border-dashed border-border/80 bg-card/50 hover:bg-muted/40"
          )}
        >
          <span className="flex items-center gap-2 text-xs font-bold">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <ClockIcon className="size-3.5" />
            </span>
            Belum absen
          </span>
          <span className="text-sm font-black tabular-nums">{stats.belum}</span>
        </button>
      ) : null}

      {filter !== "all" || query ? (
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {filteredStudents.length} siswa · {filter}
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter("all")
              setQuery("")
            }}
            className="text-[11px] font-semibold text-primary hover:underline"
          >
            Reset
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="flex flex-col items-center gap-2 py-12">
          <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
          <p className="text-xs text-muted-foreground">Memuat data…</p>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="flex flex-col items-center gap-3 border-y border-dashed border-border/60 py-10 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <UsersIcon className="size-5" />
          </div>
          <p className="text-sm font-bold text-foreground">Tidak ada siswa</p>
        </div>
      ) : (
        <div>
          <div className="mb-3 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted text-[9px]">
              <HandIcon className="size-2.5" />
            </span>
            Tap salah satu status untuk menandai absensi siswa
          </div>

          <ul className="divide-y divide-border/70 border-y border-border/80">
            {filteredStudents.map((s) => {
              const currentStatus = s.status?.toLowerCase() as
                | Status
                | undefined
              const cfg = currentStatus ? statusConfig[currentStatus] : null
              return (
                <li key={s.id} className="py-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold",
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
                      <p className="truncate text-sm font-semibold text-foreground">
                        {s.name}
                      </p>
                      <p className="truncate text-[11px] font-medium text-muted-foreground">
                        {s.nis}
                        {s.attendance_time ? ` · ${s.attendance_time} WIB` : ""}
                      </p>
                    </div>
                    {cfg ? (
                      <span
                        className={cn(
                          "shrink-0 text-[11px] font-bold tracking-wide uppercase",
                          cfg.text
                        )}
                      >
                        {s.status}
                      </span>
                    ) : (
                      <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                        —
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                    {(["hadir", "sakit", "izin", "alfa"] as const).map(
                      (status) => {
                        const isActive = currentStatus === status
                        const sCfg = statusConfig[status]
                        const StatusIcon = statusIcons[status]
                        return (
                          <button
                            key={status}
                            type="button"
                            disabled={actionLoading === s.id}
                            onClick={() => markStatus(s.id, status)}
                            aria-pressed={isActive}
                            className={cn(
                              "flex h-10 flex-col items-center justify-center gap-0.5 rounded-lg border text-[10px] font-semibold transition-all active:scale-[0.97]",
                              isActive
                                ? cn(sCfg.solid, "border-transparent shadow-sm")
                                : "border-border/70 bg-card text-muted-foreground shadow-sm shadow-foreground/[0.03] hover:border-foreground/30 hover:bg-muted hover:text-foreground"
                            )}
                          >
                            {actionLoading === s.id ? (
                              <Loader2Icon className="size-3.5 animate-spin" />
                            ) : (
                              <>
                                <StatusIcon className="size-3.5" />
                                {sCfg.label}
                              </>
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
        </div>
      )}
    </div>
  )
}

// ─── REKAP TAB (with date range) ─────────────────────────
const isPerfect = (s: {
  hadir: number
  sakit: number
  izin: number
  alfa: number
}) => s.alfa === 0 && s.izin === 0 && s.sakit === 0

const hasRemark = (s: {
  hadir: number
  sakit: number
  izin: number
  alfa: number
}) => s.izin > 0 || s.sakit > 0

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
          `/api/admin/rekap?classroom_id=${session.classroom_id}&start_date=${startDate}&end_date=${endDate}`
        )
        const json = res.ok ? await res.json() : { classrooms: [] }
        if (!cancelled) {
          const students =
            json.classrooms?.[0]?.students?.map(
              (s: Record<string, unknown>) => ({
                id: s.student_id as number,
                name: s.student_name as string,
                nis: (s.nis as string) ?? "",
                hadir: s.hadir as number,
                sakit: s.sakit as number,
                izin: s.izin as number,
                alfa: s.alfa as number,
              })
            ) ?? []
          setData(students)
        }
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

  const totalDays = totals.hadir + totals.sakit + totals.izin + totals.alfa
  const attendanceRate =
    totalDays > 0 ? Math.round((totals.hadir / totalDays) * 100) : 0

  const streakLabel =
    attendanceRate >= 90
      ? "Rajin banget!"
      : attendanceRate >= 75
        ? "Lumayan rajin"
        : attendanceRate >= 50
          ? "Harus semangat"
          : "Ayo lebih rajin"
  const StreakIcon =
    attendanceRate >= 75
      ? SparklesIcon
      : attendanceRate >= 50
        ? ClockIcon
        : XCircleIcon

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<"all" | "perfect" | "izin" | "alfa">(
    "all"
  )
  const [sortOrder, setSortOrder] = useState<"best" | "worst" | "name">("best")

  const counts = useMemo(() => {
    return {
      perfect: data.filter(isPerfect).length,
      izin: data.filter(hasRemark).length,
      alfa: data.filter((s) => s.alfa > 0).length,
    }
  }, [data])

  const filtered = useMemo(() => {
    let list = data
    if (filter === "perfect") list = list.filter(isPerfect)
    else if (filter === "izin") list = list.filter(hasRemark)
    else if (filter === "alfa") list = list.filter((s) => s.alfa > 0)

    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          String(s.nis ?? "")
            .toLowerCase()
            .includes(q)
      )
    }

    const sorted = [...list]
    if (sortOrder === "best") {
      sorted.sort((a, b) => {
        const ap = a.hadir + a.sakit + a.izin + a.alfa
        const bp = b.hadir + b.sakit + b.izin + b.alfa
        const ar = ap > 0 ? (a.hadir / ap) * 100 : 0
        const br = bp > 0 ? (b.hadir / bp) * 100 : 0
        return br - ar || ap - bp
      })
    } else if (sortOrder === "worst") {
      sorted.sort((a, b) => {
        const ap = a.hadir + a.sakit + a.izin + a.alfa
        const bp = b.hadir + b.sakit + b.izin + b.alfa
        const ar = ap > 0 ? (a.hadir / ap) * 100 : 0
        const br = bp > 0 ? (b.hadir / bp) * 100 : 0
        return ar - br
      })
    } else {
      sorted.sort((a, b) => a.name.localeCompare(b.name))
    }
    return sorted
  }, [data, filter, query, sortOrder])

  const statusSegments =
    totalDays > 0
      ? (["hadir", "sakit", "izin", "alfa"] as const).map((k) => ({
          key: k,
          cfg: statusConfig[k],
          color: statusBarColor(k),
          width: ((totals[k] as number) / totalDays) * 100,
        }))
      : []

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
    <div className="flex flex-col gap-6 px-6 pt-4 pb-6">
      {/* Header */}
      <header>
        <div className="flex items-center justify-between">
          <span className="size-9" aria-hidden="true" />
          <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Rekap Absensi
          </p>
          <span className="size-9" aria-hidden="true" />
        </div>

        <div className="mt-5 flex items-end justify-between gap-3 border-b border-border/80 pb-4">
          <div>
            <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
              Kehadiran {session.classroom_name || "Kelas"}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
              {formatShortDate(startDate)} — {formatShortDate(endDate)}
            </h1>
          </div>
          <span className="shrink-0 rounded-full border border-border/70 bg-card px-2.5 py-1 text-[10px] font-semibold text-muted-foreground tabular-nums">
            {data.length} siswa
          </span>
        </div>
      </header>

      {/* Hero summary */}
      <section className="overflow-hidden rounded-3xl border border-border/70 bg-card">
        <div className="flex items-start justify-between gap-4 border-b border-border/70 p-4 pb-3.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
              Tingkat Kehadiran
            </p>
            <p className="mt-1.5 text-4xl leading-none font-black tracking-tight text-foreground tabular-nums">
              {attendanceRate}%
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1 pt-1">
            <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <StreakIcon className="size-4 text-muted-foreground" />
              {streakLabel}
            </p>
            <p className="text-[10px] font-semibold text-muted-foreground tabular-nums">
              {totalDays} catatan dari {data.length} siswa
            </p>
          </div>
        </div>

        {/* Status composition */}
        <div className="flex h-2.5 w-full">
          {statusSegments.map((seg) => (
            <div
              key={seg.key}
              className="h-full transition-all"
              style={{
                width: `${seg.width}%`,
                backgroundColor: seg.color,
              }}
              title={seg.cfg.label}
            />
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
            const cfg = statusConfig[k]
            return (
              <div key={k} className="flex flex-col items-start gap-0.5">
                <span
                  className={cn(
                    "text-lg leading-none font-black tabular-nums",
                    cfg.text
                  )}
                >
                  {totals[k]}
                </span>
                <span
                  className={cn("text-[9px] font-semibold uppercase", cfg.text)}
                >
                  {cfg.label}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      {/* Date control */}
      <section className="rounded-3xl border border-border/70 bg-card p-3">
        <div className="grid grid-cols-3 gap-1.5">
          {(["today", "week", "month"] as const).map((p) => {
            const isActive =
              startDate ===
              (p === "today"
                ? today
                : p === "week"
                  ? (() => {
                      const d = new Date(today + "T00:00:00+07:00")
                      d.setDate(d.getDate() - 6)
                      return d.toISOString().slice(0, 10)
                    })()
                  : firstOfMonth)
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPreset(p)}
                className={cn(
                  "h-9 rounded-xl text-[11px] font-bold transition-colors active:scale-[0.98]",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:bg-muted"
                )}
              >
                {p === "today"
                  ? "Hari Ini"
                  : p === "week"
                    ? "7 Hari"
                    : "Bulan Ini"}
              </button>
            )
          })}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <div className="relative flex-1">
            <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="date"
              value={startDate}
              max={endDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-border/60 bg-background pr-3 pl-9 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>
          <span className="text-xs font-semibold text-muted-foreground">—</span>
          <div className="relative flex-1">
            <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="date"
              value={endDate}
              min={startDate}
              max={today}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-border/60 bg-background pr-3 pl-9 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Insight chips */}
      <section className="grid grid-cols-3 gap-2">
        {(
          [
            {
              key: "perfect",
              label: "Sempurna",
              value: counts.perfect,
              cls: "text-attendance-present",
            },
            {
              key: "izin",
              label: "Izin/Sakit",
              value: counts.izin,
              cls: "text-primary",
            },
            {
              key: "alfa",
              label: "Pernah Alfa",
              value: counts.alfa,
              cls: "text-destructive",
            },
          ] as const
        ).map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setFilter(filter === c.key ? "all" : c.key)}
            className={cn(
              "flex flex-col items-start gap-1 rounded-2xl border px-3 py-2.5 text-left transition-colors active:scale-[0.98]",
              filter === c.key
                ? "border-foreground bg-foreground text-background"
                : "border-border/70 bg-card hover:bg-muted/40"
            )}
          >
            <span
              className={cn(
                "text-xl leading-none font-black tabular-nums",
                filter === c.key ? "text-background" : c.cls
              )}
            >
              {c.value}
            </span>
            <span
              className={cn(
                "text-[10px] font-semibold tracking-wide uppercase",
                filter === c.key
                  ? "text-background/70"
                  : "text-muted-foreground"
              )}
            >
              {c.label}
            </span>
          </button>
        ))}
      </section>

      {/* Search + sort */}
      <section className="flex items-center gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama / NIS"
            className="h-10 w-full rounded-xl border border-border/70 bg-card pr-3 pl-9 text-xs font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-primary/50 focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>
        <div className="flex shrink-0 overflow-hidden rounded-xl border border-border/70 bg-card">
          {(
            [
              { key: "best", label: "Rutin", icon: ArrowUpIcon },
              { key: "worst", label: "Alfa", icon: ArrowDownIcon },
              { key: "name", label: "Nama", icon: null },
            ] as const
          ).map((s) => {
            const Icon = s.icon
            const isActive = sortOrder === s.key
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setSortOrder(s.key)}
                aria-pressed={isActive}
                className={cn(
                  "flex h-10 items-center gap-1 px-2.5 text-[10px] font-bold tracking-wide uppercase transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                )}
              >
                {Icon ? <Icon className="size-3.5" /> : null}
                {s.label}
              </button>
            )
          })}
        </div>
      </section>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : data.length === 0 ? (
        <div className="flex flex-col items-center gap-3 border-y border-dashed border-border/60 py-10 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <UsersIcon className="size-5" />
          </div>
          <p className="text-sm font-bold text-foreground">Belum ada data</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 border-y border-dashed border-border/60 py-10 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <SearchIcon className="size-5" />
          </div>
          <p className="text-sm font-bold text-foreground">Tidak ada siswa</p>
          <button
            type="button"
            onClick={() => {
              setQuery("")
              setFilter("all")
            }}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Reset filter
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-border/70 border-y border-border/80">
          {filtered.map((s, i) => {
            const psum = s.hadir + s.sakit + s.izin + s.alfa
            const pct = psum > 0 ? (s.hadir / psum) * 100 : 0
            const tone =
              pct >= 90
                ? "text-attendance-present"
                : pct >= 75
                  ? "text-primary"
                  : pct >= 50
                    ? "text-attendance-sick"
                    : "text-destructive"
            return (
              <li key={s.id} className="py-3">
                <div className="flex items-center gap-3">
                  <span className="w-5 shrink-0 text-center text-[11px] font-black text-muted-foreground tabular-nums">
                    {sortOrder === "name" ? "·" : i + 1}
                  </span>
                  <div
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      tone.replace("text-", "bg-") + "/10 " + tone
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
                    <p className="truncate text-sm font-semibold text-foreground">
                      {s.name}
                    </p>
                    <p className="truncate text-[11px] font-medium text-muted-foreground">
                      NIS {s.nis}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-xl px-2.5 py-1.5 text-sm font-black tabular-nums",
                      tone.replace("text-", "bg-") + "/10 " + tone
                    )}
                  >
                    {pct.toFixed(2)}%
                  </span>
                </div>
                <div className="mt-2.5 flex h-1.5 w-full gap-0.5 overflow-hidden">
                  {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
                    return (
                      <div
                        key={k}
                        className="h-full rounded-full"
                        style={{
                          width: `${barWidth(s, k, psum)}%`,
                          backgroundColor: statusBarColor(k),
                        }}
                      />
                    )
                  })}
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1">
                  {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
                    const cfg = statusConfig[k]
                    return (
                      <div
                        key={k}
                        className={cn(
                          "flex items-center justify-between rounded-lg px-2 py-1",
                          cfg.bg
                        )}
                      >
                        <span
                          className={cn(
                            "text-[10px] font-semibold uppercase",
                            cfg.text
                          )}
                        >
                          {cfg.short}
                        </span>
                        <span
                          className={cn(
                            "text-xs font-bold tabular-nums",
                            cfg.text
                          )}
                        >
                          {s[k]}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function barWidth(
  s: { hadir: number; sakit: number; izin: number; alfa: number },
  k: "hadir" | "sakit" | "izin" | "alfa",
  total: number
) {
  return total > 0 ? (s[k] / total) * 100 : 0
}

function statusBarColor(k: "hadir" | "sakit" | "izin" | "alfa") {
  const map = {
    hadir: "var(--attendance-present)",
    sakit: "var(--attendance-sick)",
    izin: "var(--attendance-permission)",
    alfa: "var(--destructive)",
  } as const
  return map[k]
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

type RewardType = {
  id: number
  name: string
  points: number
  category_id: number | null
  category_name: string | null
}

type Category = { id: number; name: string }

function TeacherKegiatanTab({ session }: { session: TeacherSession }) {
  const [items, setItems] = useState<{ id: number; name: string; activity_date: string; is_all_classes: boolean; stats: { hadir: number; total: number; belum: number } }[]>([])
  const [loading, setLoading] = useState(true)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [activeName, setActiveName] = useState("")
  const [detail, setDetail] = useState<{ id: number; name: string; nis: string | null; status: string | null; photo_url: string | null; latitude: number | null; longitude: number | null; attendance_time: string | null }[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [filter, setFilter] = useState<"all" | "hadir" | "belum">("all")
  const [imgPreview, setImgPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!session.classroom_id) { setLoading(false); return }
    fetch(`/api/guru-kegiatan?classroom_id=${session.classroom_id}`, { cache: "no-store" })
      .then((r) => r.json()).then((d) => setItems(d.activities || [])).catch(() => {}).finally(() => setLoading(false))
  }, [session.classroom_id])

  async function openDetail(aid: number, name: string) {
    setActiveId(aid)
    setActiveName(name)
    setDetailLoading(true)
    setFilter("all")
    try {
      const r = await fetch(`/api/guru-kegiatan-detail?activity_id=${aid}&classroom_id=${session.classroom_id}`, { cache: "no-store" })
      const d = await r.json()
      setDetail(d.students || [])
    } catch {} finally { setDetailLoading(false) }
  }

  function closeDetail() { setActiveId(null); setDetail([]); setFilter("all"); setImgPreview(null) }

  const filtered = useMemo(() => {
    if (filter === "hadir") return detail.filter((s) => s.status === "Hadir")
    if (filter === "belum") return detail.filter((s) => s.status !== "Hadir")
    return detail
  }, [detail, filter])

  const hadirCount = detail.filter((s) => s.status === "Hadir").length
  const belumCount = detail.length - hadirCount

  if (imgPreview) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-black" onClick={() => setImgPreview(null)}>
        <div className="flex items-center justify-between px-4 py-3">
          <button onClick={() => setImgPreview(null)} className="text-sm font-medium text-white">Tutup</button>
        </div>
        <div className="flex flex-1 items-center justify-center px-4">
          <img src={imgPreview} alt="Foto kehadiran" className="max-h-[80vh] max-w-full rounded-lg object-contain" />
        </div>
      </div>
    )
  }

  if (activeId) {
    return (
      <div className="flex flex-col pb-4">
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b bg-background px-5 py-3">
          <button onClick={closeDetail} className="rounded-full p-1 hover:bg-muted"><ArrowLeftIcon className="size-5" /></button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{activeName}</p>
            <p className="text-[11px] text-muted-foreground">{session.classroom_name} · {hadirCount} hadir / {belumCount} belum</p>
          </div>
        </div>
        <div className="flex gap-2 px-5 pt-3 pb-1">
          {(["all", "hadir", "belum"] as const).map((f) => {
            const label = f === "all" ? "Semua" : f === "hadir" ? "Hadir" : "Belum"
            const count = f === "all" ? detail.length : f === "hadir" ? hadirCount : belumCount
            return (
              <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${filter === f ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {label} ({count})
              </button>
            )
          })}
        </div>
        {detailLoading ? (
          <div className="flex items-center justify-center py-12"><Loader2Icon className="size-6 animate-spin text-muted-foreground" /></div>
        ) : !filtered.length ? (
          <div className="py-12 text-center text-sm text-muted-foreground">Tidak ada data</div>
        ) : (
          <div className="divide-y px-5">
            {filtered.map((s) => (
              <div key={s.id} className="flex items-center gap-3 py-3">
                <button onClick={() => s.photo_url && setImgPreview(s.photo_url)} className="size-10 shrink-0 overflow-hidden rounded-full bg-muted">
                  {s.photo_url ? <img src={s.photo_url} alt="" className="size-full object-cover" /> : <div className="flex size-full items-center justify-center text-xs font-bold text-muted-foreground">{s.name.charAt(0)}</div>}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{s.name}</p>
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    {s.status === "Hadir" ? (
                      <span className="text-emerald-600">✓ {s.attendance_time ? new Date(s.attendance_time).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : ""}</span>
                    ) : s.status ? (
                      <span className="text-orange-500">{s.status}</span>
                    ) : (
                      <span className="text-destructive">Belum absen</span>
                    )}
                  </div>
                </div>
                {s.photo_url && <span className="text-[10px] text-primary">📷</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (!session.classroom_id) return <div className="p-6 text-center text-sm text-muted-foreground">Belum ada kelas wali</div>
  if (loading) return <div className="flex items-center justify-center py-16"><Loader2Icon className="size-6 animate-spin text-muted-foreground" /></div>
  if (!items.length) return <div className="p-6 text-center"><CalendarCheckIcon className="mx-auto size-10 text-muted-foreground/40" /><p className="mt-3 text-sm font-semibold">Belum ada kegiatan</p><p className="text-xs text-muted-foreground">Kegiatan untuk kelas {session.classroom_name} akan muncul di sini</p></div>
  return (
    <div className="flex flex-col gap-4 p-5">
      <div className="flex items-center gap-2"><CalendarCheckIcon className="size-5 text-primary" /><h2 className="text-base font-bold">Kegiatan Kelas {session.classroom_name}</h2></div>
      {items.map((a) => (
        <button key={a.id} onClick={() => openDetail(a.id, a.name)} className="rounded-xl border bg-card p-4 text-left transition active:scale-[0.98]">
          <p className="text-sm font-semibold">{a.name}</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><ClockIcon className="size-3" /> {new Date(a.activity_date + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-emerald-500/10 py-2"><p className="text-lg font-bold text-emerald-600">{a.stats.hadir}</p><p className="text-[10px] text-emerald-600/70">Hadir</p></div>
            <div className="rounded-lg bg-orange-500/10 py-2"><p className="text-lg font-bold text-orange-600">{a.stats.belum}</p><p className="text-[10px] text-orange-600/70">Belum</p></div>
            <div className="rounded-lg bg-blue-500/10 py-2"><p className="text-lg font-bold text-blue-600">{a.stats.total}</p><p className="text-[10px] text-blue-600/70">Total</p></div>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${a.stats.total ? Math.round((a.stats.hadir / a.stats.total) * 100) : 0}%` }} /></div>
          <p className="mt-1 text-right text-[11px] text-muted-foreground">{a.stats.total ? Math.round((a.stats.hadir / a.stats.total) * 100) : 0}% hadir · Ketuk untuk detail →</p>
        </button>
      ))}
    </div>
  )
}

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
        total: acc.total + s.total_points,
      }),
      { violation: 0, reward: 0, total: 0 }
    )
  }, [data])

  const counts = useMemo(() => {
    return {
      pos: data.filter((s) => s.total_points > 0).length,
      neg: data.filter((s) => s.total_points < 0).length,
      zero: data.filter((s) => s.total_points === 0).length,
    }
  }, [data])

  const activity = totals.violation + totals.reward
  const rewardShare = activity > 0 ? (totals.reward / activity) * 100 : 0
  const violationShare = activity > 0 ? 100 - rewardShare : 0

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<"all" | "pos" | "neg" | "zero">("all")
  const [sortOrder, setSortOrder] = useState<"best" | "worst" | "name">("best")

  const filtered = useMemo(() => {
    let list = data
    if (filter === "pos") list = list.filter((s) => s.total_points > 0)
    else if (filter === "neg") list = list.filter((s) => s.total_points < 0)
    else if (filter === "zero") list = list.filter((s) => s.total_points === 0)

    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          String(s.nis ?? "")
            .toLowerCase()
            .includes(q)
      )
    }

    const sorted = [...list]
    if (sortOrder === "best") {
      sorted.sort((a, b) => b.total_points - a.total_points)
    } else if (sortOrder === "worst") {
      sorted.sort((a, b) => a.total_points - b.total_points)
    } else {
      sorted.sort((a, b) => a.name.localeCompare(b.name))
    }
    return sorted
  }, [data, filter, query, sortOrder])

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

  // ─── Beri Reward ───
  const [awardStudent, setAwardStudent] = useState<PointRow | null>(null)
  const [rewardTypes, setRewardTypes] = useState<RewardType[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [awardCategoryId, setAwardCategoryId] = useState<string>("all")
  const [awardTypeId, setAwardTypeId] = useState<string>("")
  const [awardDate, setAwardDate] = useState(getJakartaDate())
  const [loadingTypes, setLoadingTypes] = useState(false)
  const [submittingAward, setSubmittingAward] = useState(false)

  async function openAward(student: PointRow) {
    setAwardStudent(student)
    setAwardCategoryId("all")
    setAwardTypeId("")
    setAwardDate(getJakartaDate())
    if (rewardTypes.length === 0) {
      setLoadingTypes(true)
      try {
        const [typeRes, catRes] = await Promise.all([
          fetch("/api/reward-types"),
          fetch("/api/categories"),
        ])
        if (typeRes.ok) setRewardTypes(await typeRes.json())
        if (catRes.ok) setCategories(await catRes.json())
      } catch {
        // silent
      } finally {
        setLoadingTypes(false)
      }
    }
  }

  const filteredTypes = useMemo(() => {
    if (awardCategoryId === "all") return rewardTypes
    return rewardTypes.filter((t) => String(t.category_id) === awardCategoryId)
  }, [rewardTypes, awardCategoryId])

  const rewardCategories = useMemo(
    () =>
      categories.filter((c) =>
        ["Kegiatan", "Penghargaan Di Kelas", "Penghargaan Sekolah"].includes(
          c.name
        )
      ),
    [categories]
  )

  const selectedType = rewardTypes.find((t) => String(t.id) === awardTypeId)

  async function submitAward() {
    if (!awardStudent || !awardTypeId || !awardDate) return
    setSubmittingAward(true)
    try {
      const res = await fetch("/api/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reward_type_id: Number(awardTypeId),
          date: awardDate,
          student_ids: [awardStudent.id],
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal memberi reward")

      if (!data.inserted) {
        toast.error("Reward sudah diberikan untuk tanggal ini")
      } else {
        toast.success(
          `+${selectedType?.points ?? 0} poin untuk ${awardStudent.name}`
        )
      }
      setAwardStudent(null)

      // Refresh data + detail
      const [pointsRes, detailRes] = await Promise.all([
        fetch(`/api/reports/points?classroom_id=${session.classroom_id}`),
        detailStudent
          ? fetch(`/api/reports/student-detail?student_id=${detailStudent.id}`)
          : Promise.resolve(null),
      ])
      if (pointsRes.ok) setData(await pointsRes.json())
      if (detailRes && detailRes.ok) {
        const d = await detailRes.json()
        setDetail({
          violations: [...d.violations].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          ),
          rewards: [...d.rewards].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          ),
        })
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memberi reward")
    } finally {
      setSubmittingAward(false)
    }
  }

  return (
    <div className="flex flex-col gap-6 px-6 pt-4 pb-6">
      {/* Header */}
      <header>
        <div className="flex items-center justify-between">
          <span className="size-9" aria-hidden="true" />
          <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Poin Siswa
          </p>
          <span className="size-9" aria-hidden="true" />
        </div>

        <div className="mt-5 flex items-end justify-between gap-3 border-b border-border/80 pb-4">
          <div>
            <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
              Pelanggaran & Penghargaan
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
              {session.classroom_name || "Kelas"}
            </h1>
          </div>
          <span className="shrink-0 rounded-full border border-border/70 bg-card px-2.5 py-1 text-[10px] font-semibold text-muted-foreground tabular-nums">
            {data.length} siswa
          </span>
        </div>
      </header>

      {/* Hero summary */}
      <section className="overflow-hidden rounded-3xl border border-border/70 bg-card">
        <div className="flex items-start justify-between gap-4 border-b border-border/70 p-4 pb-3.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
              Total Poin Kelas
            </p>
            <p
              className={cn(
                "mt-1.5 text-4xl leading-none font-black tracking-tight tabular-nums",
                totals.total > 0
                  ? "text-attendance-present"
                  : totals.total < 0
                    ? "text-destructive"
                    : "text-foreground"
              )}
            >
              {pointLabel(totals.total)}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1 pt-1 text-xs font-bold tabular-nums">
            <span className="text-attendance-present">+{totals.reward}</span>
            <span className="text-destructive">-{totals.violation}</span>
          </div>
        </div>

        {/* Ratio bar */}
        <div className="flex h-2.5 w-full">
          <div
            className="h-full bg-attendance-present transition-all"
            style={{ width: `${rewardShare}%` }}
            title="Penghargaan"
          />
          <div
            className="h-full bg-destructive transition-all"
            style={{ width: `${violationShare}%` }}
            title="Pelanggaran"
          />
        </div>
        <div className="flex items-center justify-between px-4 py-3 text-[10px] font-semibold tracking-wide uppercase">
          <span className="text-attendance-present">
            Reward {rewardShare.toFixed(0)}%
          </span>
          <span className="text-destructive">
            Pelanggaran {violationShare.toFixed(0)}%
          </span>
        </div>
      </section>

      {/* Insight chips */}
      <section className="grid grid-cols-3 gap-2">
        {(
          [
            {
              key: "pos",
              label: "Positif Net",
              value: counts.pos,
              cls: "text-attendance-present",
            },
            {
              key: "neg",
              label: "Negatif Net",
              value: counts.neg,
              cls: "text-destructive",
            },
            {
              key: "zero",
              label: "Nol Poin",
              value: counts.zero,
              cls: "text-foreground",
            },
          ] as const
        ).map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setFilter(filter === c.key ? "all" : c.key)}
            className={cn(
              "flex flex-col items-start gap-1 rounded-2xl border px-3 py-2.5 text-left transition-colors active:scale-[0.98]",
              filter === c.key
                ? "border-foreground bg-foreground text-background"
                : "border-border/70 bg-card hover:bg-muted/40"
            )}
          >
            <span
              className={cn(
                "text-xl leading-none font-black tabular-nums",
                filter === c.key ? "text-background" : c.cls
              )}
            >
              {c.value}
            </span>
            <span
              className={cn(
                "text-[10px] font-semibold tracking-wide uppercase",
                filter === c.key
                  ? "text-background/70"
                  : "text-muted-foreground"
              )}
            >
              {c.label}
            </span>
          </button>
        ))}
      </section>

      {/* Search + sort */}
      <section className="flex items-center gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama / NIS"
            className="h-10 w-full rounded-xl border border-border/70 bg-card pr-3 pl-9 text-xs font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-primary/50 focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>
        <div className="flex shrink-0 overflow-hidden rounded-xl border border-border/70 bg-card">
          {(
            [
              { key: "best", label: "Best", icon: ArrowUpIcon },
              { key: "worst", label: "Worst", icon: ArrowDownIcon },
              { key: "name", label: "Nama", icon: null },
            ] as const
          ).map((s) => {
            const Icon = s.icon
            const isActive = sortOrder === s.key
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setSortOrder(s.key)}
                aria-pressed={isActive}
                className={cn(
                  "flex h-10 items-center gap-1 px-2.5 text-[10px] font-bold tracking-wide uppercase transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                )}
              >
                {Icon ? <Icon className="size-3.5" /> : null}
                {s.label}
              </button>
            )
          })}
        </div>
      </section>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : data.length === 0 ? (
        <div className="flex flex-col items-center gap-3 border-y border-dashed border-border/60 py-10 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <TrophyIcon className="size-5" />
          </div>
          <p className="text-sm font-bold text-foreground">Belum ada data</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 border-y border-dashed border-border/60 py-10 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <SearchIcon className="size-5" />
          </div>
          <p className="text-sm font-bold text-foreground">Tidak ada siswa</p>
          <button
            type="button"
            onClick={() => {
              setQuery("")
              setFilter("all")
            }}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Reset filter
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-border/70 border-y border-border/80">
          {filtered.map((s, i) => {
            const total = s.total_points
            const badge =
              total > 0
                ? "bg-attendance-present/10 text-attendance-present"
                : total < 0
                  ? "bg-destructive/10 text-destructive"
                  : "bg-muted text-muted-foreground"
            return (
              <li key={s.id}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => openDetail(s)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") openDetail(s)
                  }}
                  className="flex w-full cursor-pointer items-center gap-3 py-3 text-left transition-colors hover:bg-muted/30 active:scale-[0.99]"
                >
                  <span className="w-5 shrink-0 text-center text-[11px] font-black text-muted-foreground tabular-nums">
                    {sortOrder === "name" ? "·" : i + 1}
                  </span>
                  <div
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      total > 0
                        ? "bg-attendance-present/10 text-attendance-present"
                        : total < 0
                          ? "bg-destructive/10 text-destructive"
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
                    <p className="truncate text-sm font-semibold text-foreground">
                      {s.name}
                    </p>
                    <div className="flex items-center gap-1.5 truncate">
                      <p className="truncate text-[11px] font-medium text-muted-foreground">
                        NIS {s.nis}
                      </p>
                      {s.violation_points > 0 ? (
                        <span className="text-[10px] font-bold text-destructive tabular-nums">
                          -{s.violation_points}
                        </span>
                      ) : null}
                      {s.reward_points > 0 ? (
                        <span className="text-[10px] font-bold text-attendance-present tabular-nums">
                          +{s.reward_points}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-xl px-2.5 py-1.5 text-sm font-black tabular-nums",
                      badge
                    )}
                  >
                    {pointLabel(total)}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      openAward(s)
                    }}
                    aria-label={`Beri reward untuk ${s.name}`}
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-attendance-present/30 bg-attendance-present/10 text-attendance-present transition-colors hover:bg-attendance-present hover:text-attendance-present-foreground active:scale-95"
                  >
                    <PlusIcon className="size-4" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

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
                {/* Total summary */}
                <div className="grid grid-cols-3 divide-x divide-border/70 rounded-lg border border-border/70 bg-card">
                  <div className="px-2 py-2.5 text-center">
                    <p className="text-sm leading-none font-black text-destructive tabular-nums">
                      -{detailStudent?.violation_points ?? 0}
                    </p>
                    <p className="mt-1 text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Pelanggaran
                    </p>
                  </div>
                  <div className="px-2 py-2.5 text-center">
                    <p className="text-sm leading-none font-black text-attendance-present tabular-nums">
                      +{detailStudent?.reward_points ?? 0}
                    </p>
                    <p className="mt-1 text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Penghargaan
                    </p>
                  </div>
                  <div className="px-2 py-2.5 text-center">
                    <p
                      className={cn(
                        "text-sm leading-none font-black tabular-nums",
                        (detailStudent?.total_points ?? 0) > 0
                          ? "text-attendance-present"
                          : (detailStudent?.total_points ?? 0) < 0
                            ? "text-destructive"
                            : "text-foreground"
                      )}
                    >
                      {pointLabel(detailStudent?.total_points ?? 0)}
                    </p>
                    <p className="mt-1 text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Total Poin
                    </p>
                  </div>
                </div>

                {/* Violations */}
                <div>
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex size-6 items-center justify-center rounded-sm bg-destructive/10 text-destructive">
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
                          className="flex items-center gap-3 rounded-sm border bg-card px-3 py-2 shadow-sm"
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
                            -{v.points}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-sm border border-dashed bg-muted/30 py-3 text-center text-[11px] font-bold text-muted-foreground">
                      Tidak ada pelanggaran
                    </p>
                  )}
                </div>

                {/* Rewards */}
                <div>
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex size-6 items-center justify-center rounded-sm bg-attendance-present/10 text-attendance-present">
                      <TrophyIcon className="size-3.5" />
                    </div>
                    <p className="text-[11px] font-black tracking-wider text-muted-foreground uppercase">
                      Penghargaan ({detail?.rewards.length ?? 0})
                    </p>
                  </div>
                  {detail?.rewards.length ? (
                    <ul className="flex flex-col gap-1.5">
                      {detail.rewards.map((r) => (
                        <li
                          key={r.id}
                          className="flex items-center gap-3 rounded-sm border bg-card px-3 py-2 shadow-sm"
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
                            +{r.points}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-sm border border-dashed bg-muted/30 py-3 text-center text-[11px] font-bold text-muted-foreground">
                      Tidak ada reward
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Award reward drawer */}
      <Drawer
        open={!!awardStudent}
        onOpenChange={(open) => !open && setAwardStudent(null)}
      >
        <DrawerContent className="max-h-[85vh]">
          <DrawerHeader>
            <DrawerTitle className="text-base font-black tracking-tight">
              Beri Reward
            </DrawerTitle>
            <p className="text-[11px] font-bold text-muted-foreground">
              {awardStudent?.name} · NIS {awardStudent?.nis}
            </p>
          </DrawerHeader>

          <div className="flex flex-col gap-3 overflow-y-auto px-4 pb-6">
            {loadingTypes ? (
              <div className="flex items-center justify-center py-8">
                <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {/* Kategori */}
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                    Kategori (opsional)
                  </Label>
                  <Select
                    value={awardCategoryId}
                    onValueChange={(value) => {
                      setAwardCategoryId(value)
                      setAwardTypeId("")
                    }}
                  >
                    <SelectTrigger className="h-10 w-full rounded-lg text-xs font-semibold">
                      <SelectValue placeholder="Semua kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua kategori</SelectItem>
                      {rewardCategories.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Jenis reward */}
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                    Jenis Reward
                  </Label>
                  <Select
                    value={awardTypeId}
                    onValueChange={(value) => setAwardTypeId(value)}
                  >
                    <SelectTrigger className="h-10 w-full rounded-lg text-xs font-semibold">
                      <SelectValue placeholder="Pilih reward..." />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredTypes.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          {t.name} · {t.points} poin
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Tanggal */}
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                    Tanggal
                  </Label>
                  <input
                    type="date"
                    value={awardDate}
                    onChange={(e) => setAwardDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border/60 bg-card px-3 text-xs font-semibold text-foreground focus:border-primary/50 focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </div>

                {/* Preview */}
                {selectedType ? (
                  <div className="rounded-xl border border-attendance-present/30 bg-attendance-present/10 px-4 py-3 text-center">
                    <p className="text-xs font-bold text-attendance-present">
                      +{selectedType.points} poin
                    </p>
                    <p className="mt-0.5 text-[10px] font-semibold text-muted-foreground">
                      {selectedType.name}
                    </p>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed bg-muted/30 py-3 text-center text-[11px] font-bold text-muted-foreground">
                    Pilih jenis reward untuk melihat poin
                  </p>
                )}

                <Button
                  type="button"
                  onClick={submitAward}
                  disabled={!awardTypeId || !awardDate || submittingAward}
                  className="mt-1 h-11 w-full gap-2 rounded-lg text-sm font-semibold"
                >
                  {submittingAward ? (
                    <>
                      <Loader2Icon className="size-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <TrophyIcon className="size-4" />
                      Simpan Reward
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}

const cbtInitialForm = {
  code: "",
  url: "",
  exitPassword: "",
  userAgent: "REKAPINCBT/1.0",
  description: "",
}

const cbtAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

type CbtConfig = {
  id: number
  teacher_id: string | null
  code: string
  url: string
  exit_password: string
  user_agent: string
  description: string | null
  created_at: string
  updated_at: string
}

function TeacherCbtTab({ session }: { session: TeacherSession }) {
  const [configs, setConfigs] = useState<CbtConfig[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingConfig, setEditingConfig] = useState<CbtConfig | null>(null)
  const [deletingConfig, setDeletingConfig] = useState<CbtConfig | null>(null)
  const [visibleSecrets, setVisibleSecrets] = useState<Record<number, boolean>>(
    {}
  )
  const [form, setForm] = useState(cbtInitialForm)
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadConfigs() {
      setIsLoading(true)
      try {
        const res = await fetch(`/api/guru/cbt-config?teacher_id=${session.id}`)
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Gagal memuat kode CBT")
        if (!cancelled) setConfigs(data)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Gagal memuat kode CBT"
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void loadConfigs()

    return () => {
      cancelled = true
    }
  }, [session.id])

  function openCreateForm() {
    setEditingConfig(null)
    setForm({ ...cbtInitialForm, code: generateCbtCode() })
    setFormError("")
    setIsFormOpen(true)
  }

  function openEditForm(config: CbtConfig) {
    setEditingConfig(config)
    setForm({
      code: config.code,
      url: config.url,
      exitPassword: config.exit_password,
      userAgent: config.user_agent,
      description: config.description || "",
    })
    setFormError("")
    setIsFormOpen(true)
  }

  function updateForm(field: keyof typeof form, value: string) {
    setForm((current) => ({
      ...current,
      [field]: field === "code" ? value.toUpperCase().slice(0, 6) : value,
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError("")
    setIsSubmitting(true)

    try {
      const res = await fetch("/api/guru/cbt-config", {
        method: editingConfig ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingConfig?.id,
          teacher_id: session.id,
          ...form,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan data")

      setConfigs((current) =>
        editingConfig
          ? current.map((config) =>
              config.id === editingConfig.id ? data : config
            )
          : [data, ...current]
      )
      setIsFormOpen(false)
      toast.success(
        editingConfig ? "Kode CBT diperbarui" : "Kode CBT berhasil dibuat"
      )
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal menyimpan kode CBT"
      setFormError(message)
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!deletingConfig) return
    setIsDeleting(true)

    try {
      const res = await fetch("/api/guru/cbt-config", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingConfig.id, teacher_id: session.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menghapus data")

      setConfigs((current) =>
        current.filter((config) => config.id !== deletingConfig.id)
      )
      setDeletingConfig(null)
      toast.success("Kode CBT berhasil dihapus")
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal menghapus kode CBT"
      )
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6 px-6 pt-4 pb-6">
      {/* Header */}
      <header>
        <div className="flex items-center justify-between">
          <span className="size-9" aria-hidden="true" />
          <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Kode Ujian CBT
          </p>
          <span className="size-9" aria-hidden="true" />
        </div>

        <div className="mt-5 border-b border-border/80 pb-4">
          <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Siapkan akses ujian
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            Kode & akses CBT
          </h1>
          <p className="mt-0.5 text-xs font-medium text-muted-foreground">
            Buat kode, URL ujian, password keluar, dan User-Agent APK.
          </p>
        </div>

        <Button
          type="button"
          onClick={openCreateForm}
          className="mt-4 h-11 w-full gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-none transition-all hover:bg-primary/90 active:scale-[0.99]"
        >
          <PlusIcon className="size-4" />
          Tambah Kode CBT
        </Button>
      </header>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : configs.length === 0 ? (
        <div className="flex flex-col items-center gap-3 border-y border-dashed border-border/60 py-10 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <KeyRoundIcon className="size-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">
              Belum ada kode CBT
            </p>
            <p className="mt-1 text-xs font-medium text-muted-foreground">
              Tambahkan kode untuk diberikan ke siswa.
            </p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-border/70 border-y border-border/80">
          {configs.map((config) => {
            const visible = Boolean(visibleSecrets[config.id])
            return (
              <li key={config.id} className="py-3">
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <KeyRoundIcon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 font-mono text-xs font-bold text-foreground">
                        {config.code}
                      </span>
                      <span className="truncate text-xs font-medium text-muted-foreground">
                        {config.description || "Tanpa deskripsi"}
                      </span>
                    </div>
                    <p className="mt-2 truncate font-mono text-xs text-foreground">
                      {visible ? config.url : "••••••••••••"}
                    </p>
                    <p className="mt-1 truncate text-[11px] font-medium text-muted-foreground">
                      Password: {visible ? config.exit_password : "••••••"}
                    </p>
                    <p className="mt-1 truncate text-[11px] font-medium text-muted-foreground">
                      UA: {visible ? config.user_agent : "••••••"}
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-9 rounded-lg text-[11px] font-semibold"
                    onClick={() =>
                      setVisibleSecrets((current) => ({
                        ...current,
                        [config.id]: !current[config.id],
                      }))
                    }
                  >
                    {visible ? (
                      <EyeOffIcon className="size-3.5" />
                    ) : (
                      <EyeIcon className="size-3.5" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-9 rounded-lg text-[11px] font-semibold"
                    onClick={() => navigator.clipboard.writeText(config.code)}
                  >
                    Salin
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-9 rounded-lg text-[11px] font-semibold"
                    onClick={() => openEditForm(config)}
                  >
                    <EditIcon className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-9 rounded-lg text-[11px] font-semibold text-destructive"
                    onClick={() => setDeletingConfig(config)}
                  >
                    <Trash2Icon className="size-3.5" />
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-[380px] rounded-sm">
          <DialogHeader>
            <DialogTitle>
              {editingConfig ? "Ubah Kode CBT" : "Tambah Kode CBT"}
            </DialogTitle>
            <DialogDescription>
              Kode diberikan ke siswa, sedangkan URL dan User-Agent dipakai APK.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={handleSubmit}>
            <div className="space-y-1.5">
              <Label htmlFor="cbt-code">Kode Akses</Label>
              <div className="flex gap-2">
                <Input
                  id="cbt-code"
                  value={form.code}
                  onChange={(event) => updateForm("code", event.target.value)}
                  placeholder="MATH26"
                  required
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => updateForm("code", generateCbtCode())}
                >
                  <RefreshCwIcon className="size-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cbt-url">URL Ujian</Label>
              <Input
                id="cbt-url"
                type="url"
                value={form.url}
                onChange={(event) => updateForm("url", event.target.value)}
                placeholder="https://cbt.sekolah.sch.id"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cbt-exit-password">Password Keluar</Label>
              <Input
                id="cbt-exit-password"
                value={form.exitPassword}
                onChange={(event) =>
                  updateForm("exitPassword", event.target.value)
                }
                placeholder="rekapin"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cbt-user-agent">User-Agent APK</Label>
              <Input
                id="cbt-user-agent"
                value={form.userAgent}
                onChange={(event) =>
                  updateForm("userAgent", event.target.value)
                }
                placeholder="REKAPINCBT/1.0"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cbt-description">Deskripsi</Label>
              <Input
                id="cbt-description"
                value={form.description}
                onChange={(event) =>
                  updateForm("description", event.target.value)
                }
                placeholder="Matematika kelas XII"
              />
            </div>
            {formError ? (
              <p className="rounded-sm border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-bold text-destructive">
                {formError}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFormOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deletingConfig}
        onOpenChange={(open) => !open && setDeletingConfig(null)}
      >
        <AlertDialogContent className="max-w-[380px] rounded-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus kode CBT?</AlertDialogTitle>
            <AlertDialogDescription>
              Kode {deletingConfig?.code} akan dihapus dan tidak bisa digunakan
              lagi oleh APK siswa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function generateCbtCode() {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const values = crypto.getRandomValues(new Uint32Array(6))
    return Array.from(
      values,
      (value) => cbtAlphabet[value % cbtAlphabet.length]
    ).join("")
  }

  return Array.from(
    { length: 6 },
    () => cbtAlphabet[Math.floor(Math.random() * cbtAlphabet.length)]
  ).join("")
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
    <div className="flex flex-1 flex-col gap-6 px-6 pt-4 pb-6">
      {/* Header */}
      <header className="flex items-center justify-between">
        <span className="size-9" aria-hidden="true" />
        <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          Profil Guru
        </p>
        <span className="size-9" aria-hidden="true" />
      </header>

      {/* Identity */}
      <section className="flex flex-col items-center border-b border-border/80 pb-6 text-center">
        <div className="flex size-24 items-center justify-center rounded-full border border-border bg-card text-3xl font-bold text-primary shadow-sm">
          {session.name
            .split(" ")
            .slice(0, 2)
            .map((w) => w[0])
            .join("")
            .toUpperCase()}
        </div>
        <h2 className="mt-4 text-xl font-bold tracking-tight text-foreground">
          {session.name}
        </h2>
        <p className="mt-0.5 text-xs font-medium text-muted-foreground">
          NIP {session.nip}
        </p>
        <span className="mt-3 rounded-sm bg-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground">
          Wali Kelas {session.classroom_name || "-"}
        </span>
      </section>

      {/* Data Guru */}
      <section>
        <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          Data Guru
        </p>
        <div className="mt-2 divide-y divide-border/70 border-t border-border/80">
          <div className="flex items-center justify-between gap-3 py-3">
            <span className="text-[11px] font-medium text-muted-foreground">
              Nama
            </span>
            <span className="truncate text-xs font-semibold text-foreground">
              {session.name}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 py-3">
            <span className="text-[11px] font-medium text-muted-foreground">
              NIP
            </span>
            <span className="text-xs font-semibold text-foreground">
              {session.nip}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 py-3">
            <span className="text-[11px] font-medium text-muted-foreground">
              Wali Kelas
            </span>
            <span className="truncate text-xs font-semibold text-foreground">
              {session.classroom_name || "-"}
            </span>
          </div>
        </div>
      </section>

      {/* Logout */}
      <div className="mt-auto border-t border-border/80 pt-4">
        <button
          type="button"
          onClick={onLogout}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-destructive/30 bg-transparent text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10"
        >
          <LogOutIcon className="size-4" />
          Keluar Akun
        </button>
      </div>
    </div>
  )
}

// ─── Helpers ─────────────────────────────────────────────
function pointLabel(value: number) {
  return value > 0 ? `+${value}` : `${value}`
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

function formatDateID(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value))
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(parseJakartaDate(value))
}

function splitClock(value: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(value)

  const find = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "00"

  return {
    hour: find("hour"),
    minute: find("minute"),
    second: find("second"),
  }
}

function parseJakartaDate(value: string) {
  const dateOnly = String(value || "").slice(0, 10)
  const date = new Date(`${dateOnly}T00:00:00+07:00`)

  if (!Number.isNaN(date.getTime())) return date

  return new Date()
}
