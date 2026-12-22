import { DashboardShell } from "@/components/dashboard-shell"
import { BerkasSiswaClient } from "@/components/berkas-siswa-client"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Berkas Siswa",
}

export default function BerkasSiswaPage() {
  return (
    <DashboardShell>
      <BerkasSiswaClient />
    </DashboardShell>
  )
}
