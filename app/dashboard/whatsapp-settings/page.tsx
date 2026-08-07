"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  BellIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardIcon,
  GlobeIcon,
  Loader2Icon,
  MessageCircleIcon,
  PlayIcon,
  SaveIcon,
  SearchIcon,
  SendIcon,
  SmartphoneIcon,
  UsersIcon,
} from "lucide-react"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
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
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface WhatsAppSettings {
  id: number | null
  endpoint_url: string | null
  device_id: string | null
  username: string | null
  password: string | null
  is_automation_active: boolean
  target: string | null
  send_time: string | null
  secretary_group: string | null
}

interface WhatsAppGroup {
  name: string
  jid: string
  members?: number
}

const defaultSettings: WhatsAppSettings = {
  id: null,
  endpoint_url: "",
  device_id: "",
  username: "",
  password: "",
  is_automation_active: true,
  target: "",
  send_time: "08:00",
  secretary_group: "",
}

export default function WhatsAppSettingsPage() {
  const [settings, setSettings] = useState<WhatsAppSettings>(defaultSettings)
  const [groups, setGroups] = useState<WhatsAppGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [loadingGroups, setLoadingGroups] = useState(false)
  const [search, setSearch] = useState("")
  const [currentGroupPage, setCurrentGroupPage] = useState(1)

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const response = await fetch("/api/whatsapp-settings")
        const data = await response.json()

        if (!response.ok) {
          toast.error(data.error || "Gagal memuat pengaturan WhatsApp")
          return
        }

        if (data) {
          setSettings({
            id: data.id,
            endpoint_url: data.endpoint_url ?? defaultSettings.endpoint_url,
            device_id: data.device_id ?? defaultSettings.device_id,
            username: data.username ?? defaultSettings.username,
            password: data.password ?? defaultSettings.password,
            is_automation_active:
              data.is_automation_active ?? defaultSettings.is_automation_active,
            target: data.target ?? defaultSettings.target,
            send_time: data.send_time ?? defaultSettings.send_time,
            secretary_group:
              data.secretary_group ?? defaultSettings.secretary_group,
          })
        }
      } catch (error) {
        console.error("Error fetching WhatsApp settings:", error)
        toast.error("Gagal memuat pengaturan WhatsApp")
      } finally {
        setLoading(false)
      }
    }

    loadSettings()
  }, [])

  const filteredGroups = useMemo(() => {
    const keyword = search.toLowerCase().trim()

    if (!keyword) {
      return groups
    }

    return groups.filter(
      (group) =>
        group.name.toLowerCase().includes(keyword) ||
        group.jid.toLowerCase().includes(keyword)
    )
  }, [groups, search])

  const groupPageSize = 5
  const totalGroupPages = Math.max(
    1,
    Math.ceil(filteredGroups.length / groupPageSize)
  )
  const paginatedGroups = filteredGroups.slice(
    (currentGroupPage - 1) * groupPageSize,
    currentGroupPage * groupPageSize
  )

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)

    try {
      const response = await fetch("/api/whatsapp-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal menyimpan pengaturan WhatsApp")
        return
      }

      setSettings({
        id: data.id,
        endpoint_url: data.endpoint_url,
        device_id: data.device_id,
        username: data.username,
        password: data.password,
        is_automation_active: data.is_automation_active,
        target: data.target,
        send_time: data.send_time,
        secretary_group: data.secretary_group,
      })
      toast.success("Pengaturan WhatsApp berhasil disimpan")
    } catch (error) {
      console.error("Error saving WhatsApp settings:", error)
      toast.error("Terjadi kesalahan saat menyimpan pengaturan")
    } finally {
      setSaving(false)
    }
  }

  const handleTestNow = async () => {
    setTesting(true)

    try {
      const response = await fetch("/api/whatsapp-settings/test", {
        method: "POST",
      })
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal mengirim test WhatsApp")
        return
      }

      toast.success("Test rekap WhatsApp berhasil dikirim")
    } catch (error) {
      console.error("Error sending WhatsApp test:", error)
      toast.error("Terjadi kesalahan saat mengirim test")
    } finally {
      setTesting(false)
    }
  }

  const handleLoadGroups = async () => {
    setLoadingGroups(true)

    try {
      const response = await fetch("/api/whatsapp-settings/groups")
      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal memuat daftar grup")
        return
      }

      setGroups(data)
      setCurrentGroupPage(1)
      toast.success("Daftar grup berhasil dimuat")
    } catch (error) {
      console.error("Error loading WhatsApp groups:", error)
      toast.error("Terjadi kesalahan saat memuat grup")
    } finally {
      setLoadingGroups(false)
    }
  }

  const handleCopyGroup = async (jid: string) => {
    await navigator.clipboard.writeText(jid)
    toast.success("ID Grup berhasil disalin")
  }

  if (loading) {
    return (
      <DashboardShell>
        <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-[520px] w-full" />
        </main>
      </DashboardShell>
    )
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <Badge variant="secondary" className="w-fit">
              <MessageCircleIcon className="size-3.5" />
              WhatsApp Gateway
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                WhatsApp Configuration
              </h1>
              <p className="text-muted-foreground">
                Kelola koneksi gateway, otomasi notifikasi, dan pencarian grup
                WhatsApp.
              </p>
            </div>
          </div>
          <Button type="submit" form="whatsapp-settings-form" disabled={saving}>
            {saving ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <SaveIcon className="size-4" />
            )}
            {saving ? "Menyimpan..." : "Simpan Pengaturan"}
          </Button>
        </section>

        <form id="whatsapp-settings-form" onSubmit={handleSave}>
          <Tabs defaultValue="api" className="gap-4">
            <TabsList className="grid w-full grid-cols-3 lg:w-fit">
              <TabsTrigger value="api">
                <GlobeIcon className="size-4" />
                API Connection
              </TabsTrigger>
              <TabsTrigger value="automation">
                <BellIcon className="size-4" />
                Automation
              </TabsTrigger>
              <TabsTrigger value="discovery">
                <UsersIcon className="size-4" />
                Discovery
              </TabsTrigger>
            </TabsList>

            <TabsContent value="api">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <SmartphoneIcon className="size-5" />
                    Kredensial Gateway
                  </CardTitle>
                  <CardDescription>
                    Atur endpoint server dan autentikasi device WhatsApp
                    gateway.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="endpoint_url">Endpoint URL</Label>
                    <Input
                      id="endpoint_url"
                      type="url"
                      placeholder="https://api.whatsapp-gateway.com"
                      value={settings.endpoint_url || ""}
                      onChange={(event) =>
                        setSettings((current) => ({
                          ...current,
                          endpoint_url: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="device_id">Device / Session ID</Label>
                    <Input
                      id="device_id"
                      placeholder="UUID atau nama session gateway"
                      value={settings.device_id || ""}
                      onChange={(event) =>
                        setSettings((current) => ({
                          ...current,
                          device_id: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="username">Username</Label>
                    <Input
                      id="username"
                      autoComplete="username"
                      placeholder="Username gateway"
                      value={settings.username || ""}
                      onChange={(event) =>
                        setSettings((current) => ({
                          ...current,
                          username: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Password gateway"
                      value={settings.password || ""}
                      onChange={(event) =>
                        setSettings((current) => ({
                          ...current,
                          password: event.target.value,
                        }))
                      }
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="automation">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BellIcon className="size-5" />
                    Otomasi Rekap
                  </CardTitle>
                  <CardDescription>
                    Tentukan tujuan dan jadwal pengiriman rekap absensi harian.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between rounded-sm border p-4">
                    <div className="space-y-1">
                      <Label>Status Otomasi</Label>
                      <p className="text-sm text-muted-foreground">
                        Kirim laporan harian otomatis ke WhatsApp setiap wali
                        kelas setiap hari.
                      </p>
                    </div>
                    <Switch
                      checked={settings.is_automation_active}
                      onCheckedChange={(checked) =>
                        setSettings((current) => ({
                          ...current,
                          is_automation_active: checked,
                        }))
                      }
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-[1fr_220px]">
                    <div className="space-y-2">
                      <Label htmlFor="target">Nomor Target Test</Label>
                      <Input
                        id="target"
                        placeholder="6281234567890 atau 1203630xxxx@g.us"
                        value={settings.target || ""}
                        onChange={(event) =>
                          setSettings((current) => ({
                            ...current,
                            target: event.target.value,
                          }))
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Nomor tujuan untuk tombol Test Sekarang (laporan dikirim
                        ke sini).
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="send_time">Waktu Kirim</Label>
                      <Input
                        id="send_time"
                        type="time"
                        value={settings.send_time || ""}
                        onChange={(event) =>
                          setSettings((current) => ({
                            ...current,
                            send_time: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="secretary_group">Group Sekretaris</Label>
                      <Input
                        id="secretary_group"
                        placeholder="1203630xxxx@g.us (ID grup WhatsApp)"
                        value={settings.secretary_group || ""}
                        onChange={(event) =>
                          setSettings((current) => ({
                            ...current,
                            secretary_group: event.target.value,
                          }))
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Tujuan rekap kehadiran guru harian. Cari ID grup di tab
                        Discovery lalu salin ke sini.
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleTestNow}
                      disabled={testing}
                    >
                      {testing ? (
                        <Loader2Icon className="size-4 animate-spin" />
                      ) : (
                        <PlayIcon className="size-4" />
                      )}
                      {testing ? "Mengirim..." : "Test Sekarang"}
                    </Button>
                  </div>

                  <div className="rounded-sm border bg-muted/30 p-4">
                    <Label className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      Cron Job URL — Laporan Harian
                    </Label>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Kirim rekap absensi ke setiap wali kelas otomatis setiap
                      hari. Setel di cron-job.org dengan jadwal harian.
                    </p>
                    <code className="mt-2 block rounded-sm bg-background px-3 py-2 font-mono text-xs break-all text-foreground">
                      {typeof window !== "undefined"
                        ? `${window.location.origin}/api/cron/daily-report?key=rahasia123`
                        : "https://domainkamu.com/api/cron/daily-report?key=rahasia123"}
                    </code>
                  </div>

                  <div className="rounded-sm border bg-muted/30 p-4">
                    <Label className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      Cron Job URL — Pengingat Absensi
                    </Label>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Kirim pengingat ke grup jika ada kelas yang belum absen,
                      dijalankan setiap jam. Otomatis berhenti jika semua kelas
                      sudah absen.
                    </p>
                    <code className="mt-2 block rounded-sm bg-background px-3 py-2 font-mono text-xs break-all text-foreground">
                      {typeof window !== "undefined"
                        ? `${window.location.origin}/api/cron/remind-missing?key=rahasia123`
                        : "https://domainkamu.com/api/cron/remind-missing?key=rahasia123"}
                    </code>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="discovery">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UsersIcon className="size-5" />
                    Pencarian Grup
                  </CardTitle>
                  <CardDescription>
                    Muat daftar grup dari gateway lalu salin JID untuk target
                    otomasi.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-col gap-3 md:flex-row">
                    <Button
                      type="button"
                      onClick={handleLoadGroups}
                      disabled={loadingGroups}
                    >
                      {loadingGroups ? (
                        <Loader2Icon className="size-4 animate-spin" />
                      ) : (
                        <SendIcon className="size-4" />
                      )}
                      {loadingGroups ? "Memuat Grup..." : "Muat Grup"}
                    </Button>
                    <div className="relative flex-1">
                      <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder="Cari nama grup atau JID..."
                        className="pl-9"
                        value={search}
                        onChange={(event) => {
                          setSearch(event.target.value)
                          setCurrentGroupPage(1)
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    {paginatedGroups.map((group) => (
                      <div
                        key={group.jid}
                        className="flex flex-col gap-3 rounded-sm border p-4 md:flex-row md:items-center md:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{group.name}</p>
                          </div>
                          <p className="text-sm break-all text-muted-foreground">
                            {group.jid}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleCopyGroup(group.jid)}
                        >
                          <ClipboardIcon className="size-4" />
                          Salin
                        </Button>
                      </div>
                    ))}

                    {groups.length === 0 ? (
                      <div className="rounded-sm border border-dashed p-8 text-center">
                        <p className="font-medium">Daftar grup belum dimuat</p>
                        <p className="text-sm text-muted-foreground">
                          Klik tombol Muat Grup untuk mengambil daftar grup dari
                          gateway.
                        </p>
                      </div>
                    ) : null}

                    {groups.length > 0 && filteredGroups.length === 0 ? (
                      <div className="rounded-sm border border-dashed p-8 text-center">
                        <p className="font-medium">Grup tidak ditemukan</p>
                        <p className="text-sm text-muted-foreground">
                          Coba gunakan kata kunci pencarian lain.
                        </p>
                      </div>
                    ) : null}

                    {filteredGroups.length > 0 ? (
                      <div className="flex flex-col gap-3 border-t pt-4 md:flex-row md:items-center md:justify-between">
                        <p className="text-sm text-muted-foreground">
                          Menampilkan {paginatedGroups.length} dari{" "}
                          {filteredGroups.length} grup
                        </p>
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setCurrentGroupPage((page) =>
                                Math.max(1, page - 1)
                              )
                            }
                            disabled={currentGroupPage === 1}
                          >
                            <ChevronLeftIcon className="size-4" />
                            Sebelumnya
                          </Button>
                          <span className="text-sm text-muted-foreground">
                            Halaman {currentGroupPage} dari {totalGroupPages}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setCurrentGroupPage((page) =>
                                Math.min(totalGroupPages, page + 1)
                              )
                            }
                            disabled={currentGroupPage === totalGroupPages}
                          >
                            Berikutnya
                            <ChevronRightIcon className="size-4" />
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </form>
      </main>
    </DashboardShell>
  )
}
