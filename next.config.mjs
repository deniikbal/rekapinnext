import withSerwistInit from "@serwist/next"

/** @type {import('next').NextConfig} */
const nextConfig = {  async headers() {
    return [
      {
        // Halaman utama (portal siswa) butuh login & sering berubah —
        // jangan biarkan CDN meng-cache HTML-nya (mencegah versi lama tertahan 1 tahun).
        source: "/",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        // Halaman dashboard butuh login & sering berubah — jangan biarkan
        // CDN meng-cache HTML-nya (mencegah versi lama tertahan 1 tahun).
        source: "/dashboard/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ]
  },
}

/** @type {import('@serwist/next').WithSerwistInit} */
const withSerwist = withSerwistInit({
  // cacheOnNavigation: SW auto-reload tab saat navigasi -> loop refresh.
  // Matikan agar tab tidak refresh sendiri.
  cacheOnNavigation: false,
  reloadOnOnline: false,
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  // Jangan ikut-kan /uploads/* ke precache (foto siswa berubah-ubah tiap kali upload,
  // bikin hash SW berubah terus dan tab di-reload otomatis).
  // Hanya file statis yang stabil: icon, manifest, js/css.
  globPublicPatterns: ["icons/*", "icons/**", "favicon.ico", "robots.txt"],
})

export default withSerwist(nextConfig)
