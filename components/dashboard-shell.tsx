"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import {
  DatabaseIcon,
  BellIcon,
  CalendarCheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  FileTextIcon,
  TagsIcon,
  TriangleAlertIcon,
  GraduationCapIcon,
  UserXIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MessageCircleIcon,
  SearchIcon,
  TrophyIcon,
  SettingsIcon,
  UserCogIcon,
  SchoolIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  UserCheckIcon,
  UsersIcon,
} from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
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
import { signOut } from "@/lib/auth-client"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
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
    badge: "12",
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
  { title: "Laporan", href: "/dashboard/reports", icon: FileTextIcon },
]

const masterNavigation = [
  { title: "Siswa", href: "/dashboard/data-master/siswa", icon: UsersIcon },
  { title: "Guru", href: "/dashboard/data-master/guru", icon: UserCheckIcon },
  { title: "Kelas", href: "/dashboard/data-master/kelas", icon: SchoolIcon },
  { title: "Alumni", href: "/dashboard/alumni", icon: GraduationCapIcon },
  { title: "Mutasi/Keluar", href: "/dashboard/mutations", icon: UserXIcon },
  { title: "Users", href: "/dashboard/users", icon: UserCogIcon },
  { title: "Kategori", href: "/dashboard/categories", icon: TagsIcon },
  {
    title: "Jenis Pelanggaran",
    href: "/dashboard/violation-types",
    icon: TriangleAlertIcon,
  },
  { title: "Jenis Reward", href: "/dashboard/reward-types", icon: TrophyIcon },
]

const settingNavigation = [
  {
    title: "Konfigurasi Absen",
    href: "/dashboard/attendance-settings",
    icon: SlidersHorizontalIcon,
  },
  {
    title: "WhatsApp",
    href: "/dashboard/whatsapp-settings",
    icon: MessageCircleIcon,
  },
]

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <DashboardSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur md:px-6">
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
            <Button variant="outline" size="icon">
              <BellIcon />
              <span className="sr-only">Notifikasi</span>
            </Button>
            <Button>
              <SparklesIcon />
              Buat Rekap
            </Button>
          </div>
        </header>
        {children}
      </SidebarInset>
    </SidebarProvider>
  )
}

function DashboardSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [openMenus, setOpenMenus] = useState({
    master: false,
    setting: false,
  })

  const isMasterActive = masterNavigation.some((item) =>
    pathname.startsWith(item.href)
  )
  const isSettingActive = settingNavigation.some((item) =>
    pathname.startsWith(item.href)
  )
  const visibleMenus = {
    master: openMenus.master || isMasterActive,
    setting: openMenus.setting || isSettingActive,
  }

  const handleSignOut = async () => {
    setIsSigningOut(true)

    try {
      await signOut()
      router.push("/login")
      router.refresh()
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/dashboard">
                <div className="flex aspect-square size-8 items-center justify-center overflow-hidden rounded-lg bg-background ring-1 ring-border">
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
                    Dashboard Rekapin
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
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
                    {masterNavigation.map((item) => (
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

        <SidebarGroup>
          <SidebarGroupLabel>Menu Lain</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {otherNavigation.map((item) => {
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
                    {item.badge ? (
                      <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>
                    ) : null}
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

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
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg">
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-secondary text-secondary-foreground">
                      AR
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">Admin Rekap</span>
                    <span className="truncate text-xs text-muted-foreground">
                      admin@rekapin.app
                    </span>
                  </div>
                  <ChevronUpIcon className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="end" className="w-56">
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
                    void handleSignOut()
                  }}
                >
                  <LogOutIcon />
                  {isSigningOut ? "Keluar..." : "Keluar"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
