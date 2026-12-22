"use client"

// ─── Guru Page — slim router ──────────────────────────
// Semua tab sudah dipecah ke components/guru/
// File ini hanya: login state + routing ke tab.

import { FormEvent, useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import {
  ChevronLeftIcon,
  ClockIcon,
  Loader2Icon,
  UserRoundIcon,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TeacherBottomNav, type TeacherTab } from "@/components/guru/shared"
import {
  storageKey,
  SCHOOL_INFO,
  type TeacherSession,
  useClockTime,
} from "@/components/guru/shared"
import { TeacherAnimatedTab } from "@/components/guru/animated-tab"
import { TeacherHomeTab } from "@/components/guru/home-tab"
import { TeacherRekapTab } from "@/components/guru/rekap-tab"
import { TeacherKegiatanTab } from "@/components/guru/kegiatan-tab"
import { TeacherPoinTab } from "@/components/guru/poin-tab"

import { TeacherProfileTab } from "@/components/guru/profile-tab"
import { TeacherHealthTab } from "@/components/guru/health-tab"
import { TeacherBerkasTab } from "@/components/guru/berkas-tab"

// ─── Login Clock ──────────────────────────────────────
function LoginClock() {
  const time = useClockTime()
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 py-1 text-[10px] font-black text-foreground tabular-nums shadow-sm">
      <ClockIcon className="size-3" />
      {time}
    </span>
  )
}

// ─── Main Page ────────────────────────────────────────
export default function GuruPage() {
  const [session, setSession] = useState<TeacherSession | null>(null)
  const [nip, setNip] = useState("")
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)

  useEffect(() => {
    let cancelled = false
    void Promise.resolve().then(() => {
      if (cancelled) return
      const saved = localStorage.getItem(storageKey)
      if (saved) setSession(JSON.parse(saved))
      setCheckingSession(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    if (!nip.trim()) return
    setIsLoggingIn(true)
    try {
      const res = await fetch("/api/guru-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nip: nip.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      localStorage.setItem(storageKey, JSON.stringify(data))
      setSession(data)
      toast.success(`Selamat datang, ${data.name}!`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Login gagal")
    } finally {
      setIsLoggingIn(false)
    }
  }

  function handleLogout() {
    localStorage.removeItem(storageKey)
    setSession(null)
    setNip("")
  }

  // Loading
  if (checkingSession) {
    return (
      <main className="guru-page flex min-h-svh items-center justify-center bg-muted/40">
        <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
      </main>
    )
  }

  // Login page
  if (!session) {
    return (
      <main className="guru-page min-h-svh bg-background font-sans text-foreground sm:px-4 sm:py-8">
        <div className="mx-auto flex min-h-svh w-full max-w-[430px] flex-col overflow-hidden bg-background sm:max-h-[920px] sm:min-h-[850px] sm:rounded-[2.5rem] sm:border sm:border-border/60 sm:shadow-2xl sm:shadow-foreground/10">
          {/* Header: logo + jam */}
          <div className="flex items-center justify-between px-6 pt-6 pb-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <Image
                src="/logo.png"
                alt=""
                width={24}
                height={24}
                className="size-6 shrink-0 object-contain"
              />
              <span className="truncate text-[11px] font-semibold tracking-tight text-muted-foreground">
                {SCHOOL_INFO.name} · Portal Guru
              </span>
            </div>
            <LoginClock />
          </div>

          {/* Editorial Hero */}
          <section className="relative flex flex-col px-6 pt-4 pb-8">
            <div className="relative -mx-6 min-h-[220px] flex-1">
              <Image
                src="/img/login-guru.webp"
                alt="Ilustrasi guru melakukan absensi"
                fill
                sizes="(max-width: 430px) 100vw, 430px"
                className="object-contain object-bottom"
                priority
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-card to-transparent" />
            </div>
            <div>
              <p className="text-[11px] font-medium tracking-[0.2em] text-primary uppercase">
                Absensi · Rekap · Poin
              </p>
              <h1 className="mt-3 text-[2.25rem] leading-[1.1] font-bold tracking-tight text-balance text-foreground">
                {SCHOOL_INFO.name}
              </h1>
              <p className="mt-3 max-w-[85%] text-sm leading-relaxed text-muted-foreground">
                Portal untuk mengelola absensi kelas, rekap, dan poin siswa —
                cepat dan akurat.
              </p>
              <span className="mt-5 inline-block text-xs font-medium text-muted-foreground">
                {new Intl.DateTimeFormat("id-ID", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                }).format(new Date())}
              </span>
            </div>
          </section>

          {/* Form */}
          <form
            onSubmit={handleLogin}
            className="flex flex-col gap-5 border-t bg-card px-6 pt-6 pb-7"
          >
            <div className="space-y-2">
              <label
                htmlFor="nip-input"
                className="block text-xs font-semibold tracking-wide text-foreground"
              >
                NIP Guru
              </label>
              <div className="relative">
                <UserRoundIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="nip-input"
                  aria-label="Masukkan NIP Anda"
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  inputMode="numeric"
                  autoComplete="username"
                  placeholder="Masukkan NIP"
                  className="h-13 rounded-lg border-border/70 bg-background pr-4 pl-10 text-base font-medium shadow-none placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-primary"
                  required
                />
              </div>
              <p className="text-[11px] font-medium text-muted-foreground">
                Gunakan NIP yang terdaftar.
              </p>
            </div>
            <Button
              id="guru-login-btn"
              type="submit"
              disabled={isLoggingIn}
              className="h-13 w-full rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-none transition-all hover:bg-primary/90 active:scale-[0.99]"
            >
              {isLoggingIn ? (
                <span className="flex items-center gap-2">
                  <Loader2Icon className="size-4 animate-spin" />
                  Memverifikasi...
                </span>
              ) : (
                "Masuk ke Portal"
              )}
            </Button>
            <div className="flex items-center justify-center pt-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-9 text-xs font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                asChild
              >
                <Link href="/" className="flex items-center gap-1.5">
                  <ChevronLeftIcon className="size-3.5" />
                  Kembali ke Portal Siswa
                </Link>
              </Button>
            </div>
          </form>
        </div>
      </main>
    )
  }

  return <TeacherPortal session={session} onLogout={handleLogout} />
}

// ─── Portal Shell ─────────────────────────────────────
function TeacherPortal({
  session,
  onLogout,
}: {
  session: TeacherSession
  onLogout: () => void
}) {
  const [activeTab, setActiveTab] = useState<TeacherTab>("home")

  return (
    <main className="guru-page min-h-svh bg-muted/40 font-sans text-foreground">
      <div className="mx-auto flex min-h-svh w-full max-w-[430px] flex-col bg-background pb-20 sm:my-6 sm:min-h-[calc(100svh-3rem)] sm:rounded-[2.5rem] sm:border sm:shadow-2xl sm:shadow-foreground/10">
        <TeacherAnimatedTab active={activeTab}>
          {activeTab === "home" && (
            <TeacherHomeTab
              session={session}
              onOpenHealth={() => setActiveTab("health")}
              onOpenBerkas={() => setActiveTab("berkas")}
            />
          )}
          {activeTab === "health" && (
            <TeacherHealthTab
              session={session}
              onBack={() => setActiveTab("home")}
            />
          )}
          {activeTab === "berkas" && (
            <TeacherBerkasTab
              session={session}
              onBack={() => setActiveTab("home")}
            />
          )}
          {activeTab === "rekap" && <TeacherRekapTab session={session} />}
          {activeTab === "kegiatan" && <TeacherKegiatanTab session={session} />}
          {activeTab === "poin" && <TeacherPoinTab session={session} />}

          {activeTab === "profile" && (
            <TeacherProfileTab session={session} onLogout={onLogout} />
          )}
        </TeacherAnimatedTab>
        <TeacherBottomNav activeTab={activeTab} onTabChange={setActiveTab} />
      </div>
    </main>
  )
}
