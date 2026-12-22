import { DashboardShell } from "@/components/dashboard-shell"
import { AbsensiControlClient } from "@/components/absensi-control-client"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Kontrol Absensi",
}

export default function AbsensiControlPage() {
  return (
    <DashboardShell>
      <AbsensiControlClient />
    </DashboardShell>
  )
}
