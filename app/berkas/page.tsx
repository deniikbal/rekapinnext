import { PublicBerkasUpload } from "@/components/public-berkas-upload"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Unggah Berkas Siswa",
  description: "Unggah berkas siswa (PDF) SMAN 1 Bantarujeg.",
}

export default function BerkasPublikPage() {
  return <PublicBerkasUpload />
}
