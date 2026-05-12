"use client"

import { useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Eye, EyeOff } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { signIn } from "@/lib/auth-client"

export default function LoginPage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    try {
      await signIn.email(
        { email, password },
        {
          onSuccess: () => router.push("/dashboard"),
          onError: (ctx: { error: { message: string } }) => {
            setError(ctx.error.message || "Gagal masuk")
          },
        }
      )
    } catch {
      setError("Terjadi kesalahan")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-primary/15 px-4 py-6 md:px-8">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,var(--primary)_1px,transparent_1.5px)] [background-size:18px_18px] opacity-35" />
      <div className="absolute inset-0 bg-[linear-gradient(135deg,var(--primary)_0%,transparent_28%,transparent_72%,var(--primary)_100%)] opacity-20" />
      <Card className="relative grid w-full max-w-4xl gap-0 overflow-hidden rounded-xl border bg-card p-0 shadow-sm md:min-h-[430px] md:grid-cols-[0.85fr_1.4fr]">
        <aside className="relative hidden overflow-hidden border-r bg-primary/10 md:flex md:flex-col md:justify-between">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,var(--primary)_1px,transparent_1.5px)] [background-size:14px_14px] opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-b from-card/35 via-card/75 to-card" />

          <div className="relative flex flex-col gap-6 p-6">
            <div className="flex items-center gap-3">
              <div className="relative size-12 overflow-hidden rounded-lg bg-background ring-1 ring-border">
                <Image
                  src="/logo.png"
                  alt="Logo Rekapin"
                  fill
                  sizes="48px"
                  className="object-contain p-1"
                  priority
                />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold tracking-tight">
                  Rekapin
                </h2>
                <p className="text-[11px] font-medium text-muted-foreground">
                  School Dashboard
                </p>
              </div>
            </div>

            <div className="border-l-4 border-primary py-0.5 pl-4">
              <h3 className="text-lg font-semibold tracking-tight">
                Portal dashboard ujian
              </h3>
              <p className="mt-1.5 max-w-56 text-xs leading-5 text-muted-foreground">
                Kelola absensi, pelanggaran, dan penghargaan dalam satu
                dashboard.
              </p>
            </div>
          </div>

          <div className="relative p-6">
            <div className="flex items-center justify-between rounded-lg border bg-card/90 px-3 py-2.5 text-[11px] shadow-sm">
              <span className="text-muted-foreground">Versi</span>
              <span className="font-semibold tracking-wide">
                2.0.0
              </span>
            </div>
          </div>
        </aside>

        <section className="flex items-center justify-center px-6 py-8 md:px-12 lg:px-20">
          <div className="w-full max-w-sm space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-primary-foreground uppercase">
                Masuk sistem
              </p>
              <h1 className="text-2xl font-semibold tracking-tight">
                Login ke dashboard
              </h1>
              <p className="text-xs text-muted-foreground">
                Gunakan akun yang diberikan administrator.
              </p>
            </div>

            <Separator />

            <form onSubmit={handleSubmit} className="space-y-4">
              {error ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@rekapin.app"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 bg-primary/10 px-3 text-sm md:text-sm"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-10 bg-primary/10 px-3 pr-11 text-sm md:text-sm"
                    required
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 flex items-center px-3.5 text-muted-foreground transition-colors hover:text-foreground"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan password"
                        : "Tampilkan password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="size-5" aria-hidden="true" />
                    ) : (
                      <Eye className="size-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="h-10 w-full"
                disabled={isLoading}
              >
                {isLoading ? "Memproses..." : "Masuk"}
              </Button>
            </form>

            <div className="flex items-center justify-between border-t pt-3 text-[11px] text-muted-foreground">
              <span>&copy; 2026</span>
              <span>Powered by Rekapin</span>
            </div>
          </div>
        </section>
      </Card>
    </main>
  )
}
