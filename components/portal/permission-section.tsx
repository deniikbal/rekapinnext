"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import {
  ArrowRightIcon,
  ClockIcon,
  DoorOpenIcon,
  HomeIcon,
  LogInIcon,
  Loader2Icon,
  ShieldCheckIcon,
  XCircleIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import type { StudentPortal } from "@/types/portal"

interface PermissionItem {
  id: number
  type: "keluar" | "pulang"
  reason: string
  reason_category: string | null
  planned_return_at: string | null
  status: string
  created_at: string
  returned_at: string | null
  mapel_actor_name: string | null
  wali_actor_name: string | null
  piket_actor_name: string | null
  rejected_by: string | null
  rejection_reason: string | null
}

const REASON_CATEGORY_OPTIONS = [
  { value: "sakit", label: "Sakit" },
  { value: "kepentingan_keluarga", label: "Kepentingan keluarga" },
  { value: "keperluan_lain", label: "Keperluan lain" },
  { value: "lain", label: "Lain-lain" },
] as const

const STATUS_LABEL: Record<string, string> = {
  diajukan: "Diajukan",
  menunggu_mapel: "Menunggu guru mapel",
  menunggu_walikelas: "Menunggu wali kelas",
  menunggu_piket: "Menunggu guru piket",
  diizinkan: "Diizinkan",
  pulang: "Pulang",
  selesai: "Selesai",
  ditolak: "Ditolak",
}

const STATUS_TONE: Record<string, string> = {
  menunggu_walikelas: "border-amber-200 bg-amber-50 text-amber-800",
  menunggu_piket: "border-amber-200 bg-amber-50 text-amber-800",
  menunggu_mapel: "border-amber-200 bg-amber-50 text-amber-800",
  diizinkan: "border-emerald-200 bg-emerald-50 text-emerald-800",
  pulang: "border-emerald-200 bg-emerald-50 text-emerald-800",
  selesai: "border-emerald-200 bg-emerald-50 text-emerald-800",
  ditolak: "border-rose-200 bg-rose-50 text-rose-800",
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "-"
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso))
}

function formatTimeOnly(iso: string | null): string {
  if (!iso) return "-"
  return new Intl.DateTimeFormat("id-ID", {
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso))
}

function getDefaultReturnTime(): string {
  // Default: +2 jam dari sekarang, format HH:MM
  const d = new Date()
  d.setHours(d.getHours() + 2)
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

interface PermissionSectionProps {
  portal: StudentPortal
  onMarkReturned?: (permissionId: number) => Promise<void>
}

export function PermissionSection({ portal, onMarkReturned }: PermissionSectionProps) {
  const [items, setItems] = useState<PermissionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [type, setType] = useState<"keluar" | "pulang">("keluar")
  const [reasonCategory, setReasonCategory] = useState<string>("")
  const [reason, setReason] = useState("")
  const [plannedReturnTime, setPlannedReturnTime] = useState(getDefaultReturnTime())

  const studentId = portal.student.id

  const fetchList = async () => {
    setLoading(true)
    try {
      const r = await fetch(`/api/permissions?student_id=${studentId}&limit=20`, {
        cache: "no-store",
      })
      const data = await r.json()
      setItems(data.items ?? [])
    } catch {
      toast.error("Gagal memuat daftar izin")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (studentId) fetchList()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId])

  const resetForm = () => {
    setType("keluar")
    setReasonCategory("")
    setReason("")
    setPlannedReturnTime(getDefaultReturnTime())
  }

  const submit = async () => {
    if (!reason.trim()) {
      toast.error("Alasan wajib diisi")
      return
    }
    if (type === "keluar" && !plannedReturnTime) {
      toast.error("Jam rencana kembali wajib diisi untuk izin keluar")
      return
    }
    setSubmitting(true)
    try {
      // planned_return_at = hari ini + plannedReturnTime (WIB)
      const today = new Date()
      const [hh, mm] = plannedReturnTime.split(":").map(Number)
      const planned = new Date(today)
      planned.setHours(hh, mm, 0, 0)

      const r = await fetch("/api/permissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: studentId,
          type,
          reason: reason.trim(),
          reason_category: reasonCategory || null,
          planned_return_at:
            type === "keluar" ? planned.toISOString() : null,
        }),
      })
      const data = await r.json()
      if (!r.ok) {
        toast.error(data.error || "Gagal mengajukan izin")
        return
      }
      toast.success("Izin diajukan. Menunggu approval wali kelas.")
      resetForm()
      setShowForm(false)
      fetchList()
    } catch (e) {
      const m = e instanceof Error ? e.message : "Gagal"
      toast.error(m)
    } finally {
      setSubmitting(false)
    }
  }

  const markReturned = async (id: number) => {
    if (!window.confirm("Catat kamu sudah kembali ke sekolah?")) return
    try {
      const r = await fetch(`/api/permissions/${id}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
      const data = await r.json()
      if (!r.ok) {
        toast.error(data.error || "Gagal")
        return
      }
      toast.success("Tercatat sudah kembali")
      fetchList()
      if (onMarkReturned) await onMarkReturned(id)
    } catch (e) {
      const m = e instanceof Error ? e.message : "Gagal"
      toast.error(m)
    }
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <DoorOpenIcon className="size-4 text-primary" />
              Izin Keluar Sekolah
            </CardTitle>
            <CardDescription>
              Ajukan izin digital, wali kelas akan dapat notifikasi WA.
            </CardDescription>
          </div>
          {!showForm ? (
            <Button size="sm" onClick={() => setShowForm(true)}>
              Ajukan
              <ArrowRightIcon className="size-4" />
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {showForm ? (
          <div className="space-y-3 rounded-lg border border-border/60 bg-muted/30 p-3">
            {/* Pilihan jenis izin */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Jenis Izin</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant={type === "keluar" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setType("keluar")}
                  type="button"
                >
                  <LogInIcon className="size-4" />
                  Keluar (kembali)
                </Button>
                <Button
                  variant={type === "pulang" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setType("pulang")}
                  type="button"
                >
                  <HomeIcon className="size-4" />
                  Pulang
                </Button>
              </div>
            </div>

            {/* Kategori alasan */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Kategori (opsional)</Label>
              <div className="grid grid-cols-2 gap-2">
                {REASON_CATEGORY_OPTIONS.map((opt) => (
                  <Button
                    key={opt.value}
                    variant={reasonCategory === opt.value ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => setReasonCategory(opt.value)}
                    type="button"
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Alasan */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Alasan</Label>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: sakit perut, perlu ke dokter gigi"
                rows={3}
                maxLength={500}
              />
              <div className="text-right text-[10px] text-muted-foreground">
                {reason.length}/500
              </div>
            </div>

            {/* Rencana kembali (khusus keluar) */}
            {type === "keluar" ? (
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">Rencana Kembali</Label>
                <Input
                  type="time"
                  value={plannedReturnTime}
                  onChange={(e) => setPlannedReturnTime(e.target.value)}
                />
                <div className="text-[10px] text-muted-foreground">
                  Format 24 jam, zona WIB
                </div>
              </div>
            ) : null}

            {/* Submit */}
            <div className="grid grid-cols-2 gap-2">
              <Button
                onClick={submit}
                disabled={submitting}
              >
                {submitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <ShieldCheckIcon className="size-4" />
                )}
                Kirim
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  resetForm()
                  setShowForm(false)
                }}
                disabled={submitting}
              >
                <XCircleIcon className="size-4" />
                Batal
              </Button>
            </div>
          </div>
        ) : null}

        {/* List izin */}
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" />
            Memuat...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
            Belum ada pengajuan izin.
          </div>
        ) : (
          <ul className="space-y-2">
            {items.map((it) => {
              const tone = STATUS_TONE[it.status] ?? "border-border/60 bg-muted/30"
              return (
                <li
                  key={it.id}
                  className="space-y-1.5 rounded-lg border border-border/60 p-3"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={cn(
                        "rounded border px-2 py-0.5 font-semibold",
                        tone,
                      )}
                    >
                      {STATUS_LABEL[it.status] ?? it.status}
                    </span>
                    <span className="text-muted-foreground">
                      {it.type === "keluar" ? "Keluar" : "Pulang"}
                    </span>
                    <span className="ml-auto text-[10px] text-muted-foreground">
                      {formatDateTime(it.created_at)}
                    </span>
                  </div>
                  <div className="text-sm">{it.reason}</div>
                  {it.type === "keluar" && it.planned_return_at ? (
                    <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <ClockIcon className="size-3" />
                      Rencana kembali {formatTimeOnly(it.planned_return_at)} WIB
                    </div>
                  ) : null}
                  {it.rejected_by ? (
                    <div className="rounded border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800">
                      Ditolak ({it.rejected_by}): {it.rejection_reason}
                    </div>
                  ) : null}
                  {it.status === "diizinkan" && it.type === "keluar" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => markReturned(it.id)}
                    >
                      <LogInIcon className="size-4" />
                      Saya sudah kembali
                    </Button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
