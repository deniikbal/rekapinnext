"use client"

import { useEffect, useState, type FormEvent } from "react"
import Image from "next/image"
import {
  CheckCircle2Icon,
  ClockIcon,
  LogInIcon,
  TriangleAlertIcon,
  UserRoundIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SCHOOL_INFO, splitClock } from "@/lib/portal-utils"

export function LoginView({
  nis,
  isLoading,
  error,
  message,
  onNisChange,
  onSubmit,
}: {
  nis: string
  isLoading: boolean
  error: string
  message: string
  onNisChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Top Header: School logo + status clock */}
      <div className="flex items-center justify-between px-6 pt-6 pb-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Image
            src="/logo.png"
            alt="Logo sekolah"
            width={24}
            height={24}
            className="size-6 shrink-0 object-contain"
          />
          <span className="truncate text-[11px] font-semibold tracking-tight text-muted-foreground">
            {SCHOOL_INFO.name} · Portal Siswa
          </span>
        </div>
        <LoginClock />
      </div>

      {/* Editorial Hero */}
      <section className="relative flex flex-col px-6 pt-4 pb-8">
        <div className="relative -mx-6 min-h-[240px] flex-1">
          <Image
            src="/img/login-hero.webp"
            alt="Ilustrasi siswa melakukan absensi"
            fill
            sizes="(max-width: 430px) 100vw, 430px"
            className="object-contain object-bottom"
            priority
          />
          {/* Fade agar menyatu dengan bagian bawah */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-card to-transparent" />
        </div>

        <div>
          <p className="a-lbl text-primary">Absensi · Informasi · Profil</p>
          <h1 className="mt-3 text-[2.25rem] leading-[1.1] font-bold tracking-tight text-balance text-foreground">
            {SCHOOL_INFO.name}
          </h1>
          <p className="mt-3 max-w-[85%] text-sm leading-relaxed text-muted-foreground">
            Portal digital untuk absensi GPS dan informasi siswa — cepat,
            akurat, satu NISN.
          </p>
          <span className="mt-5 inline-block text-xs font-medium text-muted-foreground">
            {new Intl.DateTimeFormat("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "Asia/Jakarta",
            }).format(new Date())}
          </span>
        </div>
      </section>

      {/* Bottom Form */}
      <section className="border-t bg-card px-6 pt-6 pb-7">
        <form onSubmit={onSubmit} className="space-y-5">
          <label
            htmlFor="student-nis"
            className="block text-xs font-semibold tracking-wide text-foreground"
          >
            NISN Siswa
          </label>
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-3"
            >
              <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-destructive">
                  Terjadi kendala
                </p>
                <p className="text-xs leading-relaxed text-destructive/80">
                  {error}
                </p>
              </div>
            </div>
          ) : null}

          {message ? (
            <div
              role="status"
              className="flex items-start gap-3 rounded-xl border border-attendance-present/30 bg-attendance-present/8 px-4 py-3"
            >
              <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-attendance-present" />
              <p className="text-xs leading-relaxed font-medium text-attendance-present">
                {message}
              </p>
            </div>
          ) : null}

          <div className="relative">
            <UserRoundIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="student-nis"
              aria-label="Masukkan NISN Anda"
              inputMode="numeric"
              placeholder="Masukkan NISN"
              value={nis}
              onChange={(event) => onNisChange(event.target.value)}
              autoComplete="username"
              className="h-13 rounded-xl border-border bg-background pr-4 pl-10 text-base font-medium shadow-none transition-all placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-primary"
              required
            />
          </div>

          <div className="space-y-3">
            <Button
              type="submit"
              className="a-btn h-13 w-full transition-transform hover:opacity-90 active:scale-[0.99]"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-background border-t-transparent" />
                  Memeriksa...
                </span>
              ) : (
                "Masuk ke Portal"
              )}
            </Button>
            <p className="text-center text-[11px] text-muted-foreground">
              Kendala akses?{" "}
              <a
                href="#"
                className="font-semibold text-foreground underline underline-offset-2"
              >
                Hubungi kesiswaan
              </a>
            </p>
          </div>
        </form>

        <div className="mt-4 border-t pt-3.5">
          <Button
            variant="ghost"
            className="h-9 w-full text-xs font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            asChild
          >
            <a
              href="/guru"
              className="flex items-center justify-center gap-1.5"
            >
              <LogInIcon className="size-3.5" />
              Portal Guru & Wali Kelas
            </a>
          </Button>
        </div>
      </section>
    </div>
  )
}

export function LoginClock() {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const time = now ? splitClock(now) : null

  return (
    <span className="a-mono inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground">
      <span className="size-1.5 animate-pulse rounded-full bg-attendance-present" />
      <ClockIcon className="size-3 text-muted-foreground" />
      {time ? `${time.hour}:${time.minute}:${time.second}` : "--:--:--"}
    </span>
  )
}
