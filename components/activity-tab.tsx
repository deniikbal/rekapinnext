"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import {
  ArrowLeftIcon,
  CalendarCheckIcon,
  CheckCircle2Icon,
  Loader2Icon,
  MapPinIcon,
  XCircleIcon,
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
        const dist = calcDistanceMeters(
          lat,
          lng,
          Number(settings.latitude),
          Number(settings.longitude)
        )
        setGpsDistance(Math.round(dist))

        if (
          settings.is_gps_active &&
          settings.radius !== null &&
          dist > Number(settings.radius)
        ) {
          setGpsState("outside")
          setGpsError(
            `Lokasi Anda di luar radius sekolah (${Math.round(dist)} m)`
          )
          return
        }
      }

      setGpsState("inside")

      const res = await fetch("/api/student-activity-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: studentId,
          activity_id: activityId,
          latitude: lat,
          longitude: lng,
        }),
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan kehadiran")
      }

      toast.success("Kehadiran kegiatan berhasil dicatat")
      await load()
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal mengambil lokasi"
      setGpsState("error")
      setGpsError(msg)
      toast.error(msg)
    } finally {
      setCheckingId(null)
    }
  }

  const attended = activities.filter((a) => a.already_attended)
  const unattended = activities.filter((a) => !a.already_attended)

  return (
    <div className="flex flex-1 flex-col px-6 pt-6 pb-6">
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted"
        >
          <ArrowLeftIcon className="size-5" />
        </button>
        <h1 className="text-lg font-bold tracking-tight">Kegiatan</h1>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
          <Loader2Icon className="size-4 animate-spin" /> Memuat kegiatan...
        </div>
      ) : activities.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted">
            <CalendarCheckIcon className="size-5 text-muted-foreground" />
          </div>
          <div>
            <p className="text-sm font-bold">Belum ada kegiatan</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Kegiatan yang tersedia untuk kelas Anda akan muncul di sini.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {unattended.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">
                Belum Diabsen
              </p>
              {unattended.map((a) => (
                <Card key={a.id}>
                  <CardContent className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{a.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatTanggal(a.activity_date)}
                      </p>
                    </div>
                    <Button
                      size="sm"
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

          {attended.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">
                Sudah Diabsen
              </p>
              {attended.map((a) => (
                <Card key={a.id}>
                  <CardContent className="flex items-center gap-3 p-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15">
                      <CheckCircle2Icon className="size-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{a.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatTanggal(a.activity_date)}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      Hadir
                    </span>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {gpsState === "outside" && (
            <div className="flex items-start gap-2 rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs text-orange-700 dark:border-orange-800 dark:bg-orange-950 dark:text-orange-300">
              <XCircleIcon className="mt-0.5 size-4 shrink-0" />
              <span>{gpsError}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
