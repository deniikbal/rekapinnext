"use client"

import { useEffect, useState } from "react"
import {
  CalendarOffIcon,
  CalendarPlusIcon,
  CheckCircle2Icon,
  Loader2Icon,
  PowerIcon,
  Trash2Icon,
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
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

type DayStatus = {
  active: boolean
  reason: string | null
  source: "global" | "tanggal" | "libur" | "akhir_pekan" | null
  name: string | null
}

type OffDay = {
  off_date: string
  note: string
  created_by_name: string | null
  created_at: string
}

type ControlResponse = {
  is_active: boolean
  inactive_note: string
  updated_at: string | null
  off_days: OffDay[]
  today: string
  today_status: DayStatus
}

const SOURCE_LABEL: Record<string, string> = {
  global: "Saklar global",
  tanggal: "Tanggal tanpa absen",
  libur: "Hari libur",
  akhir_pekan: "Akhir pekan",
}

function formatTanggalIndo(value: string): string {
  const date = new Date(`${value}T00:00:00+07:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  })
}

export function AbsensiControlClient() {
  const [data, setData] = useState<ControlResponse | null>(null)
  const [loadState, setLoadState] = useState<"loading" | "done" | "error">(
    "loading"
  )

  const [isActive, setIsActive] = useState(true)
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)

  const [offDate, setOffDate] = useState("")
  const [offNote, setOffNote] = useState("")
  const [adding, setAdding] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<OffDay | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function load() {
    try {
      const res = await fetch("/api/attendance-control")
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(body?.error ?? "Gagal memuat kontrol absensi")
        setLoadState("error")
        return
      }
      const payload = body as ControlResponse
      setData(payload)
      setIsActive(payload.is_active)
      setNote(payload.inactive_note ?? "")
      setLoadState("done")
    } catch {
      toast.error("Gagal memuat kontrol absensi")
      setLoadState("error")
    }
  }

  useEffect(() => {
    let cancelled = false
    fetch("/api/attendance-control")
      .then(async (res) => {
        const body = await res.json().catch(() => null)
        if (!res.ok) {
          throw new Error(body?.error ?? "Gagal memuat kontrol absensi")
        }
        return body as ControlResponse
      })
      .then((payload) => {
        if (cancelled) return
        setData(payload)
        setIsActive(payload.is_active)
        setNote(payload.inactive_note ?? "")
        setLoadState("done")
      })
      .catch(() => {
        if (cancelled) return
        setLoadState("error")
        toast.error("Gagal memuat kontrol absensi")
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleSave() {
    setSaving(true)
    try {
      const res = await fetch("/api/attendance-control", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: isActive, note }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(body?.error ?? "Gagal menyimpan kontrol absensi")
        return
      }
      toast.success(
        isActive
          ? "Form absensi diaktifkan"
          : "Form absensi dinonaktifkan"
      )
      await load()
    } catch {
      toast.error("Gagal menyimpan kontrol absensi")
    } finally {
      setSaving(false)
    }
  }

  async function handleAddOffDay(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!offDate) {
      toast.error("Pilih tanggal terlebih dahulu")
      return
    }
    setAdding(true)
    try {
      const res = await fetch("/api/attendance-control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: offDate, note: offNote }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(body?.error ?? "Gagal menambah tanggal tanpa absen")
        return
      }
      toast.success("Tanggal tanpa absen ditambahkan")
      setOffDate("")
      setOffNote("")
      await load()
    } catch {
      toast.error("Gagal menambah tanggal tanpa absen")
    } finally {
      setAdding(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(
        `/api/attendance-control?date=${deleteTarget.off_date}`,
        { method: "DELETE" }
      )
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(body?.error ?? "Gagal menghapus tanggal")
        return
      }
      toast.success("Tanggal tanpa absen dihapus")
      setDeleteTarget(null)
      await load()
    } catch {
      toast.error("Gagal menghapus tanggal")
    } finally {
      setDeleting(false)
    }
  }

  const todayStatus = data?.today_status
  const sortedOffDays = [...(data?.off_days ?? [])]

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Kontrol Absensi
        </h1>
        <p className="text-muted-foreground">
          Matikan atau nyalakan form absensi. Berbeda dari hari libur: dipakai
          saat sekolah tetap berkegiatan tetapi memang tidak ada form absen
          yang dibuka.
        </p>
      </section>

      {loadState === "loading" ? (
        <div className="flex items-center justify-center py-16">
          <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : loadState === "error" || !data ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <CalendarOffIcon className="size-6 text-muted-foreground/50" />
            <p className="text-sm font-medium">Gagal memuat data</p>
            <p className="text-xs text-muted-foreground">
              Periksa koneksi lalu muat ulang halaman.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Status hari ini */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                Status hari ini
                <Badge variant="secondary" className="font-mono text-[11px]">
                  {data.today}
                </Badge>
              </CardTitle>
              <CardDescription>
                Diperiksa dari saklar global, daftar tanggal tanpa absen, dan
                kalender hari libur.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {todayStatus?.active ? (
                <p className="flex items-center gap-2 text-sm font-medium text-primary">
                  <CheckCircle2Icon className="size-4" />
                  Form absensi aktif hari ini.
                </p>
              ) : (
                <p className="flex items-center gap-2 text-sm font-medium text-destructive">
                  <XCircleIcon className="size-4" />
                  Form absensi nonaktif
                  {todayStatus?.source
                    ? ` — ${SOURCE_LABEL[todayStatus.source] ?? todayStatus.source}`
                    : ""}
                  {todayStatus?.reason ? `: ${todayStatus.reason}` : ""}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Saklar global */}
          <Card>
            <CardHeader>
              <CardTitle>Form Absensi</CardTitle>
              <CardDescription>
                Saat dimatikan, seluruh form absensi siswa tertutup dan
                pengingat WhatsApp otomatis dilewati sampai diaktifkan lagi.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-muted/30 p-4">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="absensi-aktif" className="text-sm font-medium">
                    Form absensi aktif
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {isActive
                      ? "Siswa bisa mengisi absensi sesuai jadwal."
                      : "Semua form absensi ditutup."}
                  </p>
                </div>
                <Switch
                  id="absensi-aktif"
                  checked={isActive}
                  onCheckedChange={setIsActive}
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="absensi-catatan">
                  Keterangan saat nonaktif (opsional)
                </Label>
                <Textarea
                  id="absensi-catatan"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Contoh: Kegiatan pentas seni, absensi tidak dilakukan"
                  rows={2}
                />
              </div>

              <div className="flex items-center gap-2">
                <Button onClick={handleSave} disabled={saving} className="gap-2">
                  {saving ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <PowerIcon className="size-4" />
                  )}
                  {saving ? "Menyimpan..." : "Simpan"}
                </Button>
                {data.updated_at ? (
                  <span className="text-xs text-muted-foreground">
                    Terakhir diubah{" "}
                    {new Date(data.updated_at).toLocaleString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                ) : null}
              </div>
            </CardContent>
          </Card>

          {/* Tanggal tanpa absen */}
          <Card>
            <CardHeader>
              <CardTitle>Tanggal Tanpa Absen</CardTitle>
              <CardDescription>
                Tandai tanggal tertentu supaya form absen tidak dibuka — bukan
                hari libur, misalnya kegiatan sekolah atau MPLS.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <form
                onSubmit={handleAddOffDay}
                className="flex flex-col gap-3 sm:flex-row sm:items-end"
              >
                <div className="flex flex-1 flex-col gap-2">
                  <Label htmlFor="tanggal-nonaktif">Tanggal</Label>
                  <Input
                    id="tanggal-nonaktif"
                    type="date"
                    value={offDate}
                    onChange={(event) => setOffDate(event.target.value)}
                    className="w-full sm:w-44"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-2">
                  <Label htmlFor="alasan-nonaktif">Keterangan (opsional)</Label>
                  <Input
                    id="alasan-nonaktif"
                    value={offNote}
                    onChange={(event) => setOffNote(event.target.value)}
                    placeholder="Contoh: MPLS / pentas seni"
                  />
                </div>
                <Button type="submit" disabled={adding} className="gap-2">
                  {adding ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <CalendarPlusIcon className="size-4" />
                  )}
                  Tambah
                </Button>
              </form>

              {sortedOffDays.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
                  Belum ada tanggal tanpa absen.
                </p>
              ) : (
                <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                  {sortedOffDays.map((day) => {
                    const isToday = day.off_date === data.today
                    return (
                      <li
                        key={day.off_date}
                        className="flex items-center justify-between gap-3 px-3 py-2.5"
                      >
                        <div className="flex min-w-0 flex-col">
                          <span className="flex items-center gap-2 text-sm font-medium">
                            {formatTanggalIndo(day.off_date)}
                            {isToday ? (
                              <Badge>Hari ini</Badge>
                            ) : null}
                          </span>
                          <span className="truncate text-xs text-muted-foreground">
                            {day.note || "Tanpa keterangan"}
                            {day.created_by_name
                              ? ` · oleh ${day.created_by_name}`
                              : ""}
                          </span>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Hapus tanggal ${day.off_date}`}
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(day)}
                        >
                          <Trash2Icon className="size-4" />
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus tanggal ini?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `${formatTanggalIndo(deleteTarget.off_date)}${
                    deleteTarget.note ? ` — ${deleteTarget.note}` : ""
                  }`
                : ""}{" "}
              Setelah dihapus, form absensi akan aktif kembali pada tanggal itu
              (kecuali hari libur).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                void handleDelete()
              }}
              disabled={deleting}
            >
              {deleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}
