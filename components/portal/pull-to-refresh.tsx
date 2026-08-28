"use client"

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type TouchEvent,
} from "react"
import { Loader2Icon } from "lucide-react"
import { cn } from "@/lib/utils"

interface PullToRefreshProps {
  onRefresh: () => void
  refreshing: boolean
  children: ReactNode
}

export function PullToRefresh({
  onRefresh,
  refreshing,
  children,
}: PullToRefreshProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [pullDistance, setPullDistance] = useState(0)
  const startY = useRef(0)
  const pulling = useRef(false)
  const threshold = 60

  const onTouchStart = useCallback((e: TouchEvent) => {
    if (containerRef.current && containerRef.current.scrollTop <= 0) {
      startY.current = e.touches[0].clientY
      pulling.current = true
    }
  }, [])

  const onTouchMove = useCallback((e: TouchEvent) => {
    if (!pulling.current) return
    const delta = e.touches[0].clientY - startY.current
    if (delta > 0) {
      setPullDistance(Math.min(delta * 0.5, threshold * 1.5))
    }
  }, [])

  const onTouchEnd = useCallback(() => {
    if (pulling.current && pullDistance >= threshold) {
      onRefresh()
    }
    pulling.current = false
    setPullDistance(0)
  }, [pullDistance, onRefresh])

  return (
    <div
      ref={containerRef}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      className="relative"
    >
      <div
        className={cn(
          "flex items-center justify-center overflow-hidden transition-[height] duration-200",
          refreshing ? "h-12" : pullDistance > 0 ? "h-10" : "h-0"
        )}
      >
        {refreshing ? (
          <Loader2Icon className="size-5 animate-spin text-primary" />
        ) : pullDistance >= threshold ? (
          <span className="text-xs font-medium text-primary">
            Lepaskan untuk refresh
          </span>
        ) : pullDistance > 5 ? (
          <span
            className="text-xs text-muted-foreground"
            style={{ opacity: pullDistance / threshold }}
          >
            Tarik ke bawah
          </span>
        ) : null}
      </div>
      <div
        className="transition-transform duration-200"
        style={{
          transform:
            pullDistance > 0 ? `translateY(${pullDistance}px)` : undefined,
        }}
      >
        {children}
      </div>
    </div>
  )
}
