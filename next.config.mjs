import withSerwistInit from "@serwist/next"

/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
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
  cacheOnNavigation: true,
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
})

export default withSerwist(nextConfig)
