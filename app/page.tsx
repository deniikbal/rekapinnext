"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import Image from "next/image"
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
  ScanLineIcon,
  SchoolIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SunIcon,
  UserIcon,
  UserRoundIcon,
  XCircleIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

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
    classroom: string
    homeroom: string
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

type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>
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
      setError(
        checkInError instanceof Error
          ? checkInError.message
          : "Gagal mengambil lokasi atau menyimpan absensi"
      )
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
    <main className="min-h-svh bg-muted/40 font-sans text-foreground">
      <div className="mx-auto flex min-h-svh w-full max-w-[430px] flex-col bg-background sm:my-6 sm:min-h-[calc(100svh-3rem)] sm:rounded-[2.5rem] sm:border sm:shadow-2xl sm:shadow-foreground/10">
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
              onBarcodeDetected={(value) => {
                setNis(value)
                void login(value)
              }}
              onSubmit={handleSubmit}
            />
            <div className="space-y-3 px-6 pb-6">
              {error ? (
                <Alert variant="destructive">
                  <AlertTitle>Terjadi kendala</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              {message ? (
                <Alert>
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
  onBarcodeDetected,
  onSubmit,
}: {
  nis: string
  isLoading: boolean
  onNisChange: (value: string) => void
  onBarcodeDetected: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const [isScannerOpen, setIsScannerOpen] = useState(false)

  function handleBarcodeDetected(value: string) {
    setIsScannerOpen(false)
    onBarcodeDetected(value)
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden rounded-[inherit] px-6 py-8">
      <section className="text-center">
        <Image
          src="/img/login-hero.png"
          alt="Ilustrasi siswa dengan aplikasi absensi"
          width={520}
          height={520}
          priority
          className="mx-auto aspect-[1.12/1] w-full max-w-[320px] object-contain"
        />
        <h1 className="mt-5 text-3xl leading-tight font-black tracking-tight text-attendance-permission">
          Selamat Datang!
        </h1>
        <p className="mt-2 text-base font-semibold text-muted-foreground">
          Aplikasi Absensi Siswa
        </p>
      </section>

      <form onSubmit={onSubmit} className="mt-9 space-y-6">
        <div className="space-y-3">
          <label
            htmlFor="student-nis"
            className="text-sm font-bold text-muted-foreground"
          >
            NISN
          </label>
          <div className="relative">
            <UserRoundIcon className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="student-nis"
              aria-label="Masukkan NISN Anda"
              inputMode="numeric"
              placeholder="Masukkan NISN"
              value={nis}
              onChange={(event) => onNisChange(event.target.value)}
              autoComplete="username"
              className="h-14 rounded-2xl border-border bg-card pr-14 pl-14 text-base font-medium shadow-sm placeholder:text-muted-foreground/80 focus-visible:ring-attendance-permission/20"
              required
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-1/2 right-2 size-10 -translate-y-1/2 rounded-xl text-attendance-permission hover:text-attendance-permission"
              onClick={() => setIsScannerOpen(true)}
              aria-label="Scan barcode kartu pelajar"
            >
              <ScanLineIcon className="size-5" />
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <p className="text-sm font-medium text-muted-foreground">
            Gunakan NISN dari kartu pelajar.
          </p>
          <Button
            type="button"
            variant="link"
            className="h-auto px-0 text-sm font-bold text-attendance-permission"
            onClick={() => setIsScannerOpen(true)}
          >
            Scan kartu
          </Button>
        </div>

        <Button
          type="submit"
          className="h-14 w-full rounded-2xl bg-attendance-permission text-base font-bold text-attendance-permission-foreground shadow-lg shadow-attendance-permission/25 hover:bg-attendance-permission/90"
          disabled={isLoading}
        >
          {isLoading ? "Memeriksa NISN..." : "Masuk"}
        </Button>
      </form>

      <div className="mt-auto pt-8 text-center">
        <p className="text-sm font-medium text-muted-foreground">
          Belum punya akun?{" "}
          <a
            href="#"
            className="font-bold text-attendance-permission hover:underline"
          >
            Hubungi sekolah
          </a>
        </p>
        <Button
          variant="ghost"
          className="mt-3 h-auto rounded-full px-4 py-2 text-[11px] font-black tracking-[0.14em] text-muted-foreground uppercase"
          asChild
        >
          <a href="/login">Login Guru / Wali Kelas</a>
        </Button>
      </div>

      <BarcodeScannerDialog
        open={isScannerOpen}
        onOpenChange={setIsScannerOpen}
        onDetected={handleBarcodeDetected}
      />
    </div>
  )
}

function BarcodeScannerDialog({
  open,
  onOpenChange,
  onDetected,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDetected: (value: string) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const animationRef = useRef<number | null>(null)
  const [scannerError, setScannerError] = useState("")

  useEffect(() => {
    if (!open) return

    let isActive = true

    async function startScanner() {
      setScannerError("")

      const BarcodeDetector = (
        window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }
      ).BarcodeDetector

      if (!BarcodeDetector) {
        setScannerError(
          "Browser belum mendukung scan barcode otomatis. Gunakan Chrome di Android atau masukkan NIS manual."
        )
        return
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        })

        if (!isActive) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        streamRef.current = stream

        const video = videoRef.current
        if (!video) return

        video.srcObject = stream
        await video.play()

        const detector = new BarcodeDetector({
          formats: ["code_128", "code_39", "ean_13", "qr_code"],
        })

        const scan = async () => {
          if (!isActive || !videoRef.current) return

          try {
            const barcodes = await detector.detect(videoRef.current)
            const value = barcodes[0]?.rawValue?.trim()

            if (value) {
              onDetected(value)
              return
            }
          } catch {
            // Keep scanning; some frames can fail while camera is adjusting.
          }

          animationRef.current = window.requestAnimationFrame(scan)
        }

        animationRef.current = window.requestAnimationFrame(scan)
      } catch {
        setScannerError(
          "Kamera tidak bisa dibuka. Pastikan izin kamera diaktifkan lalu coba lagi."
        )
      }
    }

    void startScanner()

    return () => {
      isActive = false
      if (animationRef.current)
        window.cancelAnimationFrame(animationRef.current)
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [onDetected, open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[360px] rounded-[2rem] p-5">
        <DialogHeader>
          <DialogTitle>Scan Barcode Kartu Pelajar</DialogTitle>
          <DialogDescription>
            Arahkan kamera ke barcode kartu pelajar. Jika terbaca, NIS akan
            otomatis dipakai untuk login.
          </DialogDescription>
        </DialogHeader>

        <div className="relative overflow-hidden rounded-3xl border bg-muted">
          <video
            ref={videoRef}
            className="aspect-[3/4] w-full object-cover"
            muted
            playsInline
          />
          <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-attendance-permission" />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 bg-attendance-permission shadow-[0_0_18px_var(--attendance-permission)]" />
        </div>

        {scannerError ? (
          <Alert variant="destructive">
            <AlertTitle>Scanner tidak tersedia</AlertTitle>
            <AlertDescription>{scannerError}</AlertDescription>
          </Alert>
        ) : (
          <p className="text-center text-xs font-medium text-muted-foreground">
            Pastikan barcode berada di dalam kotak scan.
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}

type StudentTab = "home" | "history" | "notifikasi" | "profile"

const studentTabs = [
  { value: "home", label: "Beranda", icon: HomeIcon },
  { value: "history", label: "Riwayat", icon: HistoryIcon },
  { value: "notifikasi", label: "Notifikasi", icon: BellIcon },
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
    <div className="relative flex flex-1 flex-col pb-28">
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

      {activeTab === "notifikasi" ? <NotificationsTab /> : null}

      {activeTab === "profile" ? (
        <StudentProfileTab
          portal={portal}
          initials={initials}
          onLogout={onLogout}
          onBack={() => setActiveTab("home")}
        />
      ) : null}

      <StudentBottomNav activeTab={activeTab} onTabChange={setActiveTab} />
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
  const isHoliday = Boolean(portal.holiday?.isHoliday)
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

  if (hasCheckedIn || isHoliday) {
    return (
      <div className="flex flex-col gap-5 pb-6">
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
          <MonthStatsGrid summary={portal.summary} />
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

      <div className="px-5">
        <SyaratCard />
      </div>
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
    <header className="flex items-center gap-3 px-5 pt-7">
      <button
        type="button"
        onClick={onOpenProfile}
        aria-label="Buka profil"
        className="shrink-0 rounded-full ring-2 ring-transparent transition hover:ring-attendance-permission/30"
      >
        <Avatar className="size-12 border border-border/60 shadow-sm">
          {portal.student.photo ? (
            <AvatarImage src={portal.student.photo} alt={portal.student.name} />
          ) : null}
          <AvatarFallback className="bg-attendance-permission/10 font-black text-attendance-permission">
            {initials}
          </AvatarFallback>
        </Avatar>
      </button>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-muted-foreground">
          Selamat datang
        </p>
        <h1 className="truncate text-base font-black tracking-tight">
          {portal.student.name}
        </h1>
      </div>

      <Button
        variant="outline"
        size="icon"
        className="size-11 rounded-full border-border/60 bg-card shadow-sm"
        aria-label="Notifikasi"
      >
        <BellIcon className="size-5" />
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
        tone: "bg-primary/25 text-primary-foreground dark:text-primary",
      }
    : hasCheckedIn
      ? {
          label: lateMinutes > 0 ? "Hadir · Terlambat" : "Sudah Absen",
          icon: CheckCircle2Icon,
          tone: "bg-attendance-present text-attendance-present-foreground",
        }
      : {
          label: "Belum Absen",
          icon: ClockIcon,
          tone: "bg-background/25 text-attendance-permission-foreground",
        }

  const PillIcon = pill.icon

  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-attendance-permission p-6 text-attendance-permission-foreground shadow-xl shadow-attendance-permission/30">
      <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-foreground/5" />
      <div className="pointer-events-none absolute -right-6 -bottom-10 size-36 rounded-full bg-background/10" />
      <div className="pointer-events-none absolute -bottom-2 left-10 size-14 rounded-full bg-background/10" />

      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide uppercase opacity-80">
              Hari ini
            </p>
            <p className="mt-1 text-sm font-semibold opacity-95">
              {formatShortDate(portal.today)}
            </p>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-black tracking-wide backdrop-blur",
              pill.tone
            )}
          >
            <PillIcon className="size-3.5" />
            {pill.label}
          </span>
        </div>

        <div className="mt-7 flex items-end gap-2">
          <p className="text-5xl leading-none font-black tracking-tight tabular-nums">
            {hour}
            <span className="mx-1 opacity-70">:</span>
            {minute}
          </p>
          <p className="pb-1.5 text-sm font-bold tabular-nums opacity-80">
            :{second} WIB
          </p>
        </div>

        {hasCheckedIn && attendanceTime ? (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-background/15 px-3 py-1.5 text-xs font-semibold backdrop-blur">
            <CheckCircle2Icon className="size-3.5" />
            Absen datang pukul {attendanceTime} WIB
            {lateMinutes > 0 ? ` · telat ${lateMinutes}m` : null}
          </div>
        ) : isHoliday && portal.holiday?.name ? (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-background/15 px-3 py-1.5 text-xs font-semibold backdrop-blur">
            <SparklesIcon className="size-3.5" />
            {portal.holiday.name}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function MonthStatsGrid({ summary }: { summary: StudentPortal["summary"] }) {
  const monthLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(new Date())

  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Rangkuman absensi
          </p>
          <h2 className="text-lg font-black tracking-tight">{monthLabel}</h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
          <CalendarCheckIcon className="size-3.5" />
          Bulan ini
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {summaryItems.map((item) => {
          const tone = statTones[summaryTone[item.key]]
          const Icon = tone.icon

          return (
            <div
              key={item.key}
              className="rounded-2xl border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div
                className={cn(
                  "flex size-10 items-center justify-center rounded-xl",
                  tone.iconBg
                )}
              >
                <Icon className="size-5" />
              </div>
              <p
                className={cn(
                  "mt-3 text-3xl font-black tabular-nums",
                  tone.value
                )}
              >
                {summary[item.key]}
              </p>
              <p className="mt-0.5 text-xs font-bold tracking-wide text-muted-foreground uppercase">
                {item.label}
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
    <section className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-attendance-permission/10 text-attendance-permission">
          <Building2Icon className="size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Sekolah
          </p>
          <h3 className="truncate text-sm font-black tracking-tight">
            {SCHOOL_INFO.name}
          </h3>
          <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
            {SCHOOL_INFO.address}
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border/60 pt-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
            Kelas
          </p>
          <p className="mt-0.5 truncate text-sm font-bold">
            {portal.student.classroom}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
            Wali kelas
          </p>
          <p className="mt-0.5 truncate text-sm font-bold">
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
    <section className="rounded-2xl border bg-card shadow-sm">
      <header className="flex items-center justify-between gap-3 px-4 py-3">
        <div>
          <h3 className="text-sm font-black tracking-tight">
            Riwayat terakhir
          </h3>
          <p className="text-xs font-medium text-muted-foreground">
            5 absensi terakhir
          </p>
        </div>
        <button
          type="button"
          onClick={onSeeAll}
          className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-[11px] font-black tracking-wide text-foreground uppercase transition hover:bg-muted/80"
        >
          Semua
          <ArrowUpRightIcon className="size-3.5" />
        </button>
      </header>

      {entries.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <HistoryIcon className="size-5" />
          </div>
          <p className="text-sm font-bold">Belum ada riwayat</p>
          <p className="max-w-56 text-xs font-medium text-muted-foreground">
            Absensi pertamamu akan muncul di sini setelah melakukan absen
            datang.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border/70 border-t border-border/70">
          {entries.map((entry) => {
            const meta = getHistoryMeta(entry)
            const tone = statTones[toneToStat(meta.tone)]
            const Icon = meta.icon

            return (
              <li key={entry.id} className="flex items-center gap-3 px-4 py-3">
                <div
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    tone.iconBg
                  )}
                >
                  <Icon className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">
                    {formatDate(entry.date)}
                  </p>
                  <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
                    {meta.timeLabel}
                  </p>
                </div>
                <Badge
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[10px] font-black tracking-wide uppercase hover:opacity-90",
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
    <header className="flex items-center justify-center px-5 pt-7">
      <h1 className="text-lg font-black tracking-tight">Absen Datang</h1>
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
    <div className="rounded-3xl border bg-card p-6 shadow-sm">
      <div className="text-center">
        <p className="text-sm font-semibold text-muted-foreground">
          Waktu Sekarang
        </p>
        <p className="mt-2 text-5xl font-black tracking-tight text-attendance-permission tabular-nums">
          {hour}:{minute}:{second}
        </p>
        <p className="mt-1 text-sm font-medium text-muted-foreground">
          {formatShortDate(portal.today)}
        </p>
      </div>

      <div className="mt-5 flex justify-center">
        <SchoolIllustration />
      </div>

      <div className="mt-4 flex justify-center">
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black",
            statusPill.tone
          )}
        >
          <StatusIcon className="size-4" />
          {statusPill.label}
        </span>
      </div>

      <div className="my-5 border-t border-border/60" />

      <ul className="space-y-4">
        <InfoRow
          icon={Building2Icon}
          label="Sekolah"
          value={SCHOOL_INFO.name}
        />
        <InfoRow icon={MapIcon} label="Alamat" value={SCHOOL_INFO.address} />
        <InfoRow
          icon={LocateFixedIcon}
          label="Metode"
          value={gpsActive ? "GPS (Lokasi)" : "Tanpa verifikasi GPS"}
        />
        <InfoRow
          icon={RadioIcon}
          label="Radius"
          value={radius ? `${radius} meter` : "Tidak dibatasi"}
        />
      </ul>

      <Button
        type="button"
        onClick={onCheckIn}
        disabled={buttonState.disabled}
        className={cn(
          "mt-6 h-14 w-full gap-2 rounded-2xl text-base font-black shadow-lg transition",
          buttonState.disabled
            ? "bg-muted text-muted-foreground shadow-none hover:bg-muted"
            : "bg-attendance-permission text-attendance-permission-foreground shadow-attendance-permission/25 hover:bg-attendance-permission/90"
        )}
      >
        <ButtonIcon className="size-5" />
        {buttonState.label}
      </Button>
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
    <li className="flex items-center gap-4">
      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-attendance-permission/10 text-attendance-permission">
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="mt-0.5 truncate text-sm font-bold">{value}</p>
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
      <g fill="var(--attendance-permission)" opacity="0.22">
        <ellipse cx="50" cy="32" rx="18" ry="6" />
        <ellipse cx="62" cy="28" rx="12" ry="5" />
        <ellipse cx="262" cy="40" rx="16" ry="6" />
        <ellipse cx="275" cy="37" rx="10" ry="4" />
      </g>

      {/* Left trees */}
      <g>
        <circle
          cx="38"
          cy="112"
          r="18"
          fill="var(--attendance-permission)"
          opacity="0.3"
        />
        <rect
          x="35"
          y="126"
          width="6"
          height="14"
          fill="var(--attendance-permission)"
          opacity="0.5"
        />
        <circle
          cx="72"
          cy="122"
          r="12"
          fill="var(--attendance-permission)"
          opacity="0.22"
        />
        <rect
          x="70"
          y="132"
          width="4"
          height="10"
          fill="var(--attendance-permission)"
          opacity="0.45"
        />
      </g>
      {/* Right trees */}
      <g>
        <circle
          cx="282"
          cy="112"
          r="18"
          fill="var(--attendance-permission)"
          opacity="0.3"
        />
        <rect
          x="279"
          y="126"
          width="6"
          height="14"
          fill="var(--attendance-permission)"
          opacity="0.5"
        />
        <circle
          cx="248"
          cy="122"
          r="12"
          fill="var(--attendance-permission)"
          opacity="0.22"
        />
        <rect
          x="246"
          y="132"
          width="4"
          height="10"
          fill="var(--attendance-permission)"
          opacity="0.45"
        />
      </g>

      {/* Flag */}
      <line
        x1="196"
        y1="72"
        x2="196"
        y2="96"
        stroke="var(--attendance-permission)"
        strokeWidth="1.5"
        opacity="0.55"
      />
      <path
        d="M196 74 L206 79 L196 84 Z"
        fill="var(--attendance-permission)"
        opacity="0.6"
      />

      {/* Roof */}
      <path
        d="M112 106 L160 76 L208 106 Z"
        fill="var(--attendance-permission)"
        opacity="0.55"
      />
      {/* Body */}
      <rect
        x="120"
        y="106"
        width="80"
        height="42"
        rx="2"
        fill="var(--attendance-permission)"
        opacity="0.3"
      />
      {/* Door */}
      <rect
        x="150"
        y="124"
        width="20"
        height="24"
        rx="1"
        fill="var(--attendance-permission)"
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
        stroke="var(--attendance-permission)"
        strokeWidth="1"
      />
      <line
        x1="160"
        y1="96"
        x2="160"
        y2="92"
        stroke="var(--attendance-permission)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <line
        x1="160"
        y1="96"
        x2="163"
        y2="96"
        stroke="var(--attendance-permission)"
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Location pin */}
      <g transform="translate(160, 54)">
        <path
          d="M0 24 C-6 16 -16 10 -16 -2 C-16 -13 -7 -22 0 -22 C7 -22 16 -13 16 -2 C16 10 6 16 0 24 Z"
          fill="var(--attendance-permission)"
        />
        <circle cy="-4" r="6" fill="var(--background)" />
      </g>
    </svg>
  )
}

function SyaratCard() {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-attendance-present/10 p-4">
      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-card shadow-sm">
        <ShieldCheckIcon className="size-6 text-attendance-present" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-black tracking-tight">Syarat Absen Datang</p>
        <p className="mt-1 text-xs leading-5 font-medium text-muted-foreground">
          Kamu harus berada dalam radius area sekolah untuk dapat melakukan
          absensi.
        </p>
      </div>
    </div>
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
    badge: "bg-primary/15 text-primary-foreground dark:text-primary",
    value: "text-primary-foreground dark:text-primary",
    iconBg: "bg-primary/15 text-primary-foreground dark:text-primary",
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

  return (
    <div className="space-y-5 px-5 pt-7 pb-6">
      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11 rounded-full border-border/60 bg-card shadow-sm"
          onClick={onBack}
          aria-label="Kembali ke beranda"
        >
          <ArrowLeftIcon className="size-5" />
        </Button>
        <h1 className="text-base font-black tracking-tight">Riwayat Absensi</h1>
        {!isCurrentMonth ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 rounded-full px-3 text-xs font-black text-attendance-permission hover:bg-attendance-permission/10 hover:text-attendance-permission"
            onClick={() => setSelectedMonth(currentMonth)}
          >
            <CalendarDaysIcon className="size-4" />
            Bulan ini
          </Button>
        ) : (
          <span className="size-11" aria-hidden="true" />
        )}
      </div>

      <MonthPicker
        selectedMonth={selectedMonth}
        onPrev={() => setSelectedMonth(addMonths(selectedMonth, -1))}
        onNext={() => setSelectedMonth(addMonths(selectedMonth, 1))}
        canGoNext={canGoNext}
      />

      <section className="rounded-2xl border bg-card p-4 shadow-sm">
        <div className="grid grid-cols-4 gap-2">
          {summaryItems.map((item) => {
            const tone = statTones[summaryTone[item.key]]
            return (
              <div key={item.key} className="text-center">
                <p
                  className={cn("text-2xl font-black tabular-nums", tone.value)}
                >
                  {summary[item.key]}
                </p>
                <p className="mt-1 text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                  {item.label}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {error ? (
        <Alert variant="destructive" className="rounded-2xl">
          <AlertTitle>Gagal memuat riwayat</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        {isLoading ? (
          <div className="py-12 text-center text-sm font-medium text-muted-foreground">
            Memuat data…
          </div>
        ) : history.length > 0 ? (
          <ul className="divide-y divide-border/70">
            {history.map((entry) => (
              <HistoryRow key={entry.id} entry={entry} />
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <HistoryIcon className="size-5" />
            </div>
            <p className="text-sm font-bold">Belum ada data</p>
            <p className="max-w-60 text-xs font-medium text-muted-foreground">
              Tidak ada absensi yang tercatat pada{" "}
              {formatMonthLabel(selectedMonth)}.
            </p>
          </div>
        )}
      </section>

      <section className="rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-attendance-permission/10 text-attendance-permission">
            <InfoIcon className="size-5" />
          </div>
          <div>
            <h2 className="text-sm font-black tracking-tight">
              Keterangan status
            </h2>
            <p className="text-xs font-medium text-muted-foreground">
              Warna dan ikon setiap status absensi
            </p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-bold">
          <StatusLegend icon={CheckCircle2Icon} label="Hadir" tone="present" />
          <StatusLegend icon={HeartPulseIcon} label="Sakit" tone="sick" />
          <StatusLegend icon={MailIcon} label="Izin" tone="permission" />
          <StatusLegend icon={XCircleIcon} label="Alfa" tone="absent" />
        </div>
      </section>
    </div>
  )
}

function MonthPicker({
  selectedMonth,
  onPrev,
  onNext,
  canGoNext,
}: {
  selectedMonth: string
  onPrev: () => void
  onNext: () => void
  canGoNext: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border bg-card p-2 shadow-sm">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onPrev}
        className="size-10 rounded-xl text-muted-foreground hover:bg-muted"
        aria-label="Bulan sebelumnya"
      >
        <ChevronLeftIcon className="size-5" />
      </Button>
      <div className="flex items-center gap-2 text-center">
        <CalendarDaysIcon className="size-4 text-attendance-permission" />
        <span className="text-sm font-black tracking-tight">
          {formatMonthLabel(selectedMonth)}
        </span>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onNext}
        disabled={!canGoNext}
        className="size-10 rounded-xl text-muted-foreground hover:bg-muted disabled:opacity-40"
        aria-label="Bulan berikutnya"
      >
        <ChevronRightIcon className="size-5" />
      </Button>
    </div>
  )
}

function HistoryRow({ entry }: { entry: StudentHistoryEntry }) {
  const meta = getHistoryMeta(entry)
  const tone = statTones[toneToStat(meta.tone)]
  const Icon = meta.icon

  return (
    <li className="flex items-center gap-3 px-4 py-4">
      <div
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-2xl",
          tone.iconBg
        )}
      >
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-black tracking-tight">
          {formatDate(entry.date)}
        </p>
        <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
          {meta.timeLabel}
        </p>
      </div>
      <Badge
        className={cn(
          "rounded-full px-3 py-1 text-[10px] font-black tracking-wide uppercase hover:opacity-90",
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

function NotificationsTab() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 py-20 text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <BellIcon className="size-7" />
      </div>
      <h2 className="text-lg font-black tracking-tight">
        Tidak ada notifikasi
      </h2>
      <p className="max-w-60 text-sm font-medium text-muted-foreground">
        Pemberitahuan penting dari sekolah akan tampil di sini.
      </p>
    </div>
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
  return (
    <div className="flex flex-1 flex-col gap-5 pb-6">
      <div className="relative overflow-hidden rounded-b-[2.5rem] bg-attendance-permission px-5 pt-7 pb-20 text-attendance-permission-foreground sm:rounded-t-[2.5rem]">
        {/* Decorative rings */}
        <div className="pointer-events-none absolute -top-10 -left-10 size-36 rounded-full bg-foreground/5" />
        <div className="pointer-events-none absolute -right-8 -bottom-16 size-40 rounded-full bg-background/10" />

        <div className="relative flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-10 rounded-full border-background/30 bg-background/10 text-attendance-permission-foreground hover:bg-background/20 hover:text-attendance-permission-foreground"
            onClick={onBack}
            aria-label="Kembali"
          >
            <ArrowLeftIcon className="size-5" />
          </Button>
          <p className="text-sm font-black tracking-tight">Profil Saya</p>
          <span className="size-10" aria-hidden="true" />
        </div>

        <div className="relative mt-6 flex flex-col items-center">
          <div className="relative">
            <div className="flex size-28 items-center justify-center overflow-hidden rounded-full border-[5px] border-background/30 bg-background shadow-2xl shadow-foreground/20">
              {portal.student.photo ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={portal.student.photo}
                  alt={portal.student.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-3xl font-black text-attendance-permission">
                  {initials}
                </span>
              )}
            </div>
            <button
              type="button"
              className="absolute right-0 bottom-1 flex size-9 items-center justify-center rounded-full border-[3px] border-background bg-card text-foreground shadow-md transition hover:scale-105"
              aria-label="Ubah foto"
            >
              <PencilIcon className="size-4" />
            </button>
          </div>

          <h2 className="mt-4 text-xl font-black tracking-tight">
            {portal.student.name}
          </h2>
          <p className="mt-1 text-xs font-semibold tracking-wide opacity-90">
            NISN {portal.student.nis}
          </p>
          <p className="mt-0.5 text-xs font-semibold opacity-90">
            {portal.student.classroom} · SMAN 1 BANTARUJEG
          </p>
        </div>
      </div>

      <div className="-mt-14 space-y-4 px-5">
        <ProfileSection
          title="Data Diri"
          icon={UserIcon}
          iconClassName="bg-attendance-permission/15 text-attendance-permission"
        >
          <ProfileMenuItem
            icon={UserIcon}
            label="Nama Lengkap"
            value={portal.student.name}
          />
          <ProfileMenuItem
            icon={BadgeCheckIcon}
            label="NISN"
            value={portal.student.nis}
          />
          <ProfileMenuItem
            icon={BookOpenIcon}
            label="Kelas"
            value={portal.student.classroom}
          />
          <ProfileMenuItem
            icon={SchoolIcon}
            label="Wali kelas"
            value={portal.student.homeroom}
          />
        </ProfileSection>

        <ProfileSection
          title="Pengaturan Akun"
          icon={LockIcon}
          iconClassName="bg-primary/15 text-primary-foreground dark:text-primary"
        >
          <ProfileMenuItem icon={LockIcon} label="Ubah Password" />
          <ProfileMenuItem icon={BellIcon} label="Notifikasi" />
          <ProfileMenuItem icon={LanguagesIcon} label="Bahasa" />
        </ProfileSection>

        <ProfileSection
          title="Lainnya"
          icon={InfoIcon}
          iconClassName="bg-muted text-muted-foreground"
        >
          <ProfileMenuItem icon={HelpCircleIcon} label="Bantuan" />
          <ProfileMenuItem icon={InfoIcon} label="Tentang Aplikasi" />
          <ProfileMenuItem icon={ShieldCheckIcon} label="Kebijakan Privasi" />
          <ProfileMenuItem icon={FileTextIcon} label="Syarat & Ketentuan" />
        </ProfileSection>

        <button
          type="button"
          onClick={onLogout}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 font-black text-destructive shadow-sm transition hover:bg-destructive/10"
        >
          <LogOutIcon className="size-5" />
          Keluar Akun
        </button>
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
    <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <header className="flex items-center gap-3 border-b border-border/60 px-4 py-3">
        <div
          className={cn(
            "flex size-8 items-center justify-center rounded-lg",
            iconClassName
          )}
        >
          <Icon className="size-4" />
        </div>
        <h3 className="text-sm font-black tracking-tight">{title}</h3>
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
      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-muted/50"
    >
      <div className="flex min-w-0 items-center gap-3">
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate text-sm font-semibold text-foreground">
          {label}
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        {value ? (
          <span className="truncate text-xs font-bold text-muted-foreground">
            {value}
          </span>
        ) : null}
        <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground/60" />
      </div>
    </button>
  )
}

function StudentBottomNav({
  activeTab,
  onTabChange,
}: {
  activeTab: StudentTab
  onTabChange: (tab: StudentTab) => void
}) {
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-[430px] justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
      <div className="pointer-events-auto flex w-full items-center gap-1 rounded-full border bg-card/90 p-1.5 shadow-xl shadow-foreground/10 backdrop-blur">
        {studentTabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.value

          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => onTabChange(tab.value)}
              className={cn(
                "flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-2 text-[10px] font-black tracking-wide text-muted-foreground transition-all",
                isActive &&
                  "bg-attendance-permission text-attendance-permission-foreground shadow-md shadow-attendance-permission/30"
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

  if (portal.attendance.attendance_time) return portal.attendance.attendance_time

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
  if (tone === "late") return "sick"
  if (tone === "sick") return "sick"
  if (tone === "permission" || tone === "holiday") return "permission"
  return "absent"
}

function getHistoryMeta(entry: StudentHistoryEntry) {
  const status = entry.status.toLowerCase()
  const isLate = status === "hadir" && Number(entry.late_minutes || 0) > 0

  if (isLate) {
    return {
      label: "Terlambat",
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
  }).format(new Date(`${value}-01T00:00:00+07:00`))
}

function getCurrentPosition() {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 5000,
      maximumAge: 60000,
    })
  })
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
  }).format(parseJakartaDate(value))
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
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
