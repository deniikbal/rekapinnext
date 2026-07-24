"use client"

import { useEffect, useMemo, useState, type FormEvent } from "react"
import dynamic from "next/dynamic"
import Image from "next/image"
import { toast } from "sonner"
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  BadgeCheckIcon,
  BellIcon,
  BookOpenIcon,
  Building2Icon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  FileTextIcon,
  HeartPulseIcon,
  HelpCircleIcon,
  HistoryIcon,
  HomeIcon,
  InfoIcon,
  LanguagesIcon,
  LocateFixedIcon,
  LockIcon,
  LogInIcon,
  LogOutIcon,
  MailIcon,
  MapIcon,
  PencilIcon,
  RadioIcon,
  SchoolIcon,
  SearchIcon,
  ShieldAlertIcon,
  SparklesIcon,
  SunIcon,
  TriangleAlertIcon,
  UserIcon,
  UserRoundIcon,
  XCircleIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const PiketMobile = dynamic(
  () => import("@/components/piket-mobile").then((mod) => mod.PiketMobile),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[320px] items-center justify-center text-sm text-muted-foreground">
        Memuat modul piket...
      </div>
    ),
  }
)

const SekretarisTab = dynamic(
  () => import("@/components/sekretaris-tab").then((mod) => mod.SekretarisTab),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[320px] items-center justify-center text-sm text-muted-foreground">
        Memuat...
      </div>
    ),
  }
)

const storageKey = "rekapin-student-nis"

const SCHOOL_INFO = {
  name: "SMAN 1 BANTARUJEG",
  address: "Jl. Siliwangi No. 119",
}

type StudentPortal = {
  student: {
    id: number
    name: string
    nis: string
    photo: string | null
    classroom_id: number | null
    classroom: string
    homeroom: string
    is_chief: boolean
    organization_role: "none" | "sekretaris" | "osis" | null
  }
  today: string
  attendance: Attendance | null
  summary: {
    hadir: number
    sakit: number
    izin: number
    alfa: number
  }
  settings: {
    latitude: string | null
    longitude: string | null
    radius: number | null
    is_gps_active: boolean | null
    start_time: string | null
    end_time: string | null
    deadline_time: string | null
    is_holiday_block_enabled: boolean | null
  } | null
  holiday: {
    isHoliday: boolean
    isWeekend: boolean
    name: string | null
    date: string
  }
}

type Attendance = {
  id: number
  status: string
  date: string
  late_minutes: number | null
  latitude: string | null
  longitude: string | null
  attendance_time: string | null
  created_at: string
  updated_at: string
}

type StudentHistoryEntry = {
  id: number
  status: string
  date: string
  late_minutes: number | null
  attendance_time: string | null
  created_at: string | null
  updated_at: string | null
}

type StudentHistoryResponse = {
  month: string
  summary: StudentPortal["summary"]
  history: StudentHistoryEntry[]
}

const summaryItems = [
  { key: "hadir", label: "Hadir" },
  { key: "sakit", label: "Sakit" },
  { key: "izin", label: "Izin" },
  { key: "alfa", label: "Alfa" },
] as const

export default function StudentRootPage() {
  const [nis, setNis] = useState("")
  const [portal, setPortal] = useState<StudentPortal | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isCheckingIn, setIsCheckingIn] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const initials = useMemo(() => {
    if (!portal?.student.name) return "SP"
    return portal.student.name
      .split(" ")
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase()
  }, [portal?.student.name])

  useEffect(() => {
    const savedNis = window.localStorage.getItem(storageKey)
    if (!savedNis) return

    void login(savedNis, { silent: true })
  }, [])

  async function login(targetNis: string, options?: { silent?: boolean }) {
    if (!targetNis.trim()) {
      setError("Masukkan NIS terlebih dahulu")
      return
    }

    setIsLoading(true)
    setError("")
    setMessage("")

    try {
      const response = await fetch("/api/student-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nis: targetNis.trim() }),
      })
      const data = await response.json()

      if (!response.ok) throw new Error(data.error || "Gagal login")

      setPortal(data)
      window.localStorage.setItem(storageKey, targetNis.trim())
      if (!options?.silent)
        setMessage("Login berhasil. Silakan lakukan absensi.")
    } catch (loginError) {
      setPortal(null)
      window.localStorage.removeItem(storageKey)
      setError(loginError instanceof Error ? loginError.message : "Gagal login")
    } finally {
      setIsLoading(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void login(nis)
  }

  async function handleCheckIn() {
    if (!portal) return

    if (!navigator.geolocation) {
      setError("Browser tidak mendukung GPS/geolocation")
      return
    }

    setIsCheckingIn(true)
    setError("")
    setMessage("")

    try {
      const position = await getCurrentPosition()
      const response = await fetch("/api/student-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: portal.student.id,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      })
      const data = await response.json()

      if (!response.ok) throw new Error(data.error || "Gagal menyimpan absensi")

      await login(portal.student.nis, { silent: true })
      setMessage(
        data.distance === null
          ? "Absensi hadir berhasil disimpan."
          : `Absensi hadir berhasil disimpan. Jarak dari sekolah ${data.distance} meter.`
      )
    } catch (checkInError) {
      // GeolocationPositionError memiliki kode: 1=PERMISSION_DENIED, 2=POSITION_UNAVAILABLE, 3=TIMEOUT
      if (
        checkInError &&
        typeof checkInError === "object" &&
        "code" in checkInError
      ) {
        const code = (checkInError as GeolocationPositionError).code
        if (code === 1) {
          setError(
            "Izin GPS ditolak. Buka pengaturan browser dan izinkan akses lokasi, lalu coba lagi."
          )
        } else if (code === 2) {
          setError(
            "Sinyal GPS tidak terdeteksi. Pastikan GPS aktif, coba pindah ke area terbuka, lalu coba lagi."
          )
        } else if (code === 3) {
          setError(
            "GPS membutuhkan waktu lebih lama dari biasa. Pastikan berada di area dengan sinyal GPS bagus, lalu coba lagi."
          )
        } else {
          setError("Gagal mengambil lokasi GPS. Coba lagi.")
        }
      } else {
        setError(
          checkInError instanceof Error
            ? checkInError.message
            : "Gagal mengambil lokasi atau menyimpan absensi"
        )
      }
    } finally {
      setIsCheckingIn(false)
    }
  }

  function handleLogout() {
    setPortal(null)
    setNis("")
    setError("")
    setMessage("")
    window.localStorage.removeItem(storageKey)
  }

  return (
    <main className="min-h-svh bg-muted/30 font-sans text-foreground sm:py-8 sm:px-4 flex items-center justify-center">
      <div className="relative mx-auto flex min-h-svh w-full max-w-[430px] flex-col bg-background sm:min-h-[850px] sm:max-h-[920px] sm:rounded-[2.5rem] sm:border sm:border-border/60 sm:shadow-2xl sm:shadow-foreground/10 overflow-hidden">
        {portal ? (
          <AttendanceView
            portal={portal}
            initials={initials}
            isCheckingIn={isCheckingIn}
            onCheckIn={handleCheckIn}
            onLogout={handleLogout}
            banner={{
              error,
              message,
              onDismiss: () => (setError(""), setMessage("")),
            }}
          />
        ) : (
          <>
            <LoginView
              nis={nis}
              isLoading={isLoading}
              onNisChange={setNis}
              onSubmit={handleSubmit}
            />
            <div className="space-y-3 px-6 pb-6">
              {error ? (
                <Alert variant="destructive" className="rounded-2xl">
                  <AlertTitle>Terjadi kendala</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              {message ? (
                <Alert className="rounded-2xl border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2Icon className="size-4" />
                  <AlertTitle>Berhasil</AlertTitle>
                  <AlertDescription>{message}</AlertDescription>
                </Alert>
              ) : null}
            </div>
          </>
        )}
      </div>
    </main>
  )
}

function LoginView({
  nis,
  isLoading,
  onNisChange,
  onSubmit,
}: {
  nis: string
  isLoading: boolean
  onNisChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  return (
    <div className="flex flex-1 flex-col justify-between overflow-hidden">
      {/* Top Header: School logo + status clock */}
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 border border-primary/20">
            <Image
              src="/logo.png"
              alt=""
              width={20}
              height={20}
              className="size-5 object-contain"
            />
          </div>
          <span className="text-xs font-bold tracking-tight text-foreground">
            {SCHOOL_INFO.name}
          </span>
        </div>
        <LoginClock />
      </div>

      {/* Brand Hero */}
      <section className="px-6 pt-4 pb-2 text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20 shadow-xs">
          <Image
            src="/logo.png"
            alt=""
            width={40}
            height={40}
            className="size-10 object-contain"
          />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
          {SCHOOL_INFO.name}
        </h1>
        <p className="mt-1 text-xs font-medium text-muted-foreground">
          Portal Absensi GPS & Informasi Siswa
        </p>
        <span className="mt-3 inline-block rounded-full bg-muted/80 px-3 py-1 text-[11px] font-medium text-muted-foreground">
          {new Intl.DateTimeFormat("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "Asia/Jakarta",
          }).format(new Date())}
        </span>
      </section>

      {/* Login Card */}
      <div className="px-6 my-auto">
        <form onSubmit={onSubmit} className="rounded-2xl border border-border/60 bg-card p-5 shadow-xs space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="student-nis"
              className="text-xs font-semibold text-foreground flex items-center justify-between"
            >
              <span>NISN Siswa</span>
              <span className="text-[10px] font-normal text-muted-foreground">Kartu Pelajar</span>
            </label>
            <div className="relative">
              <UserRoundIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="student-nis"
                aria-label="Masukkan NISN Anda"
                inputMode="numeric"
                placeholder="Masukkan NISN Anda"
                value={nis}
                onChange={(event) => onNisChange(event.target.value)}
                autoComplete="username"
                className="h-11 rounded-xl border-border/70 bg-background/50 pl-10 pr-4 text-sm font-medium shadow-xs placeholder:text-muted-foreground/70 focus-visible:ring-primary/20 focus-visible:border-primary transition-all"
                required
              />
            </div>
          </div>

          <Button
            type="submit"
            className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-md shadow-primary/25 hover:bg-primary/90 active:scale-[0.99] transition-all"
            disabled={isLoading}
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <span className="size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                Memeriksa...
              </span>
            ) : (
              "Masuk ke Portal"
            )}
          </Button>
        </form>
      </div>

      {/* Footer link for Teachers / Homeroom */}
      <div className="px-6 pb-6 pt-2 text-center space-y-3">
        <p className="text-xs font-medium text-muted-foreground">
          Kendala akses?{" "}
          <a
            href="#"
            className="font-semibold text-primary hover:underline"
          >
            Hubungi kesiswaan
          </a>
        </p>
        <Button
          variant="outline"
          className="h-9 rounded-full border-border/60 px-4 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50"
          asChild
        >
          <a href="/guru" className="flex items-center gap-1.5">
            <LogInIcon className="size-3.5" />
            Portal Guru & Wali Kelas
          </a>
        </Button>
      </div>
    </div>
  )
}

function LoginClock() {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const time = now ? splitClock(now) : null

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/80 px-2.5 py-1 text-[11px] font-semibold text-foreground tabular-nums shadow-xs backdrop-blur-md">
      <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
      <ClockIcon className="size-3 text-muted-foreground" />
      {time ? `${time.hour}:${time.minute}:${time.second}` : "--:--:--"}
    </span>
  )
}

type StudentTab =
  | "home"
  | "history"
  | "notifikasi"
  | "kelas"
  | "piket"
  | "rekapguru"
  | "profile"

const studentTabs = [
  { value: "home", label: "Beranda", icon: HomeIcon },
  { value: "history", label: "Riwayat", icon: HistoryIcon },
  { value: "kelas", label: "Absen", icon: SchoolIcon, captainOnly: true },
  {
    value: "rekapguru",
    label: "Guru",
    icon: BookOpenIcon,
    sekretarisOnly: true,
  },
  { value: "piket", label: "Piket", icon: ShieldAlertIcon, osisOnly: true },
  { value: "notifikasi", label: "Poin", icon: SparklesIcon },
  { value: "profile", label: "Profil", icon: UserRoundIcon },
] as const

type BannerProps = {
  error: string
  message: string
  onDismiss: () => void
}

function AttendanceView({
  portal,
  initials,
  isCheckingIn,
  onCheckIn,
  onLogout,
  banner,
}: {
  portal: StudentPortal
  initials: string
  isCheckingIn: boolean
  onCheckIn: () => void
  onLogout: () => void
  banner: BannerProps
}) {
  const [now, setNow] = useState(() => new Date())
  const [activeTab, setActiveTab] = useState<StudentTab>("home")
  const [historyData, setHistoryData] = useState<StudentHistoryResponse | null>(
    null
  )

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadHistory() {
      try {
        const response = await fetch(
          `/api/student-history?student_id=${portal.student.id}&month=${portal.today.slice(0, 7)}`
        )
        const data = await response.json()

        if (cancelled) return
        if (!response.ok) return

        setHistoryData(data)
      } catch {
        // HomeTab has its own fallback for today's check-in time.
      }
    }

    void loadHistory()

    return () => {
      cancelled = true
    }
  }, [
    portal.student.id,
    portal.today,
    portal.attendance?.id,
    portal.attendance?.updated_at,
  ])

  return (
    <div className="relative flex flex-1 flex-col pb-20">
      {activeTab === "home" ? (
        <HomeTab
          portal={portal}
          initials={initials}
          now={now}
          historyData={historyData}
          isCheckingIn={isCheckingIn}
          onCheckIn={onCheckIn}
          onOpenProfile={() => setActiveTab("profile")}
          onOpenHistory={() => setActiveTab("history")}
          banner={banner}
        />
      ) : null}

      {activeTab === "history" ? (
        <StudentHistoryTab
          portal={portal}
          onBack={() => setActiveTab("home")}
        />
      ) : null}

      {activeTab === "notifikasi" ? <PointsDetailTab portal={portal} /> : null}

      {activeTab === "kelas" && portal.student.is_chief ? (
        <CaptainTab portal={portal} />
      ) : null}

      {activeTab === "rekapguru" &&
      portal.student.organization_role === "sekretaris" ? (
        <SekretarisTab portal={portal} />
      ) : null}

      {activeTab === "piket" && portal.student.organization_role === "osis" ? (
        <PiketMobile embedded />
      ) : null}

      {activeTab === "profile" ? (
        <StudentProfileTab
          portal={portal}
          initials={initials}
          onLogout={onLogout}
          onBack={() => setActiveTab("home")}
        />
      ) : null}

      <StudentBottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isCaptain={portal.student.is_chief}
        isOsis={portal.student.organization_role === "osis"}
        isSekretaris={portal.student.organization_role === "sekretaris"}
      />
    </div>
  )
}

type LocationState = "idle" | "checking" | "inside" | "outside" | "error"

function HomeTab({
  portal,
  initials,
  now,
  historyData,
  isCheckingIn,
  onCheckIn,
  onOpenProfile,
  onOpenHistory,
  banner,
}: {
  portal: StudentPortal
  initials: string
  now: Date
  historyData: StudentHistoryResponse | null
  isCheckingIn: boolean
  onCheckIn: () => void
  onOpenProfile: () => void
  onOpenHistory: () => void
  banner: BannerProps
}) {
  const hasCheckedIn = Boolean(portal.attendance)
  const isHoliday =
    Boolean(portal.holiday?.isHoliday) &&
    portal.settings?.is_holiday_block_enabled !== false
  const lateMinutes = Number(portal.attendance?.late_minutes || 0)
  const attendanceTime = useMemo(
    () => getTodayAttendanceTime(portal, historyData),
    [portal, historyData]
  )

  const locationState: LocationState = "idle"
  const locationDistance = null

  const bannerBlock =
    banner.error || banner.message ? (
      <div className="space-y-3 px-5">
        {banner.error ? (
          <Alert variant="destructive" className="rounded-2xl">
            <AlertTitle>Terjadi kendala</AlertTitle>
            <AlertDescription>{banner.error}</AlertDescription>
          </Alert>
        ) : null}
        {banner.message ? (
          <Alert className="rounded-2xl border-attendance-present/30 bg-attendance-present/5 text-attendance-present">
            <CheckCircle2Icon className="size-4" />
            <AlertTitle>Berhasil</AlertTitle>
            <AlertDescription className="text-attendance-present/80">
              {banner.message}
            </AlertDescription>
          </Alert>
        ) : null}
      </div>
    ) : null

  if (isHoliday && !hasCheckedIn) {
    return (
      <div className="flex flex-col gap-4 pb-6">
        <div className="px-5 pt-5">
          <HolidayHero portal={portal} now={now} />
        </div>

        {bannerBlock}
      </div>
    )
  }

  if (hasCheckedIn) {
    return (
      <div className="flex flex-col gap-4 pb-6">
        <GreetingHeader
          portal={portal}
          initials={initials}
          onOpenProfile={onOpenProfile}
        />

        <div className="px-5">
          <HeroStatusCard
            portal={portal}
            now={now}
            hasCheckedIn={hasCheckedIn}
            isHoliday={isHoliday}
            attendanceTime={attendanceTime}
            lateMinutes={lateMinutes}
          />
        </div>

        {bannerBlock}

        <div className="px-5">
          <MonthStatsGrid summary={portal.summary} portal={portal} />
        </div>

        <div className="px-5">
          <SchoolInfoCard portal={portal} />
        </div>

        <div className="px-5">
          <RecentActivityCard
            entries={historyData?.history.slice(0, 5) ?? []}
            onSeeAll={onOpenHistory}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      <AbsenHeader />

      <div className="px-5">
        <AbsenMainCard
          portal={portal}
          now={now}
          hasCheckedIn={hasCheckedIn}
          isHoliday={isHoliday}
          attendanceTime={attendanceTime}
          lateMinutes={lateMinutes}
          isCheckingIn={isCheckingIn}
          locationState={locationState}
          locationDistance={locationDistance}
          onCheckIn={onCheckIn}
        />
      </div>

      {bannerBlock}
    </div>
  )
}

function GreetingHeader({
  portal,
  initials,
  onOpenProfile,
}: {
  portal: StudentPortal
  initials: string
  onOpenProfile: () => void
}) {
  return (
    <header className="flex items-center gap-3 px-5 pt-5 pb-1">
      <button
        type="button"
        onClick={onOpenProfile}
        aria-label="Buka profil"
        className="shrink-0 rounded-full ring-2 ring-primary/20 transition hover:ring-primary/40 active:scale-95"
      >
        <Avatar className="size-10 border border-border/60 shadow-xs">
          {portal.student.photo ? (
            <AvatarImage src={portal.student.photo} alt={portal.student.name} />
          ) : null}
          <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
            {initials}
          </AvatarFallback>
        </Avatar>
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Selamat datang
          </p>
          <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-semibold rounded-md">
            {portal.student.classroom}
          </Badge>
        </div>
        <h1 className="truncate text-sm font-bold tracking-tight text-foreground">
          {portal.student.name}
        </h1>
      </div>

      <Button
        variant="outline"
        size="icon"
        onClick={onOpenProfile}
        className="size-9 rounded-full border-border/60 bg-card/80 shadow-xs hover:bg-accent"
        aria-label="Buka profil"
      >
        <UserRoundIcon className="size-4 text-muted-foreground" />
      </Button>
    </header>
  )
}

function HeroStatusCard({
  portal,
  now,
  hasCheckedIn,
  isHoliday,
  attendanceTime,
  lateMinutes,
}: {
  portal: StudentPortal
  now: Date
  hasCheckedIn: boolean
  isHoliday: boolean
  attendanceTime: string | null
  lateMinutes: number
}) {
  const { hour, minute, second } = useMemo(() => splitClock(now), [now])

  const pill = isHoliday
    ? {
        label: portal.holiday?.name ? "Hari Libur" : "Libur Nasional",
        icon: SunIcon,
        badgeBg: "bg-primary/20 text-primary-foreground backdrop-blur-md",
      }
    : hasCheckedIn
      ? {
          label: lateMinutes > 0 ? "Hadir · Terlambat" : "Sudah Absen",
          icon: CheckCircle2Icon,
          badgeBg: "bg-emerald-500/20 text-emerald-100 backdrop-blur-md border border-emerald-400/30",
        }
      : {
          label: "Belum Absen",
          icon: ClockIcon,
          badgeBg: "bg-background/20 text-primary-foreground backdrop-blur-md border border-white/10",
        }

  const PillIcon = pill.icon

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-primary/95 to-primary/85 p-5 text-primary-foreground shadow-lg shadow-primary/20 border border-primary-foreground/10">
      {/* Decorative ambient blurred shapes */}
      <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -right-6 -bottom-10 size-36 rounded-full bg-black/10 blur-xl" />

      <div className="relative z-10">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-wider uppercase opacity-75">
              Hari ini
            </p>
            <p className="mt-0.5 text-xs font-semibold text-white/95">
              {formatShortDate(portal.today)}
            </p>
          </div>
          {/* Digital Clock */}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-2.5 py-1 text-[11px] font-semibold tabular-nums backdrop-blur-md border border-white/10">
            <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {hour}:{minute}:{second} WIB
          </span>
        </div>

        {/* Hero status headline */}
        <div className="mt-4 flex items-center gap-3.5 rounded-xl bg-white/10 p-3.5 backdrop-blur-md border border-white/10">
          <div className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", pill.badgeBg)}>
            <PillIcon className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium tracking-wide uppercase text-white/70">
              Status Presensi
            </p>
            <h2 className="text-base font-bold tracking-tight text-white">{pill.label}</h2>
          </div>
        </div>

        {hasCheckedIn && attendanceTime ? (
          <div className="mt-3 flex items-center justify-between text-xs font-medium text-white/90 px-1">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2Icon className="size-3.5 text-emerald-300" />
              Tercatat pukul {attendanceTime} WIB
            </span>
            {lateMinutes > 0 ? (
              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200 border border-amber-300/30">
                Terlambat {lateMinutes}m
              </span>
            ) : (
              <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200 border border-emerald-300/30">
                Tepat Waktu
              </span>
            )}
          </div>
        ) : isHoliday && portal.holiday?.name ? (
          <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-white/90 px-1">
            <SparklesIcon className="size-3.5 text-amber-300" />
            <span>{portal.holiday.name}</span>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function MonthStatsGrid({
  summary,
  portal,
}: {
  summary: StudentPortal["summary"]
  portal: StudentPortal
}) {
  const currentMonth = portal.today.slice(0, 7)
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [monthSummary, setMonthSummary] = useState(summary)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadMonthSummary() {
      if (selectedMonth === currentMonth) {
        setMonthSummary(summary)
        setLoading(false)
        return
      }

      setLoading(true)

      try {
        const res = await fetch(
          `/api/student-history?student_id=${portal.student.id}&month=${selectedMonth}`
        )
        const data = res.ok ? await res.json() : null
        if (cancelled || !data) return
        setMonthSummary(data.summary)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void Promise.resolve().then(loadMonthSummary)

    return () => {
      cancelled = true
    }
  }, [selectedMonth, currentMonth, summary, portal.student.id])

  const monthLabel = formatMonthLabel(selectedMonth)
  const canGoNext = selectedMonth < currentMonth

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Rangkuman Presensi
          </p>
          <h2 className="text-sm font-bold tracking-tight text-foreground">{monthLabel}</h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSelectedMonth(addMonths(selectedMonth, -1))}
            className="flex size-7 items-center justify-center rounded-lg border border-border/50 bg-card text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <ChevronLeftIcon className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))}
            disabled={!canGoNext}
            className="flex size-7 items-center justify-center rounded-lg border border-border/50 bg-card text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-30"
          >
            <ChevronRightIcon className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="animate-pulse rounded-2xl border border-border/50 bg-card p-3.5 shadow-xs"
              >
                <div className="size-8 rounded-lg bg-muted" />
                <div className="mt-3 h-7 w-12 rounded bg-muted" />
                <div className="mt-2 h-3 w-16 rounded bg-muted" />
              </div>
            ))
          : summaryItems.map((item) => {
              const tone = statTones[summaryTone[item.key]]
              const Icon = tone.icon

              return (
                <div
                  key={item.key}
                  className="rounded-2xl border border-border/50 bg-card p-3.5 shadow-xs transition-all hover:border-border"
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={cn(
                        "flex size-8 items-center justify-center rounded-xl",
                        tone.iconBg
                      )}
                    >
                      <Icon className="size-4" />
                    </div>
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                      {item.label}
                    </span>
                  </div>
                  <p
                    className={cn(
                      "mt-2 text-2xl font-bold tabular-nums",
                      tone.value
                    )}
                  >
                    {monthSummary[item.key]}
                  </p>
                </div>
              )
            })}
      </div>
    </section>
  )
}

function SchoolInfoCard({ portal }: { portal: StudentPortal }) {
  return (
    <section className="rounded-2xl border border-border/50 bg-card p-4 shadow-xs space-y-3">
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
          <Building2Icon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-xs font-bold tracking-tight text-foreground">
            {SCHOOL_INFO.name}
          </h3>
          <p className="truncate text-[11px] font-medium text-muted-foreground">
            {SCHOOL_INFO.address}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-border/50 pt-3">
        <div className="min-w-0 rounded-xl bg-muted/40 p-2.5 border border-border/40">
          <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Kelas
          </p>
          <p className="truncate text-xs font-bold text-foreground mt-0.5">
            {portal.student.classroom}
          </p>
        </div>
        <div className="min-w-0 rounded-xl bg-muted/40 p-2.5 border border-border/40">
          <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Wali Kelas
          </p>
          <p className="truncate text-xs font-bold text-foreground mt-0.5">
            {portal.student.homeroom}
          </p>
        </div>
      </div>
    </section>
  )
}

function RecentActivityCard({
  entries,
  onSeeAll,
}: {
  entries: StudentHistoryEntry[]
  onSeeAll: () => void
}) {
  return (
    <section className="rounded-2xl border border-border/50 bg-card shadow-xs overflow-hidden">
      <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border/40">
        <div>
          <h3 className="text-xs font-bold tracking-tight text-foreground">
            Riwayat Absensi Terakhir
          </h3>
          <p className="text-[10px] font-medium text-muted-foreground">
            5 riwayat presensi terbaru
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onSeeAll}
          className="h-7 rounded-full px-2.5 text-[10px] font-semibold tracking-wide text-foreground uppercase border-border/60 hover:bg-muted"
        >
          Semua
          <ArrowUpRightIcon className="size-3 ml-0.5" />
        </Button>
      </header>

      {entries.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
          <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <HistoryIcon className="size-4" />
          </div>
          <p className="text-xs font-bold text-foreground">Belum ada riwayat</p>
          <p className="max-w-56 text-[11px] font-medium text-muted-foreground">
            Absensi pertamamu akan muncul di sini setelah melakukan presensi datang.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border/40">
          {entries.map((entry) => {
            const meta = getHistoryMeta(entry)
            const tone = statTones[toneToStat(meta.tone)]
            const Icon = meta.icon

            return (
              <li
                key={entry.id}
                className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors"
              >
                <div
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-xl",
                    tone.iconBg
                  )}
                >
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-foreground">
                    {formatDate(entry.date)}
                  </p>
                  <p className="truncate text-[10px] font-medium text-muted-foreground">
                    {meta.timeLabel}
                  </p>
                </div>
                <Badge
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase shadow-none border border-transparent",
                    tone.badge
                  )}
                >
                  {meta.label}
                </Badge>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function AbsenHeader() {
  return (
    <header className="flex items-center justify-center px-5 pt-5">
      <h1 className="text-sm font-bold tracking-tight text-foreground">Presensi Datang</h1>
    </header>
  )
}

function AbsenMainCard({
  portal,
  now,
  hasCheckedIn,
  isHoliday,
  attendanceTime,
  lateMinutes,
  isCheckingIn,
  locationState,
  locationDistance,
  onCheckIn,
}: {
  portal: StudentPortal
  now: Date
  hasCheckedIn: boolean
  isHoliday: boolean
  attendanceTime: string | null
  lateMinutes: number
  isCheckingIn: boolean
  locationState: LocationState
  locationDistance: number | null
  onCheckIn: () => void
}) {
  const { hour, minute, second } = useMemo(() => splitClock(now), [now])
  const statusPill = getStatusPill({
    hasCheckedIn,
    isHoliday,
    locationState,
    locationDistance,
    attendanceTime,
    lateMinutes,
  })
  const buttonState = getButtonState({
    hasCheckedIn,
    isHoliday,
    isCheckingIn,
    attendanceTime,
    lateMinutes,
  })
  const StatusIcon = statusPill.icon
  const ButtonIcon = buttonState.icon
  const gpsActive = Boolean(portal.settings?.is_gps_active)
  const radius = portal.settings?.radius

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-5 shadow-xs space-y-4">
      <div className="text-center bg-muted/30 p-4 rounded-xl border border-border/40">
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
          Waktu Sekarang (WIB)
        </p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight text-foreground tabular-nums">
          {hour}:{minute}:{second}
        </p>
        <p className="mt-0.5 text-xs font-medium text-muted-foreground">
          {formatShortDate(portal.today)}
        </p>
      </div>

      {isHoliday ? (
        <div className="mt-4 flex flex-col items-center gap-3">
          <HolidayIllustration />
          <div className="text-center">
            <p className="text-sm font-bold tracking-tight text-foreground">
              {portal.holiday?.name || "Hari Libur"}
            </p>
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">
              Absensi tidak aktif hari ini
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex justify-center py-1">
            <SchoolIllustration />
          </div>

          <div className="flex justify-center">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold shadow-xs border border-border/40",
                statusPill.tone
              )}
            >
              <StatusIcon className="size-3.5" />
              {statusPill.label}
            </span>
          </div>
        </>
      )}

      <div className="border-t border-border/50 pt-3" />

      <ul className="space-y-2.5 text-xs">
        <InfoRow
          icon={Building2Icon}
          label="Sekolah"
          value={SCHOOL_INFO.name}
        />
        <InfoRow icon={MapIcon} label="Alamat" value={SCHOOL_INFO.address} />
        <InfoRow
          icon={LocateFixedIcon}
          label="Metode Presensi"
          value={gpsActive ? "GPS (Lokasi)" : "Tanpa Verifikasi GPS"}
        />
        <InfoRow
          icon={RadioIcon}
          label="Jangkauan Radius"
          value={radius ? `${radius} meter` : "Tidak Dibatasi"}
        />
      </ul>

      {!isHoliday ? (
        <Button
          type="button"
          onClick={onCheckIn}
          disabled={buttonState.disabled}
          className={cn(
            "mt-4 h-12 w-full gap-2 rounded-xl text-sm font-semibold shadow-md transition-all active:scale-[0.99]",
            buttonState.disabled
              ? "bg-muted text-muted-foreground shadow-none hover:bg-muted"
              : "bg-primary text-primary-foreground shadow-primary/25 hover:bg-primary/90"
          )}
        >
          <ButtonIcon className="size-4" />
          {buttonState.label}
        </Button>
      ) : null}
    </div>
  )
}

function HolidayHero({ portal, now }: { portal: StudentPortal; now: Date }) {
  const { hour, minute, second } = useMemo(() => splitClock(now), [now])
  const isWeekend = Boolean(portal.holiday?.isWeekend)
  const holidayName =
    portal.holiday?.name || (isWeekend ? "Akhir Pekan" : "Hari Libur Nasional")
  const pillLabel = isWeekend ? "Akhir Pekan" : "Hari Libur"

  return (
    <div className="flex flex-col gap-5">
      {/* Top row: status pill + clock */}
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-primary-foreground uppercase dark:text-primary">
          <SunIcon className="size-3" />
          {pillLabel}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 py-1 text-[10px] font-black text-foreground tabular-nums shadow-sm">
          <ClockIcon className="size-3" />
          {hour}:{minute}:{second}
        </span>
      </div>

      {/* Illustration */}
      <div className="-mx-5">
        <HolidayIllustration />
      </div>

      {/* Title block */}
      <div className="space-y-1.5 text-center">
        <p className="text-[10px] font-semibold tracking-[0.25em] text-muted-foreground uppercase">
          Selamat Libur
        </p>
        <h2 className="text-2xl leading-tight font-black tracking-tight text-balance">
          {holidayName}
        </h2>
        <p className="text-xs font-medium text-muted-foreground">
          {formatShortDate(portal.today)}
        </p>
      </div>

      {/* Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-sm">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary-foreground dark:text-primary">
          <SparklesIcon className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black tracking-tight">
            Absensi nonaktif hari ini
          </p>
          <p className="mt-0.5 text-[11px] leading-4 font-medium text-muted-foreground">
            Nikmati waktu istirahatmu. Sampai jumpa kembali di hari sekolah
            berikutnya.
          </p>
        </div>
      </div>

      {/* School info */}
      <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-sm">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary-foreground dark:text-primary">
          <Building2Icon className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Sekolah
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold tracking-tight">
            {SCHOOL_INFO.name}
          </p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-muted-foreground">
            {SCHOOL_INFO.address}
          </p>
        </div>
      </div>
    </div>
  )
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Building2Icon
  label: string
  value: string
}) {
  return (
    <li className="flex items-center gap-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary-foreground dark:text-primary">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-medium text-muted-foreground">{label}</p>
        <p className="truncate text-xs font-bold">{value}</p>
      </div>
    </li>
  )
}

function SchoolIllustration() {
  return (
    <svg
      viewBox="0 0 320 180"
      xmlns="http://www.w3.org/2000/svg"
      className="h-auto w-full max-w-[280px]"
      aria-hidden="true"
    >
      {/* Dashed radius ellipse */}
      <ellipse
        cx="160"
        cy="138"
        rx="138"
        ry="28"
        fill="none"
        stroke="var(--attendance-present)"
        strokeWidth="1.5"
        strokeDasharray="5 5"
        opacity="0.55"
      />
      {/* Ground shadow */}
      <ellipse
        cx="160"
        cy="148"
        rx="140"
        ry="9"
        fill="var(--attendance-present)"
        opacity="0.18"
      />

      {/* Clouds */}
      <g fill="var(--primary)" opacity="0.22">
        <ellipse cx="50" cy="32" rx="18" ry="6" />
        <ellipse cx="62" cy="28" rx="12" ry="5" />
        <ellipse cx="262" cy="40" rx="16" ry="6" />
        <ellipse cx="275" cy="37" rx="10" ry="4" />
      </g>

      {/* Left trees */}
      <g>
        <circle cx="38" cy="112" r="18" fill="var(--primary)" opacity="0.3" />
        <rect
          x="35"
          y="126"
          width="6"
          height="14"
          fill="var(--primary)"
          opacity="0.5"
        />
        <circle cx="72" cy="122" r="12" fill="var(--primary)" opacity="0.22" />
        <rect
          x="70"
          y="132"
          width="4"
          height="10"
          fill="var(--primary)"
          opacity="0.45"
        />
      </g>
      {/* Right trees */}
      <g>
        <circle cx="282" cy="112" r="18" fill="var(--primary)" opacity="0.3" />
        <rect
          x="279"
          y="126"
          width="6"
          height="14"
          fill="var(--primary)"
          opacity="0.5"
        />
        <circle cx="248" cy="122" r="12" fill="var(--primary)" opacity="0.22" />
        <rect
          x="246"
          y="132"
          width="4"
          height="10"
          fill="var(--primary)"
          opacity="0.45"
        />
      </g>

      {/* Flag */}
      <line
        x1="196"
        y1="72"
        x2="196"
        y2="96"
        stroke="var(--primary)"
        strokeWidth="1.5"
        opacity="0.55"
      />
      <path d="M196 74 L206 79 L196 84 Z" fill="var(--primary)" opacity="0.6" />

      {/* Roof */}
      <path
        d="M112 106 L160 76 L208 106 Z"
        fill="var(--primary)"
        opacity="0.55"
      />
      {/* Body */}
      <rect
        x="120"
        y="106"
        width="80"
        height="42"
        rx="2"
        fill="var(--primary)"
        opacity="0.3"
      />
      {/* Door */}
      <rect
        x="150"
        y="124"
        width="20"
        height="24"
        rx="1"
        fill="var(--primary)"
        opacity="0.75"
      />
      <circle cx="165" cy="137" r="1.3" fill="var(--background)" />
      {/* Windows */}
      <rect
        x="128"
        y="114"
        width="10"
        height="10"
        fill="var(--background)"
        opacity="0.95"
      />
      <rect
        x="182"
        y="114"
        width="10"
        height="10"
        fill="var(--background)"
        opacity="0.95"
      />
      {/* Clock */}
      <circle cx="160" cy="96" r="6" fill="var(--background)" />
      <circle
        cx="160"
        cy="96"
        r="5"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="1"
      />
      <line
        x1="160"
        y1="96"
        x2="160"
        y2="92"
        stroke="var(--primary)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <line
        x1="160"
        y1="96"
        x2="163"
        y2="96"
        stroke="var(--primary)"
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Location pin */}
      <g transform="translate(160, 54)">
        <path
          d="M0 24 C-6 16 -16 10 -16 -2 C-16 -13 -7 -22 0 -22 C7 -22 16 -13 16 -2 C16 10 6 16 0 24 Z"
          fill="var(--primary)"
        />
        <circle cy="-4" r="6" fill="var(--background)" />
      </g>
    </svg>
  )
}

function HolidayIllustration() {
  return (
    <Image
      src="/img/holiday.webp"
      alt="Ilustrasi hari libur"
      width={600}
      height={400}
      className="h-auto w-full"
      priority={false}
    />
  )
}
function getStatusPill({
  hasCheckedIn,
  isHoliday,
  locationState,
  locationDistance,
  attendanceTime,
  lateMinutes,
}: {
  hasCheckedIn: boolean
  isHoliday: boolean
  locationState: LocationState
  locationDistance: number | null
  attendanceTime: string | null
  lateMinutes: number
}) {
  if (isHoliday) {
    return {
      label: "Hari libur, absensi tidak aktif",
      icon: SunIcon,
      tone: "bg-primary/15 text-primary-foreground dark:text-primary",
    }
  }
  if (hasCheckedIn) {
    return {
      label: attendanceTime
        ? lateMinutes > 0
          ? `Absen tercatat ${attendanceTime} · telat ${lateMinutes}m`
          : `Absen tercatat pukul ${attendanceTime}`
        : "Absensi sudah tercatat",
      icon: CheckCircle2Icon,
      tone: "bg-attendance-present/15 text-attendance-present",
    }
  }
  if (locationState === "checking") {
    return {
      label: "Mengecek lokasi…",
      icon: LocateFixedIcon,
      tone: "bg-muted text-muted-foreground",
    }
  }
  if (locationState === "inside") {
    return {
      label: "Anda berada dalam area sekolah",
      icon: CheckCircle2Icon,
      tone: "bg-attendance-present/15 text-attendance-present",
    }
  }
  if (locationState === "outside") {
    return {
      label:
        locationDistance !== null
          ? `Di luar radius (${locationDistance} m)`
          : "Di luar radius sekolah",
      icon: XCircleIcon,
      tone: "bg-destructive/15 text-destructive",
    }
  }
  if (locationState === "error") {
    return {
      label: "Izinkan akses GPS",
      icon: XCircleIcon,
      tone: "bg-destructive/15 text-destructive",
    }
  }
  return {
    label: "Tekan Cek Lokasi untuk verifikasi",
    icon: InfoIcon,
    tone: "bg-muted text-muted-foreground",
  }
}

function getButtonState({
  hasCheckedIn,
  isHoliday,
  isCheckingIn,
  attendanceTime,
  lateMinutes,
}: {
  hasCheckedIn: boolean
  isHoliday: boolean
  isCheckingIn: boolean
  attendanceTime: string | null
  lateMinutes: number
}) {
  if (isHoliday) {
    return {
      label: "Absensi libur",
      icon: SunIcon,
      disabled: true,
    }
  }
  if (hasCheckedIn) {
    return {
      label: attendanceTime
        ? lateMinutes > 0
          ? `Sudah absen (terlambat ${lateMinutes}m)`
          : `Sudah absen pukul ${attendanceTime}`
        : "Sudah absen hari ini",
      icon: CheckCircle2Icon,
      disabled: true,
    }
  }
  if (isCheckingIn) {
    return {
      label: "Memproses lokasi…",
      icon: LogInIcon,
      disabled: true,
    }
  }
  return {
    label: "Absen Datang Sekarang",
    icon: LogInIcon,
    disabled: false,
  }
}

type StatTone = "present" | "sick" | "permission" | "absent"

const statTones: Record<
  StatTone,
  {
    badge: string
    value: string
    iconBg: string
    icon: typeof CheckCircle2Icon
  }
> = {
  present: {
    badge: "bg-attendance-present/10 text-attendance-present",
    value: "text-attendance-present",
    iconBg: "bg-attendance-present/15 text-attendance-present",
    icon: CheckCircle2Icon,
  },
  sick: {
    badge: "bg-attendance-sick/10 text-attendance-sick",
    value: "text-attendance-sick",
    iconBg: "bg-attendance-sick/15 text-attendance-sick",
    icon: HeartPulseIcon,
  },
  permission: {
    badge: "bg-attendance-permission/10 text-attendance-permission",
    value: "text-attendance-permission",
    iconBg: "bg-attendance-permission/15 text-attendance-permission",
    icon: MailIcon,
  },
  absent: {
    badge: "bg-destructive/10 text-destructive",
    value: "text-destructive",
    iconBg: "bg-destructive/15 text-destructive",
    icon: XCircleIcon,
  },
}

const summaryTone: Record<(typeof summaryItems)[number]["key"], StatTone> = {
  hadir: "present",
  sakit: "sick",
  izin: "permission",
  alfa: "absent",
}

type HistoryFilter = "semua" | "hadir" | "sakit" | "izin" | "alfa"

function StudentHistoryTab({
  portal,
  onBack,
}: {
  portal: StudentPortal
  onBack: () => void
}) {
  const currentMonth = portal.today.slice(0, 7)
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [historyData, setHistoryData] = useState<StudentHistoryResponse | null>(
    null
  )
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState<HistoryFilter>("semua")

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setError("")
      setHistoryData(null)

      try {
        const response = await fetch(
          `/api/student-history?student_id=${portal.student.id}&month=${selectedMonth}`
        )
        const data = await response.json()

        if (cancelled) return
        if (!response.ok) throw new Error(data.error || "Gagal memuat riwayat")

        setHistoryData(data)
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : "Gagal memuat riwayat")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [
    portal.student.id,
    selectedMonth,
    portal.attendance?.id,
    portal.attendance?.updated_at,
  ])

  const summary =
    historyData?.summary ??
    (selectedMonth === currentMonth
      ? portal.summary
      : { hadir: 0, sakit: 0, izin: 0, alfa: 0 })
  const history = historyData?.history ?? []
  const isCurrentMonth = selectedMonth === currentMonth
  const canGoNext = selectedMonth < currentMonth

  const filteredHistory = useMemo(() => {
    if (filter === "semua") return history
    return history.filter((h) => h.status.toLowerCase() === filter)
  }, [history, filter])

  const totalDays = summary.hadir + summary.sakit + summary.izin + summary.alfa
  const attendanceRate =
    totalDays > 0 ? Math.round((summary.hadir / totalDays) * 100) : 0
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
        : TriangleAlertIcon

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Hero header */}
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
            Riwayat Absensi
          </p>
          {!isCurrentMonth ? (
            <Button
              type="button"
              size="sm"
              className="h-9 rounded-full border border-background/20 bg-background/15 px-3 text-[11px] font-semibold text-primary-foreground backdrop-blur hover:bg-background/25"
              onClick={() => setSelectedMonth(currentMonth)}
            >
              Bulan ini
            </Button>
          ) : (
            <span className="size-9" aria-hidden="true" />
          )}
        </div>

        <div className="relative mt-4">
          <div className="flex items-end gap-3">
            <div>
              <p className="text-5xl leading-none font-black tracking-tight tabular-nums">
                {attendanceRate}%
              </p>
              <p className="mt-1 text-[10px] font-semibold tracking-wider uppercase opacity-80">
                Kehadiran bulan ini
              </p>
            </div>
            <div className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-background/15 px-3 py-1.5 text-[11px] font-semibold backdrop-blur">
              <StreakIcon className="size-3.5" />
              {streakLabel}
            </div>
          </div>

          {/* Month switcher */}
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-background/20 bg-background/10 p-1 backdrop-blur">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSelectedMonth(addMonths(selectedMonth, -1))}
              className="size-8 rounded-lg text-primary-foreground hover:bg-background/20 hover:text-primary-foreground"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeftIcon className="size-4" />
            </Button>
            <div className="flex flex-1 items-center justify-center gap-1.5">
              <CalendarDaysIcon className="size-3.5" />
              <span className="text-xs font-black tracking-tight">
                {formatMonthLabel(selectedMonth)}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))}
              disabled={!canGoNext}
              className="size-8 rounded-lg text-primary-foreground hover:bg-background/20 hover:text-primary-foreground disabled:opacity-40"
              aria-label="Bulan berikutnya"
            >
              <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="-mt-3 flex flex-col gap-3 px-5">
        {/* Stats cards */}
        <section className="grid grid-cols-4 gap-2">
          {summaryItems.map((item) => {
            const tone = statTones[summaryTone[item.key]]
            const Icon = tone.icon
            const isActive = filter === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setFilter(isActive ? "semua" : (item.key as HistoryFilter))
                }
                className={cn(
                  "flex flex-col items-center gap-1 rounded-2xl border bg-card p-2.5 shadow-sm transition",
                  isActive
                    ? "border-primary/40 ring-2 ring-primary/20"
                    : "hover:-translate-y-0.5"
                )}
              >
                <div
                  className={cn(
                    "flex size-7 items-center justify-center rounded-lg",
                    tone.iconBg
                  )}
                >
                  <Icon className="size-3.5" />
                </div>
                <p
                  className={cn(
                    "text-xl leading-none font-black tabular-nums",
                    tone.value
                  )}
                >
                  {summary[item.key]}
                </p>
                <p className="text-[9px] font-medium tracking-wide text-muted-foreground uppercase">
                  {item.label}
                </p>
              </button>
            )
          })}
        </section>

        {/* Filter pill row */}
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {filter === "semua"
              ? `${history.length} Aktivitas`
              : `${filteredHistory.length} ${filter}`}
          </p>
          {filter !== "semua" ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 rounded-full px-2 text-[11px] font-bold text-primary-foreground dark:text-primary"
              onClick={() => setFilter("semua")}
            >
              Reset filter
            </Button>
          ) : null}
        </div>

        {error ? (
          <Alert variant="destructive" className="rounded-2xl">
            <AlertTitle>Gagal memuat riwayat</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {isLoading ? (
          <div className="flex flex-col items-center gap-2 py-12">
            <div className="size-8 animate-spin rounded-full border-2 border-muted border-t-primary" />
            <p className="text-xs font-medium text-muted-foreground">
              Memuat riwayat…
            </p>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border bg-card py-10 text-center shadow-sm">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <HistoryIcon className="size-5" />
            </div>
            <p className="text-sm font-bold">
              {filter === "semua" ? "Belum ada riwayat" : `Tidak ada ${filter}`}
            </p>
            <p className="max-w-60 text-xs font-medium text-muted-foreground">
              {filter === "semua"
                ? `Tidak ada absensi yang tercatat pada ${formatMonthLabel(selectedMonth)}.`
                : "Coba pilih filter lain."}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {filteredHistory.map((entry) => (
              <HistoryCard key={entry.id} entry={entry} />
            ))}
          </ul>
        )}

        {/* Legend */}
        <section className="rounded-2xl border bg-card p-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-foreground dark:text-primary">
              <InfoIcon className="size-4" />
            </div>
            <div>
              <h2 className="text-xs font-black tracking-tight">
                Keterangan Status
              </h2>
              <p className="text-[10px] font-medium text-muted-foreground">
                Tap kartu stats di atas untuk filter cepat
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] font-bold">
            <StatusLegend
              icon={CheckCircle2Icon}
              label="Hadir"
              tone="present"
            />
            <StatusLegend icon={HeartPulseIcon} label="Sakit" tone="sick" />
            <StatusLegend icon={MailIcon} label="Izin" tone="permission" />
            <StatusLegend icon={XCircleIcon} label="Alfa" tone="absent" />
          </div>
        </section>
      </div>
    </div>
  )
}

function HistoryCard({ entry }: { entry: StudentHistoryEntry }) {
  const meta = getHistoryMeta(entry)
  const tone = statTones[toneToStat(meta.tone)]
  const Icon = meta.icon

  return (
    <li className="flex items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 shadow-sm">
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          tone.iconBg
        )}
      >
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-black tracking-tight">
          {formatDate(entry.date)}
        </p>
        <p className="truncate text-[11px] font-medium text-muted-foreground">
          {meta.timeLabel}
        </p>
      </div>
      <Badge
        className={cn(
          "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
          tone.badge
        )}
      >
        {meta.label}
      </Badge>
    </li>
  )
}

function StatusLegend({
  icon: Icon,
  label,
  tone,
}: {
  icon: typeof CheckCircle2Icon
  label: string
  tone: StatTone
}) {
  const toneClass = statTones[tone]
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1.5",
        toneClass.badge
      )}
    >
      <Icon className="size-3.5" />
      {label}
    </span>
  )
}

type PointEntry = { id: number; name: string; points: number; date: string }
type PointsDetail = {
  violations: PointEntry[]
  rewards: PointEntry[]
}
type PointFilter = "semua" | "pelanggaran" | "reward"

function PointsDetailTab({ portal }: { portal: StudentPortal }) {
  const [data, setData] = useState<PointsDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [filter, setFilter] = useState<PointFilter>("semua")

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      try {
        const res = await fetch(
          `/api/reports/student-detail?student_id=${portal.student.id}`
        )
        if (cancelled || !res.ok) return
        const json = await res.json()
        setData({ violations: json.violations, rewards: json.rewards })
      } catch {
        // silent
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [portal.student.id])

  const totalViolation = data?.violations.reduce((s, v) => s + v.points, 0) ?? 0
  const totalReward = data?.rewards.reduce((s, r) => s + r.points, 0) ?? 0
  const totalPoints = totalViolation - totalReward

  const combinedEntries = useMemo(() => {
    const items: {
      id: string
      name: string
      points: number
      date: string
      type: "pelanggaran" | "reward"
    }[] = []
    for (const v of data?.violations ?? []) {
      items.push({
        id: `v-${v.id}`,
        name: v.name,
        points: v.points,
        date: v.date,
        type: "pelanggaran",
      })
    }
    for (const r of data?.rewards ?? []) {
      items.push({
        id: `r-${r.id}`,
        name: r.name,
        points: r.points,
        date: r.date,
        type: "reward",
      })
    }
    items.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    )
    return items
  }, [data])

  const filteredEntries = useMemo(() => {
    if (filter === "semua") return combinedEntries
    return combinedEntries.filter((e) => e.type === filter)
  }, [combinedEntries, filter])

  // Visual tone for total score
  const scoreTone =
    totalPoints > 0
      ? "text-destructive"
      : totalPoints < 0
        ? "text-attendance-present"
        : "text-primary-foreground"
  const scoreLabel =
    totalPoints > 0
      ? "Perlu diperbaiki"
      : totalPoints < 0
        ? "Kerja bagus!"
        : "Seimbang"
  const ScoreIcon =
    totalPoints > 0
      ? TriangleAlertIcon
      : totalPoints < 0
        ? SparklesIcon
        : InfoIcon

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Hero header with total score */}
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

        <div className="relative">
          <div className="flex items-center gap-2 text-[10px] font-semibold tracking-wider uppercase opacity-90">
            <SparklesIcon className="size-3.5" />
            Poin Siswa
          </div>
          <h1 className="mt-1 text-xl font-black tracking-tight">
            Detail Poin
          </h1>
          <p className="mt-0.5 text-xs font-semibold opacity-90">
            Ringkasan pelanggaran dan reward kamu
          </p>

          <div className="mt-5 flex items-end gap-3">
            <div>
              <p className="text-6xl leading-none font-black tracking-tight tabular-nums">
                {totalPoints > 0 ? "+" : ""}
                {totalPoints}
              </p>
              <p className="mt-1 text-[10px] font-semibold tracking-wider uppercase opacity-80">
                Poin Total
              </p>
            </div>
            <div className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-background/15 px-3 py-1.5 text-[11px] font-semibold backdrop-blur">
              <ScoreIcon className="size-3.5" />
              {scoreLabel}
            </div>
          </div>
        </div>
      </div>

      <div className="-mt-2 flex flex-col gap-3 px-5">
        {/* Breakdown cards */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl border bg-card p-3 shadow-lg shadow-foreground/5">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                <XCircleIcon className="size-4" />
              </div>
              <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Pelanggaran
              </p>
            </div>
            <p className="mt-2 text-2xl font-black text-destructive tabular-nums">
              {totalViolation}
            </p>
            <p className="text-[10px] font-medium text-muted-foreground">
              {data?.violations.length ?? 0} kejadian
            </p>
          </div>
          <div className="rounded-2xl border bg-card p-3 shadow-lg shadow-foreground/5">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-attendance-present/10 text-attendance-present">
                <CheckCircle2Icon className="size-4" />
              </div>
              <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Reward
              </p>
            </div>
            <p className="mt-2 text-2xl font-black text-attendance-present tabular-nums">
              {totalReward}
            </p>
            <p className="text-[10px] font-medium text-muted-foreground">
              {data?.rewards.length ?? 0} kejadian
            </p>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-1.5 rounded-full border bg-card p-1 shadow-sm">
          <PointFilterPill
            label="Semua"
            count={combinedEntries.length}
            active={filter === "semua"}
            onClick={() => setFilter("semua")}
          />
          <PointFilterPill
            label="Pelanggaran"
            count={data?.violations.length ?? 0}
            active={filter === "pelanggaran"}
            onClick={() => setFilter("pelanggaran")}
            activeTone="bg-destructive text-destructive-foreground"
          />
          <PointFilterPill
            label="Reward"
            count={data?.rewards.length ?? 0}
            active={filter === "reward"}
            onClick={() => setFilter("reward")}
            activeTone="bg-attendance-present text-attendance-present-foreground"
          />
        </div>

        {/* Entries list */}
        {isLoading ? (
          <div className="flex flex-col items-center gap-2 py-12">
            <div className="size-8 animate-spin rounded-full border-2 border-muted border-t-primary" />
            <p className="text-xs font-medium text-muted-foreground">
              Memuat data poin…
            </p>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border bg-card py-10 text-center shadow-sm">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <SparklesIcon className="size-5" />
            </div>
            <p className="text-sm font-bold">
              {filter === "pelanggaran"
                ? "Tidak ada pelanggaran"
                : filter === "reward"
                  ? "Belum ada reward"
                  : "Belum ada data"}
            </p>
            <p className="max-w-56 text-xs font-medium text-muted-foreground">
              {filter === "pelanggaran"
                ? "Pertahankan ya, jangan sampai ada pelanggaran."
                : filter === "reward"
                  ? "Terus berprestasi untuk dapat reward!"
                  : "Riwayat poin akan muncul di sini."}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {filteredEntries.map((entry) => (
              <PointEntryCard key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function PointFilterPill({
  label,
  count,
  active,
  onClick,
  activeTone = "bg-primary text-primary-foreground",
}: {
  label: string
  count: number
  active: boolean
  onClick: () => void
  activeTone?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-1 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold transition",
        active
          ? activeTone + " shadow-md"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      {label}
      <span
        className={cn(
          "rounded-full px-1.5 text-[9px] tabular-nums",
          active ? "bg-background/25" : "bg-muted"
        )}
      >
        {count}
      </span>
    </button>
  )
}

function PointEntryCard({
  entry,
}: {
  entry: {
    id: string
    name: string
    points: number
    date: string
    type: "pelanggaran" | "reward"
  }
}) {
  const isViolation = entry.type === "pelanggaran"
  const tone = isViolation
    ? {
        icon: XCircleIcon,
        badge: "bg-destructive/10 text-destructive",
        iconBg: "bg-destructive/10 text-destructive",
        sign: "+",
      }
    : {
        icon: CheckCircle2Icon,
        badge: "bg-attendance-present/10 text-attendance-present",
        iconBg: "bg-attendance-present/10 text-attendance-present",
        sign: "-",
      }
  const Icon = tone.icon

  return (
    <li className="flex items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 shadow-sm">
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          tone.iconBg
        )}
      >
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold tracking-tight">
          {entry.name}
        </p>
        <p className="text-[11px] font-medium text-muted-foreground">
          {formatDate(entry.date)}
        </p>
      </div>
      <Badge
        className={cn(
          "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-black tabular-nums",
          tone.badge
        )}
      >
        {tone.sign}
        {entry.points} poin
      </Badge>
    </li>
  )
}

function StudentProfileTab({
  portal,
  initials,
  onLogout,
  onBack,
}: {
  portal: StudentPortal
  initials: string
  onLogout: () => void
  onBack: () => void
}) {
  const totalDays =
    portal.summary.hadir +
    portal.summary.sakit +
    portal.summary.izin +
    portal.summary.alfa
  const attendanceRate =
    totalDays > 0 ? Math.round((portal.summary.hadir / totalDays) * 100) : 0

  return (
    <div className="flex flex-1 flex-col gap-4 pb-6">
      {/* Hero header */}
      <div className="relative overflow-hidden rounded-b-[2rem] bg-primary px-5 pt-4 pb-8 text-primary-foreground">
        <div className="pointer-events-none absolute -top-10 -left-10 size-36 rounded-full bg-foreground/5" />
        <div className="pointer-events-none absolute -right-8 -bottom-16 size-40 rounded-full bg-background/10" />
        <div className="pointer-events-none absolute -bottom-2 left-12 size-14 rounded-full bg-background/10" />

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

        <div className="relative flex flex-col items-center">
          <div className="relative">
            <div className="flex size-24 items-center justify-center overflow-hidden rounded-full border-4 border-background/30 bg-background shadow-2xl shadow-foreground/30">
              {portal.student.photo ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={portal.student.photo}
                  alt={portal.student.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-3xl font-black text-primary-foreground dark:text-primary">
                  {initials}
                </span>
              )}
            </div>
            <button
              type="button"
              className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border-2 border-background bg-card text-foreground shadow-md transition hover:scale-105"
              aria-label="Ubah foto"
            >
              <PencilIcon className="size-3.5" />
            </button>
          </div>

          <h2 className="mt-4 text-lg font-black tracking-tight">
            {portal.student.name}
          </h2>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold opacity-90">
            <BadgeCheckIcon className="size-3.5" />
            NISN {portal.student.nis}
          </div>

          {/* Status chips */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-background/15 px-2.5 py-1 text-[10px] font-semibold backdrop-blur">
              <SchoolIcon className="size-3" />
              {portal.student.classroom}
            </span>
            {portal.student.is_chief ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-[10px] font-semibold text-foreground shadow-sm">
                <SparklesIcon className="size-3 text-primary-foreground dark:text-primary" />
                Ketua Kelas
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="-mt-3 flex flex-col gap-3 px-5">
        {/* Quick stats */}
        <section className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border bg-card p-3 text-center shadow-lg shadow-foreground/5">
            <div className="mx-auto flex size-8 items-center justify-center rounded-lg bg-attendance-present/10 text-attendance-present">
              <CheckCircle2Icon className="size-4" />
            </div>
            <p className="mt-1.5 text-xl leading-none font-black text-attendance-present tabular-nums">
              {attendanceRate}%
            </p>
            <p className="mt-1 text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
              Kehadiran
            </p>
          </div>
          <div className="rounded-2xl border bg-card p-3 text-center shadow-lg shadow-foreground/5">
            <div className="mx-auto flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary-foreground dark:text-primary">
              <CalendarCheckIcon className="size-4" />
            </div>
            <p className="mt-1.5 text-xl leading-none font-black text-primary-foreground tabular-nums dark:text-primary">
              {portal.summary.hadir}
            </p>
            <p className="mt-1 text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
              Hari Hadir
            </p>
          </div>
          <div className="rounded-2xl border bg-card p-3 text-center shadow-lg shadow-foreground/5">
            <div className="mx-auto flex size-8 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <XCircleIcon className="size-4" />
            </div>
            <p className="mt-1.5 text-xl leading-none font-black text-destructive tabular-nums">
              {portal.summary.alfa}
            </p>
            <p className="mt-1 text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
              Alfa
            </p>
          </div>
        </section>

        {/* Data diri card */}
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <header className="flex items-center gap-2.5 border-b border-border/60 bg-muted/30 px-4 py-2.5">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary-foreground dark:text-primary">
              <UserIcon className="size-3.5" />
            </div>
            <h3 className="text-xs font-black tracking-tight">Data Diri</h3>
          </header>
          <div className="divide-y divide-border/60">
            <ProfileInfoRow
              icon={UserIcon}
              label="Nama Lengkap"
              value={portal.student.name}
            />
            <ProfileInfoRow
              icon={BadgeCheckIcon}
              label="NISN"
              value={portal.student.nis}
            />
            <ProfileInfoRow
              icon={BookOpenIcon}
              label="Kelas"
              value={portal.student.classroom}
            />
            <ProfileInfoRow
              icon={SchoolIcon}
              label="Wali Kelas"
              value={portal.student.homeroom}
            />
            <ProfileInfoRow
              icon={Building2Icon}
              label="Sekolah"
              value={SCHOOL_INFO.name}
            />
          </div>
        </section>

        {/* Logout */}
        <button
          type="button"
          onClick={onLogout}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 text-sm font-black text-destructive shadow-sm transition hover:bg-destructive/10"
        >
          <LogOutIcon className="size-4" />
          Keluar Akun
        </button>
      </div>
    </div>
  )
}

function ProfileInfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof UserIcon
  label: string
  value: string
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {label}
        </p>
        <p className="mt-0.5 truncate text-sm font-bold">{value}</p>
      </div>
    </div>
  )
}

function ProfileSection({
  title,
  icon: Icon,
  iconClassName,
  children,
}: {
  title: string
  icon: typeof UserIcon
  iconClassName: string
  children: React.ReactNode
}) {
  return (
    <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <header className="flex items-center gap-2.5 border-b border-border/60 px-3 py-2.5">
        <div
          className={cn(
            "flex size-7 items-center justify-center rounded-md",
            iconClassName
          )}
        >
          <Icon className="size-3.5" />
        </div>
        <h3 className="text-xs font-black tracking-tight">{title}</h3>
      </header>
      <div className="divide-y divide-border/60">{children}</div>
    </section>
  )
}

function ProfileMenuItem({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof UserIcon
  label: string
  value?: string
}) {
  return (
    <button
      type="button"
      className="flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition hover:bg-muted/50"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Icon className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate text-xs font-semibold text-foreground">
          {label}
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-1.5">
        {value ? (
          <span className="truncate text-[11px] font-bold text-muted-foreground">
            {value}
          </span>
        ) : null}
        <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground/60" />
      </div>
    </button>
  )
}

type Classmate = {
  id: number
  name: string
  nis: string
  attendance_status: string | null
  attendance_time: string | null
}

type CaptainStatus = "hadir" | "sakit" | "izin" | "alfa"
type CaptainFilter = "semua" | "belum" | CaptainStatus

const captainStatusOptions: {
  value: CaptainStatus
  label: string
  short: string
  icon: typeof CheckCircle2Icon
  activeTone: string
  badgeTone: string
  textTone: string
}[] = [
  {
    value: "hadir",
    label: "Hadir",
    short: "H",
    icon: CheckCircle2Icon,
    activeTone:
      "bg-attendance-present text-attendance-present-foreground shadow-attendance-present/30",
    badgeTone: "bg-attendance-present/10 text-attendance-present",
    textTone: "text-attendance-present",
  },
  {
    value: "sakit",
    label: "Sakit",
    short: "S",
    icon: HeartPulseIcon,
    activeTone:
      "bg-attendance-sick text-attendance-sick-foreground shadow-attendance-sick/30",
    badgeTone: "bg-attendance-sick/10 text-attendance-sick",
    textTone: "text-attendance-sick",
  },
  {
    value: "izin",
    label: "Izin",
    short: "I",
    icon: MailIcon,
    activeTone:
      "bg-attendance-permission text-attendance-permission-foreground shadow-attendance-permission/30",
    badgeTone: "bg-attendance-permission/10 text-attendance-permission",
    textTone: "text-attendance-permission",
  },
  {
    value: "alfa",
    label: "Alfa",
    short: "A",
    icon: XCircleIcon,
    activeTone:
      "bg-destructive text-destructive-foreground shadow-destructive/30",
    badgeTone: "bg-destructive/10 text-destructive",
    textTone: "text-destructive",
  },
]

const captainStatusMap = Object.fromEntries(
  captainStatusOptions.map((opt) => [opt.value, opt])
) as Record<CaptainStatus, (typeof captainStatusOptions)[number]>

function CaptainTab({ portal }: { portal: StudentPortal }) {
  const [selectedDate, setSelectedDate] = useState(portal.today)
  const [classmates, setClassmates] = useState<Classmate[]>([])
  const [statusMap, setStatusMap] = useState<Record<number, CaptainStatus>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<CaptainFilter>("semua")

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setStatusMap({})
      try {
        const res = await fetch(
          `/api/student-captain?student_id=${portal.student.id}&date=${selectedDate}`
        )
        if (cancelled || !res.ok) return
        const data = await res.json()
        setClassmates(data.classmates)
      } catch {
        // silent
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [portal.student.id, selectedDate])

  const stats = useMemo(() => {
    const base = { hadir: 0, sakit: 0, izin: 0, alfa: 0, belum: 0 }
    for (const c of classmates) {
      const status = c.attendance_status?.toLowerCase() as
        | CaptainStatus
        | undefined
      if (status && status in base) base[status]++
      else base.belum++
    }
    return base
  }, [classmates])

  const markedCount = Object.keys(statusMap).length

  const filteredClassmates = useMemo(() => {
    return classmates.filter((c) => {
      const status = c.attendance_status?.toLowerCase() as
        | CaptainStatus
        | undefined
      if (filter === "belum" && status) return false
      if (filter !== "semua" && filter !== "belum" && status !== filter)
        return false
      if (search) {
        const q = search.toLowerCase()
        if (
          !c.name.toLowerCase().includes(q) &&
          !c.nis.toLowerCase().includes(q)
        )
          return false
      }
      return true
    })
  }, [classmates, filter, search])

  function setStatus(id: number, status: CaptainStatus) {
    setStatusMap((prev) => {
      if (prev[id] === status) {
        const next = { ...prev }
        delete next[id]
        return next
      }
      return { ...prev, [id]: status }
    })
  }

  function markAllHadir() {
    const map: Record<number, CaptainStatus> = { ...statusMap }
    for (const c of classmates) {
      if (!c.attendance_status) map[c.id] = "hadir"
    }
    setStatusMap(map)
  }

  function clearAll() {
    setStatusMap({})
  }

  async function submit() {
    if (!markedCount) return
    setIsSubmitting(true)

    try {
      const res = await fetch("/api/student-captain-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          captain_id: portal.student.id,
          date: selectedDate,
          entries: Object.entries(statusMap).map(([id, status]) => ({
            student_id: Number(id),
            status,
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      toast.success(`Berhasil menyimpan absensi ${data.count} siswa`)
      setStatusMap({})
      const reload = await fetch(
        `/api/student-captain?student_id=${portal.student.id}&date=${selectedDate}`
      )
      if (reload.ok) {
        const d = await reload.json()
        setClassmates(d.classmates)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setIsSubmitting(false)
    }
  }

  const yesterday = useMemo(() => {
    const d = new Date(portal.today + "T00:00:00")
    d.setDate(d.getDate() - 1)
    return d.toISOString().slice(0, 10)
  }, [portal.today])

  return (
    <div className="flex flex-col gap-4 pb-24">
      {/* Hero header */}
      <div className="relative overflow-hidden rounded-b-[2rem] bg-primary px-5 pt-6 pb-8 text-primary-foreground">
        <div className="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-foreground/5" />
        <div className="pointer-events-none absolute -right-6 -bottom-12 size-32 rounded-full bg-background/10" />

        <div className="relative">
          <div className="flex items-center gap-2 text-[10px] font-semibold tracking-wider uppercase opacity-90">
            <SchoolIcon className="size-3.5" />
            Ketua Kelas · {portal.student.classroom}
          </div>
          <h1 className="mt-1 text-xl font-black tracking-tight">
            Absensi Kelas
          </h1>
          <p className="mt-0.5 text-xs font-semibold opacity-90">
            Bantu teman yang tidak bisa absen sendiri
          </p>

          {/* Date picker */}
          <div className="mt-4 flex items-center gap-2">
            <div className="relative flex-1">
              <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 opacity-70" />
              <input
                type="date"
                value={selectedDate}
                max={portal.today}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-background/20 bg-background/15 pr-3 pl-9 text-xs font-bold text-primary-foreground [color-scheme:dark] backdrop-blur placeholder:text-primary-foreground/60 focus:outline-none"
              />
            </div>
            <Button
              type="button"
              size="sm"
              className={cn(
                "h-10 rounded-xl border border-background/20 bg-background/15 px-3 text-[11px] font-semibold text-primary-foreground backdrop-blur hover:bg-background/25",
                selectedDate === portal.today && "bg-background/30"
              )}
              onClick={() => setSelectedDate(portal.today)}
            >
              Hari ini
            </Button>
            <Button
              type="button"
              size="sm"
              className={cn(
                "h-10 rounded-xl border border-background/20 bg-background/15 px-3 text-[11px] font-semibold text-primary-foreground backdrop-blur hover:bg-background/25",
                selectedDate === yesterday && "bg-background/30"
              )}
              onClick={() => setSelectedDate(yesterday)}
            >
              Kemarin
            </Button>
          </div>
        </div>
      </div>

      <div className="-mt-2 flex flex-col gap-3 px-5">
        {/* Stats overview */}
        <section className="grid grid-cols-5 gap-1.5 rounded-2xl border bg-card p-2 shadow-lg shadow-foreground/5">
          <CaptainStatChip
            label="Belum"
            count={stats.belum}
            active={filter === "belum"}
            onClick={() => setFilter(filter === "belum" ? "semua" : "belum")}
            tone="bg-muted text-foreground"
            textColor="text-muted-foreground"
          />
          {captainStatusOptions.map((opt) => (
            <CaptainStatChip
              key={opt.value}
              label={opt.label}
              count={stats[opt.value]}
              active={filter === opt.value}
              onClick={() =>
                setFilter(filter === opt.value ? "semua" : opt.value)
              }
              tone={opt.badgeTone}
              textColor={opt.textTone}
            />
          ))}
        </section>

        {/* Search */}
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau NIS..."
            className="h-10 w-full rounded-xl border bg-card pr-3 pl-9 text-xs font-medium placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </div>

        {/* Quick action */}
        {stats.belum > 0 ? (
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 flex-1 rounded-xl border-attendance-present/30 bg-attendance-present/5 text-xs font-semibold text-attendance-present hover:bg-attendance-present/10 hover:text-attendance-present"
              onClick={markAllHadir}
            >
              <CheckCircle2Icon className="size-4" />
              Tandai Semua Hadir ({stats.belum})
            </Button>
            {markedCount > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 rounded-xl px-3 text-xs font-semibold"
                onClick={clearAll}
              >
                Reset
              </Button>
            ) : null}
          </div>
        ) : null}

        {/* Classmate list */}
        {isLoading ? (
          <div className="flex flex-col items-center gap-2 py-12">
            <div className="size-8 animate-spin rounded-full border-2 border-muted border-t-primary" />
            <p className="text-xs font-medium text-muted-foreground">
              Memuat data kelas…
            </p>
          </div>
        ) : filteredClassmates.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border bg-card py-10 text-center shadow-sm">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <UserRoundIcon className="size-5" />
            </div>
            <p className="text-sm font-bold">
              {search || filter !== "semua"
                ? "Tidak ada siswa"
                : "Belum ada data kelas"}
            </p>
            <p className="max-w-60 text-xs font-medium text-muted-foreground">
              {search || filter !== "semua"
                ? "Coba ubah kata kunci atau filter."
                : "Data teman sekelas belum tersedia."}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {filteredClassmates.map((c) => (
              <CaptainStudentCard
                key={c.id}
                classmate={c}
                currentStatus={statusMap[c.id]}
                onSetStatus={(status) => setStatus(c.id, status)}
              />
            ))}
          </ul>
        )}
      </div>

      {/* Sticky submit bar */}
      {markedCount > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[430px] px-4 pb-[calc(env(safe-area-inset-bottom)+4.5rem)]">
          <Button
            type="button"
            onClick={submit}
            disabled={isSubmitting}
            className="h-12 w-full rounded-2xl bg-primary text-sm font-black text-primary-foreground shadow-xl shadow-primary/40 hover:bg-primary/90"
          >
            {isSubmitting ? (
              <>
                <div className="size-4 animate-spin rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground" />
                Menyimpan…
              </>
            ) : (
              <>
                <CheckCircle2Icon className="size-4" />
                Simpan {markedCount} Perubahan
              </>
            )}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function CaptainStatChip({
  label,
  count,
  active,
  onClick,
  tone,
  textColor,
}: {
  label: string
  count: number
  active: boolean
  onClick: () => void
  tone: string
  textColor?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-0.5 rounded-xl px-1 py-2 transition",
        active ? tone + " shadow-sm" : "hover:bg-muted/50"
      )}
    >
      <span
        className={cn(
          "text-base leading-none font-black tabular-nums",
          !active && textColor
        )}
      >
        {count}
      </span>
      <span
        className={cn(
          "text-[9px] font-semibold tracking-wide uppercase",
          !active && textColor,
          !active && !textColor && "text-muted-foreground"
        )}
      >
        {label}
      </span>
    </button>
  )
}

function CaptainStudentCard({
  classmate,
  currentStatus,
  onSetStatus,
}: {
  classmate: Classmate
  currentStatus: CaptainStatus | undefined
  onSetStatus: (status: CaptainStatus) => void
}) {
  const existing = classmate.attendance_status?.toLowerCase() as
    | CaptainStatus
    | undefined
  const activeStatus = currentStatus ?? existing
  const activeMeta = activeStatus ? captainStatusMap[activeStatus] : null
  const initial = classmate.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
  const isChanged = currentStatus && currentStatus !== existing
  const isNew = currentStatus && !existing

  return (
    <li
      className={cn(
        "overflow-hidden rounded-2xl border bg-card shadow-sm transition",
        isChanged || isNew ? "border-primary/40 ring-2 ring-primary/10" : ""
      )}
    >
      <div className="flex items-center gap-3 px-3 py-2.5">
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-black",
            activeMeta ? activeMeta.badgeTone : "bg-muted text-muted-foreground"
          )}
        >
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold tracking-tight">
            {classmate.name}
          </p>
          <p className="truncate text-[11px] font-medium text-muted-foreground">
            {classmate.nis}
            {classmate.attendance_time
              ? ` · ${classmate.attendance_time} WIB`
              : null}
          </p>
        </div>
        {activeMeta ? (
          <Badge
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase",
              activeMeta.badgeTone,
              isChanged || isNew ? "ring-2 ring-primary/20" : ""
            )}
          >
            {activeMeta.label}
          </Badge>
        ) : null}
      </div>
      <div className="grid grid-cols-4 gap-1 border-t border-border/60 bg-muted/30 p-1.5">
        {captainStatusOptions.map((opt) => {
          const isActive = activeStatus === opt.value
          const Icon = opt.icon
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSetStatus(opt.value)}
              className={cn(
                "flex h-8 items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition",
                isActive
                  ? opt.activeTone + " shadow-md"
                  : "bg-background text-muted-foreground hover:bg-background/80"
              )}
            >
              <Icon className="size-3.5" />
              {opt.label}
            </button>
          )
        })}
      </div>
    </li>
  )
}

function StudentBottomNav({
  activeTab,
  onTabChange,
  isCaptain,
  isOsis,
  isSekretaris,
}: {
  activeTab: StudentTab
  onTabChange: (tab: StudentTab) => void
  isCaptain: boolean
  isOsis: boolean
  isSekretaris: boolean
}) {
  const visibleTabs = studentTabs.filter((tab) => {
    if ("captainOnly" in tab && tab.captainOnly) return isCaptain
    if ("osisOnly" in tab && tab.osisOnly) return isOsis
    if ("sekretarisOnly" in tab && tab.sekretarisOnly) return isSekretaris
    return true
  })

  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-[430px] justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
      <div className="pointer-events-auto flex w-full items-center gap-1 rounded-full border border-border/60 bg-card/85 p-1.5 shadow-lg shadow-foreground/5 backdrop-blur-xl">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.value

          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => onTabChange(tab.value)}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 rounded-full py-1.5 px-2 text-[10px] font-medium text-muted-foreground transition-all duration-150 active:scale-95",
                isActive &&
                  "bg-primary text-primary-foreground font-semibold shadow-xs shadow-primary/30 scale-[1.02]"
              )}
              aria-pressed={isActive}
            >
              <Icon className="size-4" />
              <span className="leading-none tracking-tight">{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

// === Helpers ===

function getTodayAttendanceTime(
  portal: StudentPortal,
  historyData: StudentHistoryResponse | null
) {
  if (!portal.attendance) return null

  const todayEntry = historyData?.history.find(
    (entry) => entry.date === portal.today
  )
  if (todayEntry?.attendance_time) return todayEntry.attendance_time

  if (portal.attendance.attendance_time)
    return portal.attendance.attendance_time

  const source = portal.attendance.created_at || portal.attendance.updated_at
  if (!source) return null

  try {
    return formatTimeInJakarta(source)
  } catch {
    return null
  }
}

type HistoryTone =
  | "holiday"
  | "present"
  | "late"
  | "sick"
  | "permission"
  | "absent"

function toneToStat(tone: HistoryTone): StatTone {
  if (tone === "present") return "present"
  if (tone === "late") return "absent"
  if (tone === "sick") return "sick"
  if (tone === "permission" || tone === "holiday") return "permission"
  return "absent"
}

function getHistoryMeta(entry: StudentHistoryEntry) {
  const status = entry.status.toLowerCase()
  const lateMinutes = Number(entry.late_minutes || 0)
  const isLate = status === "hadir" && lateMinutes > 0

  if (isLate) {
    return {
      label: `Terlambat ${lateMinutes} m`,
      tone: "late" as const,
      icon: ClockIcon,
      timeLabel: `Datang ${formatAttendanceTime(entry)}`,
    }
  }

  if (status === "hadir") {
    return {
      label: "Hadir",
      tone: "present" as const,
      icon: CheckCircle2Icon,
      timeLabel: `Datang ${formatAttendanceTime(entry)}`,
    }
  }

  if (status === "sakit") {
    return {
      label: "Sakit",
      tone: "sick" as const,
      icon: HeartPulseIcon,
      timeLabel: "Tidak masuk karena sakit",
    }
  }

  if (status === "izin") {
    return {
      label: "Izin",
      tone: "permission" as const,
      icon: MailIcon,
      timeLabel: "Tidak masuk dengan izin",
    }
  }

  if (status === "alfa") {
    return {
      label: "Alfa",
      tone: "absent" as const,
      icon: XCircleIcon,
      timeLabel: "Tidak ada keterangan",
    }
  }

  return {
    label: entry.status,
    tone: "holiday" as const,
    icon: SunIcon,
    timeLabel: entry.status,
  }
}

function formatAttendanceTime(entry: StudentHistoryEntry) {
  if (entry.status.toLowerCase() === "belum") return "-"
  if (entry.attendance_time) return `pukul ${entry.attendance_time} WIB`

  if (entry.date && !isMidnightInJakarta(entry.date)) {
    return `pukul ${formatTimeInJakarta(addHours(entry.date, 7))} WIB`
  }

  const source = entry.created_at || entry.updated_at
  if (!source) return "-"

  return `pukul ${formatTimeInJakarta(source)} WIB`
}

function formatMonthLabel(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${value}-01T00:00:00+07:00`))
}

function getCurrentPosition() {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,   // gunakan GPS chipset, bukan WiFi/cell tower
      timeout: 15000,             // tunggu hingga 15 detik agar GPS sempat fix
      maximumAge: 0,              // jangan pakai cache lokasi — selalu minta fresh
    })
  })
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeZone: "Asia/Jakarta",
  }).format(parseJakartaDate(value))
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(parseJakartaDate(value))
}

function parseJakartaDate(value: string) {
  const dateOnly = String(value || "").slice(0, 10)
  const date = new Date(`${dateOnly}T00:00:00+07:00`)

  if (!Number.isNaN(date.getTime())) return date

  return new Date()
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

function formatTimeInJakarta(date: string | Date) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(date))
}

function isMidnightInJakarta(date: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    hour12: false,
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).formatToParts(new Date(date))

  const hour = parts.find((part) => part.type === "hour")?.value
  const minute = parts.find((part) => part.type === "minute")?.value

  return hour === "00" && minute === "00"
}

function addHours(date: string, hours: number) {
  return new Date(new Date(date).getTime() + hours * 60 * 60 * 1000)
}

function addMonths(month: string, delta: number) {
  const [yearStr, monthStr] = month.split("-")
  const year = Number(yearStr)
  const m = Number(monthStr)
  if (!year || !m) return month

  const date = new Date(year, m - 1 + delta, 1)
  const nextYear = date.getFullYear()
  const nextMonth = String(date.getMonth() + 1).padStart(2, "0")
  return `${nextYear}-${nextMonth}`
}
