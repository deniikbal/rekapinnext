import { NextRequest, NextResponse } from "next/server"
import { getSessionCookie } from "better-auth/cookies"

export default async function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request)

  if (!sessionCookie) {
    return NextResponse.redirect(new URL("/login", request.url))
  }
}

export const config = {
  matcher: [
    "/((?!$|login|guru|osis|mpls|ktp|absensi|siswa|berkas|api|permissions|_next/static|_next/image|favicon.ico|sw.js|swe-worker.*|manifest.webmanifest|icons/.*|.*\\.(?:png|jpg|jpeg|gif|webp|svg)$).*)",
  ],
}
