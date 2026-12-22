"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import {
  ActivityIcon,
  BookOpenIcon,
  DatabaseIcon,
  BellIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CalendarOffIcon,
  ClipboardListIcon,
  FlagIcon,
  ArrowUpRightIcon,
  ChevronDownIcon,
  FileSearchIcon,
  FileTextIcon,
  FolderOpenIcon,
  HistoryIcon,
  TagsIcon,
  TriangleAlertIcon,
  GraduationCapIcon,
  IdCardIcon,
  UserXIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  Loader2Icon,
  LogOutIcon,
  MessageCircleIcon,
  SearchIcon,
  ShieldCheckIcon,
  TrophyIcon,
  SettingsIcon,
  UserCogIcon,
  SchoolIcon,
  SlidersHorizontalIcon,
  UserCheckIcon,
  UsersIcon,
} from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { logAuthActivity } from "@/lib/activity-log-client"
import { ModeToggle } from "@/components/mode-toggle"
import { signOut } from "@/lib/auth-client"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar"

const dashboardNavigation = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon },
]

const otherNavigation = [
  {
    title: "Rekap Absensi",
    href: "/dashboard/attendance",
    icon: CalendarCheckIcon,
  },
  {
    title: "Pelanggaran",
    href: "/dashboard/violations",
    icon: TriangleAlertIcon,
  },
  {
    title: "Penghargaan",
    href: "/dashboard/rewards",
    icon: TrophyIcon,
  },
  { title: "Mutasi/Keluar", href: "/dashboard/mutations", icon: UserXIcon },
  { title: "Laporan", href: "/dashboard/reports", icon: FileTextIcon },
  {
    title: "Rekap Guru",
    href: "/dashboard/rekap-guru",
    icon: HistoryIcon,
  },
]

/** Menu yang boleh diakses role kurikulum (laporan & rekap guru). */
const KURIKULUM_ALLOWED_HREFS = [
  "/dashboard/reports",
  "/dashboard/rekap-guru",
] as const

const KURIKULUM_DEFAULT_HREF = "/dashboard/reports"

/** Menu yang boleh diakses role guru_bk (laporan, rekap absensi, pelanggaran, penghargaan, mutasi, BK submenu). */
const BK_ALLOWED_HREFS = [
  "/dashboard/reports",
  "/dashboard/data-master/siswa",
  "/dashboard/data-master/kelas",
  "/dashboard/attendance",
  "/dashboard/violations",
  "/dashboard/rewards",
  "/dashboard/mutations",
  "/dashboard/bk-reports",
  "/dashboard/skorsing",
  "/dashboard/surat-pemanggilan",
  "/dashboard/daftar-surat-pemanggilan",
  "/dashboard/data-perjanjian",
  "/dashboard/surat-perjanjian",
] as const

const BK_DEFAULT_HREF = "/dashboard/attendance"

/** Menu yang boleh diakses role kesiswaan. */
const KESISWAAN_ALLOWED_HREFS = [
  "/dashboard/data-master/siswa",
  "/dashboard/data-master/guru",
  "/dashboard/data-master/kelas",
  "/dashboard/attendance",
  "/dashboard/violations",
  "/dashboard/rewards",
  "/dashboard/mutations",
  "/dashboard/student-affairs-activities",
  "/dashboard/activities",
] as const

const KESISWAAN_DEFAULT_HREF = "/dashboard/attendance"

/** Sub-menu Master yang boleh diakses role guru_bk. */
const BK_MASTER_HREFS = [
  "/dashboard/data-master/siswa",
  "/dashboard/data-master/berkas-siswa",
  "/dashboard/data-master/kelas",
] as const

const KESISWAAN_MASTER_HREFS = [
  "/dashboard/data-master/siswa",
  "/dashboard/data-master/berkas-siswa",
  "/dashboard/data-master/guru",
  "/dashboard/data-master/kelas",
] as const

const masterNavigation = [
  { title: "Siswa", href: "/dashboard/data-master/siswa", icon: UsersIcon },
  {
    title: "Berkas Siswa",
    href: "/dashboard/data-master/berkas-siswa",
    icon: FolderOpenIcon,
  },
  { title: "Guru", href: "/dashboard/data-master/guru", icon: UserCheckIcon },
  { title: "Alumni", href: "/dashboard/alumni", icon: GraduationCapIcon },
  { title: "Kelas", href: "/dashboard/data-master/kelas", icon: SchoolIcon },
  {
    title: "Kartu Pelajar",
    href: "/dashboard/kartu-pelajar",
    icon: IdCardIcon,
  },
  {
    title: "Pendataan HP & Alamat",
    href: "/dashboard/pendataan-hp",
    icon: IdCardIcon,
  },
  {
    title: "Kenaikan Kelas",
    href: "/dashboard/kenaikan-kelas",
    icon: ArrowUpRightIcon,
  },
  {
    title: "Tahun Ajaran",
    href: "/dashboard/data-master/tahun-ajaran",
    icon: CalendarDaysIcon,
    adminOnly: true,
  },
  { title: "Users", href: "/dashboard/users", icon: UserCogIcon },
  { title: "Kategori", href: "/dashboard/categories", icon: TagsIcon },
  {
    title: "Jenis Pelanggaran",
    href: "/dashboard/violation-types",
    icon: TriangleAlertIcon,
  },
  { title: "Jenis Reward", href: "/dashboard/reward-types", icon: TrophyIcon },
  {
    title: "Pengaturan Absen",
    href: "/dashboard/attendance-settings",
    icon: SlidersHorizontalIcon,
    adminOnly: true,
  },
  {
    title: "Kontrol Absensi",
    href: "/dashboard/absensi-control",
    icon: CalendarOffIcon,
    adminOnly: true,
  },
  {
    title: "Hari Libur",
    href: "/dashboard/national-holidays",
    icon: CalendarDaysIcon,
    adminOnly: true,
  },
]

const bkNavigation = [
  {
    title: "Laporan BK",
    href: "/dashboard/bk-reports",
    icon: FileTextIcon,
  },
  {
    title: "Laporan Skorsing",
    href: "/dashboard/skorsing",
    icon: CalendarOffIcon,
  },
  {
    title: "Buat Surat Pemanggilan",
    href: "/dashboard/surat-pemanggilan",
    icon: FileTextIcon,
  },
  {
    title: "Daftar Surat Pemanggilan",
    href: "/dashboard/daftar-surat-pemanggilan",
    icon: FileTextIcon,
  },
  {
    title: "Data Siswa Perjanjian",
    href: "/dashboard/data-perjanjian",
    icon: ShieldCheckIcon,
  },
  {
    title: "Surat Perjanjian",
    href: "/dashboard/surat-perjanjian",
    icon: FileTextIcon,
  },
]

const adminNavigation = [
  {
    title: "Pendataan BB/LP",
    href: "/dashboard/health",
    icon: ActivityIcon,
  },
  {
    title: "Kegiatan Kesiswaan",
    href: "/dashboard/student-affairs-activities",
    icon: ClipboardListIcon,
  },
  {
    title: "Absensi Kegiatan",
    href: "/dashboard/activities",
    icon: FlagIcon,
  },
  {
    title: "Log Aktivitas",
    href: "/dashboard/activity-logs",
    icon: HistoryIcon,
  },
]

const settingNavigation = [
  {
    title: "Kode Ujian CBT",
    href: "/dashboard/cbt-config",
    icon: KeyRoundIcon,
  },
  {
    title: "WhatsApp",
    href: "/dashboard/whatsapp-settings",
    icon: MessageCircleIcon,
  },
]

type ActivityNotificationLog = {
  id: number
  actor_name: string | null
  actor_email: string | null
  action: string
  entity: string
  description: string
  created_at: string
  is_read?: boolean
}

type ActivityLogsResponse = {
  data: ActivityNotificationLog[]
  total: number
  page: number
  limit: number
}

type CurrentUser = {
  name: string
  email: string
  image: string | null
  role: string | null
}

const currentUserStorageKey = "rekapin-current-user"

function getCachedCurrentUser() {
  if (typeof window === "undefined") return null

  try {
    const cached = window.sessionStorage.getItem(currentUserStorageKey)
    return cached ? (JSON.parse(cached) as CurrentUser) : null
  } catch {
    return null
  }
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(
    getCachedCurrentUser
  )
  const [unreadActivityCount, setUnreadActivityCount] = useState(0)
  const [activityDropdownOpen, setActivityDropdownOpen] = useState(false)
  const [activityLogs, setActivityLogs] = useState<ActivityNotificationLog[]>(
    []
  )
  const [activityLogsLoading, setActivityLogsLoading] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadCurrentUser() {
      try {
        const response = await fetch("/api/me")
        if (!response.ok) return
        const data = await response.json()
        if (!cancelled) {
          setCurrentUser(data)
          window.sessionStorage.setItem(
            currentUserStorageKey,
            JSON.stringify(data)
          )
        }
      } catch {
        // silent
      }
    }

    void loadCurrentUser()

    return () => {
      cancelled = true
    }
  }, [])

  const isAdmin = currentUser?.role?.toLowerCase() === "admin"

  useEffect(() => {
    if (!currentUser) return

    let cancelled = false

    async function loadUnreadActivityCount() {
      try {
        const response = await fetch(
          "/api/activity-logs?mode=unread-count&scope=mine"
        )
        if (!response.ok) return
        const data = (await response.json()) as { total?: number }
        if (!cancelled) setUnreadActivityCount(data.total ?? 0)
      } catch {
        // silent
      }
    }

    void loadUnreadActivityCount()

    const handleActivityLogsRead = (event: Event) => {
      const read = (event as CustomEvent<{ read?: number }>).detail?.read ?? 0
      setUnreadActivityCount((count) => Math.max(0, count - read))
    }

    window.addEventListener("activity-logs-read", handleActivityLogsRead)
    window.addEventListener("focus", loadUnreadActivityCount)

    return () => {
      cancelled = true
      window.removeEventListener("activity-logs-read", handleActivityLogsRead)
      window.removeEventListener("focus", loadUnreadActivityCount)
    }
  }, [currentUser, pathname])

  async function markActivityLogsAsRead(logs: ActivityNotificationLog[]) {
    const unreadIds = logs.filter((log) => !log.is_read).map((log) => log.id)
    if (unreadIds.length === 0) return

    try {
      const response = await fetch("/api/activity-logs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: unreadIds }),
      })

      if (!response.ok) return

      const result = (await response.json()) as { read?: number }
      setUnreadActivityCount((count) =>
        Math.max(0, count - (result.read ?? unreadIds.length))
      )
      setActivityLogs((current) =>
        current.map((log) =>
          unreadIds.includes(log.id) ? { ...log, is_read: true } : log
        )
      )
    } catch {
      // silent
    }
  }

  async function loadActivityNotifications() {
    if (!currentUser) return

    setActivityLogsLoading(true)
    try {
      const response = await fetch(
        "/api/activity-logs?limit=8&page=1&scope=mine"
      )
      if (!response.ok) return
      const result = (await response.json()) as ActivityLogsResponse
      setActivityLogs(result.data)
      void markActivityLogsAsRead(result.data)
    } catch {
      // silent
    } finally {
      setActivityLogsLoading(false)
    }
  }

  useEffect(() => {
    if (!activityDropdownOpen || !currentUser) return

    const timer = window.setTimeout(() => void loadActivityNotifications(), 0)

    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityDropdownOpen, currentUser])

  const handleSignOut = async () => {
    setIsSigningOut(true)

    try {
      await logAuthActivity({
        action: "logout",
        description: `Logout dashboard ${currentUser?.email || "user"}`,
        metadata: {
          email: currentUser?.email,
          name: currentUser?.name,
          role: currentUser?.role,
        },
      })
      await signOut()
      window.sessionStorage.removeItem(currentUserStorageKey)
      router.push("/login")
      router.refresh()
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <SidebarProvider>
      <DashboardSidebar currentUser={currentUser} />
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-sidebar px-4 backdrop-blur md:px-6">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-6" />
          <div className="relative hidden flex-1 md:block">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Cari siswa, kelas, atau laporan..."
              className="max-w-md bg-muted/50 pl-9"
            />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <DropdownMenu
              open={activityDropdownOpen}
              onOpenChange={setActivityDropdownOpen}
            >
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  disabled={!currentUser}
                  className="relative"
                >
                  <BellIcon />
                  {currentUser && unreadActivityCount > 0 ? (
                    <span className="absolute -top-2 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-background">
                      {unreadActivityCount > 99 ? "99+" : unreadActivityCount}
                    </span>
                  ) : null}
                  <span className="sr-only">Notifikasi log aktivitas</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-96">
                <DropdownMenuLabel className="flex items-center justify-between gap-3">
                  <span>Aktivitas saya</span>
                  {unreadActivityCount > 0 ? (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                      {unreadActivityCount > 99 ? "99+" : unreadActivityCount}{" "}
                      baru
                    </span>
                  ) : null}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {activityLogsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
                  </div>
                ) : activityLogs.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                    <FileSearchIcon className="size-8 text-muted-foreground" />
                    <p className="text-sm font-medium">Belum ada aktivitas.</p>
                    <p className="text-xs text-muted-foreground">
                      Log terbaru akan tampil di sini.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-96 overflow-y-auto py-1">
                    {activityLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex gap-3 px-3 py-2.5 text-sm hover:bg-muted/60"
                      >
                        <span
                          className="mt-1 size-2 shrink-0 rounded-full bg-primary data-[read=true]:bg-muted"
                          data-read={log.is_read}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate font-medium">
                              {getActionLabel(log.action)}{" "}
                              {getEntityLabel(log.entity)}
                            </p>
                            <span className="shrink-0 text-[10px] text-muted-foreground">
                              {formatRelativeTime(log.created_at)}
                            </span>
                          </div>
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {log.description}
                          </p>
                          <p className="truncate text-[10px] text-muted-foreground">
                            {log.actor_name || "Sistem"}
                            {log.actor_email ? ` • ${log.actor_email}` : ""}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {isAdmin ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link
                        href="/dashboard/activity-logs"
                        className="justify-center"
                      >
                        Lihat semua log aktivitas
                      </Link>
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
            <ModeToggle />
            <UserMenu
              user={currentUser}
              isSigningOut={isSigningOut}
              onSignOut={handleSignOut}
            />
          </div>
        </header>
        {children}
      </SidebarInset>
    </SidebarProvider>
  )
}

function DashboardSidebar({
  currentUser,
}: {
  currentUser: CurrentUser | null
}) {
  const pathname = usePathname()
  const router = useRouter()
  const role = currentUser?.role ?? null
  const [openMenus, setOpenMenus] = useState({
    master: false,
    setting: false,
    bk: false,
  })

  const isAdmin = role?.toLowerCase() === "admin"
  const isGuru = role?.toLowerCase() === "guru"
  const isBk = role?.toLowerCase() === "guru_bk"
  const isKesiswaan = role?.toLowerCase() === "kesiswaan"
  const isKurikulum = role?.toLowerCase() === "kurikulum"
  const canShowMaster =
    role !== null && !isGuru && !isKurikulum
  const canShowBk = (isAdmin || isBk) && !isKurikulum
  const canShowAdmin = isAdmin && !isKurikulum && !isBk
  const canShowDashboardHome = !isKurikulum && !isBk
  const visibleMasterNavigation = masterNavigation.filter((item) => {
    if (item.adminOnly && !isAdmin) return false
    if (isKesiswaan) {
      return KESISWAAN_MASTER_HREFS.some(
        (href) => item.href === href || item.href.startsWith(`${href}/`)
      )
    }
    if (isBk) {
      return BK_MASTER_HREFS.some(
        (href) => item.href === href || item.href.startsWith(`${href}/`)
      )
    }
    return true
  })
  const visibleOtherNavigation = isKurikulum
    ? otherNavigation.filter((item) =>
        KURIKULUM_ALLOWED_HREFS.some(
          (href) => item.href === href || item.href.startsWith(`${href}/`)
        )
      )
    : isBk
      ? otherNavigation.filter((item) =>
          BK_ALLOWED_HREFS.some(
            (href) => item.href === href || item.href.startsWith(`${href}/`)
          )
        )
      : isKesiswaan
        ? otherNavigation.filter((item) =>
            KESISWAAN_ALLOWED_HREFS.some(
              (href) => item.href === href || item.href.startsWith(`${href}/`)
            )
          )
        : otherNavigation
  const isMasterActive = visibleMasterNavigation.some((item) =>
    pathname.startsWith(item.href)
  )
  const isSettingActive = settingNavigation.some((item) =>
    pathname.startsWith(item.href)
  )
  const isBkActive = bkNavigation.some((item) => pathname.startsWith(item.href))
  const visibleMenus = {
    master: openMenus.master || isMasterActive,
    setting: openMenus.setting || isSettingActive,
    bk: openMenus.bk || isBkActive,
  }

  useEffect(() => {
    if (isKurikulum) {
      const allowed = KURIKULUM_ALLOWED_HREFS.some(
        (href) => pathname === href || pathname.startsWith(`${href}/`)
      )
      if (!allowed) {
        router.replace(KURIKULUM_DEFAULT_HREF)
      }
      return
    }

    if (isBk) {
      const allowed = BK_ALLOWED_HREFS.some(
        (href) => pathname === href || pathname.startsWith(`${href}/`)
      )
      if (!allowed) {
        router.replace(BK_DEFAULT_HREF)
      }
      return
    }

    if (isKesiswaan) {
      const allowed = KESISWAAN_ALLOWED_HREFS.some(
        (href) => pathname === href || pathname.startsWith(`${href}/`)
      )
      if (!allowed) {
        router.replace(KESISWAAN_DEFAULT_HREF)
      }
      return
    }

    if (isGuru && pathname.startsWith("/dashboard/data-master")) {
      router.replace("/dashboard")
    }

    if ((isGuru || isBk) && pathname.startsWith("/dashboard/kenaikan-kelas")) {
      router.replace("/dashboard")
    }

    if (
      role !== null &&
      !isAdmin &&
      pathname.startsWith("/dashboard/absensi-control")
    ) {
      router.replace("/dashboard")
    }

    if (
      role !== null &&
      !isAdmin &&
      !isKesiswaan &&
      (isSettingActive || pathname.startsWith("/dashboard/attendance-settings"))
    ) {
      router.replace("/dashboard")
    }
  }, [
    isAdmin,
    isBk,
    isGuru,
    isKesiswaan,
    isKurikulum,
    isSettingActive,
    pathname,
    role,
    router,
  ])

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href={isKurikulum ? KURIKULUM_DEFAULT_HREF : "/dashboard"}>
                <div className="flex aspect-square size-8 items-center justify-center overflow-hidden rounded-sm bg-background ring-1 ring-border">
                  <Image
                    src="/logo.png"
                    alt="Logo sekolah"
                    width={32}
                    height={32}
                    className="size-full object-contain p-1"
                    priority
                  />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">
                    SMAN 1 Bantarujeg
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    Dashboard REKAPIN
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {canShowDashboardHome ? (
          <SidebarGroup>
            <SidebarGroupLabel>Dashboard</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {dashboardNavigation.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname === item.href}
                      tooltip={item.title}
                    >
                      <Link href={item.href}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}

        {canShowMaster ? (
          <SidebarGroup>
            <SidebarGroupLabel>Master</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={isMasterActive}
                    tooltip="Master"
                    onClick={() =>
                      setOpenMenus((current) => ({
                        ...current,
                        master: visibleMenus.master ? false : true,
                      }))
                    }
                  >
                    <DatabaseIcon />
                    <span>Master</span>
                    <ChevronDownIcon
                      className={`ml-auto size-4 transition-transform ${
                        visibleMenus.master ? "rotate-180" : ""
                      }`}
                    />
                  </SidebarMenuButton>
                  {visibleMenus.master ? (
                    <SidebarMenuSub>
                      {visibleMasterNavigation.map((item) => (
                        <SidebarMenuSubItem key={item.title}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={pathname.startsWith(item.href)}
                          >
                            <Link href={item.href}>
                              <item.icon />
                              <span>{item.title}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  ) : null}
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}

        <SidebarGroup>
          <SidebarGroupLabel>
            {isKurikulum ? "Menu Kurikulum" : "Menu Lain"}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {visibleOtherNavigation.map((item) => {
                const isActive =
                  item.href !== "#" && pathname.startsWith(item.href)

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.title}
                    >
                      <Link href={item.href}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {canShowBk ? (
          <SidebarGroup>
            <SidebarGroupLabel>BK</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={isBkActive}
                    tooltip="BK"
                    onClick={() =>
                      setOpenMenus((current) => ({
                        ...current,
                        bk: visibleMenus.bk ? false : true,
                      }))
                    }
                  >
                    <BookOpenIcon />
                    <span>BK</span>
                    <ChevronDownIcon
                      className={`ml-auto size-4 transition-transform ${
                        visibleMenus.bk ? "rotate-180" : ""
                      }`}
                    />
                  </SidebarMenuButton>
                  {visibleMenus.bk ? (
                    <SidebarMenuSub>
                      {bkNavigation.map((item) => (
                        <SidebarMenuSubItem key={item.title}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={pathname.startsWith(item.href)}
                          >
                            <Link href={item.href}>
                              <item.icon />
                              <span>{item.title}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  ) : null}
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}

        {canShowAdmin ? (
          <SidebarGroup>
            <SidebarGroupLabel>Admin</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {adminNavigation.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname.startsWith(item.href)}
                      tooltip={item.title}
                    >
                      <Link href={item.href}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}

        {isAdmin ? (
          <SidebarGroup>
            <SidebarGroupLabel>Setting</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={isSettingActive}
                    tooltip="Setting"
                    onClick={() =>
                      setOpenMenus((current) => ({
                        ...current,
                        setting: visibleMenus.setting ? false : true,
                      }))
                    }
                  >
                    <SettingsIcon />
                    <span>Setting</span>
                    <ChevronDownIcon
                      className={`ml-auto size-4 transition-transform ${
                        visibleMenus.setting ? "rotate-180" : ""
                      }`}
                    />
                  </SidebarMenuButton>
                  {visibleMenus.setting ? (
                    <SidebarMenuSub>
                      {settingNavigation.map((item) => (
                        <SidebarMenuSubItem key={item.title}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={pathname.startsWith(item.href)}
                          >
                            <Link href={item.href}>
                              <item.icon />
                              <span>{item.title}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  ) : null}
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  )
}

function UserMenu({
  user,
  isSigningOut,
  onSignOut,
}: {
  user: CurrentUser | null
  isSigningOut: boolean
  onSignOut: () => void
}) {
  const userName = user?.name || "Pengguna"
  const userEmail = user?.email || "-"

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 gap-2 rounded-full px-2 pr-3">
          <Avatar className="size-8">
            <AvatarImage src={user?.image || undefined} alt={userName} />
            <AvatarFallback className="bg-secondary text-xs font-black text-secondary-foreground">
              {getInitials(userName)}
            </AvatarFallback>
          </Avatar>
          <div className="hidden max-w-36 text-left leading-tight sm:grid">
            <span className="truncate text-xs font-semibold">{userName}</span>
            <span className="truncate text-[10px] text-muted-foreground">
              {userEmail}
            </span>
          </div>
          <ChevronDownIcon className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="bottom" align="end" className="w-56">
        <DropdownMenuLabel>Akun</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <SettingsIcon />
          Pengaturan akun
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={isSigningOut}
          onSelect={(event) => {
            event.preventDefault()
            onSignOut()
          }}
        >
          <LogOutIcon />
          {isSigningOut ? "Keluar..." : "Keluar"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function getActionLabel(action: string) {
  const map: Record<string, string> = {
    create: "Tambah",
    update: "Ubah",
    delete: "Hapus",
    export: "Export",
    login: "Login",
    logout: "Logout",
  }

  return map[action] || action
}

function getEntityLabel(entity: string) {
  const map: Record<string, string> = {
    users: "Users",
    students: "Siswa",
    teachers: "Guru",
    classrooms: "Kelas",
    auth: "Auth",
    reports: "Laporan",
    skorsing: "Laporan Skorsing",
    student_affairs_activities: "Kegiatan Kesiswaan",
  }

  return map[entity] || entity
}

function formatRelativeTime(value: string) {
  const diff = Date.now() - new Date(value).getTime()
  const minute = 60 * 1000
  const hour = 60 * minute
  const day = 24 * hour

  if (diff < minute) return "baru"
  if (diff < hour) return `${Math.floor(diff / minute)}m`
  if (diff < day) return `${Math.floor(diff / hour)}j`

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
  }).format(new Date(value))
}

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}
