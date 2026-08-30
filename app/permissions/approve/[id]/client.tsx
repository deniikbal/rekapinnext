"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2Icon, Loader2Icon, ShieldCheckIcon, XCircleIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

interface ApproveDetail {
  permission: {
    id: number
    type: "keluar" | "pulang"
    reason: string
    reason_category: string | null
    planned_return_at: string | null
    status: string
    created_at: string
    mapel: { approved_at: string; actor_name: string | null; note: string | null } | null
    wali: { approved_at: string; actor_name: string | null; note: string | null } | null
    piket: { approved_at: string; actor_name: string | null; note: string | null } | null
    rejected_by: string | null
    rejection_reason: string | null
    returned_at: string | null
  }
  student: { id: number; name: string; nis: string }
  classroom: { id: number; name: string; wali_name: string | null }
}

interface PermissionApprovalClientProps {
  detail: ApproveDetail
  token: string
  role: "mapel" | "wali" | "piket"
  actorId: string
  actorName: string
}

const ROLE_LABEL: Record<"mapel" | "wali" | "piket", string> = {
  mapel: "Guru Mapel",
  wali: "Wali Kelas",
  piket: "Guru Piket",
}

const STATUS_LABEL: Record<string, string> = {
  diajukan: "Diajukan",
  menunggu_mapel: "Menunggu approval guru mapel",
  menunggu_walikelas: "Menunggu approval wali kelas",
  menunggu_piket: "Menunggu approval guru piket",
  diizinkan: "Diizinkan",
  pulang: "Pulang (tidak kembali)",
  selesai: "Selesai (sudah kembali)",
  ditolak: "Ditolak",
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

export function PermissionApprovalClient({
  detail,
  token,
  role,
  actorId,
  actorName,
}: PermissionApprovalClientProps) {
  const router = useRouter()
  const [submitting, setSubmitting] = useState<"approve" | "reject" | null>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [showRejectForm, setShowRejectForm] = useState(false)
  const [finalStatus, setFinalStatus] = useState<string | null>(null)
  const p = detail.permission
  const isFinalized =
    p.status === "ditolak" || p.status === "selesai" || p.status === "pulang"

  const submit = async (action: "approve" | "reject") => {
    if (action === "reject" && !rejectReason.trim()) {
      toast.error("Alasan penolakan wajib diisi")
      return
    }
    setSubmitting(action)
    try {
      const res = await fetch(
        `/api/permissions/${p.id}/approve?token=${encodeURIComponent(token)}&role=${role}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            actor_id: actorId,
            actor_name: actorName,
            note: action === "reject" ? rejectReason : null,
          }),
        },
      )
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Gagal")
        return
      }
      setFinalStatus(data.status as string)
      toast.success(action === "approve" ? "Izin disetujui" : "Izin ditolak")
      // Refresh data setelah 1 detik
      setTimeout(() => router.refresh(), 1000)
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Gagal"
      toast.error(reason)
    } finally {
      setSubmitting(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-4">
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheckIcon className="size-4 text-primary" />
            Approval Izin Siswa
          </CardTitle>
          <CardDescription>
            Anda login sebagai {ROLE_LABEL[role]}: <strong>{actorName}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
            <div className="grid gap-1 text-sm sm:grid-cols-2">
              <div>
                <div className="text-xs text-muted-foreground">Nama</div>
                <div className="font-semibold">{detail.student.name}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">NIS</div>
                <div className="font-semibold">{detail.student.nis}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Kelas</div>
                <div className="font-semibold">{detail.classroom.name}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Wali Kelas</div>
                <div className="font-semibold">
                  {detail.classroom.wali_name || "(belum ada)"}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border/60 p-3">
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <div className="text-xs text-muted-foreground">Jenis Izin</div>
                <div className="font-semibold">
                  {p.type === "keluar" ? "Keluar (akan kembali)" : "Pulang (tidak kembali)"}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Diajukan</div>
                <div className="font-semibold">{formatDateTime(p.created_at)}</div>
              </div>
              {p.type === "keluar" && p.planned_return_at ? (
                <div>
                  <div className="text-xs text-muted-foreground">Rencana Kembali</div>
                  <div className="font-semibold">
                    {formatTimeOnly(p.planned_return_at)} WIB
                  </div>
                </div>
              ) : null}
            </div>
            <div className="mt-3 border-t border-border/60 pt-3">
              <div className="text-xs text-muted-foreground">Alasan</div>
              <div className="mt-1 whitespace-pre-wrap text-sm">{p.reason}</div>
            </div>
          </div>

          {/* Approval timeline */}
          <div className="space-y-2 rounded-lg border border-border/60 p-3 text-sm">
            <div className="text-xs font-semibold uppercase text-muted-foreground">
              Riwayat Approval
            </div>
            <ApprovalStep
              label="Guru Mapel"
              approved={p.mapel?.approved_at ?? null}
              actorName={p.mapel?.actor_name ?? null}
            />
            <ApprovalStep
              label="Wali Kelas"
              approved={p.wali?.approved_at ?? null}
              actorName={p.wali?.actor_name ?? null}
            />
            <ApprovalStep
              label="Guru Piket"
              approved={p.piket?.approved_at ?? null}
              actorName={p.piket?.actor_name ?? null}
            />
            {p.rejected_by ? (
              <div className="rounded border border-rose-200 bg-rose-50 p-2 text-rose-700">
                Ditolak oleh {p.rejected_by}: {p.rejection_reason}
              </div>
            ) : null}
            {p.returned_at ? (
              <div className="rounded border border-emerald-200 bg-emerald-50 p-2 text-emerald-700">
                Siswa kembali: {formatDateTime(p.returned_at)}
              </div>
            ) : null}
          </div>

          {/* Status saat ini */}
          <div
            className={cn(
              "rounded-lg border p-3 text-sm",
              isFinalized || finalStatus
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-200 bg-amber-50 text-amber-800",
            )}
          >
            Status: <strong>{STATUS_LABEL[finalStatus ?? p.status] ?? p.status}</strong>
          </div>

          {/* Action buttons */}
          {isFinalized || finalStatus ? (
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-center text-sm text-muted-foreground">
              Izin ini sudah selesai. Tidak bisa diubah lagi.
            </div>
          ) : (
            <div className="space-y-3">
              {!showRejectForm ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button
                    onClick={() => submit("approve")}
                    disabled={submitting !== null}
                  >
                    {submitting === "approve" ? (
                      <Loader2Icon className="size-4 animate-spin" />
                    ) : (
                      <CheckCircle2Icon className="size-4" />
                    )}
                    Setujui
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowRejectForm(true)}
                    disabled={submitting !== null}
                  >
                    <XCircleIcon className="size-4" />
                    Tolak
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 rounded-lg border border-rose-200 bg-rose-50/30 p-3">
                  <label className="text-sm font-medium">Alasan penolakan</label>
                  <Textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Contoh: alasan tidak jelas, siswa tidak ditemukan, dll."
                    rows={3}
                    maxLength={200}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="destructive"
                      onClick={() => submit("reject")}
                      disabled={submitting !== null || !rejectReason.trim()}
                    >
                      {submitting === "reject" ? (
                        <Loader2Icon className="size-4 animate-spin" />
                      ) : (
                        <XCircleIcon className="size-4" />
                      )}
                      Konfirmasi Tolak
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowRejectForm(false)
                        setRejectReason("")
                      }}
                      disabled={submitting !== null}
                    >
                      Batal
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function ApprovalStep({
  label,
  approved,
  actorName,
}: {
  label: string
  approved: string | null
  actorName: string | null
}) {
  if (!approved) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className="size-2 rounded-full bg-muted-foreground/40" />
        <span>{label}: belum approve</span>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-2 text-emerald-700">
      <CheckCircle2Icon className="size-4" />
      <span>
        {label}: <strong>{actorName ?? "-"}</strong> ·{" "}
        {formatDateTime(approved)}
      </span>
    </div>
  )
}
