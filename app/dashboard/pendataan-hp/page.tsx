import { DashboardShell } from "@/components/dashboard-shell"
import { PendataanHpClient } from "@/components/pendataan-hp-client"

export const dynamic = "force-dynamic"
export const metadata = {
  title: "Pendataan No. HP & Alamat",
}

export default function PendataanHpPage() {
  return (
    <DashboardShell>
      <PendataanHpClient />
    </DashboardShell>
  )
}
