"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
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
  Loader2Icon,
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
  SmartphoneIcon,
  SparklesIcon,
  SunIcon,
  TriangleAlertIcon,
  UserIcon,
  UserRoundIcon,
  XCircleIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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

const ActivityTab = dynamic(
  () => import("@/components/activity-tab").then((mod) => mod.ActivityTab),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[320px] items-center justify-center text-sm text-muted-foreground">
        Memuat kegiatan...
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
    phone: string | null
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
  const [locationState, setLocationState] = useState<LocationState>("idle")
  const [locationDistance, setLocationDistance] = useState<number | null>(null)
  const [verifiedPosition, setVerifiedPosition] = useState<{
    latitude: number
    longitude: number
  } | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)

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

  async function handleCheckLocation() {
    if (!portal) return

    if (!navigator.geolocation) {
      setLocationState("error")
      setError("Browser tidak mendukung GPS/geolocation")
      return
    }

    setLocationState("checking")
    setLocationDistance(null)
    setError("")
    setMessage("")

    try {
      const position = await getCurrentPosition()
      const settings = portal.settings
      const latitude = position.coords.latitude
      const longitude = position.coords.longitude

      setVerifiedPosition({ latitude, longitude })

      // Tanpa titik acuan sekolah → anggap diizinkan
      if (!settings?.latitude || !settings.longitude) {
        setLocationState("inside")
        setLocationDistance(null)
        return
      }

      const distance = calcDistanceMeters(
        latitude,
        longitude,
        Number(settings.latitude),
        Number(settings.longitude)
      )
      setLocationDistance(Math.round(distance))

      const withinRadius =
        !settings.is_gps_active ||
        settings.radius === null ||
        distance <= Number(settings.radius)

      setLocationState(withinRadius ? "inside" : "outside")
    } catch (checkLocationError) {
      setVerifiedPosition(null)
      setLocationState("error")
      setError(getGeoErrorMessage(checkLocationError))
    }
  }

  async function handleCheckIn() {
    if (!portal) return

    // Wajib cek lokasi dulu
    if (locationState !== "inside" || !verifiedPosition) {
      setError(
        "Cek lokasi dulu. Jika Anda berada dalam area sekolah, tombol Absen akan aktif."
      )
      return
    }

    if (!navigator.geolocation) {
      setError("Browser tidak mendukung GPS/geolocation")
      return
    }

    // Buka modal kamera selfie — submit lanjut di handlePhotoConfirm
    setCameraOpen(true)
  }

  async function handlePhotoConfirm(photoBlob: Blob | null) {
    setCameraOpen(false)
    if (!portal || !verifiedPosition) return

    setIsCheckingIn(true)
    setError("")
    setMessage("")

    try {
      const form = new FormData()
      form.append("student_id", String(portal.student.id))
      form.append("latitude", String(verifiedPosition.latitude))
      form.append("longitude", String(verifiedPosition.longitude))
      if (photoBlob) form.append("photo", photoBlob, "selfie.jpg")

      const response = await fetch("/api/student-attendance", {
        method: "POST",
        body: form,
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
    setLocationState("idle")
    setLocationDistance(null)
    setVerifiedPosition(null)
    window.localStorage.removeItem(storageKey)
  }

  function handlePhoneChange(phone: string | null) {
    setPortal((prev) =>
      prev ? { ...prev, student: { ...prev.student, phone } } : prev
    )
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/30 font-sans text-foreground sm:px-4 sm:py-8">
      <div className="relative mx-auto flex min-h-svh w-full max-w-[430px] flex-col overflow-hidden bg-background sm:max-h-[920px] sm:min-h-[850px] sm:rounded-[2.5rem] sm:border sm:border-border/60 sm:shadow-2xl sm:shadow-foreground/10">
        {portal ? (
          <AttendanceView
            portal={portal}
            initials={initials}
            isCheckingIn={isCheckingIn}
            onCheckIn={handleCheckIn}
            onCheckLocation={handleCheckLocation}
            locationState={locationState}
            locationDistance={locationDistance}
            onLogout={handleLogout}
            onPhoneChange={handlePhoneChange}
            banner={{
              error,
              message,
              onDismiss: () => (setError(""), setMessage("")),
            }}
          />
        ) : (
          <LoginView
            nis={nis}
            isLoading={isLoading}
            error={error}
            message={message}
            onNisChange={setNis}
            onSubmit={handleSubmit}
          />
        )}
      </div>

      {portal ? (
        <SelfieCameraModal
          open={cameraOpen}
          onConfirm={handlePhotoConfirm}
          onCancel={() => setCameraOpen(false)}
        />
      ) : null}
    </main>
  )
}

function LoginView({
  nis,
  isLoading,
  error,
  message,
  onNisChange,
  onSubmit,
}: {
  nis: string
  isLoading: boolean
  error: string
  message: string
  onNisChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Top Header: School logo + status clock */}
      <div className="flex items-center justify-between px-6 pt-6 pb-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Image
            src="/logo.png"
            alt="Logo sekolah"
            width={24}
            height={24}
            className="size-6 shrink-0 object-contain"
          />
          <span className="truncate text-[11px] font-semibold tracking-tight text-muted-foreground">
            {SCHOOL_INFO.name} · Portal Siswa
          </span>
        </div>
        <LoginClock />
      </div>

      {/* Editorial Hero */}
      <section className="relative flex flex-col px-6 pt-4 pb-8">
        <div className="relative -mx-6 min-h-[240px] flex-1">
          <Image
            src="/img/login-hero.webp"
            alt="Ilustrasi siswa melakukan absensi"
            fill
            sizes="(max-width: 430px) 100vw, 430px"
            className="object-contain object-bottom"
            priority
          />
          {/* Fade agar menyatu dengan bagian bawah */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-card to-transparent" />
        </div>

        <div>
          <p className="text-[11px] font-medium tracking-[0.2em] text-primary uppercase">
            Absensi · Informasi · Profil
          </p>
          <h1 className="mt-3 text-[2.25rem] leading-[1.1] font-bold tracking-tight text-balance text-foreground">
            {SCHOOL_INFO.name}
          </h1>
          <p className="mt-3 max-w-[85%] text-sm leading-relaxed text-muted-foreground">
            Portal digital untuk absensi GPS dan informasi siswa — cepat,
            akurat, satu NISN.
          </p>
          <span className="mt-5 inline-block text-xs font-medium text-muted-foreground">
            {new Intl.DateTimeFormat("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "Asia/Jakarta",
            }).format(new Date())}
          </span>
        </div>
      </section>

      {/* Bottom Form */}
      <section className="border-t bg-card px-6 pt-6 pb-7">
        <form onSubmit={onSubmit} className="space-y-5">
          <label
            htmlFor="student-nis"
            className="block text-xs font-semibold tracking-wide text-foreground"
          >
            NISN Siswa
          </label>
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3"
            >
              <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-destructive">
                  Terjadi kendala
                </p>
                <p className="text-xs leading-relaxed text-destructive/80">
                  {error}
                </p>
              </div>
            </div>
          ) : null}

          {message ? (
            <div
              role="status"
              className="flex items-start gap-3 rounded-lg border border-attendance-present/30 bg-attendance-present/5 px-4 py-3"
            >
              <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-attendance-present" />
              <p className="text-xs leading-relaxed font-medium text-attendance-present">
                {message}
              </p>
            </div>
          ) : null}

          <div className="relative">
            <UserRoundIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="student-nis"
              aria-label="Masukkan NISN Anda"
              inputMode="numeric"
              placeholder="Masukkan NISN"
              value={nis}
              onChange={(event) => onNisChange(event.target.value)}
              autoComplete="username"
              className="h-13 rounded-lg border-border/70 bg-background pr-4 pl-10 text-base font-medium shadow-none transition-all placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-primary"
              required
            />
          </div>

          <div className="space-y-3">
            <Button
              type="submit"
              className="h-13 w-full rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-none transition-all hover:bg-primary/90 active:scale-[0.99]"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-background border-t-transparent" />
                  Memeriksa...
                </span>
              ) : (
                "Masuk ke Portal"
              )}
            </Button>
            <p className="text-center text-[11px] text-muted-foreground">
              Kendala akses?{" "}
              <a
                href="#"
                className="font-semibold text-foreground underline underline-offset-2"
              >
                Hubungi kesiswaan
              </a>
            </p>
          </div>
        </form>

        <div className="mt-6 border-t pt-4">
          <Button
            variant="ghost"
            className="h-9 w-full text-xs font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            asChild
          >
            <a
              href="/guru"
              className="flex items-center justify-center gap-1.5"
            >
              <LogInIcon className="size-3.5" />
              Portal Guru & Wali Kelas
            </a>
          </Button>
        </div>
      </section>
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
      <span className="size-1.5 animate-pulse rounded-full bg-attendance-present" />
      <ClockIcon className="size-3 text-muted-foreground" />
      {time ? `${time.hour}:${time.minute}:${time.second}` : "--:--:--"}
    </span>
  )
}

type StudentTab =
  | "home"
  | "history"
  | "kegiatan"
  | "notifikasi"
  | "kelas"
  | "piket"
  | "rekapguru"
  | "profile"

const studentTabs = [
  { value: "home", label: "Beranda", icon: HomeIcon },
  { value: "history", label: "Riwayat", icon: HistoryIcon },
  { value: "kegiatan", label: "Kegiatan", icon: CalendarCheckIcon },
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
  onCheckLocation,
  locationState,
  locationDistance,
  onLogout,
  onPhoneChange,
  banner,
}: {
  portal: StudentPortal
  initials: string
  isCheckingIn: boolean
  onCheckIn: () => void
  onCheckLocation: () => void
  locationState: LocationState
  locationDistance: number | null
  onLogout: () => void
  onPhoneChange: (phone: string | null) => void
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
          onCheckLocation={onCheckLocation}
          locationState={locationState}
          locationDistance={locationDistance}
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

      {activeTab === "kegiatan" ? (
        <ActivityTab
          studentId={portal.student.id}
          onBack={() => setActiveTab("home")}
        />
      ) : null}

      {activeTab === "notifikasi" ? (
        <PointsDetailTab portal={portal} onBack={() => setActiveTab("home")} />
      ) : null}

      {activeTab === "kelas" && portal.student.is_chief ? (
        <CaptainTab portal={portal} onBack={() => setActiveTab("home")} />
      ) : null}

      {activeTab === "rekapguru" &&
      portal.student.organization_role === "sekretaris" ? (
        <SekretarisTab portal={portal} onBack={() => setActiveTab("home")} />
      ) : null}

      {activeTab === "piket" && portal.student.organization_role === "osis" ? (
        <PiketMobile embedded />
      ) : null}

      {activeTab === "profile" ? (
        <StudentProfileTab
          portal={portal}
          initials={initials}
          onPhoneChange={onPhoneChange}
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

      {/* Error popup */}
      <Dialog
        open={Boolean(banner.error)}
        onOpenChange={(open) => {
          if (!open) banner.onDismiss()
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-w-sm rounded-2xl p-0"
        >
          <div className="flex flex-col items-center gap-2 px-6 pt-8 pb-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <TriangleAlertIcon className="size-7" />
            </div>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold tracking-tight">
                Terjadi kendala
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                {banner.error}
              </DialogDescription>
            </DialogHeader>
            <Button
              type="button"
              onClick={banner.onDismiss}
              className="mt-2 h-11 w-full rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-none transition-all hover:bg-primary/90 active:scale-[0.99]"
            >
              Mengerti
            </Button>
          </div>
        </DialogContent>
      </Dialog>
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
  onCheckLocation,
  locationState,
  locationDistance,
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
  onCheckLocation: () => void
  locationState: LocationState
  locationDistance: number | null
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

  const bannerBlock = banner.message ? (
    <div className="space-y-3 px-6">
      {banner.message ? (
        <Alert className="rounded-lg border-attendance-present/30 bg-attendance-present/5 text-attendance-present">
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
      <div className="flex flex-col gap-6 px-6 pt-6 pb-6">
        <HolidayHero portal={portal} now={now} />

        {bannerBlock}
      </div>
    )
  }

  if (hasCheckedIn) {
    return (
      <div className="flex flex-col gap-7 px-6 pt-2 pb-6">
        <GreetingHeader
          portal={portal}
          initials={initials}
          onOpenProfile={onOpenProfile}
        />

        <HeroStatusCard
          portal={portal}
          now={now}
          hasCheckedIn={hasCheckedIn}
          isHoliday={isHoliday}
          attendanceTime={attendanceTime}
          lateMinutes={lateMinutes}
        />

        {bannerBlock}

        <MonthStatsGrid summary={portal.summary} portal={portal} />

        <SchoolInfoCard portal={portal} />

        <RecentActivityCard
          entries={historyData?.history.slice(0, 5) ?? []}
          onSeeAll={onOpenHistory}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-7 px-6 pt-2 pb-6">
      <AbsenHeader />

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
        onCheckLocation={onCheckLocation}
        onCheckIn={onCheckIn}
      />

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
    <header className="flex items-center gap-3 pt-4 pb-1">
      <button
        type="button"
        onClick={onOpenProfile}
        aria-label="Buka profil"
        className="shrink-0 rounded-full transition active:scale-95"
      >
        <Avatar className="size-11 border border-border/70 shadow-sm">
          {portal.student.photo ? (
            <AvatarImage src={portal.student.photo} alt={portal.student.name} />
          ) : null}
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
            {portal.student.name}
          </h1>
          <span className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
            {portal.student.classroom}
          </span>
        </div>
      </div>

      <Button
        variant="outline"
        size="icon"
        onClick={onOpenProfile}
        className="size-9 shrink-0 rounded-full border-border/60 bg-card/80 hover:bg-muted"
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
      }
    : hasCheckedIn
      ? {
          label: lateMinutes > 0 ? "Hadir · Terlambat" : "Sudah Absen",
          icon: CheckCircle2Icon,
        }
      : {
          label: "Belum Absen",
          icon: ClockIcon,
        }

  const PillIcon = pill.icon

  return (
    <section>
      <div className="flex items-end justify-between border-b border-border/80 pb-4">
        <div>
          <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Hari ini
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {formatShortDate(portal.today)}
          </p>
        </div>
        <p className="text-2xl leading-none font-black tracking-tight text-foreground tabular-nums">
          {hour}
          <span className="mx-0.5 text-muted-foreground">:</span>
          {minute}
          <span className="mx-0.5 text-muted-foreground">:</span>
          {second}
          <span className="ml-2 text-[11px] font-semibold text-muted-foreground">
            WIB
          </span>
        </p>
      </div>

      <div className="flex items-center gap-4 pt-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <PillIcon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium tracking-[0.18em] text-muted-foreground uppercase">
            Status Presensi
          </p>
          <h2 className="mt-0.5 text-base font-bold tracking-tight text-foreground">
            {pill.label}
          </h2>
        </div>
        {hasCheckedIn ? (
          <span
            className={cn(
              "shrink-0 rounded-sm px-2 py-1 text-[10px] font-semibold",
              lateMinutes > 0
                ? "bg-attendance-sick/15 text-attendance-sick"
                : "bg-attendance-present/15 text-attendance-present"
            )}
          >
            {lateMinutes > 0 ? `Terlambat ${lateMinutes}m` : "Tepat waktu"}
          </span>
        ) : null}
      </div>

      {hasCheckedIn && attendanceTime ? (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <CheckCircle2Icon className="size-3.5 text-attendance-present" />
          Tercatat pukul {attendanceTime} WIB
        </p>
      ) : isHoliday && portal.holiday?.name ? (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <SparklesIcon className="size-3.5 text-attendance-sick" />
          {portal.holiday.name}
        </p>
      ) : null}
    </section>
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
    <section>
      <div className="flex items-end justify-between gap-3 border-b border-border/80 pb-3">
        <div>
          <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Rangkuman Presensi
          </p>
          <h2 className="mt-0.5 text-base font-bold tracking-tight text-foreground">
            {monthLabel}
          </h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSelectedMonth(addMonths(selectedMonth, -1))}
            aria-label="Bulan sebelumnya"
            className="flex size-8 items-center justify-center rounded-md border border-border/60 bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeftIcon className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))}
            disabled={!canGoNext}
            aria-label="Bulan berikutnya"
            className="flex size-8 items-center justify-center rounded-md border border-border/60 bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
          >
            <ChevronRightIcon className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 divide-x divide-border/70 border-b border-border/80">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="animate-pulse px-2 py-4 text-center">
                <div className="mx-auto size-5 rounded bg-muted" />
                <div className="mx-auto mt-3 h-6 w-10 rounded bg-muted" />
                <div className="mx-auto mt-2 h-2.5 w-8 rounded bg-muted" />
              </div>
            ))
          : summaryItems.map((item) => {
              const tone = statTones[summaryTone[item.key]]

              return (
                <div key={item.key} className="px-2 py-4 text-center">
                  <p
                    className={cn(
                      "text-2xl font-black tracking-tight tabular-nums",
                      tone.value
                    )}
                  >
                    {monthSummary[item.key]}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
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
    <section>
      <div className="flex items-center gap-3 border-b border-border/80 pb-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Building2Icon className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Sekolah
          </p>
          <h3 className="truncate text-sm font-bold tracking-tight text-foreground">
            {SCHOOL_INFO.name}
          </h3>
        </div>
      </div>
      <div className="divide-y divide-border/70">
        <div className="flex items-center justify-between gap-3 py-3">
          <span className="text-[11px] font-medium text-muted-foreground">
            Alamat
          </span>
          <span className="truncate text-xs font-semibold text-foreground">
            {SCHOOL_INFO.address}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <span className="text-[11px] font-medium text-muted-foreground">
            Kelas
          </span>
          <span className="text-xs font-semibold text-foreground">
            {portal.student.classroom}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <span className="text-[11px] font-medium text-muted-foreground">
            Wali Kelas
          </span>
          <span className="truncate text-xs font-semibold text-foreground">
            {portal.student.homeroom}
          </span>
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
    <section>
      <header className="flex items-end justify-between gap-3 border-b border-border/80 pb-3">
        <div>
          <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Terbaru
          </p>
          <h3 className="mt-0.5 text-base font-bold tracking-tight text-foreground">
            Riwayat Absensi
          </h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onSeeAll}
          className="h-8 text-[11px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          Semua
          <ArrowUpRightIcon className="ml-1 size-3.5" />
        </Button>
      </header>

      {entries.length === 0 ? (
        <EditorialEmptyState
          icon={HistoryIcon}
          title="Belum ada riwayat"
          description="Absensi pertamamu akan muncul di sini setelah melakukan presensi datang."
        />
      ) : (
        <ul className="divide-y divide-border/70">
          {entries.map((entry) => {
            const meta = getHistoryMeta(entry)
            const tone = statTones[toneToStat(meta.tone)]
            const Icon = meta.icon

            return (
              <li key={entry.id} className="flex items-center gap-3 py-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg",
                      tone.iconBg
                    )}
                  >
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {formatDate(entry.date)}
                    </p>
                    <p className="truncate text-[11px] font-medium text-muted-foreground">
                      {meta.timeLabel}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 text-[11px] font-bold tracking-wide uppercase",
                    tone.value
                  )}
                >
                  {meta.label}
                </span>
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
    <header className="pt-4">
      <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
        Presensi Datang
      </p>
      <h1 className="mt-1 text-2xl leading-tight font-bold tracking-tight text-foreground">
        Absen di mana saja.
      </h1>
      <p className="mt-1 text-xs font-medium text-muted-foreground">
        Verifikasi lokasi GPS dan tandai kehadiranmu.
      </p>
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
  onCheckLocation,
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
  onCheckLocation: () => void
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
    <section>
      <div className="border-b border-border/80 pb-5 text-center">
        <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          Waktu Sekarang (WIB)
        </p>
        <p className="mt-2 text-4xl leading-none font-black tracking-tight text-foreground tabular-nums">
          {hour}:{minute}:{second}
        </p>
        <p className="mt-2 text-xs font-medium text-muted-foreground">
          {formatShortDate(portal.today)}
        </p>
      </div>

      {isHoliday ? (
        <div className="flex flex-col items-center gap-3 pt-5">
          <HolidayIllustration />
          <div className="text-center">
            <p className="text-base font-bold tracking-tight text-foreground">
              {portal.holiday?.name || "Hari Libur"}
            </p>
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">
              Absensi tidak aktif hari ini
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex justify-center pt-5">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold",
                statusPill.tone
              )}
            >
              <StatusIcon className="size-3.5" />
              {statusPill.label}
            </span>
          </div>

          <div className="mt-4 flex justify-center">
            <SchoolIllustration />
          </div>
        </>
      )}

      <ul className="mt-5 divide-y divide-border/70 border-t border-border/80">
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
        <div className="mt-6 space-y-2.5">
          {/* Status lokasi */}
          {locationState !== "idle" ? (
            <div
              className={cn(
                "flex items-center justify-between rounded-lg border px-4 py-3 text-xs font-semibold",
                locationState === "inside" &&
                  "border-attendance-present/30 bg-attendance-present/5 text-attendance-present",
                locationState === "outside" &&
                  "border-destructive/30 bg-destructive/5 text-destructive",
                locationState === "checking" &&
                  "border-border/60 bg-muted/40 text-muted-foreground",
                locationState === "error" &&
                  "border-destructive/30 bg-destructive/5 text-destructive"
              )}
            >
              <span className="flex items-center gap-2">
                <StatusIcon className="size-4" />
                {statusPill.label}
              </span>
              {locationState === "checking" ? (
                <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : locationDistance !== null ? (
                <span className="tabular-nums">{locationDistance} m</span>
              ) : null}
            </div>
          ) : null}

          {/* Cek lokasi */}
          {locationState !== "inside" ? (
            <Button
              type="button"
              onClick={onCheckLocation}
              disabled={locationState === "checking"}
              className={cn(
                "h-13 w-full gap-2 rounded-lg text-sm font-semibold transition-all active:scale-[0.99]",
                locationState === "checking"
                  ? "bg-muted text-muted-foreground shadow-none hover:bg-muted"
                  : "bg-primary text-primary-foreground shadow-none hover:bg-primary/90"
              )}
            >
              {locationState === "checking" ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                  Mengecek lokasi...
                </>
              ) : (
                <>
                  <LocateFixedIcon className="size-4" />
                  {locationState === "outside" || locationState === "error"
                    ? "Cek Ulang Lokasi"
                    : "Cek Lokasi & Jarak"}
                </>
              )}
            </Button>
          ) : null}

          {/* Absen — aktif hanya jika lokasi sesuai */}
          <Button
            type="button"
            onClick={onCheckIn}
            disabled={
              buttonState.disabled || locationState !== "inside" || isCheckingIn
            }
            className={cn(
              "h-13 w-full gap-2 rounded-lg text-sm font-semibold transition-all active:scale-[0.99]",
              !buttonState.disabled && locationState === "inside"
                ? "bg-primary text-primary-foreground shadow-none hover:bg-primary/90"
                : "bg-muted text-muted-foreground shadow-none hover:bg-muted"
            )}
          >
            <ButtonIcon className="size-4" />
            {isCheckingIn
              ? "Menyimpan absensi..."
              : locationState === "inside"
                ? "Absen Datang Sekarang"
                : "Cek lokasi untuk mengaktifkan absen"}
          </Button>
        </div>
      ) : null}
    </section>
  )
}

function HolidayHero({ portal, now }: { portal: StudentPortal; now: Date }) {
  const { hour, minute, second } = useMemo(() => splitClock(now), [now])
  const isWeekend = Boolean(portal.holiday?.isWeekend)
  const holidayName =
    portal.holiday?.name || (isWeekend ? "Akhir Pekan" : "Hari Libur Nasional")
  const pillLabel = isWeekend ? "Akhir Pekan" : "Hari Libur"

  return (
    <div className="flex flex-col gap-6">
      {/* Top row: status pill + clock */}
      <div className="flex items-center justify-between border-b border-border/80 pb-4">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.15em] text-primary uppercase">
          <SunIcon className="size-3.5" />
          {pillLabel}
        </span>
        <span className="text-sm font-black text-foreground tabular-nums">
          {hour}:{minute}:{second}
          <span className="ml-1.5 text-[11px] font-semibold text-muted-foreground">
            WIB
          </span>
        </span>
      </div>

      {/* Illustration */}
      <div className="-mx-5">
        <HolidayIllustration />
      </div>

      {/* Title block */}
      <div className="text-center">
        <p className="text-[10px] font-medium tracking-[0.25em] text-muted-foreground uppercase">
          Selamat Libur
        </p>
        <h2 className="mt-1.5 text-3xl leading-tight font-black tracking-tight text-balance">
          {holidayName}
        </h2>
        <p className="mt-1.5 text-xs font-medium text-muted-foreground">
          {formatShortDate(portal.today)}
        </p>
      </div>

      {/* Notice */}
      <div className="flex items-start gap-3 border-t border-border/80 pt-4">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <SparklesIcon className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold tracking-tight text-foreground">
            Absensi nonaktif hari ini
          </p>
          <p className="mt-0.5 text-xs leading-5 font-medium text-muted-foreground">
            Nikmati waktu istirahatmu. Sampai jumpa kembali di hari sekolah
            berikutnya.
          </p>
        </div>
      </div>

      {/* School info */}
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Building2Icon className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium tracking-[0.18em] text-muted-foreground uppercase">
            Sekolah
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold tracking-tight text-foreground">
            {SCHOOL_INFO.name}
          </p>
          <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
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
    <li className="flex items-center gap-3 py-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold text-foreground">
          {value}
        </p>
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
    <div className="flex flex-col gap-6 px-6 pt-4 pb-6">
      {/* Header */}
      <header>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke beranda"
            className="flex size-9 items-center justify-center rounded-lg border border-border/60 bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeftIcon className="size-4" />
          </button>
          <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Riwayat Absensi
          </p>
          {!isCurrentMonth ? (
            <button
              type="button"
              onClick={() => setSelectedMonth(currentMonth)}
              className="text-[11px] font-semibold text-primary hover:underline"
            >
              Bulan ini
            </button>
          ) : (
            <span className="size-9" aria-hidden="true" />
          )}
        </div>

        <div className="mt-5 flex items-end justify-between gap-3 border-b border-border/80 pb-4">
          <div>
            <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
              Kehadiran bulan ini
            </p>
            <p className="mt-1 text-5xl leading-none font-black tracking-tight text-foreground tabular-nums">
              {attendanceRate}%
            </p>
          </div>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <StreakIcon className="size-4" />
            {streakLabel}
          </p>
        </div>

        {/* Month switcher */}
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedMonth(addMonths(selectedMonth, -1))}
            aria-label="Bulan sebelumnya"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeftIcon className="size-4" />
          </button>
          <div className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border/60 bg-card py-2.5 text-sm font-bold text-foreground">
            <CalendarDaysIcon className="size-4 text-muted-foreground" />
            {formatMonthLabel(selectedMonth)}
          </div>
          <button
            type="button"
            onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))}
            disabled={!canGoNext}
            aria-label="Bulan berikutnya"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
          >
            <ChevronRightIcon className="size-4" />
          </button>
        </div>
      </header>

      {/* Stats row */}
      <section className="grid grid-cols-4 divide-x divide-border/70 border-b border-border/80">
        {summaryItems.map((item) => {
          const tone = statTones[summaryTone[item.key]]
          const isActive = filter === item.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() =>
                setFilter(isActive ? "semua" : (item.key as HistoryFilter))
              }
              className="px-2 py-3 text-center"
            >
              <p className="text-2xl leading-none font-black tracking-tight text-foreground tabular-nums">
                {summary[item.key]}
              </p>
              <p
                className={cn(
                  "mt-1 text-[10px] font-semibold tracking-wide uppercase",
                  isActive ? tone.value : "text-muted-foreground"
                )}
              >
                {item.label}
              </p>
            </button>
          )
        })}
      </section>

      {/* Filter row */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          {filter === "semua"
            ? `${history.length} Aktivitas`
            : `${filteredHistory.length} ${filter}`}
        </p>
        {filter !== "semua" ? (
          <button
            type="button"
            onClick={() => setFilter("semua")}
            className="text-[11px] font-semibold text-primary hover:underline"
          >
            Reset filter
          </button>
        ) : null}
      </div>

      {error ? (
        <Alert variant="destructive" className="rounded-lg">
          <AlertTitle>Gagal memuat riwayat</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {isLoading ? (
        <SkeletonRows rows={4} />
      ) : filteredHistory.length === 0 ? (
        <EditorialEmptyState
          icon={HistoryIcon}
          title={
            filter === "semua" ? "Belum ada riwayat" : `Tidak ada ${filter}`
          }
          description={
            filter === "semua"
              ? `Tidak ada absensi yang tercatat pada ${formatMonthLabel(selectedMonth)}.`
              : "Coba pilih filter lain."
          }
        />
      ) : (
        <ul className="divide-y divide-border/70 border-y border-border/80">
          {filteredHistory.map((entry) => (
            <HistoryCard key={entry.id} entry={entry} />
          ))}
        </ul>
      )}

      {/* Legend */}
      <section className="border-t border-border/80 pt-4">
        <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          Keterangan Status
        </p>
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5">
          <StatusLegend icon={CheckCircle2Icon} label="Hadir" tone="present" />
          <StatusLegend icon={HeartPulseIcon} label="Sakit" tone="sick" />
          <StatusLegend icon={MailIcon} label="Izin" tone="permission" />
          <StatusLegend icon={XCircleIcon} label="Alfa" tone="absent" />
        </div>
      </section>
    </div>
  )
}

function HistoryCard({ entry }: { entry: StudentHistoryEntry }) {
  const meta = getHistoryMeta(entry)
  const tone = statTones[toneToStat(meta.tone)]
  const Icon = meta.icon

  return (
    <li className="flex items-center gap-3 py-3">
      <div
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg",
          tone.iconBg
        )}
      >
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">
          {formatDate(entry.date)}
        </p>
        <p className="truncate text-[11px] font-medium text-muted-foreground">
          {meta.timeLabel}
        </p>
      </div>
      <span
        className={cn(
          "shrink-0 text-[11px] font-bold tracking-wide uppercase",
          tone.value
        )}
      >
        {meta.label}
      </span>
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
    <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
      <span
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-md",
          toneClass.iconBg
        )}
      >
        <Icon className="size-3.5" />
      </span>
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

function PointsDetailTab({
  portal,
  onBack,
}: {
  portal: StudentPortal
  onBack: () => void
}) {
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
  // Poin pelanggaran bernilai negatif, reward positif.
  // Total = reward (+) + pelanggaran (−).
  const totalPoints = totalReward + totalViolation * -1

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
        points: v.points * -1,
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

  // Visual tone: positif = baik (reward dominan), negatif = perlu perbaikan
  const scoreLabel =
    totalPoints > 0
      ? "Kerja bagus!"
      : totalPoints < 0
        ? "Perlu diperbaiki"
        : "Seimbang"
  const ScoreIcon =
    totalPoints > 0
      ? SparklesIcon
      : totalPoints < 0
        ? TriangleAlertIcon
        : InfoIcon

  return (
    <div className="flex flex-col gap-6 px-6 pt-4 pb-6">
      {/* Header */}
      <header>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke beranda"
            className="flex size-9 items-center justify-center rounded-lg border border-border/60 bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeftIcon className="size-4" />
          </button>
          <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Detail Poin
          </p>
          <span className="size-9" aria-hidden="true" />
        </div>

        <div className="mt-5 flex items-end justify-between gap-3 border-b border-border/80 pb-4">
          <div>
            <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
              Poin total
            </p>
            <p className="mt-1 text-5xl leading-none font-black tracking-tight text-foreground tabular-nums">
              {totalPoints > 0 ? "+" : ""}
              {totalPoints}
            </p>
          </div>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <ScoreIcon className="size-4" />
            {scoreLabel}
          </p>
        </div>
      </header>

      {/* Breakdown row */}
      <section className="grid grid-cols-2 divide-x divide-border/70 border-b border-border/80">
        <div className="px-2 py-4 text-center">
          <p className="text-2xl leading-none font-black tracking-tight text-destructive tabular-nums">
            −{totalViolation}
          </p>
          <p className="mt-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
            Pelanggaran
          </p>
          <p className="mt-0.5 text-[10px] font-medium text-muted-foreground">
            {data?.violations.length ?? 0} kejadian
          </p>
        </div>
        <div className="px-2 py-4 text-center">
          <p className="text-2xl leading-none font-black tracking-tight text-attendance-present tabular-nums">
            +{totalReward}
          </p>
          <p className="mt-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
            Reward
          </p>
          <p className="mt-0.5 text-[10px] font-medium text-muted-foreground">
            {data?.rewards.length ?? 0} kejadian
          </p>
        </div>
      </section>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 border-b border-border/80">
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
        />
        <PointFilterPill
          label="Reward"
          count={data?.rewards.length ?? 0}
          active={filter === "reward"}
          onClick={() => setFilter("reward")}
        />
      </div>

      {/* Entries list */}
      {isLoading ? (
        <SkeletonRows rows={4} />
      ) : filteredEntries.length === 0 ? (
        <EditorialEmptyState
          icon={SparklesIcon}
          title={
            filter === "pelanggaran"
              ? "Tidak ada pelanggaran"
              : filter === "reward"
                ? "Belum ada reward"
                : "Belum ada data"
          }
          description={
            filter === "pelanggaran"
              ? "Pertahankan ya, jangan sampai ada pelanggaran."
              : filter === "reward"
                ? "Terus berprestasi untuk dapat reward!"
                : "Riwayat poin akan muncul di sini."
          }
          tone={filter === "pelanggaran" ? "destructive" : "muted"}
        />
      ) : (
        <ul className="divide-y divide-border/70 border-y border-border/80">
          {filteredEntries.map((entry) => (
            <PointEntryCard key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
    </div>
  )
}

function PointFilterPill({
  label,
  count,
  active,
  onClick,
}: {
  label: string
  count: number
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-1 items-center justify-center gap-1.5 border-b-2 px-2 pt-1 pb-2.5 text-[11px] font-semibold transition-colors",
        active
          ? "border-primary text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground"
      )}
    >
      {label}
      <span
        className={cn(
          "rounded-sm px-1.5 py-0.5 text-[9px] tabular-nums",
          active ? "bg-muted text-foreground" : "text-muted-foreground"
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
        iconBg: "bg-destructive/10 text-destructive",
        value: "text-destructive",
        sign: "−",
      }
    : {
        icon: CheckCircle2Icon,
        iconBg: "bg-attendance-present/10 text-attendance-present",
        value: "text-attendance-present",
        sign: "+",
      }
  const Icon = tone.icon

  return (
    <li className="flex items-center gap-3 py-3">
      <div
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg",
          tone.iconBg
        )}
      >
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">
          {entry.name}
        </p>
        <p className="truncate text-[11px] font-medium text-muted-foreground">
          {formatDate(entry.date)}
        </p>
      </div>
      <span
        className={cn("shrink-0 text-sm font-black tabular-nums", tone.value)}
      >
        {tone.sign}
        {Math.abs(entry.points)}
      </span>
    </li>
  )
}

function StudentProfileTab({
  portal,
  initials,
  onPhoneChange,
  onLogout,
  onBack,
}: {
  portal: StudentPortal
  initials: string
  onPhoneChange: (phone: string | null) => void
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

  async function savePhone(phone: string) {
    const response = await fetch("/api/student-phone", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id: portal.student.id, phone }),
    })
    const data = await response.json()
    if (!response.ok) {
      throw new Error(data.error || "Gagal memperbarui nomor HP")
    }
    onPhoneChange(data.phone)
    toast.success("Nomor HP berhasil diperbarui")
  }

  return (
    <div className="flex flex-1 flex-col gap-6 px-6 pt-4 pb-6">
      {/* Header */}
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke beranda"
          className="flex size-9 items-center justify-center rounded-lg border border-border/60 bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          Profil Siswa
        </p>
        <span className="size-9" aria-hidden="true" />
      </header>

      {/* Identity */}
      <section className="flex flex-col items-center border-b border-border/80 pb-6 text-center">
        <div className="relative">
          <div className="flex size-24 items-center justify-center overflow-hidden rounded-full border border-border bg-card shadow-sm">
            {portal.student.photo ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={portal.student.photo}
                alt={portal.student.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-3xl font-black text-primary">
                {initials}
              </span>
            )}
          </div>
          <button
            type="button"
            className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground"
            aria-label="Ubah foto"
          >
            <PencilIcon className="size-3.5" />
          </button>
        </div>

        <h2 className="mt-4 text-xl font-bold tracking-tight text-foreground">
          {portal.student.name}
        </h2>
        <p className="mt-0.5 text-xs font-medium text-muted-foreground">
          NISN {portal.student.nis}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
          <span className="rounded-sm bg-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground">
            {portal.student.classroom}
          </span>
          {portal.student.is_chief ? (
            <span className="rounded-sm bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">
              Ketua Kelas
            </span>
          ) : null}
        </div>
      </section>

      {/* Quick stats */}
      <section className="grid grid-cols-3 divide-x divide-border/70 border-b border-border/80">
        <div className="px-2 py-4 text-center">
          <p className="text-2xl leading-none font-black tracking-tight text-attendance-present tabular-nums">
            {attendanceRate}%
          </p>
          <p className="mt-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
            Kehadiran
          </p>
        </div>
        <div className="px-2 py-4 text-center">
          <p className="text-2xl leading-none font-black tracking-tight text-foreground tabular-nums">
            {portal.summary.hadir}
          </p>
          <p className="mt-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
            Hari Hadir
          </p>
        </div>
        <div className="px-2 py-4 text-center">
          <p className="text-2xl leading-none font-black tracking-tight text-destructive tabular-nums">
            {portal.summary.alfa}
          </p>
          <p className="mt-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
            Alfa
          </p>
        </div>
      </section>

      {/* Data diri */}
      <section>
        <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          Data Diri
        </p>
        <div className="mt-2 divide-y divide-border/70 border-t border-border/80">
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
          <PhoneInfoRow phone={portal.student.phone} onSave={savePhone} />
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
    <div className="flex items-center justify-between gap-3 py-3">
      <span className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
        <Icon className="size-3.5 shrink-0" />
        {label}
      </span>
      <span className="truncate text-xs font-semibold text-foreground">
        {value}
      </span>
    </div>
  )
}

function PhoneInfoRow({
  phone,
  onSave,
}: {
  phone: string | null
  onSave: (phone: string) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(phone || "")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  function startEdit() {
    setDraft(phone || "")
    setError("")
    setEditing(true)
  }

  function cancelEdit() {
    setEditing(false)
    setError("")
  }

  async function handleSave() {
    const value = draft.trim()
    const digits = value.replace(/[^\d]/g, "")
    if (digits.length < 8 || digits.length > 15) {
      setError("Nomor HP harus terdiri dari 8-15 digit angka")
      return
    }

    setSaving(true)
    setError("")
    try {
      await onSave(value)
      setEditing(false)
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Gagal menyimpan nomor HP"
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex shrink-0 items-center gap-2 text-[11px] font-medium text-muted-foreground">
          <SmartphoneIcon className="size-3.5 shrink-0" />
          No. HP
        </span>

        {editing ? (
          <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
            <Input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="08xxxxxxxxxx"
              inputMode="tel"
              autoFocus
              className="h-8 w-40 text-xs"
              onKeyDown={(event) => {
                if (event.key === "Enter") void handleSave()
                if (event.key === "Escape") cancelEdit()
              }}
            />
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              aria-label="Simpan nomor HP"
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-primary transition hover:bg-primary/10 disabled:opacity-50"
            >
              {saving ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <CheckCircle2Icon className="size-4" />
              )}
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              disabled={saving}
              aria-label="Batal ubah nomor HP"
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
            >
              <XCircleIcon className="size-4" />
            </button>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className={cn(
                "truncate text-xs font-semibold",
                phone ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {phone || "Belum diisi"}
            </span>
            <button
              type="button"
              onClick={startEdit}
              aria-label="Ubah nomor HP"
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <PencilIcon className="size-3.5" />
            </button>
          </div>
        )}
      </div>

      {error ? (
        <p className="mt-1.5 pl-5 text-[11px] font-medium text-destructive">
          {error}
        </p>
      ) : null}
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
    <section className="overflow-hidden rounded-sm border bg-card shadow-sm">
      <header className="flex items-center gap-2.5 border-b border-border/60 px-3 py-2.5">
        <div
          className={cn(
            "flex size-7 items-center justify-center rounded-sm",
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

function CaptainTab({
  portal,
  onBack,
}: {
  portal: StudentPortal
  onBack: () => void
}) {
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
    <div className="flex flex-col gap-6 px-6 pt-4 pb-24">
      {/* Header */}
      <header>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke beranda"
            className="flex size-9 items-center justify-center rounded-lg border border-border/60 bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeftIcon className="size-4" />
          </button>
          <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Ketua Kelas · {portal.student.classroom}
          </p>
          <span className="size-9" aria-hidden="true" />
        </div>

        <div className="mt-5 flex items-end justify-between gap-3 border-b border-border/80 pb-4">
          <div>
            <p className="text-[10px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
              Absensi Kelas
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
              {formatShortDate(selectedDate)}
            </h1>
          </div>
          <p className="max-w-[45%] text-right text-xs leading-relaxed font-medium text-muted-foreground">
            Bantu teman yang tidak bisa absen sendiri
          </p>
        </div>

        {/* Date picker */}
        <div className="mt-4 flex items-center gap-2">
          <div className="relative flex-1">
            <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="date"
              value={selectedDate}
              max={portal.today}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-11 w-full rounded-lg border border-border/60 bg-card pr-3 pl-9 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              "h-11 rounded-lg border-border/60 px-3 text-xs font-semibold",
              selectedDate === portal.today
                ? "border-primary/40 text-primary hover:bg-primary/5"
                : "text-muted-foreground hover:text-foreground"
            )}
            onClick={() => setSelectedDate(portal.today)}
          >
            Hari ini
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              "h-11 rounded-lg border-border/60 px-3 text-xs font-semibold",
              selectedDate === yesterday
                ? "border-primary/40 text-primary hover:bg-primary/5"
                : "text-muted-foreground hover:text-foreground"
            )}
            onClick={() => setSelectedDate(yesterday)}
          >
            Kemarin
          </Button>
        </div>
      </header>

      {/* Stats overview */}
      <section className="grid grid-cols-5 divide-x divide-border/70 border-b border-border/80">
        <CaptainStatChip
          label="Belum"
          count={stats.belum}
          active={filter === "belum"}
          onClick={() => setFilter(filter === "belum" ? "semua" : "belum")}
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
          className="h-11 w-full rounded-lg border border-border/60 bg-card pr-3 pl-9 text-sm font-medium text-foreground placeholder:text-muted-foreground/70 focus:ring-1 focus:ring-primary focus:outline-none"
        />
      </div>

      {/* Quick action */}
      {stats.belum > 0 ? (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-10 flex-1 rounded-lg border-attendance-present/30 bg-attendance-present/5 text-xs font-semibold text-attendance-present hover:bg-attendance-present/10 hover:text-attendance-present"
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
              className="h-10 rounded-lg border-border/60 px-3 text-xs font-semibold text-muted-foreground hover:text-foreground"
              onClick={clearAll}
            >
              Reset
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Classmate list */}
      {isLoading ? (
        <SkeletonRows rows={4} />
      ) : filteredClassmates.length === 0 ? (
        <EditorialEmptyState
          icon={UserRoundIcon}
          title={
            search || filter !== "semua"
              ? "Tidak ada siswa"
              : "Belum ada data kelas"
          }
          description={
            search || filter !== "semua"
              ? "Coba ubah kata kunci atau filter."
              : "Data teman sekelas belum tersedia."
          }
        />
      ) : (
        <ul className="divide-y divide-border/70 border-y border-border/80">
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

      {/* Sticky submit bar */}
      {markedCount > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[430px] px-6 pb-[calc(env(safe-area-inset-bottom)+4.5rem)]">
          <Button
            type="button"
            onClick={submit}
            disabled={isSubmitting}
            className="h-12 w-full rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-none transition-all hover:bg-primary/90 active:scale-[0.99]"
          >
            {isSubmitting ? (
              <>
                <div className="size-4 animate-spin rounded-full border-2 border-background/30 border-t-background" />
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
  textColor,
}: {
  label: string
  count: number
  active: boolean
  onClick: () => void
  textColor?: string
}) {
  return (
    <button type="button" onClick={onClick} className="px-1 py-4 text-center">
      <span
        className={cn(
          "block text-xl leading-none font-black tracking-tight tabular-nums",
          active ? (textColor ?? "text-primary") : "text-foreground"
        )}
      >
        {count}
      </span>
      <span
        className={cn(
          "mt-1 block text-[10px] font-semibold tracking-wide uppercase",
          active ? (textColor ?? "text-primary") : "text-muted-foreground"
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
        "py-3",
        isChanged || isNew ? "-ml-px border-l-2 border-primary pl-3" : ""
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold",
            activeMeta ? activeMeta.badgeTone : "bg-muted text-muted-foreground"
          )}
        >
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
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
          <span
            className={cn(
              "shrink-0 text-[11px] font-bold tracking-wide uppercase",
              activeMeta.textTone
            )}
          >
            {activeMeta.label}
          </span>
        ) : null}
      </div>
      <div className="mt-2.5 grid grid-cols-4 gap-1.5">
        {captainStatusOptions.map((opt) => {
          const isActive = activeStatus === opt.value
          const Icon = opt.icon
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSetStatus(opt.value)}
              className={cn(
                "flex h-9 items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition-colors",
                isActive
                  ? opt.activeTone
                  : "bg-muted/60 text-muted-foreground hover:bg-muted"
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
      <div className="pointer-events-auto flex w-full items-center justify-around border border-border/60 bg-card/85 py-1 shadow-lg shadow-foreground/5 backdrop-blur-xl">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.value

          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => onTabChange(tab.value)}
              className={cn(
                "flex flex-col items-center gap-1 px-3 py-1.5 text-[10px] font-medium text-muted-foreground transition-colors active:scale-95",
                isActive && "font-semibold text-primary"
              )}
              aria-pressed={isActive}
            >
              <span className={cn("relative flex flex-col items-center gap-1")}>
                {isActive ? (
                  <span className="absolute -top-1.5 h-0.5 w-6 rounded-full bg-primary" />
                ) : null}
                <Icon className="size-4" />
              </span>
              <span className="leading-none tracking-tight">{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

// === Reusable editorial empty/loading states ===

function EditorialEmptyState({
  icon: Icon,
  title,
  description,
  tone = "muted",
}: {
  icon: typeof HistoryIcon
  title: string
  description: string
  tone?: "muted" | "present" | "sick" | "permission" | "destructive"
}) {
  const toneClass =
    tone === "muted"
      ? "bg-muted text-muted-foreground"
      : tone === "destructive"
        ? "bg-destructive/10 text-destructive"
        : tone === "present"
          ? "bg-attendance-present/10 text-attendance-present"
          : tone === "sick"
            ? "bg-attendance-sick/10 text-attendance-sick"
            : "bg-attendance-permission/10 text-attendance-permission"

  return (
    <div className="flex flex-col items-center gap-3 border-y border-dashed border-border/60 py-12 text-center">
      <div
        className={cn(
          "flex size-11 items-center justify-center rounded-full",
          toneClass
        )}
      >
        <Icon className="size-5" />
      </div>
      <div>
        <p className="text-sm font-bold text-foreground">{title}</p>
        <p className="mt-1 max-w-60 text-xs leading-relaxed font-medium text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  )
}

function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4 py-6">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex animate-pulse items-center gap-3">
          <div className="size-9 shrink-0 rounded-full bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-1/2 rounded bg-muted" />
            <div className="h-3 w-1/3 rounded bg-muted" />
          </div>
          <div className="h-4 w-12 rounded bg-muted" />
        </div>
      ))}
    </div>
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
      enableHighAccuracy: true, // gunakan GPS chipset, bukan WiFi/cell tower
      timeout: 15000, // tunggu hingga 15 detik agar GPS sempat fix
      maximumAge: 0, // jangan pakai cache lokasi — selalu minta fresh
    })
  })
}

function getGeoErrorMessage(err: unknown) {
  // GeolocationPositionError memiliki kode: 1=PERMISSION_DENIED, 2=POSITION_UNAVAILABLE, 3=TIMEOUT
  if (err && typeof err === "object" && "code" in err) {
    const code = (err as GeolocationPositionError).code
    if (code === 1) {
      return "Izin GPS ditolak. Buka pengaturan browser dan izinkan akses lokasi, lalu coba lagi."
    }
    if (code === 2) {
      return "Sinyal GPS tidak terdeteksi. Pastikan GPS aktif, coba pindah ke area terbuka, lalu coba lagi."
    }
    if (code === 3) {
      return "GPS membutuhkan waktu lebih lama dari biasa. Pastikan berada di area dengan sinyal GPS bagus, lalu coba lagi."
    }
  }
  return err instanceof Error
    ? err.message
    : "Gagal mengambil lokasi GPS. Coba lagi."
}

function calcDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) {
  const earthRadius = 6371e3
  const phi1 = (lat1 * Math.PI) / 180
  const phi2 = (lat2 * Math.PI) / 180
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) *
      Math.cos(phi2) *
      Math.sin(deltaLambda / 2) *
      Math.sin(deltaLambda / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return earthRadius * c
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

// ─── Selfie Camera Modal (absen pakai wajah) ──────────────────────
function SelfieCameraModal({
  open,
  onConfirm,
  onCancel,
}: {
  open: boolean
  onConfirm: (photoBlob: Blob | null) => void
  onCancel: () => void
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [captured, setCaptured] = useState<{ blob: Blob; url: string } | null>(null)
  const [camError, setCamError] = useState("")
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    if (!open) {
      // cleanup saat tutup
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) track.stop()
        streamRef.current = null
      }
      setCaptured((prev) => {
        if (prev) URL.revokeObjectURL(prev.url)
        return null
      })
      setCamError("")
      return
    }

    let cancelled = false
    async function startCamera() {
      setStarting(true)
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 960 } },
          audio: false,
        })
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop()
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
      } catch {
        setCamError("Tidak bisa membuka kamera. Izinkan akses kamera di browser Anda.")
      } finally {
        setStarting(false)
      }
    }
    void startCamera()

    return () => {
      cancelled = true
    }
  }, [open])

  function capture() {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement("canvas")
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    // Mirror horizontal agar sesuai preview selfie
    ctx.translate(canvas.width, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(video, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        setCaptured((prev) => {
          if (prev) URL.revokeObjectURL(prev.url)
          return { blob, url: URL.createObjectURL(blob) }
        })
      },
      "image/jpeg",
      0.85
    )
    // stop kamera setelah foto
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop()
      streamRef.current = null
    }
  }

  function retake() {
    setCaptured((prev) => {
      if (prev) URL.revokeObjectURL(prev.url)
      return null
    })
    // restart kamera
    ;(async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 960 } },
          audio: false,
        })
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
      } catch {
        setCamError("Tidak bisa membuka kamera.")
      }
    })()
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/95">
      <div className="flex items-center justify-between px-5 py-4">
        <p className="text-sm font-bold text-white">
          {captured ? "Foto Siap" : "Foto Wajah untuk Absen"}
        </p>
        <button onClick={onCancel} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
          Batal
        </button>
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-5">
        {/* Frame oval guide */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-[55%] aspect-[3/4] rounded-[50%] border-2 border-dashed border-white/40" />
        </div>

        {camError ? (
          <div className="max-w-xs rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-center">
            <p className="text-sm font-semibold text-destructive">{camError}</p>
            <button onClick={onCancel} className="mt-3 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
              Tutup
            </button>
          </div>
        ) : captured ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={captured.url} alt="Selfie absensi" className="max-h-[70vh] rounded-xl object-contain" />
        ) : (
          <video ref={videoRef} playsInline muted className="max-h-[70vh] scale-x-[-1] rounded-xl object-cover" />
        )}
      </div>

      <div className="space-y-2.5 px-6 pt-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        {!camError && !captured ? (
          <>
            <p className="text-center text-[11px] font-medium text-white/70">
              Posisikan wajah di dalam garis, lalu ketuk tombol kamera
            </p>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={capture}
                disabled={starting}
                className="flex size-18 items-center justify-center rounded-full border-4 border-white/80 bg-white/20 active:scale-95 disabled:opacity-50"
                aria-label="Ambil foto"
              >
                <span className="size-13 rounded-full bg-white" />
              </button>
            </div>
          </>
        ) : captured ? (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={retake}
              className="h-12 flex-1 rounded-lg border border-white/30 text-sm font-semibold text-white"
            >
              Ulangi
            </button>
            <button
              type="button"
              onClick={() => onConfirm(captured.blob)}
              className="h-12 flex-1 rounded-lg bg-primary text-sm font-semibold text-primary-foreground"
            >
              Konfirmasi & Absen
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
