import withSerwistInit from "@serwist/next"

/** @type {import('next').NextConfig} */
const nextConfig = {}

/** @type {import('@serwist/next').WithSerwistInit} */
const withSerwist = withSerwistInit({
  cacheOnNavigation: true,
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
})

export default withSerwist(nextConfig)
