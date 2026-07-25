"use client"

import dynamic from "next/dynamic"
import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  CalendarOffIcon,
  ClockIcon,
  DatabaseZapIcon,
  Loader2Icon,
  LocateFixedIcon,
  MapPinIcon,
  SaveIcon,
  SettingsIcon,
  TargetIcon,
} from "lucide-react"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"

const AttendanceMap = dynamic(
  () => import("@/components/attendance-map").then((mod) => mod.AttendanceMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[360px] w-full rounded-sm" />,
  }
)

interface AttendanceSettings {
  id: number | null
  latitude: string | null
  longitude: string | null
  radius: number
  is_gps_active: boolean
  start_time: string | null
  end_time: string | null
  deadline_time: string | null
  is_holiday_block_enabled: boolean
}

const defaultSettings: AttendanceSettings = {
  id: null,
  latitude: "-6.917464",
  longitude: "107.619123",
  radius: 100,
  is_gps_active: true,
  start_time: "06:30",
  end_time: "15:00",
  deadline_time: "07:00",
  is_holiday_block_enabled: true,
}

export default function AttendanceSettingsPage() {
  const [settings, setSettings] = useState<AttendanceSettings>(defaultSettings)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [locating, setLocating] = useState(false)

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const response = await fetch("/api/attendance-settings")
        if (response.ok) {
          const data = await response.json()
          if (data) {
            setSettings({
              id: data.id,
              latitude: data.latitude ?? defaultSettings.latitude,
              longitude: data.longitude ?? defaultSettings.longitude,
              radius: data.radius ?? defaultSettings.radius,
              is_gps_active:
                data.is_gps_active ?? defaultSettings.is_gps_active,
              start_time: data.start_time ?? defaultSettings.start_time,
              end_time: data.end_time ?? defaultSettings.end_time,
              deadline_time:
                data.deadline_time ?? defaultSettings.deadline_time,
              is_holiday_block_enabled:
                data.is_holiday_block_enabled ??
                defaultSettings.is_holiday_block_enabled,
            })
          }
        }
      } catch (error) {
        console.error("Error fetching attendance settings:", error)
        toast.error("Gagal memuat konfigurasi presensi")
      } finally {
        setLoading(false)
      }
    }

    loadSettings()
  }, [])

  const mapPosition = useMemo(
    () => ({
      latitude: Number(settings.latitude) || Number(defaultSettings.latitude),
      longitude:
        Number(settings.longitude) || Number(defaultSettings.longitude),
      radius: Number(settings.radius) || defaultSettings.radius,
    }),
    [settings.latitude, settings.longitude, settings.radius]
  )

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)

    try {
      const response = await fetch("/api/attendance-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      })

      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal menyimpan konfigurasi presensi")
        return
      }

      setSettings({
        id: data.id,
        latitude: data.latitude,
        longitude: data.longitude,
        radius: data.radius,
        is_gps_active: data.is_gps_active,
        start_time: data.start_time,
        end_time: data.end_time,
        deadline_time: data.deadline_time,
        is_holiday_block_enabled: data.is_holiday_block_enabled,
      })
      toast.success("Konfigurasi presensi berhasil disimpan")
    } catch (error) {
      console.error("Error saving attendance settings:", error)
      toast.error("Terjadi kesalahan saat menyimpan konfigurasi")
    } finally {
      setSaving(false)
    }
  }

  const handleSeedSettings = async () => {
    setSeeding(true)

    try {
      const response = await fetch("/api/attendance-settings", {
        method: "POST",
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memuat konfigurasi default")
        return
      }

      setSettings({
        id: data.id,
        latitude: data.latitude ?? defaultSettings.latitude,
        longitude: data.longitude ?? defaultSettings.longitude,
        radius: data.radius ?? defaultSettings.radius,
        is_gps_active: data.is_gps_active ?? defaultSettings.is_gps_active,
        start_time: data.start_time ?? defaultSettings.start_time,
        end_time: data.end_time ?? defaultSettings.end_time,
        deadline_time: data.deadline_time ?? defaultSettings.deadline_time,
        is_holiday_block_enabled:
          data.is_holiday_block_enabled ??
          defaultSettings.is_holiday_block_enabled,
      })
      toast.success("Konfigurasi default berhasil dimuat")
    } catch (error) {
      console.error("Error seeding attendance settings:", error)
      toast.error("Terjadi kesalahan saat memuat konfigurasi default")
    } finally {
      setSeeding(false)
    }
  }

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Browser tidak mendukung geolocation")
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setSettings((current) => ({
          ...current,
          latitude: position.coords.latitude.toFixed(7),
          longitude: position.coords.longitude.toFixed(7),
        }))
        toast.success("Posisi berhasil diambil")
        setLocating(false)
      },
      () => {
        toast.error("Gagal mengambil posisi saat ini")
        setLocating(false)
      },
      { enableHighAccuracy: true }
    )
  }

  if (loading) {
    return (
      <DashboardShell>
        <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
          <Skeleton className="h-28 w-full" />
          <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
            <Skeleton className="h-[520px]" />
            <Skeleton className="h-[520px]" />
          </div>
        </main>
      </DashboardShell>
    )
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <Badge variant="secondary" className="w-fit">
              <SettingsIcon className="size-3.5" />
              Pengaturan Absen
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Pengaturan Absen
              </h1>
              <p className="max-w-3xl text-muted-foreground">
                Kelola satu record aktif tabel attendance_settings untuk lokasi
                sekolah, radius GPS, jam operasional, toleransi terlambat, dan
                blokir absensi saat Sabtu, Minggu, atau libur nasional.
              </p>
            </div>
          </div>
          {!settings.id ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleSeedSettings}
              disabled={seeding}
            >
              {seeding ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <DatabaseZapIcon className="size-4" />
              )}
              {seeding ? "Memuat Default..." : "Load Default"}
            </Button>
          ) : null}
        </section>

        <form
          onSubmit={handleSubmit}
          className="grid gap-4 lg:grid-cols-[1fr_1.1fr]"
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPinIcon className="size-5" />
                Lokasi Presensi
              </CardTitle>
              <CardDescription>
                Klik peta, geser marker, atau gunakan tombol ambil posisi untuk
                menentukan titik utama absensi.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <AttendanceMap
                latitude={mapPosition.latitude}
                longitude={mapPosition.longitude}
                radius={mapPosition.radius}
                onChange={(latitude, longitude) =>
                  setSettings((current) => ({
                    ...current,
                    latitude: latitude.toFixed(7),
                    longitude: longitude.toFixed(7),
                  }))
                }
              />
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="latitude">Latitude</Label>
                  <Input
                    id="latitude"
                    value={settings.latitude || ""}
                    onChange={(event) =>
                      setSettings((current) => ({
                        ...current,
                        latitude: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="longitude">Longitude</Label>
                  <Input
                    id="longitude"
                    value={settings.longitude || ""}
                    onChange={(event) =>
                      setSettings((current) => ({
                        ...current,
                        longitude: event.target.value,
                      }))
                    }
                  />
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleUseCurrentLocation}
                disabled={locating}
              >
                <LocateFixedIcon className="size-4" />
                {locating ? "Mengambil Posisi..." : "Ambil Posisi"}
              </Button>
            </CardContent>
          </Card>

          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TargetIcon className="size-5" />
                  Parameter GPS
                </CardTitle>
                <CardDescription>
                  Aktifkan validasi lokasi dan tentukan radius presensi.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-sm border p-4">
                  <div className="space-y-1">
                    <Label>Aktifkan GPS</Label>
                    <p className="text-sm text-muted-foreground">
                      Siswa hanya dapat presensi dalam radius yang ditentukan.
                    </p>
                  </div>
                  <Switch
                    checked={settings.is_gps_active}
                    onCheckedChange={(checked) =>
                      setSettings((current) => ({
                        ...current,
                        is_gps_active: checked,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="radius">Radius Presensi (meter)</Label>
                  <Input
                    id="radius"
                    type="number"
                    value={settings.radius}
                    onChange={(event) =>
                      setSettings((current) => ({
                        ...current,
                        radius: Number(event.target.value),
                      }))
                    }
                  />
                </div>
                <div className="flex items-center justify-between rounded-sm border p-4">
                  <div className="space-y-1">
                    <Label className="flex items-center gap-2">
                      <CalendarOffIcon className="size-4" />
                      Blokir Hari Libur
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Nonaktifkan absen siswa saat Sabtu, Minggu, dan libur
                      nasional. Pastikan aktif agar tampilan online tidak tetap
                      membuka tombol absen pada hari libur.
                    </p>
                  </div>
                  <Switch
                    checked={settings.is_holiday_block_enabled}
                    onCheckedChange={(checked) =>
                      setSettings((current) => ({
                        ...current,
                        is_holiday_block_enabled: checked,
                      }))
                    }
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClockIcon className="size-5" />
                  Jam Presensi
                </CardTitle>
                <CardDescription>
                  Atur jam mulai, jam selesai, dan batas keterlambatan.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="start_time">Jam Mulai</Label>
                  <Input
                    id="start_time"
                    type="time"
                    value={settings.start_time || ""}
                    onChange={(event) =>
                      setSettings((current) => ({
                        ...current,
                        start_time: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="deadline_time">Batas Terlambat</Label>
                  <Input
                    id="deadline_time"
                    type="time"
                    value={settings.deadline_time || ""}
                    onChange={(event) =>
                      setSettings((current) => ({
                        ...current,
                        deadline_time: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end_time">Jam Selesai</Label>
                  <Input
                    id="end_time"
                    type="time"
                    value={settings.end_time || ""}
                    onChange={(event) =>
                      setSettings((current) => ({
                        ...current,
                        end_time: event.target.value,
                      }))
                    }
                  />
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <SaveIcon className="size-4" />
                )}
                {saving ? "Menyimpan..." : "Simpan Konfigurasi"}
              </Button>
            </div>
          </div>
        </form>
      </main>
    </DashboardShell>
  )
}
