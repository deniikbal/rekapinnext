"use client"

import { useEffect, useMemo, useState, type FormEvent, useRef } from "react"
import dynamic from "next/dynamic"
import { toast } from "sonner"
import { CheckCircle2Icon } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type {
  BannerProps,
  LocationState,
  StudentHistoryResponse,
  StudentPortal,
  StudentTab,
} from "@/types/portal"
import {
  addMonths,
  calcDistanceMeters,
  getCurrentPosition,
  getGeoErrorMessage,
  getTodayDateInJakarta,
  storageKey,
} from "@/lib/portal-utils"

import { LoginView } from "@/components/portal/login-view"
import { HomeTab } from "@/components/portal/home-tab"
import {
  AbsenMainCard,
  AbsenHeader,
  HolidayHero,
  SelfieCameraModal,
} from "@/components/portal/attendance-section"
import { StudentHistoryTab } from "@/components/portal/history-tab"
import { PointsDetailTab } from "@/components/portal/points-tab"
import { StudentProfileTab } from "@/components/portal/profile-tab"
import { CaptainTab } from "@/components/portal/captain-tab"
import { StudentBottomNav } from "@/components/portal/shared"
import { AnimatedTab } from "@/components/portal/animated-tab"

const PiketMobile = dynamic(
  () => import("@/components/piket-mobile").then((m) => m.PiketMobile),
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
  () => import("@/components/sekretaris-tab").then((m) => m.SekretarisTab),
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
  () => import("@/components/activity-tab").then((m) => m.ActivityTab),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[320px] items-center justify-center text-sm text-muted-foreground">
        Memuat kegiatan...
      </div>
    ),
  }
)

const studentTabs: { key: StudentTab; label: string; icon: string }[] = [
  { key: "home", label: "Beranda", icon: "🏠" },
  { key: "attendance", label: "Absen", icon: "📋" },
  { key: "history", label: "Riwayat", icon: "📅" },
  { key: "points", label: "Poin", icon: "⭐" },
  { key: "profile", label: "Profil", icon: "👤" },
]

export default function Home() {
  const [portal, setPortal] = useState<StudentPortal | null>(null)
  const [nis, setNis] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [isCheckingIn, setIsCheckingIn] = useState(false)
  const [locationState, setLocationState] = useState<LocationState>("idle")
  const locationStateRef = useRef<LocationState>("idle")
  useEffect(() => {
    locationStateRef.current = locationState
  }, [locationState])
  const [locationDistance, setLocationDistance] = useState<number | null>(null)
  const [verifiedPosition, setVerifiedPosition] =
    useState<GeolocationCoordinates | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)

  // Restore session: dari localStorage, lalu segarkan data dari server (silent)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (!saved) return
      const parsed = JSON.parse(saved) as StudentPortal
      setPortal(parsed)
      void login(parsed.student.nis, { silent: true })
    } catch {
      /* skip */
    }
  }, [])

  // Auto-check lokasi setiap beranda dibuka/di-refresh (selama belum absen & bukan libur)
  const autoCheckDone = useRef(false)
  useEffect(() => {
    if (!portal || autoCheckDone.current) return
    if (portal.attendance) return
    if (portal.holiday?.isHoliday || portal.holiday?.isWeekend) return
    if (portal.attendance_control && !portal.attendance_control.active) return
    autoCheckDone.current = true

    async function autoCheck(retries = 1) {
      const ok = await handleCheckLocation()
      // Gagal ambil GPS (sering: HP lambat bangun sensor) -> coba lagi sekali
      if (!ok && locationStateRef.current === "error" && retries > 0) {
        setTimeout(() => void autoCheck(retries - 1), 1200)
      }
    }
    // Beri jeda kecil agar izin GPS sempat muncul sebelum render selesai
    setTimeout(() => void autoCheck(), 300)
  }, [portal])

  // Fallback: interaksi pertama siswa (tap mana pun) memicu ulang cek lokasi bila masih gagal
  useEffect(() => {
    if (locationState !== "error" && locationState !== "outside") return
    function retry() {
      void handleCheckLocation()
    }
    window.addEventListener("pointerdown", retry, { once: true })
    return () => window.removeEventListener("pointerdown", retry)
  }, [locationState])

  async function login(nisValue: string, opts?: { silent?: boolean }) {
    setIsLoading(true)
    setError("")
    setMessage("")
    try {
      const res = await fetch("/api/student-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nis: nisValue }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal login")
      const p: StudentPortal = data
      setPortal(p)
      localStorage.setItem(storageKey, JSON.stringify(p))
      if (!opts?.silent) setMessage("Login berhasil. Silakan lakukan absensi.")
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal login"
      setError(msg)
      toast.error(msg)
    } finally {
      setIsLoading(false)
    }
  }

  function handleLogout() {
    setPortal(null)
    setNis("")
    setError("")
    setMessage("")
    setLocationState("idle")
    setLocationDistance(null)
    localStorage.removeItem(storageKey)
  }

  async function handleCheckLocation(): Promise<boolean> {
    if (!portal) return false
    if (!navigator.geolocation) {
      setLocationState("error")
      setError("Browser tidak mendukung GPS/geolocation")
      return false
    }
    setLocationState("checking")
    setLocationDistance(null)
    setError("")
    setMessage("")
    try {
      const position = await getCurrentPosition()
      const { latitude, longitude } = position.coords
      setVerifiedPosition(position.coords)
      const settings = portal.settings
      // Tanpa titik acuan sekolah -> anggap diizinkan
      if (!settings?.latitude || !settings.longitude) {
        setLocationState("inside")
        setLocationDistance(null)
        return true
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
      return withinRadius
    } catch (err) {
      setVerifiedPosition(null)
      setLocationState("error")
      setError(
        err instanceof GeolocationPositionError
          ? getGeoErrorMessage(err)
          : "Gagal mendapatkan lokasi."
      )
      return false
    }
  }

  function handleCheckIn() {
    if (!portal) return
    // Wajib cek lokasi dulu
    if (locationState !== "inside" || !verifiedPosition) {
      setError(
        "Cek lokasi dulu. Jika Anda berada dalam area sekolah, tombol Absen akan aktif."
      )
      return
    }
    setCameraOpen(true)
  }

  async function handlePhotoConfirm(photoBlob: Blob | null) {
    setCameraOpen(false)
    if (!portal || !verifiedPosition) {
      setError("Sesi lokasi kedaluwarsa. Cek lokasi lagi lalu ulangi absen.")
      return
    }
    setIsCheckingIn(true)
    setError("")
    setMessage("")
    try {
      const form = new FormData()
      form.append("student_id", String(portal.student.id))
      form.append("latitude", String(verifiedPosition.latitude))
      form.append("longitude", String(verifiedPosition.longitude))
      if (photoBlob) form.append("photo", photoBlob, "selfie.jpg")
      const res = await fetch("/api/student-attendance", {
        method: "POST",
        body: form,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan absensi")
      await login(portal.student.nis, { silent: true })
      toast.success(
        data.distance === null
          ? "Absensi hadir berhasil disimpan."
          : `Absensi hadir berhasil disimpan. Jarak dari sekolah ${data.distance} meter.`,
        { description: new Date().toLocaleTimeString("id-ID") + " WIB" }
      )
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Gagal mengambil lokasi atau menyimpan absensi"
      )
    } finally {
      setIsCheckingIn(false)
    }
  }

  if (!portal) {
    return (
      <LoginView
        nis={nis}
        isLoading={isLoading}
        error={error}
        message={message}
        onNisChange={setNis}
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault()
          login(nis)
        }}
      />
    )
  }

  return (
    <AttendanceView
      portal={portal}
      isCheckingIn={isCheckingIn}
      onCheckIn={handleCheckIn}
      onCheckLocation={handleCheckLocation}
      onUpdateStudent={(patch2) =>
        setPortal((prev) =>
          prev
            ? {
                ...prev,
                ...patch2,
                student: { ...prev.student, ...patch2.student },
              }
            : prev
        )
      }
      locationState={locationState}
      locationDistance={locationDistance}
      onLogout={handleLogout}
      onPhoneChange={(phone) => {
        if (portal)
          setPortal({ ...portal, student: { ...portal.student, phone } })
      }}
      onAddressChange={(address) => {
        if (portal)
          setPortal({ ...portal, student: { ...portal.student, address } })
      }}
      onDobChange={(dob) => {
        if (portal)
          setPortal({ ...portal, student: { ...portal.student, dob } })
      }}
      banner={{ message, onDismiss: () => setMessage("") }}
      onPhotoConfirm={handlePhotoConfirm}
      cameraOpen={cameraOpen}
      onCameraCancel={() => {
        setCameraOpen(false)
        setVerifiedPosition(null)
      }}
    />
  )
}

function AttendanceView({
  portal,
  isCheckingIn,
  onCheckIn,
  onCheckLocation,
  onUpdateStudent,
  locationState,
  locationDistance,
  onLogout,
  onPhoneChange,
  onAddressChange,
  onDobChange,
  banner,
  onPhotoConfirm,
  cameraOpen,
  onCameraCancel,
}: {
  portal: StudentPortal
  isCheckingIn: boolean
  onCheckIn: () => void
  onCheckLocation: () => void
  onUpdateStudent: (patch2: {
    student: Partial<StudentPortal["student"]>
  }) => void
  locationState: LocationState
  locationDistance: number | null
  onLogout: () => void
  onPhoneChange: (phone: string | null) => void
  onAddressChange: (address: string | null) => void
  onDobChange: (dob: string | null) => void
  banner: BannerProps
  onPhotoConfirm: (photoBlob: Blob | null) => void
  cameraOpen: boolean
  onCameraCancel: () => void
}) {
  const [now, setNow] = useState(() => new Date())
  const [activeTab, setActiveTab] = useState<StudentTab>("home")
  const [historyData, setHistoryData] = useState<StudentHistoryResponse | null>(
    null
  )

  // Saat form absensi dinonaktifkan (saklar global / tanggal tanpa absen),
  // tab Absen dialihkan ke beranda — dashboard seperti setelah berhasil absen.
  const controlInactive = Boolean(
    portal.attendance_control && !portal.attendance_control.active
  )
  const effectiveTab: StudentTab =
    controlInactive && activeTab === "attendance" ? "home" : activeTab

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadHistory() {
      try {
        const res = await fetch(
          `/api/student-history?student_id=${portal.student.id}&month=${portal.today.slice(0, 7)}`
        )
        const data = await res.json()
        if (cancelled || !res.ok) return
        setHistoryData(data)
      } catch {
        /* skip */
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

  const initials = useMemo(() => {
    const parts = portal.student.name.split(" ").filter(Boolean)
    return parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : (parts[0]?.[0] ?? "-").toUpperCase()
  }, [portal.student.name])

  return (
    <div className="relative flex flex-1 flex-col pb-20">
      <AnimatedTab active={effectiveTab}>
        {effectiveTab === "home" ? (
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
        ) : effectiveTab === "attendance" ? (
          <div className="flex flex-col gap-3.5 px-4 pt-3 pb-6">
            <AbsenHeader />
            <AbsenMainCard
              portal={portal}
              now={now}
              hasCheckedIn={Boolean(portal.attendance)}
              isHoliday={Boolean(
                portal.holiday?.isHoliday || portal.holiday?.isWeekend
              )}
              controlStatus={portal.attendance_control ?? null}
              attendanceTime={portal.attendance?.attendance_time ?? null}
              lateMinutes={portal.attendance?.late_minutes ?? 0}
              isCheckingIn={isCheckingIn}
              locationState={locationState}
              locationDistance={locationDistance}
              onCheckLocation={onCheckLocation}
              onCheckIn={onCheckIn}
            />
            {portal.holiday?.isHoliday || portal.holiday?.isWeekend ? (
              <HolidayHero portal={portal} now={now} />
            ) : null}
          </div>
        ) : effectiveTab === "history" ? (
          <StudentHistoryTab
            portal={portal}
            onBack={() => setActiveTab("home")}
          />
        ) : effectiveTab === "points" ? (
          <PointsDetailTab
            portal={portal}
            onBack={() => setActiveTab("home")}
          />
        ) : effectiveTab === "profile" ? (
          <StudentProfileTab
            portal={portal}
            initials={initials}
            onBack={() => setActiveTab("home")}
            onLogout={onLogout}
            onPhoneChange={onPhoneChange}
            onAddressChange={onAddressChange}
            onDobChange={onDobChange}
            onPhotoChange={(photo) => onUpdateStudent({ student: { photo } })}
            onGoHistory={() => setActiveTab("history")}
          />
        ) : effectiveTab === "kegiatan" ? (
          <ActivityTab
            studentId={portal.student.id}
            onBack={() => setActiveTab("home")}
          />
        ) : effectiveTab === "notifikasi" ? (
          <PointsDetailTab
            portal={portal}
            onBack={() => setActiveTab("home")}
          />
        ) : effectiveTab === "kelas" &&
          portal.student.organization_role === "sekretaris" ? (
          <SekretarisTab portal={portal} onBack={() => setActiveTab("home")} />
        ) : effectiveTab === "piket" ? (
          <PiketMobile embedded />
        ) : effectiveTab === "captain" ? (
          <CaptainTab portal={portal} onBack={() => setActiveTab("home")} />
        ) : null}
      </AnimatedTab>

      <StudentBottomNav activeTab={effectiveTab} onTabChange={setActiveTab} />

      {banner.message ? (
        <div className="fixed inset-x-0 bottom-24 z-40 mx-auto flex max-w-[430px] items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-[var(--shadow-card)]">
          <CheckCircle2Icon className="mt-0.5 size-5 shrink-0 text-attendance-present" />
          <p className="text-[13px] leading-5 font-medium text-foreground">
            {banner.message}
          </p>
          <button
            onClick={banner.onDismiss}
            className="text-xs font-bold text-primary hover:underline"
          >
            Tutup
          </button>
        </div>
      ) : null}

      <SelfieCameraModal
        open={cameraOpen}
        onConfirm={onPhotoConfirm}
        onCancel={onCameraCancel}
      />
    </div>
  )
}
