"use client"

import { SessionProvider } from "@/components/session-provider"

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>
}
