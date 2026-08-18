"use client"

import { FormEvent, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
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
import {
  CalendarDaysIcon,
  CheckCircle2Icon,
  DownloadIcon,
  FlagIcon,
  Loader2Icon,
  Trash2Icon,
  UserXIcon,
} from "lucide-react"

interface Activity {
  id: number
  name: string
  activity_date: string
  total_hadir: number
  total_tidak_hadir: number
  total_terisi: number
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

export default function ActivitiesPage() {
  const router = useRouter()
  const [activities, setActivities] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState("")
  const [activityDate, setActivityDate] = useState(
    new Date().toISOString().slice(0, 10)
  )

  async function load() {
    try {
      const res = await fetch("/api/activities", { cache: "no-store" })
      if (res.status === 403) {
        toast.error("Tidak punya akses")
        return
      }
      const data = await res.json()
      if (data.activities) setActivities(data.activities)
    } catch {
      toast.error("Gagal memuat daftar kegiatan")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      toast.error("Nama kegiatan wajib diisi")
      return
    }
    setSaving(true)
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), activity_date: activityDate }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Gagal membuat kegiatan")
        return
      }
      toast.success(`Kegiatan "${data.activity.name}" dibuat`)
      setName("")
      setActivityDate(new Date().toISOString().slice(0, 10))
      await load()
    } catch {
      toast.error("Terjadi kesalahan")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: number, activityName: string) {
    if (!window.confirm(`Hapus kegiatan "${activityName}"? Data kehadirannya ikut terhapus.`)) {
      return
    }
    try {
      const res = await fetch(`/api/activities/${id}`, { method: "DELETE" })
      if (!res.ok) {
        toast.error("Gagal menghapus kegiatan")
        return
      }
      toast.success("Kegiatan dihapus")
      await load()
    } catch {
      toast.error("Terjadi kesalahan")
    }
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Absensi Kegiatan
          </h1>
          <p className="text-sm text-muted-foreground">
            Catat kehadiran siswa pada kegiatan sekolah (upacara, class meeting,
            PHBI, dan lain-lain) — cukup status Hadir / Tidak Hadir.
          </p>
        </section>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FlagIcon className="size-4" /> Buat Kegiatan Baru
            </CardTitle>
            <CardDescription>
              Contoh: Upacara 17 Agustus 2026
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="flex flex-col gap-4 md:flex-row md:items-end">
              <div className="grid flex-1 gap-2">
                <Label htmlFor="activity-name">Nama Kegiatan</Label>
                <Input
                  id="activity-name"
                  placeholder="Misal: Upacara 17 Agustus"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="activity-date">Tanggal</Label>
                <Input
                  id="activity-date"
                  type="date"
                  value={activityDate}
                  onChange={(e) => setActivityDate(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <FlagIcon className="size-4" />
                )}
                Buat Kegiatan
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daftar Kegiatan</CardTitle>
            <CardDescription>
              Klik "Input Kehadiran" untuk mendata siswa pada kegiatan tersebut.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2Icon className="size-4 animate-spin" /> Memuat...
              </div>
            ) : activities.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Belum ada kegiatan. Buat kegiatan pertama di atas.
              </p>
            ) : (
              activities.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col gap-3 rounded-lg border p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-1">
                    <p className="font-medium">{a.name}</p>
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <CalendarDaysIcon className="size-3.5" />
                      {formatTanggal(a.activity_date)}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Badge
                        variant="secondary"
                        className="gap-1 text-emerald-600 dark:text-emerald-400"
                      >
                        <CheckCircle2Icon className="size-3" />
                        Hadir: {a.total_hadir}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="gap-1 text-red-600 dark:text-red-400"
                      >
                        <UserXIcon className="size-3" />
                        Tidak Hadir: {a.total_tidak_hadir}
                      </Badge>
                      <Badge variant="outline">
                        Terdata: {a.total_terisi} siswa
                      </Badge>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button size="sm" variant="outline" asChild>
                      <a href={`/api/activities/${a.id}/export`} download>
                        <DownloadIcon className="size-4" /> Export
                      </a>
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => router.push(`/dashboard/activities/${a.id}`)}
                    >
                      Input Kehadiran
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(a.id, a.name)}
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </main>
    </DashboardShell>
  )
}