"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  CheckCircle2Icon,
  Loader2Icon,
  LogInIcon,
  ShieldAlertIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"

interface PermissionReturnClientProps {
  permissionId: number
  status: string
  studentName: string
  studentNis: string
  classroomName: string
  type: "keluar" | "pulang"
}

const STATUS_LABEL: Record<string, string> = {
  diajukan: "Diajukan",
  menunggu_mapel: "Menunggu approval guru mapel",
  menunggu_walikelas: "Menunggu approval wali kelas",
  menunggu_piket: "Menunggu approval guru piket",
  diizinkan: "Diizinkan (siswa di luar)",
  pulang: "Pulang (tidak kembali)",
  selesai: "Selesai",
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

export function PermissionReturnClient({
  permissionId,
  status,
  studentName,
  studentNis,
  classroomName,
  type,
}: PermissionReturnClientProps) {
  const router = useRouter()
  const [submitting, setSubmitting] = useState(false)
  const [note, setNote] = useState("")

  const isReturned = status === "selesai" || status === "pulang"
  const canReturn = status === "diizinkan" && type === "keluar"

  const submit = async () => {
    if (!window.confirm(`Catat kembali ${studentName} ke sekolah?`)) {
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch(`/api/permissions/${permissionId}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: note.trim() || null }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Gagal")
        return
      }
      toast.success("Siswa tercatat kembali")
      setTimeout(() => router.refresh(), 1000)
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Gagal"
      toast.error(reason)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-md p-4">
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="flex items-center gap-2 text-base">
            <LogInIcon className="size-4 text-primary" />
            Catat Siswa Kembali
          </CardTitle>
          <CardDescription>
            Klik tombol di bawah saat siswa sudah kembali ke sekolah.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-sm">
            <div className="font-semibold">{studentName}</div>
            <div className="text-muted-foreground">NIS {studentNis} · {classroomName}</div>
          </div>

          <div
            className={`rounded-lg border p-3 text-sm ${
              isReturned
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : canReturn
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-border/60 bg-muted/30"
            }`}
          >
            Status: <strong>{STATUS_LABEL[status] ?? status}</strong>
          </div>

          {canReturn ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Catatan (opsional)</label>
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Mis. kondisi siswa saat kembali"
                  rows={2}
                  maxLength={200}
                />
              </div>
              <Button
                onClick={submit}
                disabled={submitting}
                className="w-full"
              >
                {submitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <CheckCircle2Icon className="size-4" />
                )}
                Saya Sudah Kembali
              </Button>
            </div>
          ) : isReturned ? (
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-center text-sm text-muted-foreground">
              Izin ini sudah selesai.
            </div>
          ) : type === "pulang" ? (
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-center text-sm text-muted-foreground">
              Izin PULANG tidak perlu dicatat kembali.
            </div>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlertIcon className="size-4" />
                Belum bisa dicatat
              </div>
              <div className="mt-1 text-xs">
                Siswa belum diizinkan keluar (status: {status}). Tunggu sampai
                approval guru piket selesai.
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
