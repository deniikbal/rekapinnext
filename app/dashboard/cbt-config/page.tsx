"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const initialForm = {
  code: "",
  url: "",
  exitPassword: "",
  userAgent: "RekapinCBT/1.0",
  description: "",
}

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

type CbtConfig = {
  id: number
  teacher_id: string | null
  teacher_name: string | null
  code: string
  url: string
  exit_password: string
  user_agent: string
  description: string | null
  created_at: string
  updated_at: string
}

export default function CbtConfigPage() {
  const [configs, setConfigs] = useState<CbtConfig[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [visibleSecrets, setVisibleSecrets] = useState<Record<number, boolean>>(
    {}
  )
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingConfig, setEditingConfig] = useState<CbtConfig | null>(null)
  const [deletingConfig, setDeletingConfig] = useState<CbtConfig | null>(null)
  const [form, setForm] = useState(initialForm)
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const filteredConfigs = useMemo(() => {
    const keyword = search.toLowerCase().trim()
    if (!keyword) return configs

    return configs.filter((config) =>
      [
        config.code,
        config.url,
        config.user_agent,
        config.teacher_name || "",
        config.description || "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(keyword)
    )
  }, [configs, search])

  useEffect(() => {
    let cancelled = false

    async function loadConfigs() {
      setLoading(true)
      try {
        const response = await fetch("/api/dashboard/cbt-config")
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || "Gagal memuat data")
        if (!cancelled) setConfigs(data)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Gagal memuat kode CBT"
        )
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadConfigs()

    return () => {
      cancelled = true
    }
  }, [])

  function openCreateForm() {
    setEditingConfig(null)
    setForm({ ...initialForm, code: generateCode() })
    setFormError("")
    setIsFormOpen(true)
  }

  function openEditForm(config: CbtConfig) {
    setEditingConfig(config)
    setForm({
      code: config.code,
      url: config.url,
      exitPassword: config.exit_password,
      userAgent: config.user_agent,
      description: config.description || "",
    })
    setFormError("")
    setIsFormOpen(true)
  }

  function updateForm(field: keyof typeof form, value: string) {
    setForm((current) => ({
      ...current,
      [field]: field === "code" ? value.toUpperCase().slice(0, 6) : value,
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError("")
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/dashboard/cbt-config", {
        method: editingConfig ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingConfig?.id, ...form }),
      })
      const data = await response.json()

      if (!response.ok) throw new Error(data.error || "Gagal menyimpan data")

      setConfigs((current) =>
        editingConfig
          ? current.map((config) =>
              config.id === editingConfig.id ? data : config
            )
          : [data, ...current]
      )
      setIsFormOpen(false)
      toast.success(
        editingConfig
          ? "Kode ujian CBT berhasil diperbarui"
          : "Kode ujian CBT berhasil dibuat"
      )
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal menyimpan kode CBT"
      setFormError(message)
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!deletingConfig) return

    setIsDeleting(true)
    try {
      const response = await fetch("/api/dashboard/cbt-config", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingConfig.id }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Gagal menghapus data")

      setConfigs((current) =>
        current.filter((config) => config.id !== deletingConfig.id)
      )
      setDeletingConfig(null)
      toast.success("Kode ujian CBT berhasil dihapus")
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal menghapus kode CBT"
      )
    } finally {
      setIsDeleting(false)
    }
  }

  function toggleSecret(id: number) {
    setVisibleSecrets((current) => ({ ...current, [id]: !current[id] }))
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <Badge variant="secondary" className="w-fit">
              <KeyRoundIcon className="size-3.5" />
              Kiosk CBT Android
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Manajemen Kode Ujian CBT
              </h1>
              <p className="text-muted-foreground">
                Kelola kode akses, URL portal ujian, dan password keluar untuk
                aplikasi Kiosk CBT siswa.
              </p>
            </div>
          </div>
          <Button onClick={openCreateForm}>
            <PlusIcon className="size-4" />
            Tambah Kode
          </Button>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">
                Total Kode Aktif
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold">{configs.length}</div>
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle>Endpoint Android</CardTitle>
              <CardDescription>
                Gunakan format berikut dari aplikasi Kiosk CBT.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <code className="block rounded-lg border bg-muted px-3 py-2 text-sm break-all">
                /api/cbt-config?code=KODEUJIAN
              </code>
            </CardContent>
          </Card>
        </section>

        <Card>
          <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Daftar Kode Akses</CardTitle>
              <CardDescription>
                URL ujian, password keluar, dan User-Agent APK disensor sampai
                tombol mata dibuka.
              </CardDescription>
            </div>
            <div className="relative w-full sm:max-w-xs">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari kode, URL, User-Agent, deskripsi..."
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kode</TableHead>
                    <TableHead>Guru</TableHead>
                    <TableHead>Deskripsi</TableHead>
                    <TableHead>URL Ujian</TableHead>
                    <TableHead>Password Keluar</TableHead>
                    <TableHead>User-Agent APK</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-28 text-center">
                        <Loader2Icon className="mx-auto size-5 animate-spin text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : filteredConfigs.length ? (
                    filteredConfigs.map((config) => {
                      const isVisible = Boolean(visibleSecrets[config.id])

                      return (
                        <TableRow key={config.id}>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => copyCode(config.code)}
                              className="inline-flex"
                              title="Klik untuk salin kode"
                            >
                              <Badge
                                variant="secondary"
                                className="cursor-pointer font-mono transition hover:bg-accent hover:text-accent-foreground"
                              >
                                {config.code}
                              </Badge>
                            </button>
                          </TableCell>
                          <TableCell className="min-w-40">
                            {config.teacher_name || "Admin / belum terkait"}
                          </TableCell>
                          <TableCell className="min-w-40">
                            {config.description || "-"}
                          </TableCell>
                          <TableCell className="max-w-64">
                            <MaskedValue
                              value={config.url}
                              visible={isVisible}
                              label="URL ujian"
                            />
                          </TableCell>
                          <TableCell>
                            <MaskedValue
                              value={config.exit_password}
                              visible={isVisible}
                              label="password keluar"
                            />
                          </TableCell>
                          <TableCell className="max-w-56">
                            <MaskedValue
                              value={config.user_agent}
                              visible={isVisible}
                              label="User-Agent APK"
                            />
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => toggleSecret(config.id)}
                                aria-label={
                                  isVisible
                                    ? "Sembunyikan rahasia"
                                    : "Lihat rahasia"
                                }
                              >
                                {isVisible ? (
                                  <EyeOffIcon className="size-4" />
                                ) : (
                                  <EyeIcon className="size-4" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => openEditForm(config)}
                                aria-label="Ubah"
                              >
                                <EditIcon className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setDeletingConfig(config)}
                                aria-label="Hapus"
                              >
                                <Trash2Icon className="size-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="h-28 text-center text-muted-foreground"
                      >
                        Belum ada kode CBT yang cocok.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </main>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingConfig ? "Ubah Kode CBT" : "Tambah Kode CBT"}
            </DialogTitle>
            <DialogDescription>
              Kode akan dinormalisasi menjadi uppercase maksimal 6 karakter.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="code">Kode Akses</Label>
              <div className="flex gap-2">
                <Input
                  id="code"
                  value={form.code}
                  onChange={(event) => updateForm("code", event.target.value)}
                  placeholder="MATH26"
                  required
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => updateForm("code", generateCode())}
                >
                  <RefreshCwIcon className="size-4" />
                  Random
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="url">URL Portal Ujian</Label>
              <Input
                id="url"
                type="url"
                value={form.url}
                onChange={(event) => updateForm("url", event.target.value)}
                placeholder="https://cbt.sekolah.sch.id"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="exitPassword">Password Keluar</Label>
              <Input
                id="exitPassword"
                value={form.exitPassword}
                onChange={(event) =>
                  updateForm("exitPassword", event.target.value)
                }
                placeholder="rekapin"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="userAgent">User-Agent APK</Label>
              <Input
                id="userAgent"
                value={form.userAgent}
                onChange={(event) =>
                  updateForm("userAgent", event.target.value)
                }
                placeholder="RekapinCBT/1.0"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Deskripsi</Label>
              <Input
                id="description"
                value={form.description}
                onChange={(event) =>
                  updateForm("description", event.target.value)
                }
                placeholder="Matematika kelas XII"
              />
            </div>
            {formError ? (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {formError}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFormOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deletingConfig}
        onOpenChange={(open) => !open && setDeletingConfig(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus kode CBT?</AlertDialogTitle>
            <AlertDialogDescription>
              Kode {deletingConfig?.code} akan dihapus dan tidak bisa digunakan
              lagi oleh aplikasi Android.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}

async function copyCode(code: string) {
  try {
    await navigator.clipboard.writeText(code)
    toast.success(`Kode ${code} disalin`)
  } catch {
    toast.error("Gagal menyalin kode")
  }
}

function MaskedValue({
  value,
  visible,
  label,
}: {
  value: string
  visible: boolean
  label: string
}) {
  return (
    <span className="block max-w-full truncate font-mono text-sm">
      {visible ? value : maskValue(value, label)}
    </span>
  )
}

function maskValue(value: string, label: string) {
  if (!value) return `Tidak ada ${label}`
  return "••••••••••••"
}

function generateCode() {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const values = crypto.getRandomValues(new Uint32Array(6))
    return Array.from(
      values,
      (value) => alphabet[value % alphabet.length]
    ).join("")
  }

  return Array.from(
    { length: 6 },
    () => alphabet[Math.floor(Math.random() * alphabet.length)]
  ).join("")
}
