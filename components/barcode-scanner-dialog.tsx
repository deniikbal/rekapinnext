"use client"

import { useEffect, useRef, useState } from "react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>
}

export function BarcodeScannerDialog({
  open,
  onOpenChange,
  onDetected,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDetected: (value: string) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const animationRef = useRef<number | null>(null)
  const [scannerError, setScannerError] = useState("")

  useEffect(() => {
    if (!open) return

    let isActive = true

    async function startScanner() {
      setScannerError("")

      const BarcodeDetector = (
        window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }
      ).BarcodeDetector

      if (!BarcodeDetector) {
        setScannerError(
          "Browser belum mendukung scan barcode otomatis. Gunakan Chrome di Android atau masukkan NIS manual."
        )
        return
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        })

        if (!isActive) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        streamRef.current = stream

        const video = videoRef.current
        if (!video) return

        video.srcObject = stream
        await video.play()

        const detector = new BarcodeDetector({
          formats: ["code_128", "code_39", "ean_13", "qr_code"],
        })

        const scan = async () => {
          if (!isActive || !videoRef.current) return

          try {
            const barcodes = await detector.detect(videoRef.current)
            const value = barcodes[0]?.rawValue?.trim()

            if (value) {
              onDetected(value)
              return
            }
          } catch {
            // Keep scanning; some frames can fail while camera is adjusting.
          }

          animationRef.current = window.requestAnimationFrame(scan)
        }

        animationRef.current = window.requestAnimationFrame(scan)
      } catch {
        setScannerError(
          "Kamera tidak bisa dibuka. Pastikan izin kamera diaktifkan lalu coba lagi."
        )
      }
    }

    void startScanner()

    return () => {
      isActive = false
      if (animationRef.current)
        window.cancelAnimationFrame(animationRef.current)
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [onDetected, open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[360px] rounded-[2rem] p-5">
        <DialogHeader>
          <DialogTitle>Scan Barcode Kartu Pelajar</DialogTitle>
          <DialogDescription>
            Arahkan kamera ke barcode kartu pelajar. Jika terbaca, NIS akan
            otomatis dipakai untuk login.
          </DialogDescription>
        </DialogHeader>

        <div className="relative overflow-hidden rounded-3xl border bg-muted">
          <video
            ref={videoRef}
            className="aspect-[3/4] w-full object-cover"
            muted
            playsInline
          />
          <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-primary" />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 bg-primary shadow-[0_0_18px_var(--primary)]" />
        </div>

        {scannerError ? (
          <Alert variant="destructive">
            <AlertTitle>Scanner tidak tersedia</AlertTitle>
            <AlertDescription>{scannerError}</AlertDescription>
          </Alert>
        ) : (
          <p className="text-center text-xs font-medium text-muted-foreground">
            Pastikan barcode berada di dalam kotak scan.
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
