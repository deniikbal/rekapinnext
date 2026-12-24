"use client"

// ─── Profile tab portal guru — versi simpel ────────────────
import {
  CalendarDaysIcon,
  IdCardIcon,
  LogOutIcon,
  SchoolIcon,
  UsersIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { SCHOOL_INFO, type TeacherSession } from "@/components/guru/shared"
import { cn } from "@/lib/utils"

const TODAY = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
})

function Row({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof IdCardIcon
  label: string
  value: string
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="ml-auto min-w-0 truncate text-right text-sm font-medium">{value}</span>
    </div>
  )
}

export function TeacherProfileTab({
  session,
  onLogout,
}: {
  session: TeacherSession
  onLogout: () => void
}) {
  const isWali = Boolean(session.classroom_id && session.classroom_name)
  const now = new Date()
  const day = now.getDay()
  const weekend = day === 0 || day === 6

  return (
    <div className="animate-fade-in flex flex-col gap-3.5 px-4 pt-4 pb-6">
      {/* Identitas */}
      <Card>
        <CardContent className="flex items-center gap-3 p-4">
          <div className="grid size-14 shrink-0 place-items-center rounded-full bg-primary text-xl font-medium text-primary-foreground">
            {session.name.trim().charAt(0).toUpperCase() || "G"}
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold">{session.name}</p>
            <p className="text-xs text-muted-foreground">NIP {session.nip || "-"}</p>
            <Badge variant="secondary" className="mt-1.5 rounded-sm text-[10px]">
              {isWali ? `Wali Kelas ${session.classroom_name}` : "Guru Pengajar"}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Tanggal hari ini */}
      <div
        className={cn(
          "flex items-center gap-3 rounded-sm border p-4",
          weekend ? "border-amber-200 bg-amber-50 text-amber-800" : "bg-card",
        )}
      >
        <CalendarDaysIcon className={cn("size-5 shrink-0", weekend ? "" : "text-muted-foreground")} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{TODAY.format(now)}</p>
          <p className="text-[11px] text-muted-foreground">
            {now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} WIB
          </p>
        </div>
        {weekend ? (
          <span className="shrink-0 rounded-sm bg-amber-200/70 px-2.5 py-1 text-xs font-bold">
            Akhir Pekan
          </span>
        ) : null}
      </div>

      {/* Info ringkas */}
      <Card>
        <CardContent className="flex flex-col divide-y px-4 py-1">
          <Row icon={SchoolIcon} label="Sekolah" value={SCHOOL_INFO.name} />
          <Row icon={IdCardIcon} label="NIP" value={session.nip || "-"} />
          <Row
            icon={UsersIcon}
            label="Kelas"
            value={session.classroom_name || "—"}
          />
        </CardContent>
      </Card>

      {/* Logout */}
      <Button
        variant="outline"
        size="lg"
        className="h-11 w-full justify-center gap-2 rounded-md border-primary/30 font-medium text-primary hover:bg-primary/5 hover:text-[#1e3a8a]"
        onClick={onLogout}
      >
        <LogOutIcon className="size-4" />
        Keluar
      </Button>
    </div>
  )
}
