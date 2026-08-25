"use client"

// ─── Profile tab portal guru ──────
import { ChevronLeftIcon, LogOutIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import type { TeacherSession } from "@/components/guru/shared"

export function TeacherProfileTab({
  session,
  onLogout,
}: {
  session: TeacherSession
  onLogout: () => void
}) {
  const initials = session.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()

  return (
    <div className="flex flex-1 flex-col gap-3.5 px-4 pt-3 pb-6">
      {/* Header */}
      <header className="flex items-center justify-between pt-1 pb-1">
        <button type="button" aria-label="Kembali" className="pointer-events-none flex size-9 items-center justify-center opacity-0">
          <ChevronLeftIcon className="size-4" />
        </button>
        <p className="text-[15px] font-bold tracking-tight text-foreground">Profil Guru</p>
        <span className="size-9" aria-hidden="true" />
      </header>

      {/* Kartu identitas — gaya portal siswa */}
      <section className="a-card">
        <div className="flex flex-col items-center px-5 pt-6 pb-5 text-center">
          <div className="flex size-20 items-center justify-center overflow-hidden rounded-[14px] border-2 border-primary bg-secondary text-2xl font-bold text-primary">
            {initials}
          </div>
          <h2 className="mt-3.5 truncate text-[19px] leading-tight font-bold tracking-tight text-foreground">
            {session.name}
          </h2>
          <p className="a-mono mt-1 text-[11.5px] text-muted-foreground">
            NIP {session.nip}
          </p>
          {session.classroom_name ? (
            <span className="mt-2 inline-block rounded-md border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
              Wali Kelas {session.classroom_name}
            </span>
          ) : null}
        </div>
        <div className="a-perf" />
        {/* Statistik mini: 3 kolom ala kartu siswa */}
        <div className="flex gap-3.5 px-5 pt-4 pb-4">
          <div className="flex-1">
            <p className="a-mono text-[17px] leading-none font-bold tracking-tight text-foreground">
              Guru
            </p>
            <p className="a-bar-key mt-0.5">Peran</p>
          </div>
          <div className="flex-1">
            <p className="a-mono truncate text-[17px] leading-none font-bold tracking-tight text-foreground">
              {session.classroom_name || "—"}
            </p>
            <p className="a-bar-key mt-0.5">Kelas</p>
          </div>
        </div>
      </section>

      {/* Data Guru — baris info dalam satu kartu */}
      <section>
        <p className="a-lbl">Data Guru</p>
        <div className="a-card mt-2 divide-y divide-border/70 px-4">
          <InfoRowGuru label="Nama Lengkap" value={session.name} />
          <InfoRowGuru label="NIP" value={session.nip} mono />
          <InfoRowGuru label="Wali Kelas" value={session.classroom_name || "-"} />
          <InfoRowGuru label="Aplikasi" value="Portal Guru Rekapin" />
        </div>
      </section>

      {/* Logout */}
      <div className="mt-auto pt-4">
        <button
          type="button"
          onClick={onLogout}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-transparent text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10"
        >
          <LogOutIcon className="size-4" />
          Keluar Akun
        </button>
      </div>
    </div>
  )
}

function InfoRowGuru({
  label,
  value,
  mono,
}: {
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <span className="text-[11.5px] font-medium text-muted-foreground">{label}</span>
      <span
        className={cn(
          "truncate text-right text-[12.5px] font-semibold text-foreground",
          mono && "a-mono"
        )}
      >
        {value}
      </span>
    </div>
  )
}

// ─── Helpers ─────────────────────────────────────────────