"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import dynamic from "next/dynamic"
import Image from "next/image"
import { toast } from "sonner"
import {
  ArrowUpRightIcon,
  BadgeCheckIcon,
  BookOpenIcon,
  Building2Icon,
  CameraOffIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  HeartPulseIcon,
  HistoryIcon,
  HomeIcon,
  InfoIcon,
  Loader2Icon,
  LocateFixedIcon,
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
  photo_url?: string | null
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
      toast.success(
        data.distance === null
          ? "Absensi hadir berhasil disimpan."
          : `Absensi hadir berhasil disimpan. Jarak dari sekolah ${data.distance} meter.`,
        { description: new Date().toLocaleTimeString("id-ID") + " WIB" }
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
      <div className="relative mx-auto flex min-h-svh w-full max-w-[430px] flex-col overflow-hidden bg-background sm:max-h-[920px] sm:min-h-[850px] sm:rounded-[2.5rem] sm:border sm:border-border sm:shadow-2xl sm:shadow-foreground/10">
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
          <p className="a-lbl text-primary">Absensi · Informasi · Profil</p>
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
              className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-3"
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
              className="flex items-start gap-3 rounded-xl border border-attendance-present/30 bg-attendance-present/8 px-4 py-3"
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
              className="h-13 rounded-xl border-border bg-background pr-4 pl-10 text-base font-medium shadow-none transition-all placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-primary"
              required
            />
          </div>

          <div className="space-y-3">
            <Button
              type="submit"
              className="a-btn h-13 w-full transition-transform hover:opacity-90 active:scale-[0.99]"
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

        <div className="mt-4 border-t pt-3.5">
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
    <span className="a-mono inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground">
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

      {activeTab === "kelas" &&
      portal.student.organization_role === "sekretaris" ? (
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
  const isSekretaris =
    portal.student.organization_role === "sekretaris"
  const isOsis = portal.student.organization_role === "osis"
  const [activeRoleTab, setActiveRoleTab] = useState<
    "kelas" | "rekapguru" | "piket" | null
  >(null)
  const isHoliday =
    Boolean(portal.holiday?.isHoliday) &&
    portal.settings?.is_holiday_block_enabled !== false
  const lateMinutes = Number(portal.attendance?.late_minutes || 0)
  const attendanceTime = useMemo(
    () => getTodayAttendanceTime(portal, historyData),
    [portal, historyData]
  )

  const bannerBlock = banner.message ? (
    <Alert className="rounded-xl border-attendance-present/30 bg-attendance-present/8 text-attendance-present">
      <CheckCircle2Icon className="size-4" />
      <AlertTitle>Berhasil</AlertTitle>
      <AlertDescription className="text-attendance-present/80">
        {banner.message}
      </AlertDescription>
    </Alert>
  ) : null

  if (isHoliday && !hasCheckedIn && !activeRoleTab) {
    return (
      <div className="flex flex-col gap-3.5 px-4 pt-3 pb-6">
        <HolidayHero portal={portal} now={now} />

        {bannerBlock}
      </div>
    )
  }

  // Halaman peran (sekretaris) dibuka dari kartu Beranda
  if (isSekretaris && activeRoleTab === "kelas") {
    return <CaptainTab portal={portal} onBack={() => setActiveRoleTab(null)} />
  }
  if (isSekretaris && activeRoleTab === "rekapguru") {
    return <SekretarisTab portal={portal} onBack={() => setActiveRoleTab(null)} />
  }
  if (isOsis && activeRoleTab === "piket") {
    return (
      <div className="flex min-h-svh flex-col">
        <PiketMobile embedded />
      </div>
    )
  }

  if (hasCheckedIn) {
    return (
      <div className="flex flex-col gap-3.5 px-4 pt-2 pb-6">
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

        {isSekretaris || isOsis ? (
          <RoleQuickActions
            isSekretaris={isSekretaris}
            isOsis={isOsis}
            onSelect={(tab) => setActiveRoleTab(tab)}
          />
        ) : null}

        <SchoolInfoCard portal={portal} />

        <RecentActivityCard
          entries={historyData?.history.slice(0, 5) ?? []}
          onSeeAll={onOpenHistory}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-2 pb-6">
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

      {isSekretaris || isOsis ? (
        <RoleQuickActions
          isSekretaris={isSekretaris}
          isOsis={isOsis}
          onSelect={(tab) => setActiveRoleTab(tab)}
        />
      ) : null}
    </div>
  )
}

// Kartu aksi cepat per peran — pengganti menu nav peran
function RoleQuickActions({
  isSekretaris,
  isOsis,
  onSelect,
}: {
  isSekretaris: boolean
  isOsis: boolean
  onSelect: (tab: "kelas" | "rekapguru" | "piket") => void
}) {
  const actions = [
    ...(isSekretaris
      ? [
          {
            key: "kelas" as const,
            label: "Absen Kelas",
            desc: "Catat kehadiran kelas",
            icon: SchoolIcon,
            ico: "",
          },
          {
            key: "rekapguru" as const,
            label: "Rekap Guru",
            desc: "Rekap kehadiran guru",
            icon: BookOpenIcon,
            ico: "a-ico-blue",
          },
        ]
      : []),
    ...(isOsis
      ? [
          {
            key: "piket" as const,
            label: "Piket OSIS",
            desc: "Modul piket OSIS",
            icon: ShieldAlertIcon,
            ico: "a-ico-amber",
          },
        ]
      : []),
  ]

  return (
    <section>
      <p className="a-lbl">
        {isSekretaris && isOsis
          ? "Tugas Organisasi"
          : isOsis
            ? "Tugas OSIS"
            : "Tugas Sekretaris"}
      </p>
      <div className="mt-2.5 grid grid-cols-2 gap-3">
        {actions.map((action) => {
          const Icon = action.icon
          return (
            <button
              key={action.key}
              type="button"
              onClick={() => onSelect(action.key)}
              className="a-card flex flex-col items-start gap-2 p-4 text-left transition-transform active:scale-[0.98]"
            >
              <span className={cn("a-ico", action.ico)}>
                <Icon className="size-4" />
              </span>
              <span className="text-[13.5px] font-bold tracking-tight text-foreground">
                {action.label}
              </span>
              <span className="text-[11px] leading-4 font-medium text-muted-foreground">
                {action.desc}
              </span>
            </button>
          )
        })}
      </div>
    </section>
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
    <header className="flex items-center gap-3 pt-2">
      <button
        type="button"
        onClick={onOpenProfile}
        aria-label="Buka profil"
        className="shrink-0 rounded-full transition active:scale-95"
      >
        <Avatar className="size-11 ring-2 ring-primary ring-offset-2 ring-offset-background">
          {portal.student.photo ? (
            <AvatarImage src={portal.student.photo} alt={portal.student.name} />
          ) : null}
          <AvatarFallback className="bg-c-navy-soft text-xs font-bold text-c-navy">
            {initials}
          </AvatarFallback>
        </Avatar>
      </button>

      <div className="min-w-0 flex-1">
        <p className="a-lbl">Selamat datang</p>
        <div className="mt-1 flex items-center gap-2">
          <h1 className="truncate text-[17px] font-bold tracking-tight text-foreground">
            {portal.student.name}
          </h1>
          <span className="a-mono shrink-0 rounded-md bg-c-navy-soft px-1.5 py-0.5 text-[10px] font-semibold text-c-navy">
            {portal.student.classroom}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenProfile}
        aria-label="Buka profil"
        className="a-ico shrink-0 transition-transform active:scale-95"
      >
        <UserRoundIcon className="size-4" />
      </button>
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
    <section className="a-card">
      <div className="flex items-start justify-between gap-2.5 px-5 pt-[15px] pb-4">
        <div className="min-w-0">
          <p className="a-lbl">Hari ini</p>
          <p className="mt-1.5 text-sm font-semibold text-foreground">
            {formatShortDate(portal.today)}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <span
              className={cn(
                "a-ico size-10 shrink-0",
                isHoliday
                  ? "a-ico-amber"
                  : hasCheckedIn
                    ? "a-ico-teal"
                    : "a-ico-pink"
              )}
            >
              <PillIcon className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="a-lbl">Status Presensi</p>
              <p className="mt-0.5 text-[15px] leading-6 font-bold tracking-tight whitespace-nowrap text-foreground">
                {pill.label}
              </p>
            </div>
          </div>
        </div>
        <div className="text-right">
          <p className="a-lbl">Waktu WIB</p>
          <p className="a-num mt-2 text-[25px] text-foreground">
            {hour}
            <span className="text-muted-foreground">:</span>
            {minute}
            <span className="text-muted-foreground">:</span>
            {second}
          </p>
          {hasCheckedIn ? (
            <span
              className={cn(
                "a-status mt-2.5 justify-end",
                lateMinutes > 0
                  ? "text-attendance-sick"
                  : "text-attendance-present"
              )}
            >
              <i />
              {lateMinutes > 0 ? `Telat ${lateMinutes}m` : "Tepat waktu"}
            </span>
          ) : null}
        </div>
      </div>

      {hasCheckedIn && attendanceTime ? (
        <>
          <div className="a-perf" />
          <p className="a-mono px-5 py-3.5 text-[11.5px] text-muted-foreground">
            Tercatat pukul {attendanceTime} WIB
          </p>
        </>
      ) : isHoliday && portal.holiday?.name ? (
        <>
          <div className="a-perf" />
          <p className="px-5 py-3.5 text-[11.5px] font-medium text-muted-foreground">
            {portal.holiday.name}
          </p>
        </>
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
    <section className="a-card">
      <div className="flex items-start justify-between gap-4 px-5 pt-[15px] pb-4">
        <div>
          <p className="a-lbl">Rangkuman Presensi</p>
          <p className="mt-1 text-[15px] font-bold tracking-tight text-foreground">
            {monthLabel}
          </p>
        </div>
        <div className="inline-flex overflow-hidden rounded-lg border border-border">
          <button
            type="button"
            onClick={() => setSelectedMonth(addMonths(selectedMonth, -1))}
            aria-label="Bulan sebelumnya"
            className="flex h-7 w-[30px] items-center justify-center bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeftIcon className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))}
            disabled={!canGoNext}
            aria-label="Bulan berikutnya"
            className="flex h-7 w-[30px] items-center justify-center border-l border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
          >
            <ChevronRightIcon className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="flex gap-3.5 px-5 pb-3.5">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex-1 animate-pulse">
                <div className="h-5 w-8 rounded bg-muted" />
                <div className="mt-1.5 h-2 w-10 rounded bg-muted" />
                <div className="a-bar-track mt-2" />
              </div>
            ))
          : summaryItems.map((item) => {
              const count = monthSummary[item.key]
              const isEmpty = count === 0
              return (
                <div key={item.key} className="flex-1">
                  <p
                    className={cn(
                      "a-mono text-[19px] leading-none font-bold tracking-tight",
                      isEmpty
                        ? "text-muted-foreground"
                        : statTextClass[summaryTone[item.key]]
                    )}
                  >
                    {count}
                  </p>
                  <p className="a-bar-key mt-0.5">{item.label}</p>
                  <span
                    className={cn(
                      "a-bar-track mt-2 block",
                      !isEmpty && statBarClass[summaryTone[item.key]]
                    )}
                  />
                </div>
              )
            })}
      </div>
    </section>
  )
}

function SchoolInfoCard({ portal }: { portal: StudentPortal }) {
  const rows = [
    { k: "Alamat", v: SCHOOL_INFO.address },
    { k: "Kelas", v: portal.student.classroom },
    { k: "Wali Kelas", v: portal.student.homeroom },
  ]

  return (
    <section className="a-card">
      <div className="flex items-center gap-3 px-5 pt-[15px] pb-4">
        <span className="a-ico a-ico-blue shrink-0">
          <Building2Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="a-lbl">Sekolah</p>
          <p className="mt-0.5 truncate text-sm font-bold tracking-tight text-foreground">
            {SCHOOL_INFO.name}
          </p>
        </div>
      </div>

      <div className="a-perf" />

      <div className="px-5 pt-1 pb-2">
        {rows.map((row) => (
          <div
            key={row.k}
            className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-b-0"
          >
            <span className="a-bar-key">{row.k}</span>
            <span className="truncate text-xs font-semibold text-foreground">
              {row.v}
            </span>
          </div>
        ))}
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
      <header className="flex items-baseline justify-between gap-3">
        <p className="a-lbl">Riwayat Terbaru</p>
        <button
          type="button"
          onClick={onSeeAll}
          className="a-lbl inline-flex items-center gap-1 text-primary"
        >
          Lihat semua
          <ArrowUpRightIcon className="size-3" />
        </button>
      </header>

      {entries.length === 0 ? (
        <EditorialEmptyState
          icon={HistoryIcon}
          title="Belum ada riwayat"
          description="Absensi pertamamu akan muncul di sini setelah melakukan presensi datang."
        />
      ) : (
        <ul className="mt-0.5">
          {entries.map((entry) => (
            <HistoryCard
              key={entry.id}
              entry={entry}
              onZoom={() => {
                /* beranda: zoom tidak dibuka */
              }}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function AbsenHeader() {
  return (
    <header className="flex items-center justify-between gap-3 pt-2">
      <div>
        <p className="a-lbl">Presensi Datang</p>
        <h1 className="mt-1.5 text-[22px] leading-tight font-bold tracking-tight text-foreground">
          Absen di mana saja.
        </h1>
      </div>
      <span className="a-mono shrink-0 rounded-md border border-border px-2 py-1 text-[10px] font-semibold text-muted-foreground">
        REKAPIN
      </span>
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
    <section className="a-card">
      {/* Jam besar monospace */}
      <div className="px-5 pt-[15px] pb-4 text-center">
        <p className="a-lbl">Waktu Sekarang (WIB)</p>
        <p className="a-num mt-2 text-[44px] text-foreground">
          {hour}
          <span className="text-muted-foreground">:</span>
          {minute}
          <span className="text-muted-foreground">:</span>
          {second}
        </p>
        <p className="mt-2 text-xs font-medium text-muted-foreground">
          {formatShortDate(portal.today)}
        </p>
      </div>

      {isHoliday ? (
        <div className="flex flex-col items-center gap-3 px-5 pb-5">
          <HolidayIllustration />
          <div className="text-center">
            <p className="text-[15px] font-bold tracking-tight text-foreground">
              {portal.holiday?.name || "Hari Libur"}
            </p>
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">
              Absensi tidak aktif hari ini
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex justify-center px-5">
            <span className={cn("a-status", statusPill.tone)}>
              <i />
              {statusPill.label}
            </span>
          </div>
          <div className="mt-4">
            <SchoolIllustration />
          </div>
        </>
      )}

      <div className="a-perf" />

      <ul className="px-5 pt-1 pb-2">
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
        <div className="space-y-2.5 px-5 pt-2 pb-5">
          {/* Status lokasi */}
          {locationState !== "idle" ? (
            <div
              className={cn(
                "flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-semibold",
                locationState === "inside" &&
                  "border-attendance-present/30 bg-attendance-present/8 text-attendance-present",
                locationState === "outside" &&
                  "border-destructive/30 bg-destructive/8 text-destructive",
                locationState === "checking" &&
                  "border-border bg-secondary text-muted-foreground",
                locationState === "error" &&
                  "border-destructive/30 bg-destructive/8 text-destructive"
              )}
            >
              <span className="flex items-center gap-2">
                <StatusIcon className="size-4" />
                {statusPill.label}
              </span>
              {locationState === "checking" ? (
                <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : locationDistance !== null ? (
                <span className="a-mono">{locationDistance} m</span>
              ) : null}
            </div>
          ) : null}

          {/* Cek lokasi */}
          {locationState !== "inside" ? (
            <button
              type="button"
              onClick={onCheckLocation}
              disabled={locationState === "checking"}
              className="a-btn flex w-full items-center justify-center gap-2 transition-transform active:scale-[0.99]"
            >
              {locationState === "checking" ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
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
            </button>
          ) : null}

          {/* Absen — aktif hanya jika lokasi sesuai */}
          <button
            type="button"
            onClick={onCheckIn}
            disabled={
              buttonState.disabled || locationState !== "inside" || isCheckingIn
            }
            className="a-btn flex w-full items-center justify-center gap-2 transition-transform active:scale-[0.99]"
          >
            <ButtonIcon className="size-4" />
            {isCheckingIn
              ? "Menyimpan absensi..."
              : locationState === "inside"
                ? "Absen Datang Sekarang"
                : "Cek lokasi untuk mengaktifkan absen"}
          </button>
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
    <div className="flex flex-col gap-3.5">
      <section className="a-card">
        {/* Top: pill libur + jam */}
        <div className="flex items-center justify-between gap-3 px-5 pt-[15px] pb-4">
          <span className="a-status text-primary">
            <i />
            {pillLabel}
          </span>
          <span className="a-num text-[22px] text-foreground">
            {hour}
            <span className="text-muted-foreground">:</span>
            {minute}
            <span className="text-muted-foreground">:</span>
            {second}
          </span>
        </div>

        <HolidayIllustration />

        <div className="px-5 pt-4 pb-3.5 text-center">
          <p className="a-lbl">Selamat Libur</p>
          <h2 className="mt-1.5 text-[26px] leading-tight font-bold tracking-tight text-balance text-foreground">
            {holidayName}
          </h2>
          <p className="mt-1.5 text-xs font-medium text-muted-foreground">
            {formatShortDate(portal.today)}
          </p>
        </div>

        <div className="a-perf" />

        <div className="flex items-start gap-3 px-5 pt-4 pb-3.5">
          <span className="a-ico a-ico-amber shrink-0">
            <SparklesIcon className="size-4" />
          </span>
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
      </section>

      <section className="a-card">
        <div className="flex items-start gap-3 px-5 py-[18px]">
          <span className="a-ico a-ico-blue shrink-0">
            <Building2Icon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="a-lbl">Sekolah</p>
            <p className="mt-0.5 truncate text-sm font-semibold tracking-tight text-foreground">
              {SCHOOL_INFO.name}
            </p>
            <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
              {SCHOOL_INFO.address}
            </p>
          </div>
        </div>
      </section>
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
    <li className="flex items-center gap-3 border-b border-border py-3 last:border-b-0">
      <span className="a-ico shrink-0">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="a-bar-key">{label}</p>
        <p className="mt-0.5 truncate text-[13px] font-semibold text-foreground">
          {value}
        </p>
      </div>
    </li>
  )
}

function SchoolIllustration() {
  return (
    <Image
      src="/img/school.webp"
      alt="Ilustrasi sekolah dengan pin lokasi"
      width={1280}
      height={677}
      priority
      className="h-auto w-full object-contain"
    />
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
      tone: "text-primary",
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
      tone: "text-attendance-present",
    }
  }
  if (locationState === "checking") {
    return {
      label: "Mengecek lokasi…",
      icon: LocateFixedIcon,
      tone: "text-muted-foreground",
    }
  }
  if (locationState === "inside") {
    return {
      label: "Anda berada dalam area sekolah",
      icon: CheckCircle2Icon,
      tone: "text-attendance-present",
    }
  }
  if (locationState === "outside") {
    return {
      label:
        locationDistance !== null
          ? `Di luar radius (${locationDistance} m)`
          : "Di luar radius sekolah",
      icon: XCircleIcon,
      tone: "text-destructive",
    }
  }
  if (locationState === "error") {
    return {
      label: "Izinkan akses GPS",
      icon: XCircleIcon,
      tone: "text-destructive",
    }
  }
  return {
    label: "Tekan Cek Lokasi untuk verifikasi",
    icon: InfoIcon,
    tone: "text-muted-foreground",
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

const summaryTone: Record<(typeof summaryItems)[number]["key"], StatTone> = {
  hadir: "present",
  sakit: "sick",
  izin: "permission",
  alfa: "absent",
}

/* Mockup A — warna garis/petak per status */
const statBarClass: Record<StatTone, string> = {
  present: "bg-attendance-present",
  sick: "bg-attendance-sick",
  permission: "bg-attendance-permission",
  absent: "bg-destructive",
}

/* angka statistik ikut warna status */
const statTextClass: Record<StatTone, string> = {
  present: "text-attendance-present",
  sick: "text-attendance-sick",
  permission: "text-attendance-permission",
  absent: "text-destructive",
}

type HistoryFilter = "semua" | "hadir" | "sakit" | "izin" | "alfa"

const historyFilters: { key: HistoryFilter; label: string }[] = [
  { key: "semua", label: "Semua" },
  { key: "hadir", label: "Hadir" },
  { key: "sakit", label: "Sakit" },
  { key: "izin", label: "Izin" },
  { key: "alfa", label: "Alfa" },
]

/* Peta kehadiran harian: 1 petak per tanggal dalam bulan terpilih */
function buildDayCells(month: string, history: StudentHistoryEntry[]) {
  const [year, mon] = month.split("-").map(Number)
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate()

  const byDay = new Map<number, StudentHistoryEntry>()
  for (const entry of history) {
    const day = Number(String(entry.date).slice(8, 10))
    if (day) byDay.set(day, entry)
  }

  return Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1
    const entry = byDay.get(day)
    const weekday = new Date(Date.UTC(year, mon - 1, day)).getUTCDay()
    const isWeekend = weekday === 0 || weekday === 6

    if (!entry) {
      return {
        day,
        tone: null as StatTone | null,
        label: isWeekend ? "Libur" : "Tidak ada catatan",
      }
    }

    const status = entry.status.toLowerCase()
    const tone: StatTone | null =
      status === "hadir"
        ? "present"
        : status === "sakit"
          ? "sick"
          : status === "izin"
            ? "permission"
            : status === "alfa"
              ? "absent"
              : null

    return { day, tone, label: entry.status }
  })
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
  const [filter, setFilter] = useState<HistoryFilter>("semua")
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null)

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

  const dayCells = useMemo(
    () => buildDayCells(selectedMonth, history),
    [selectedMonth, history]
  )

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-3 pb-6">
      {/* Topbar */}
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke beranda"
          className="flex size-9 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <p className="text-[15px] font-bold tracking-tight text-foreground">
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
      </header>

      {/* KARTU ABSEN */}
      <section className="a-card">
        <div className="flex items-start justify-between gap-4 px-5 pt-[15px] pb-4">
          <div>
            <p className="a-lbl">Kehadiran</p>
            <p className="a-num mt-1.5 text-[52px] text-foreground">
              {attendanceRate}
              <span className="text-[20px] font-semibold tracking-normal text-muted-foreground">
                %
              </span>
            </p>
            <p className="mt-1.5 text-xs font-medium text-muted-foreground">
              {summary.hadir} dari {totalDays} hari sekolah
            </p>
          </div>
          <div className="text-right">
            <p className="a-lbl">Periode</p>
            <p className="mt-0.5 text-[13px] font-bold text-foreground">
              {formatMonthLabel(selectedMonth)}
            </p>
            <div className="mt-2 inline-flex overflow-hidden rounded-lg border border-border">
              <button
                type="button"
                onClick={() => setSelectedMonth(addMonths(selectedMonth, -1))}
                aria-label="Bulan sebelumnya"
                className="flex h-7 w-[30px] items-center justify-center bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ChevronLeftIcon className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))}
                disabled={!canGoNext}
                aria-label="Bulan berikutnya"
                className="flex h-7 w-[30px] items-center justify-center border-l border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
              >
                <ChevronRightIcon className="size-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* 4 bar statistik = filter */}
        <div className="flex gap-3.5 px-5 pb-4">
          {summaryItems.map((item) => {
            const isActive = filter === item.key
            const count = summary[item.key]
            const isEmpty = count === 0
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setFilter(isActive ? "semua" : (item.key as HistoryFilter))
                }
                aria-pressed={isActive}
                className="flex-1 text-left"
              >
                <p
                  className={cn(
                    "a-mono text-[19px] leading-none font-bold tracking-tight",
                    isEmpty
                      ? "text-muted-foreground"
                      : statTextClass[summaryTone[item.key]]
                  )}
                >
                  {count}
                </p>
                <p className="a-bar-key mt-0.5">{item.label}</p>
                <span
                  className={cn(
                    "a-bar-track mt-2 block",
                    !isEmpty && statBarClass[summaryTone[item.key]],
                    isActive && "h-[5px]"
                  )}
                />
              </button>
            )
          })}
        </div>

        <div className="a-perf" />

        {/* Peta kehadiran harian */}
        <div className="px-5 pt-3.5 pb-3.5">
          <p className="a-lbl">Peta Kehadiran Harian</p>
          <div className="mt-2.5 grid grid-cols-11 gap-[5px]">
            {dayCells.map((cell) => (
              <span
                key={cell.day}
                title={`${cell.day} — ${cell.label}`}
                data-off={cell.tone === null ? "true" : undefined}
                className={cn("a-cell", cell.tone && statBarClass[cell.tone])}
              />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-3.5">
            <StatusLegend label="Hadir" tone="present" />
            <StatusLegend label="Sakit" tone="sick" />
            <StatusLegend label="Izin" tone="permission" />
            <StatusLegend label="Alfa" tone="absent" />
          </div>
        </div>
      </section>

      {/* Daftar catatan */}
      <section>
        <div className="flex items-baseline justify-between gap-2">
          <p className="a-lbl">
            {filter === "semua"
              ? `${history.length} Catatan`
              : `${filteredHistory.length} ${filter}`}
          </p>
          {filter !== "semua" ? (
            <button
              type="button"
              onClick={() => setFilter("semua")}
              className="a-lbl text-primary"
            >
              Reset filter
            </button>
          ) : (
            <p className="a-lbl">Urut terbaru</p>
          )}
        </div>

        <div className="a-seg mt-3 grid-cols-5" role="tablist">
          {historyFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              data-active={filter === f.key ? "true" : "false"}
              className="a-seg-btn"
            >
              <span>{f.label}</span>
              <span>
                {f.key === "semua"
                  ? history.length
                  : summary[f.key as keyof typeof summary]}
              </span>
            </button>
          ))}
        </div>

        {error ? (
          <Alert variant="destructive" className="mt-4 rounded-xl">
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
          <ul className="mt-0.5">
            {filteredHistory.map((entry) => (
              <HistoryCard
                key={entry.id}
                entry={entry}
                onZoom={(url) => setZoomPhoto(url)}
              />
            ))}
          </ul>
        )}
      </section>

      {zoomPhoto ? (
        <PhotoViewer url={zoomPhoto} onClose={() => setZoomPhoto(null)} />
      ) : null}
    </div>
  )
}

function HistoryCard({
  entry,
  onZoom,
}: {
  entry: StudentHistoryEntry
  onZoom: (url: string) => void
}) {
  const meta = getHistoryMeta(entry)
  const stat = toneToStat(meta.tone)
  const { day, month, weekday } = splitEntryDate(entry.date)
  const [open, setOpen] = useState(false)
  const hasPhoto = Boolean(entry.photo_url)

  return (
    <li className="border-b border-border last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "flex w-full items-center gap-3.5 py-3 text-left transition-colors",
          hasPhoto ? "active:bg-muted/40" : "cursor-default"
        )}
      >
        <div className="text-center">
          <p className="a-mono text-[17px] leading-none font-bold tracking-tight text-foreground">
            {day}
          </p>
          <p className="a-bar-key mt-[3px]">{month}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold text-foreground">
            {weekday}
          </p>
          <p className="a-mono mt-0.5 truncate text-[11.5px] text-muted-foreground">
            {meta.timeLabel}
          </p>
        </div>
        <span className={cn("a-status shrink-0", statTextClass[stat])}>
          <i />
          {meta.label}
        </span>
        {hasPhoto ? (
          <ChevronDownIcon
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180"
            )}
          />
        ) : null}
      </button>

      {/* Thumbnail foto wajah saat presensi */}
      {hasPhoto ? (
        <div
          className={cn(
            "grid transition-all duration-200 ease-out",
            open ? "grid-rows-[1fr] pb-3.5" : "grid-rows-[0fr]"
          )}
        >
          <div className="overflow-hidden">
            <div className="flex items-start gap-3 pl-[52px] pr-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={entry.photo_url!}
                alt={`Foto presensi ${day} ${month}`}
                loading="lazy"
                className="size-20 shrink-0 rounded-xl border border-border object-cover"
              />
              <div className="min-w-0 pt-0.5">
                <p className="text-[11px] leading-4 font-medium text-muted-foreground">
                  Foto selfie saat presensi
                  {entry.late_minutes != null && entry.late_minutes > 0
                    ? ` · telat ${entry.late_minutes}m`
                    : ""}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onZoom(entry.photo_url!)
                  }}
                  className="mt-1.5 text-[11px] font-bold text-primary hover:underline"
                >
                  Lihat besar
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </li>
  )
}

/* Viewer foto layar penuh (dipakai HistoryCard) */
function PhotoViewer({ url, onClose }: { url: string; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-[calc(env(safe-area-inset-top)+24px)]"
      onClick={onClose}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt="Foto presensi diperbesar"
        className="max-h-full max-w-full rounded-xl object-contain"
      />
      <p className="mt-4 text-[11px] font-medium text-white/60">
        Ketuk di mana saja untuk menutup
      </p>
    </div>
  )
}

/* Pisah tanggal ISO jadi 21 / AGU / Jumat — tanpa Date UTC shift */
function splitEntryDate(value: string) {
  const raw = String(value).slice(0, 10)
  const [y, m, d] = raw.split("-").map(Number)
  const base = new Date(`${raw}T00:00:00+07:00`)

  return {
    day: String(d).padStart(2, "0"),
    month: new Intl.DateTimeFormat("id-ID", {
      month: "short",
      timeZone: "Asia/Jakarta",
    })
      .format(base)
      .replace(".", ""),
    weekday: new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      timeZone: "Asia/Jakarta",
    }).format(base),
    year: y,
    monthNum: m,
  }
}

function StatusLegend({ label, tone }: { label: string; tone: StatTone }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
      <span
        className={cn("size-2 shrink-0 rounded-sm", statBarClass[tone])}
        aria-hidden="true"
      />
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
    <div className="flex flex-col gap-3.5 px-4 pt-3 pb-6">
      {/* Topbar */}
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke beranda"
          className="flex size-9 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <p className="text-[15px] font-bold tracking-tight text-foreground">
          Detail Poin
        </p>
        <span className="size-9" aria-hidden="true" />
      </header>

      {/* KARTU POIN */}
      <section className="a-card">
        <div className="flex items-start justify-between gap-4 px-5 pt-[15px] pb-4">
          <div>
            <p className="a-lbl">Poin Total</p>
            <p className="a-num mt-1.5 text-[52px] text-foreground">
              {totalPoints > 0 ? "+" : ""}
              {totalPoints}
            </p>
            <p className="mt-1.5 text-xs font-medium text-muted-foreground">
              {combinedEntries.length} catatan tercatat
            </p>
          </div>
          <div className="text-right">
            <p className="a-lbl">Penilaian</p>
            <p className="mt-0.5 flex items-center justify-end gap-1.5 text-[13px] font-bold text-foreground">
              <ScoreIcon className="size-3.5 text-muted-foreground" />
              {scoreLabel}
            </p>
          </div>
        </div>

        <div className="flex gap-3.5 px-5 pb-4">
          <div className="flex-1">
            <p className="a-mono text-[19px] leading-none font-bold tracking-tight text-foreground">
              −{totalViolation}
            </p>
            <p className="a-bar-key mt-0.5">Pelanggaran</p>
            <span className="a-bar-track mt-2 block bg-destructive" />
          </div>
          <div className="flex-1">
            <p className="a-mono text-[19px] leading-none font-bold tracking-tight text-foreground">
              +{totalReward}
            </p>
            <p className="a-bar-key mt-0.5">Reward</p>
            <span className="a-bar-track mt-2 block bg-attendance-present" />
          </div>
        </div>

        <div className="a-perf" />

        <div className="flex px-5 pt-3.5 pb-3.5">
          <div className="flex-1">
            <p className="a-bar-key">Kejadian Pelanggaran</p>
            <p className="a-mono mt-1 text-[13px] font-semibold text-foreground">
              {data?.violations.length ?? 0}
            </p>
          </div>
          <div className="flex-1">
            <p className="a-bar-key">Kejadian Reward</p>
            <p className="a-mono mt-1 text-[13px] font-semibold text-foreground">
              {data?.rewards.length ?? 0}
            </p>
          </div>
        </div>
      </section>

      {/* Daftar */}
      <section>
        <div className="flex items-baseline justify-between gap-2">
          <p className="a-lbl">
            {filter === "semua"
              ? `${combinedEntries.length} Catatan`
              : `${filteredEntries.length} ${filter}`}
          </p>
          <p className="a-lbl">Urut terbaru</p>
        </div>

        <div className="a-seg mt-3 grid-cols-3" role="tablist">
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
          <ul className="mt-0.5">
            {filteredEntries.map((entry) => (
              <PointEntryCard key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </section>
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
      role="tab"
      aria-selected={active}
      onClick={onClick}
      data-active={active}
      className="a-seg-btn"
    >
      <span>{label}</span>
      <span>{count}</span>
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
  const { day, month } = splitEntryDate(entry.date)
  const sign = isViolation ? "−" : "+"

  return (
    <li className="a-row">
      <div className="text-center">
        <p className="a-mono text-[17px] leading-none font-bold tracking-tight text-foreground">
          {day}
        </p>
        <p className="a-bar-key mt-[3px]">{month}</p>
      </div>
      <div className="min-w-0">
        <p className="truncate text-[13.5px] font-semibold text-foreground">
          {entry.name}
        </p>
        <span
          className={cn(
            "a-status mt-1",
            isViolation ? "text-destructive" : "text-attendance-present"
          )}
        >
          <i />
          {isViolation ? "Pelanggaran" : "Reward"}
        </span>
      </div>
      <span
        className={cn(
          "a-mono shrink-0 text-[15px] font-bold",
          isViolation ? "text-destructive" : "text-attendance-present"
        )}
      >
        {sign}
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
    <div className="flex flex-1 flex-col gap-3.5 px-4 pt-3 pb-6">
      {/* Topbar */}
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke beranda"
          className="flex size-9 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <p className="text-[15px] font-bold tracking-tight text-foreground">
          Profil Siswa
        </p>
        <span className="size-9" aria-hidden="true" />
      </header>

      {/* KARTU IDENTITAS */}
      <section className="a-card">
        <div className="flex items-center gap-4 px-5 pt-[15px] pb-4">
          <div className="relative shrink-0">
            <div className="flex size-16 items-center justify-center overflow-hidden rounded-[14px] border-2 border-primary bg-secondary">
              {portal.student.photo ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={portal.student.photo}
                  alt={portal.student.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-xl font-bold text-foreground">
                  {initials}
                </span>
              )}
            </div>
            <button
              type="button"
              aria-label="Ubah foto"
              className="absolute -right-1.5 -bottom-1.5 flex size-7 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <PencilIcon className="size-3" />
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <p className="a-lbl">Siswa</p>
            <h2 className="mt-1 truncate text-[17px] font-bold tracking-tight text-foreground">
              {portal.student.name}
            </h2>
            <p className="a-mono mt-1 text-[11.5px] text-muted-foreground">
              NISN {portal.student.nis}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="a-mono rounded-md border border-border px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {portal.student.classroom}
              </span>
              {portal.student.is_chief ? (
                <span className="rounded-md border border-border px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                  Ketua Kelas
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="a-perf" />

        <div className="flex gap-3.5 px-5 pt-4 pb-3.5">
          <div className="flex-1">
            <p className="a-mono text-[19px] leading-none font-bold tracking-tight text-foreground">
              {attendanceRate}%
            </p>
            <p className="a-bar-key mt-0.5">Kehadiran</p>
            <span className="a-bar-track mt-2 block bg-attendance-present" />
          </div>
          <div className="flex-1">
            <p className="a-mono text-[19px] leading-none font-bold tracking-tight text-foreground">
              {portal.summary.hadir}
            </p>
            <p className="a-bar-key mt-0.5">Hari Hadir</p>
            <span className="a-bar-track mt-2 block bg-accent" />
          </div>
          <div className="flex-1">
            <p className="a-mono text-[19px] leading-none font-bold tracking-tight text-foreground">
              {portal.summary.alfa}
            </p>
            <p className="a-bar-key mt-0.5">Alfa</p>
            <span
              className={cn(
                "a-bar-track mt-2 block",
                portal.summary.alfa > 0 && "bg-destructive"
              )}
            />
          </div>
        </div>
      </section>

      {/* Data diri */}
      <section>
        <p className="a-lbl">Data Diri</p>
        <div className="a-card mt-2 px-5 pt-1 pb-2">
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
      <div className="mt-auto pt-1">
        <button
          type="button"
          onClick={onLogout}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-destructive/35 bg-transparent text-sm font-bold text-destructive transition-colors hover:bg-destructive/10"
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
    <div className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-b-0">
      <span className="a-bar-key flex items-center gap-2">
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
    <div className="border-b border-border py-3 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <span className="a-bar-key flex shrink-0 items-center gap-2">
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
    <div className="flex flex-col gap-3.5 px-4 pt-3 pb-24">
      {/* Topbar */}
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke beranda"
          className="flex size-9 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <p className="text-[15px] font-bold tracking-tight text-foreground">
          Absen Kelas
        </p>
        <span className="a-mono shrink-0 rounded-md border border-border px-1.5 py-1 text-[10px] font-semibold text-muted-foreground">
          {portal.student.classroom}
        </span>
      </header>

      {/* KARTU REKAP KELAS */}
      <section className="a-card">
        <div className="flex items-start justify-between gap-4 px-5 pt-[15px] pb-4">
          <div className="min-w-0">
            <p className="a-lbl">Tanggal Absensi</p>
            <p className="mt-1.5 text-[15px] font-bold tracking-tight text-foreground">
              {formatShortDate(selectedDate)}
            </p>
            <p className="mt-1.5 text-xs font-medium text-muted-foreground">
              {classmates.length} siswa terdaftar
            </p>
          </div>
          <div className="text-right">
            <p className="a-lbl">Belum Absen</p>
            <p className="a-num mt-1 text-[30px] text-foreground">
              {stats.belum}
            </p>
          </div>
        </div>

        <div className="flex gap-3 px-5 pb-4">
          {captainStatusOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() =>
                setFilter(filter === opt.value ? "semua" : opt.value)
              }
              className="flex-1 text-left"
            >
              <p className="a-mono text-[19px] leading-none font-bold tracking-tight text-foreground">
                {stats[opt.value]}
              </p>
              <p className="a-bar-key mt-0.5">{opt.label}</p>
              <span
                className={cn(
                  "a-bar-track mt-2 block",
                  filter === opt.value && "h-[4px]",
                  stats[opt.value] > 0 && statBarClass[captainToneKey[opt.value]]
                )}
              />
            </button>
          ))}
        </div>

        <div className="a-perf" />

        {/* Pilih tanggal */}
        <div className="flex items-center gap-2 px-5 pt-4 pb-3.5">
          <div className="relative flex-1">
            <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="date"
              value={selectedDate}
              max={portal.today}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="a-mono h-10 w-full rounded-lg border border-border bg-card pr-3 pl-9 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>
          <button
            type="button"
            data-active={selectedDate === portal.today}
            onClick={() => setSelectedDate(portal.today)}
            className="a-chip h-10"
          >
            Hari ini
          </button>
          <button
            type="button"
            data-active={selectedDate === yesterday}
            onClick={() => setSelectedDate(yesterday)}
            className="a-chip h-10"
          >
            Kemarin
          </button>
        </div>
      </section>

      {/* Cari + filter belum */}
      <div className="flex flex-col gap-2.5">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau NIS..."
            className="h-11 w-full rounded-xl border border-border bg-card pr-3 pl-9 text-sm font-medium text-foreground placeholder:text-muted-foreground/70 focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>

        <div className="a-seg grid-cols-3" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={filter === "semua"}
            data-active={filter === "semua"}
            onClick={() => setFilter("semua")}
            className="a-seg-btn"
          >
            <span>Semua</span>
            <span>{classmates.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === "belum"}
            data-active={filter === "belum"}
            onClick={() => setFilter(filter === "belum" ? "semua" : "belum")}
            className="a-seg-btn"
          >
            <span>Belum</span>
            <span>{stats.belum}</span>
          </button>
          {captainStatusOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={filter === opt.value}
              data-active={filter === opt.value}
              onClick={() =>
                setFilter(filter === opt.value ? "semua" : opt.value)
              }
              className="a-seg-btn"
            >
              <span>{opt.label}</span>
              <span>{stats[opt.value]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Aksi cepat */}
      {stats.belum > 0 ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={markAllHadir}
            className="h-10 flex-1 rounded-xl border border-attendance-present/35 bg-attendance-present/8 text-xs font-bold text-attendance-present transition-colors hover:bg-attendance-present/12"
          >
            Tandai Semua Hadir ({stats.belum})
          </button>
          {markedCount > 0 ? (
            <button
              type="button"
              onClick={clearAll}
              className="a-chip h-10"
            >
              Reset
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Daftar siswa */}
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
        <ul>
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

      {/* Bar simpan */}
      {markedCount > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[430px] px-4 pb-[calc(env(safe-area-inset-bottom)+4.5rem)]">
          <button
            type="button"
            onClick={submit}
            disabled={isSubmitting}
            className="a-btn flex w-full items-center justify-center gap-2 transition-transform active:scale-[0.99]"
          >
            {isSubmitting ? (
              <>
                <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Menyimpan…
              </>
            ) : (
              <>
                <CheckCircle2Icon className="size-4" />
                Simpan {markedCount} Perubahan
              </>
            )}
          </button>
        </div>
      ) : null}
    </div>
  )
}

/* peta status kelas → warna garis Mockup A */
const captainToneKey: Record<CaptainStatus, StatTone> = {
  hadir: "present",
  sakit: "sick",
  izin: "permission",
  alfa: "absent",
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
        "border-b border-border py-3.5 last:border-b-0",
        isChanged || isNew ? "border-l-2 border-l-primary pl-3" : ""
      )}
    >
      <div className="flex items-center gap-3">
        <span className="a-ico size-9 shrink-0 text-[11px] font-bold">
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold text-foreground">
            {classmate.name}
          </p>
          <p className="a-mono mt-0.5 truncate text-[11.5px] text-muted-foreground">
            {classmate.nis}
            {classmate.attendance_time
              ? ` · ${classmate.attendance_time} WIB`
              : null}
          </p>
        </div>
        {activeMeta && activeStatus ? (
          <span
            className={cn(
              "a-status shrink-0",
              statTextClass[captainToneKey[activeStatus]]
            )}
          >
            <i />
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
              data-active={isActive}
              className="a-chip flex h-9 items-center justify-center gap-1 rounded-lg"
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
}: {
  activeTab: StudentTab
  onTabChange: (tab: StudentTab) => void
}) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 mx-auto grid w-full max-w-[430px] grid-cols-5 border-t border-border bg-card/92 pt-[9px] pb-[calc(env(safe-area-inset-bottom)+9px)] backdrop-blur-xl">
      {studentTabs.map((tab) => {
        const Icon = tab.icon
        const isActive = activeTab === tab.value

        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onTabChange(tab.value)}
            aria-pressed={isActive}
            className={cn(
              "flex flex-col items-center gap-1 text-[9.5px] font-semibold transition-colors active:scale-95",
              isActive ? "text-c-navy" : "text-muted-foreground"
            )}
          >
            <span className={cn("relative", isActive && "a-tab-ind")}>
              <Icon className="size-[17px]" />
            </span>
            <span className="leading-none tracking-tight">{tab.label}</span>
          </button>
        )
      })}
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
      ? "text-muted-foreground"
      : tone === "destructive"
        ? "text-destructive"
        : tone === "present"
          ? "text-attendance-present"
          : tone === "sick"
            ? "text-attendance-sick"
            : "text-attendance-permission"

  return (
    <div className="mt-2 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-11 text-center">
      <div
        className={cn(
          "a-ico size-12 rounded-xl",
          tone === "muted" ? "" : cn("bg-transparent", toneClass)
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
    <div className="mt-1.5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="a-row animate-pulse">
          <div className="mx-auto h-8 w-8 rounded bg-muted" />
          <div className="space-y-2">
            <div className="h-3.5 w-1/2 rounded bg-muted" />
            <div className="h-3 w-1/3 rounded bg-muted" />
          </div>
          <div className="h-3.5 w-12 rounded bg-muted" />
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
    // Kamera vertikal penuh layar seperti aplikasi kamera HP
    <div className="fixed inset-0 z-50 mx-auto flex max-w-[430px] flex-col bg-black">
      {/* Bar atas */}
      <div className="flex shrink-0 items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-3">
        <p className="text-[13px] font-bold tracking-tight text-white">
          {captured ? "Foto Siap" : "Foto Wajah untuk Absen"}
        </p>
        <button
          onClick={onCancel}
          aria-label="Tutup kamera"
          className="flex size-9 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-white transition active:scale-95"
        >
          ✕
        </button>
      </div>

      {/* Viewport 3:4 — bingkai vertikal seperti kamera HP */}
      <div className="relative mx-auto aspect-[3/4] w-full max-w-[430px] flex-1 overflow-hidden bg-black">
        {camError ? (
          <div className="absolute inset-0 flex items-center justify-center px-8">
            <div className="rounded-2xl border border-destructive/40 bg-black/60 p-5 text-center backdrop-blur">
              <CameraOffIcon className="mx-auto size-7 text-destructive" />
              <p className="mt-2.5 text-[13px] leading-relaxed font-medium text-white">
                {camError}
              </p>
              <button
                onClick={onCancel}
                className="mt-4 h-11 w-full rounded-xl bg-white px-4 text-sm font-bold text-black active:scale-[0.98]"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : captured ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={captured.url}
            alt="Selfie absensi"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 h-full w-full scale-x-[-1] object-cover"
            />
            {/* Bingkai oval panduan wajah */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="aspect-[3/4] h-[62%] rounded-[50%] border-2 border-dashed border-white/50" />
            </div>
            {/* Top & bottom shade ala kamera HP */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/55 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/55 to-transparent" />
          </>
        )}
      </div>

      {/* Kontrol bawah gaya kamera HP */}
      <div className="shrink-0 px-6 pt-5 pb-[calc(env(safe-area-inset-bottom)+22px)]">
        {!camError && !captured ? (
          <>
            <p className="mb-4 text-center text-[11.5px] font-medium text-white/70">
              Posisikan wajah di dalam garis, lalu ketuk tombol kamera
            </p>
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={capture}
                disabled={starting}
                aria-label="Ambil foto"
                className="flex size-[74px] items-center justify-center rounded-full border-[3px] border-white active:scale-95 disabled:opacity-50"
              >
                <span className="size-[58px] rounded-full bg-white" />
              </button>
            </div>
          </>
        ) : captured ? (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={retake}
              className="h-12 flex-1 rounded-xl border border-white/30 text-sm font-bold text-white active:scale-[0.98]"
            >
              Ulangi
            </button>
            <button
              type="button"
              onClick={() => onConfirm(captured.blob)}
              className="h-12 flex-1 rounded-xl bg-white text-sm font-bold text-black active:scale-[0.98]"
            >
              Konfirmasi &amp; Absen
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
