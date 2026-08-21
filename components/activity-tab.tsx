"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import {
  ArrowLeftIcon,
  CalendarCheckIcon,
  CameraIcon,
  CheckCircle2Icon,
  ClockIcon,
  Loader2Icon,
  MapPinIcon,
  RefreshCwIcon,
  TargetIcon,
  TrendingUpIcon,
  XCircleIcon,
  ZapIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

interface ActivityItem {
  id: number
  name: string
  activity_date: string
  is_all_classes: boolean
  already_attended: boolean
  attendance_status: string | null
}

interface ActivityTabProps {
  studentId: number
  onBack: () => void
}

function formatTanggal(dateStr: string) {
  try {
    return new Date(`${dateStr}T00:00:00`).toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  } catch {
    return dateStr
  }
}

function formatTanggalShort(dateStr: string) {
  try {
    return new Date(`${dateStr}T00:00:00`).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  } catch {
    return dateStr
  }
}

function isHariIni(dateStr: string) {
  const today = new Date().toISOString().split("T")[0]
  return dateStr === today
}

function isMasaLalu(dateStr: string) {
  const today = new Date().toISOString().split("T")[0]
  return dateStr < today
}

function isMasaDepan(dateStr: string) {
  const today = new Date().toISOString().split("T")[0]
  return dateStr > today
}

function getCurrentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Browser tidak mendukung GPS/geolocation"))
      return
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    })
  })
}

function calcDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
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

export function ActivityTab({ studentId, onBack }: ActivityTabProps) {
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(true)
  const [checkingId, setCheckingId] = useState<number | null>(null)
  const [gpsState, setGpsState] = useState<
    "idle" | "checking" | "inside" | "outside" | "error"
  >("idle")
  const [gpsError, setGpsError] = useState("")
  const [gpsDistance, setGpsDistance] = useState<number | null>(null)
  const [cameraId, setCameraId] = useState<number | null>(null)
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [pendingLat, setPendingLat] = useState<number | null>(null)
  const [pendingLng, setPendingLng] = useState<number | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  async function load() {
    try {
      const res = await fetch(
        `/api/student-activity-activities?student_id=${studentId}`,
        { cache: "no-store" }
      )
      if (!res.ok) return
      const data = await res.json()
      setActivities(data.activities || [])
    } catch {
      toast.error("Gagal memuat daftar kegiatan")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [studentId])

  async function handleCheckIn(activityId: number) {
    setCheckingId(activityId)
    setGpsState("checking")
    setGpsError("")
    setGpsDistance(null)
    try {
      const position = await getCurrentPosition()
      const lat = position.coords.latitude
      const lng = position.coords.longitude
      const settingsRes = await fetch("/api/attendance-settings")
      const settings = await settingsRes.json()
      if (settings?.latitude && settings.longitude) {
        const dist = calcDistanceMeters(lat, lng, Number(settings.latitude), Number(settings.longitude))
        setGpsDistance(Math.round(dist))
        if (settings.is_gps_active && settings.radius !== null && dist > Number(settings.radius)) {
          setGpsState("outside")
          setGpsError(`Lokasi Anda di luar radius sekolah (${Math.round(dist)} m)`)
          return
        }
      }
      setGpsState("inside")
      setPendingLat(lat)
      setPendingLng(lng)
      setCameraId(activityId)
      setPhotoBlob(null)
      setPhotoPreview(null)
      setTimeout(() => startCamera(), 100)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal mengambil lokasi"
      setGpsState("error")
      setGpsError(msg)
      toast.error(msg)
    } finally {
      setCheckingId(null)
    }
  }

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
    } catch {
      toast.error("Gagal membuka kamera. Periksa izin kamera.")
    }
  }

  function stopCamera() {
    if (videoRef.current?.srcObject) {
      const s = videoRef.current.srcObject as MediaStream
      s.getTracks().forEach((t) => t.stop())
      videoRef.current.srcObject = null
    }
  }

  function closeCamera() {
    stopCamera()
    setCameraId(null)
    setPhotoBlob(null)
    setPhotoPreview(null)
    setPendingLat(null)
    setPendingLng(null)
  }

  function capturePhoto() {
    const v = videoRef.current
    const c = canvasRef.current
    if (!v || !c) return
    c.width = v.videoWidth
    c.height = v.videoHeight
    const ctx = c.getContext("2d")
    if (!ctx) return
    ctx.drawImage(v, 0, 0)
    c.toBlob((b) => {
      if (!b) return
      setPhotoBlob(b)
      setPhotoPreview(URL.createObjectURL(b))
      stopCamera()
    }, "image/jpeg", 0.8)
  }

  function retakePhoto() {
    setPhotoBlob(null)
    if (photoPreview) URL.revokeObjectURL(photoPreview)
    setPhotoPreview(null)
    setTimeout(() => startCamera(), 100)
  }

  async function confirmAttendance() {
    if (cameraId === null || pendingLat === null || pendingLng === null) return
    if (!photoBlob) {
      toast.error("Ambil foto wajah terlebih dahulu")
      return
    }
    setCheckingId(cameraId)
    try {
      const fd = new FormData()
      fd.append("student_id", String(studentId))
      fd.append("activity_id", String(cameraId))
      fd.append("latitude", String(pendingLat))
      fd.append("longitude", String(pendingLng))
      fd.append("photo", photoBlob, "selfie.jpg")
      const res = await fetch("/api/student-activity-attendance", { method: "POST", body: fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan kehadiran")
      toast.success("Kehadiran kegiatan berhasil dicatat")
      closeCamera()
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setCheckingId(null)
    }
  }

  const attended = activities.filter((a) => a.already_attended)
  const unattended = activities.filter((a) => !a.already_attended)
  const todayActivities = unattended.filter((a) => isHariIni(a.activity_date))
  const upcomingActivities = unattended.filter((a) => isMasaDepan(a.activity_date))
  const pastUnattended = unattended.filter((a) => isMasaLalu(a.activity_date))

  const totalKegiatan = activities.length
  const totalHadir = attended.length
  const persentase = totalKegiatan > 0 ? Math.round((totalHadir / totalKegiatan) * 100) : 0

  return (
    <div className="flex flex-1 flex-col px-5 pt-5 pb-6">
      {/* Header */}
      <div className="mb-5 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted"
        >
          <ArrowLeftIcon className="size-5" />
        </button>
        <div>
          <h1 className="text-lg font-bold tracking-tight">Kegiatan</h1>
          <p className="text-xs text-muted-foreground">Absensi kegiatan sekolah</p>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center gap-3 py-16">
          <div className="relative">
            <div className="size-10 animate-spin rounded-full border-3 border-primary border-t-transparent" />
            <CalendarCheckIcon className="absolute inset-0 m-auto size-4 text-primary" />
          </div>
          <p className="text-sm text-muted-foreground">Memuat kegiatan...</p>
        </div>
      ) : activities.length === 0 ? (
        /* Empty State */
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <div className="relative">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5">
              <CalendarCheckIcon className="size-8 text-primary/60" />
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold">Belum ada kegiatan</p>
            <p className="max-w-[240px] text-xs leading-relaxed text-muted-foreground">
              Kegiatan yang tersedia untuk kelas Anda akan muncul di sini.
              Pantau terus ya!
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Statistik */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-gradient-to-br from-blue-500/10 to-blue-500/5 p-3 text-center">
              <div className="mx-auto mb-1 flex size-8 items-center justify-center rounded-lg bg-blue-500/15">
                <TargetIcon className="size-4 text-blue-600 dark:text-blue-400" />
              </div>
              <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
                {totalKegiatan}
              </p>
              <p className="text-[10px] font-medium text-blue-600/70 dark:text-blue-400/70">
                Total
              </p>
            </div>
            <div className="rounded-xl bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 p-3 text-center">
              <div className="mx-auto mb-1 flex size-8 items-center justify-center rounded-lg bg-emerald-500/15">
                <CheckCircle2Icon className="size-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                {totalHadir}
              </p>
              <p className="text-[10px] font-medium text-emerald-600/70 dark:text-emerald-400/70">
                Hadir
              </p>
            </div>
            <div className="rounded-xl bg-gradient-to-br from-violet-500/10 to-violet-500/5 p-3 text-center">
              <div className="mx-auto mb-1 flex size-8 items-center justify-center rounded-lg bg-violet-500/15">
                <TrendingUpIcon className="size-4 text-violet-600 dark:text-violet-400" />
              </div>
              <p className="text-lg font-bold text-violet-600 dark:text-violet-400">
                {persentase}%
              </p>
              <p className="text-[10px] font-medium text-violet-600/70 dark:text-violet-400/70">
                Kehadiran
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-muted-foreground">
                Progres Kehadiran
              </p>
              <p className="text-xs font-bold text-primary">
                {totalHadir}/{totalKegiatan}
              </p>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-primary/70 transition-all duration-500"
                style={{ width: `${persentase}%` }}
              />
            </div>
          </div>

          {/* Hari Ini */}
          {todayActivities.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex size-5 items-center justify-center rounded-md bg-orange-500/15">
                  <ZapIcon className="size-3 text-orange-600 dark:text-orange-400" />
                </div>
                <p className="text-xs font-bold text-orange-600 dark:text-orange-400">
                  Hari Ini
                </p>
              </div>
              {todayActivities.map((a) => (
                <Card
                  key={a.id}
                  className="overflow-hidden border-orange-200/60 dark:border-orange-800/40"
                >
                  <CardContent className="flex items-center gap-3 p-3.5">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-sm">
                      <CalendarCheckIcon className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold leading-tight">{a.name}</p>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <ClockIcon className="size-3" />
                        <span>{formatTanggal(a.activity_date)}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-orange-600 dark:text-orange-400">
                        <MapPinIcon className="size-3" />
                        <span>Absen sekarang</span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      className="shrink-0 bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-sm hover:from-orange-600 hover:to-orange-700"
                      disabled={checkingId === a.id}
                      onClick={() => handleCheckIn(a.id)}
                    >
                      {checkingId === a.id ? (
                        <>
                          <Loader2Icon className="size-4 animate-spin" />
                        </>
                      ) : (
                        <>
                          <MapPinIcon className="size-4" />
                          Absen
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Belum Diabsen (selain hari ini) */}
          {(upcomingActivities.length > 0 || pastUnattended.length > 0) && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex size-5 items-center justify-center rounded-md bg-primary/15">
                  <ClockIcon className="size-3 text-primary" />
                </div>
                <p className="text-xs font-bold text-muted-foreground">
                  Belum Diabsen
                </p>
                <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                  {upcomingActivities.length + pastUnattended.length}
                </span>
              </div>
              {upcomingActivities.map((a) => (
                <Card key={a.id} className="border-dashed">
                  <CardContent className="flex items-center gap-3 p-3.5">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                      <CalendarCheckIcon className="size-5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-tight">{a.name}</p>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <ClockIcon className="size-3" />
                        <span>{formatTanggal(a.activity_date)}</span>
                      </div>
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-medium text-blue-600 dark:text-blue-400">
                        Akan datang
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={checkingId === a.id}
                      onClick={() => handleCheckIn(a.id)}
                    >
                      {checkingId === a.id ? (
                        <Loader2Icon className="size-4 animate-spin" />
                      ) : (
                        <MapPinIcon className="size-4" />
                      )}
                      Absen
                    </Button>
                  </CardContent>
                </Card>
              ))}
              {pastUnattended.map((a) => (
                <Card key={a.id}>
                  <CardContent className="flex items-center gap-3 p-3.5">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                      <CalendarCheckIcon className="size-5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-tight">{a.name}</p>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <ClockIcon className="size-3" />
                        <span>{formatTanggal(a.activity_date)}</span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={checkingId === a.id}
                      onClick={() => handleCheckIn(a.id)}
                    >
                      {checkingId === a.id ? (
                        <Loader2Icon className="size-4 animate-spin" />
                      ) : (
                        <MapPinIcon className="size-4" />
                      )}
                      Absen
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Sudah Diabsen */}
          {attended.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex size-5 items-center justify-center rounded-md bg-emerald-500/15">
                  <CheckCircle2Icon className="size-3 text-emerald-600 dark:text-emerald-400" />
                </div>
                <p className="text-xs font-bold text-muted-foreground">
                  Sudah Diabsen
                </p>
                <span className="ml-auto rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  {attended.length}
                </span>
              </div>
              {attended.map((a) => (
                <Card key={a.id} className="border-emerald-200/50 dark:border-emerald-800/30">
                  <CardContent className="flex items-center gap-3 p-3.5">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-sm">
                      <CheckCircle2Icon className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-tight">{a.name}</p>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <ClockIcon className="size-3" />
                        <span>{formatTanggal(a.activity_date)}</span>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      ✓ Hadir
                    </span>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* GPS Error */}
          {gpsState === "outside" && (
            <div className="flex items-start gap-2.5 rounded-xl border border-orange-200 bg-orange-50 p-3.5 dark:border-orange-800 dark:bg-orange-950">
              <div className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-orange-500/15">
                <XCircleIcon className="size-4 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <p className="text-xs font-semibold text-orange-700 dark:text-orange-300">
                  Lokasi di luar radius
                </p>
                <p className="mt-0.5 text-[11px] text-orange-600/80 dark:text-orange-400/80">
                  {gpsError}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
      {/* Modal Kamera */}
      {cameraId !== null && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 dark:bg-zinc-900">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-bold">Foto Wajah</p>
              <button onClick={closeCamera} className="rounded-full p-1 hover:bg-muted">
                <XCircleIcon className="size-5" />
              </button>
            </div>
            <div className="overflow-hidden rounded-xl bg-black">
              {!photoPreview ? (
                <video ref={videoRef} autoPlay playsInline muted className="h-64 w-full object-cover" />
              ) : (
                <img src={photoPreview} alt="Preview" className="h-64 w-full object-cover" />
              )}
              <canvas ref={canvasRef} className="hidden" />
            </div>
            <div className="mt-4 flex gap-2">
              {!photoPreview ? (
                <Button onClick={capturePhoto} className="flex-1">
                  <CameraIcon className="size-4" /> Ambil Foto
                </Button>
              ) : (
                <>
                  <Button variant="outline" onClick={retakePhoto} className="flex-1">
                    <RefreshCwIcon className="size-4" /> Ulangi
                  </Button>
                  <Button onClick={confirmAttendance} disabled={checkingId !== null} className="flex-1">
                    {checkingId !== null ? <Loader2Icon className="size-4 animate-spin" /> : <CheckCircle2Icon className="size-4" />}
                    Konfirmasi
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
