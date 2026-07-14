import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "REKAPIN - Absensi Digital",
    short_name: "REKAPIN",
    description: "Sistem Absensi Digital SMAN 1 Bantarujeg",
    start_url: "/",
    display: "standalone",
    background_color: "#EFF6FF",
    theme_color: "#1E40AF",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}
