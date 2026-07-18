"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import {
  AlertCircleIcon,
  BellIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ClockIcon,
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  HeartPulseIcon,
  HistoryIcon,
  HomeIcon,
  KeyRoundIcon,
  Loader2Icon,
  LogOutIcon,
  MailIcon,
  PlusIcon,
  RefreshCwIcon,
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

type TeacherTab = "home" | "rekap" | "poin" | "cbt" | "profile"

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
      <main className="guru-page min-h-svh bg-muted/40 font-sans text-foreground">
        <div className="mx-auto flex min-h-svh w-full max-w-[430px] flex-col bg-background sm:my-6 sm:min-h-[calc(100svh-3rem)] sm:border sm:shadow-2xl sm:shadow-foreground/10">
          {/* Header: logo + jam */}
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <span className="inline-flex items-center gap-2 text-xs font-black tracking-tight">
              <Image
                src="/logo.png"
                alt=""
                width={24}
                height={24}
                className="size-6"
              />
              {SCHOOL_INFO.name}
            </span>
            <LoginClock />
          </div>

          <section className="px-6 pt-8 pb-4 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10">
              <Image
                src="/logo.png"
                alt=""
                width={36}
                height={36}
                className="size-9"
              />
            </div>
            <h1 className="mt-4 text-2xl font-black tracking-tight">
              {SCHOOL_INFO.name}
            </h1>
            <p className="mt-1 text-sm font-medium text-muted-foreground">
              Kelola absensi kelas Anda
            </p>
            <p className="mt-4 text-xs font-medium text-muted-foreground">
              {new Intl.DateTimeFormat("id-ID", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              }).format(new Date())}
            </p>
          </section>

          {/* Form */}
          <form
            onSubmit={handleLogin}
            className="flex flex-1 flex-col gap-4 px-6 pb-6"
          >
            <div className="space-y-2">
              <label
                htmlFor="nip-input"
                className="text-sm font-bold text-muted-foreground"
              >
                NIP
              </label>
              <div className="relative">
                <UserRoundIcon className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="nip-input"
                  aria-label="Masukkan NIP Anda"
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  inputMode="numeric"
                  autoComplete="username"
                  placeholder="Masukkan NIP"
                  className="h-12 rounded-2xl border-border bg-card pr-4 pl-12 text-base font-medium shadow-sm placeholder:text-muted-foreground/80 focus-visible:ring-primary/30"
                  required
                />
              </div>
              <p className="text-xs font-medium text-muted-foreground">
                Gunakan NIP yang terdaftar.
              </p>
            </div>

            <Button
              id="guru-login-btn"
              type="submit"
              disabled={isLoggingIn}
              className="h-12 w-full rounded-2xl bg-primary text-base font-bold text-primary-foreground shadow-lg shadow-primary/25 hover:bg-primary/90"
            >
              {isLoggingIn ? (
                <span className="flex items-center gap-2">
                  <Loader2Icon className="size-4 animate-spin" />
                  Memverifikasi...
                </span>
              ) : (
                "Masuk"
              )}
            </Button>

            <div className="mt-auto flex flex-col items-center gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 rounded-full text-xs font-bold text-muted-foreground"
                asChild
              >
                <Link href="/">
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

/** Versi overlay panel kiri — dark glassmorphism pill */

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
    <main className="guru-page min-h-svh bg-muted/40 font-sans text-foreground">
      <div className="mx-auto flex min-h-svh w-full max-w-[430px] flex-col bg-background pb-20 sm:my-6 sm:min-h-[calc(100svh-3rem)] sm:rounded-[2.5rem] sm:border sm:shadow-2xl sm:shadow-foreground/10">
        {activeTab === "home" && <TeacherHomeTab session={session} />}
        {activeTab === "rekap" && <TeacherRekapTab session={session} />}
        {activeTab === "poin" && <TeacherPoinTab session={session} />}
        {activeTab === "cbt" && <TeacherCbtTab session={session} />}
        {activeTab === "profile" && (
          <TeacherProfileTab session={session} onLogout={onLogout} />
        )}

        <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-[430px] justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
          <div className="pointer-events-auto flex w-full items-center gap-0.5 rounded-full border bg-card/90 p-1 shadow-xl shadow-foreground/10 backdrop-blur">
            {(
              [
                { key: "home", label: "Beranda", icon: HomeIcon },
                { key: "rekap", label: "Rekap", icon: HistoryIcon },
                { key: "poin", label: "Poin", icon: SparklesIcon },
                { key: "cbt", label: "CBT", icon: KeyRoundIcon },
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
                    "flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-1.5 text-[9px] font-semibold tracking-wide text-muted-foreground transition-all",
                    isActive &&
                      "bg-primary text-primary-foreground shadow-md shadow-primary/30"
                  )}
                  aria-pressed={isActive}
                >
                  <Icon className="size-5" />
                  <span className="leading-none">{tab.label}</span>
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
    return students.filter((s) => s.status?.toLowerCase() === filter)
  }, [students, filter])

  const initials = session.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()

  const { hour, minute, second } = useMemo(() => splitClock(now), [now])

  const allDone = stats.belum === 0 && stats.total > 0
  const statusPill = allDone
    ? { label: "Semua siswa sudah absen", icon: CheckCircle2Icon }
    : stats.total > 0
      ? { label: `${progress}% sudah absen`, icon: CheckCircle2Icon }
      : { label: "Belum ada absensi", icon: ClockIcon }

  const PillIcon = statusPill.icon

  const statIcons: Record<Status, typeof CheckCircle2Icon> = {
    hadir: CheckCircle2Icon,
    sakit: HeartPulseIcon,
    izin: MailIcon,
    alfa: XCircleIcon,
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* GreetingHeader */}
      <header className="flex items-center gap-3 px-5 pt-5">
        <button
          type="button"
          className="shrink-0 rounded-full ring-2 ring-transparent transition hover:ring-primary/30"
        >
          <Avatar className="size-10 border border-border/60 shadow-sm">
            <AvatarFallback className="bg-primary/15 text-sm font-black text-primary-foreground dark:text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium text-muted-foreground">
            Selamat datang
          </p>
          <h1 className="truncate text-sm font-black tracking-tight">
            {session.name}
          </h1>
        </div>
        <Button
          variant="outline"
          size="icon"
          className="size-9 rounded-full border-border/60 bg-card shadow-sm"
          aria-label="Notifikasi"
        >
          <BellIcon className="size-4" />
        </Button>
      </header>

      <div className="px-5">
        {/* HeroStatusCard */}
        <div className="relative overflow-hidden rounded-[1.5rem] bg-primary p-5 text-primary-foreground shadow-xl shadow-primary/30">
          <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-foreground/5" />
          <div className="pointer-events-none absolute -right-6 -bottom-10 size-36 rounded-full bg-background/10" />

          <div className="relative">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-wide uppercase opacity-80">
                  Hari ini
                </p>
                <p className="mt-0.5 text-xs font-semibold opacity-95">
                  {formatShortDate(date)}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-background/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums backdrop-blur">
                <ClockIcon className="size-3" />
                {hour}:{minute}:{second} WIB
              </span>
            </div>

            <div className="mt-5 flex flex-col items-center gap-2 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl backdrop-blur bg-background/15">
                <PillIcon className="size-7" />
              </div>
              <h2 className="text-xl font-black tracking-tight">
                {statusPill.label}
              </h2>
              {stats.total > 0 ? (
                <p className="text-xs font-semibold opacity-80">
                  {stats.total - stats.belum} dari {stats.total} siswa
                </p>
              ) : null}
            </div>

            {progress > 0 ? (
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-background/20">
                <div
                  className="h-full rounded-full bg-background/60 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Date bar — glassmorphism */}
      <div className="px-5">
        <div className="flex items-center gap-2 rounded-xl border border-background/20 bg-background/10 p-1 backdrop-blur">
          <div className="relative flex-1">
            <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 opacity-70" />
            <input
              type="date"
              value={date}
              max={getJakartaDate()}
              onChange={(e) => setDate(e.target.value)}
              className="h-10 w-full rounded-lg border border-background/20 bg-background/15 pl-9 text-xs font-bold text-foreground [color-scheme:light] focus:outline-none"
            />
          </div>
          <Button
            type="button"
            size="sm"
            className={cn(
              "h-10 rounded-lg border border-background/20 bg-background/15 px-3 text-[11px] font-semibold text-foreground hover:bg-background/25",
              date === getJakartaDate() && "bg-background/30"
            )}
            onClick={() => setDate(getJakartaDate())}
          >
            Hari ini
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5">
        {/* Stats grid 2×2 */}
        <section className="grid grid-cols-2 gap-2">
          {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
            const cfg = statusConfig[k]
            const Icon = statIcons[k]
            const isActive = filter === k
            return (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(isActive ? "all" : k)}
                className={cn(
                  "rounded-xl border bg-card p-3 shadow-sm text-left transition",
                  isActive
                    ? "border-primary/40 ring-2 ring-primary/20"
                    : "hover:-translate-y-0.5"
                )}
              >
                <div
                  className={cn(
                    "flex size-8 items-center justify-center rounded-lg",
                    cfg.bg
                  )}
                >
                  <Icon className={cn("size-4", cfg.text)} />
                </div>
                <p className={cn("mt-2 text-2xl font-black tabular-nums", cfg.text)}>
                  {stats[k]}
                </p>
                <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                  {cfg.label}
                </p>
              </button>
            )
          })}
        </section>

        {/* Belum absen chip */}
        {stats.belum > 0 ? (
          <button
            type="button"
            onClick={() => setFilter(filter === "belum" ? "all" : "belum")}
            className={cn(
              "flex items-center gap-2 rounded-xl border bg-card p-2.5 shadow-sm transition",
              filter === "belum" && "border-primary/40 ring-2 ring-primary/20"
            )}
          >
            <div className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <ClockIcon className="size-3.5" />
            </div>
            <p className="text-xs font-bold">
              Belum absen{" "}
              <span className="font-black tabular-nums">{stats.belum}</span>
            </p>
          </button>
        ) : null}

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
          `/api/admin/rekap?classroom_id=${session.classroom_id}&start_date=${startDate}&end_date=${endDate}`
        )
        const json = res.ok ? await res.json() : { classrooms: [] }
        if (!cancelled) {
          const students =
            json.classrooms?.[0]?.students?.map((s: Record<string, unknown>) => ({
              id: s.student_id as number,
              name: s.student_name as string,
              nis: (s.nis as string) ?? "",
              hadir: s.hadir as number,
              sakit: s.sakit as number,
              izin: s.izin as number,
              alfa: s.alfa as number,
            })) ?? []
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
      <div className="relative overflow-hidden rounded-b-[2rem] bg-primary px-5 pt-4 pb-10 text-primary-foreground">
        <div className="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-foreground/5" />
        <div className="pointer-events-none absolute -right-6 -bottom-12 size-32 rounded-full bg-background/10" />
        <div className="pointer-events-none absolute -bottom-2 left-6 size-14 rounded-full bg-background/10" />

        <div className="relative mb-3 inline-flex items-center gap-2 rounded-full bg-background/30 px-3 py-1.5 shadow-sm backdrop-blur">
          <Image
            src="/logo.png"
            alt=""
            width={20}
            height={20}
            className="size-5"
          />
          <span className="text-[10px] font-semibold tracking-tight">
            {SCHOOL_INFO.name}
          </span>
        </div>

        <div className="relative flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs font-black tracking-tight">
            <HistoryIcon className="size-3.5" />
            Rekap Absensi
          </p>
        </div>

        <div className="relative mt-4">
          <div className="flex items-end gap-3">
            <div>
              <p className="text-5xl leading-none font-black tracking-tight tabular-nums">
                {attendanceRate}%
              </p>
              <p className="mt-1 text-[10px] font-semibold tracking-wider uppercase opacity-80">
                Kehadiran {session.classroom_name || "Kelas"}
              </p>
            </div>
            <div className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-background/15 px-3 py-1.5 text-[11px] font-semibold backdrop-blur">
              <StreakIcon className="size-3.5" />
              {streakLabel}
            </div>
          </div>

          {/* Presets + date range */}
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-background/20 bg-background/10 p-1 backdrop-blur">
            {(["today", "week", "month"] as const).map((p) => (
              <Button
                key={p}
                size="sm"
                className={cn(
                  "h-8 flex-1 rounded-lg text-[10px] font-semibold text-primary-foreground hover:bg-background/20",
                  startDate === (p === "today" ? today : p === "week" ? (() => { const d = new Date(today + "T00:00:00+07:00"); d.setDate(d.getDate() - 6); return d.toISOString().slice(0, 10) })() : firstOfMonth)
                    ? "bg-background/20"
                    : "bg-transparent"
                )}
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
              className="h-9 flex-1 rounded-lg border border-background/20 bg-background/10 px-3 text-xs font-bold text-primary-foreground [color-scheme:dark] backdrop-blur focus:outline-none"
            />
            <span className="text-xs font-bold opacity-70">—</span>
            <input
              type="date"
              value={endDate}
              min={startDate}
              max={today}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 flex-1 rounded-lg border border-background/20 bg-background/10 px-3 text-xs font-bold text-primary-foreground [color-scheme:dark] backdrop-blur focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="-mt-3 flex flex-col gap-3 px-5">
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
    <div className="flex flex-col gap-4 pb-6">
      <div className="relative overflow-hidden rounded-b-[2rem] bg-primary px-5 pt-6 pb-6 text-primary-foreground">
        <div className="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-foreground/5" />
        <div className="relative">
          <SchoolHeroInfo />
          <p className="text-[10px] font-black tracking-wider uppercase opacity-90">
            Kode Ujian CBT
          </p>
          <h1 className="mt-1 text-lg font-black tracking-tight">
            Siapkan akses ujian
          </h1>
          <p className="mt-0.5 text-[11px] font-semibold opacity-90">
            Buat kode, URL ujian, password keluar, dan User-Agent APK.
          </p>
          <Button
            type="button"
            onClick={openCreateForm}
            className="mt-4 h-10 w-full rounded-2xl bg-background text-primary hover:bg-background/90"
          >
            <PlusIcon className="size-4" />
            Tambah Kode CBT
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : configs.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-card p-6 text-center shadow-sm">
            <KeyRoundIcon className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-2 text-sm font-black">Belum ada kode CBT</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Tambahkan kode untuk diberikan ke siswa.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {configs.map((config) => {
              const visible = Boolean(visibleSecrets[config.id])
              return (
                <li
                  key={config.id}
                  className="rounded-2xl border bg-card p-3 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary-foreground dark:text-primary">
                      <KeyRoundIcon className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="font-mono">
                          {config.code}
                        </Badge>
                        <span className="truncate text-xs font-bold text-muted-foreground">
                          {config.description || "Tanpa deskripsi"}
                        </span>
                      </div>
                      <p className="mt-2 truncate font-mono text-xs">
                        {visible ? config.url : "••••••••••••"}
                      </p>
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">
                        Password: {visible ? config.exit_password : "••••••"}
                      </p>
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">
                        UA: {visible ? config.user_agent : "••••••"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-1.5">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-9 rounded-xl text-[11px] font-black"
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
                      className="h-9 rounded-xl text-[11px] font-black"
                      onClick={() => navigator.clipboard.writeText(config.code)}
                    >
                      Salin
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-9 rounded-xl text-[11px] font-black"
                      onClick={() => openEditForm(config)}
                    >
                      <EditIcon className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-9 rounded-xl text-[11px] font-black text-destructive"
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
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-[380px] rounded-3xl">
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
              <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-bold text-destructive">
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
        <AlertDialogContent className="max-w-[380px] rounded-3xl">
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
