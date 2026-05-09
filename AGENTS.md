# AGENTS.md

## Project Shape
- This is a single-package Next.js 16 App Router app; routes live under `app/` with `app/layout.tsx` as the root layout and `app/page.tsx` as the current home page.
- Use the `@/*` path alias for repo-root imports; it is configured in `tsconfig.json` and shadcn aliases.
- UI primitives live in `components/ui/`; shared helpers live in `lib/`, currently `lib/utils.ts` with `cn()` for `clsx` + `tailwind-merge`.

## Commands
- Use pnpm; `pnpm-lock.yaml` is the only lockfile.
- Dev server: `pnpm dev` runs `next dev --turbopack`.
- Production build: `pnpm build`.
- Lint: `pnpm lint`.
- Typecheck: `pnpm typecheck`.
- Format TS/TSX: `pnpm format` runs Prettier over `**/*.{ts,tsx}` only.

## Styling Dan UI

### Aturan Utama

1. **Selalu gunakan shadcn/ui**
   - Prioritaskan komponen dari `@/components/ui/*` untuk tombol, card, form, input, dialog, dropdown, table, badge, alert, tabs, dsb.
   - Jika komponen shadcn belum ada, tambahkan dengan:
     ```bash
     npx shadcn@latest add <component>
     ```
   - Generated component harus masuk ke `components/ui/` sesuai `components.json`.
   - Hindari membuat primitive UI custom jika shadcn sudah menyediakan komponen yang cocok.

2. **Konsistensi tampilan antar halaman**
   - Pakai pola layout yang sama untuk setiap halaman:
     - wrapper halaman yang konsisten
     - spacing konsisten
     - heading dan deskripsi halaman konsisten
     - action button konsisten
     - state loading/empty/error konsisten
   - Gunakan utility `cn()` dari `@/lib/utils` saat perlu menggabungkan class.
   - Jangan membuat variasi visual baru tanpa alasan kuat; reuse pola komponen yang sudah ada.

3. **Tema warna wajib mengikuti `app/globals.css`**
   - Gunakan token Tailwind/shadcn berbasis CSS variable:
     - `bg-background`, `text-foreground`
     - `bg-card`, `text-card-foreground`
     - `bg-primary`, `text-primary-foreground`
     - `bg-secondary`, `text-secondary-foreground`
     - `bg-muted`, `text-muted-foreground`
     - `bg-accent`, `text-accent-foreground`
     - `border-border`, `ring-ring`, `text-destructive`
   - Jangan hardcode warna seperti `text-yellow-500`, `bg-blue-600`, hex color, atau arbitrary color kecuali benar-benar diperlukan.
   - Pastikan tampilan mendukung light/dark mode karena warna didefinisikan di `:root` dan `.dark` pada `app/globals.css`.

### Pola Halaman yang Disarankan

Saat membuat halaman baru, gunakan struktur umum berikut:

```tsx
export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Judul Halaman
        </h1>
        <p className="text-muted-foreground">
          Deskripsi singkat halaman.
        </p>
      </section>

      {/* Konten memakai komponen shadcn/ui */}
    </main>
  )
}
```

### Catatan Tambahan
- Tailwind v4 dikonfigurasi melalui CSS di `app/globals.css`, bukan `tailwind.config.*`.
- Prettier menggunakan `prettier-plugin-tailwindcss` dengan `tailwindStylesheet: "app/globals.css"` dan mengurutkan class di `cn()` dan `cva()`.
- Dark mode class-based via `next-themes` di `components/theme-provider.tsx`; root `<html>` pakai `suppressHydrationWarning`, tekan `d` toggle theme di luar input fields.

## Verification Notes
- There is no test script or test framework configured yet; use `pnpm lint`, `pnpm typecheck`, and `pnpm build` for verification.
- ESLint ignores `.next/`, `out/`, `build/`, and `next-env.d.ts` through `eslint.config.mjs`; do not add generated files to source checks.
