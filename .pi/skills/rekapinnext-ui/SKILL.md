---
name: rekapinnext-ui
description: UI implementation rules for this rekapinnext Next.js app. Use when creating or editing pages, layouts, and components so the app always uses shadcn/ui primitives, consistent page structure, and theme colors from app/globals.css.
---

# RekapinNext UI Skill

Gunakan skill ini setiap kali membuat, mengubah, atau review tampilan UI pada app ini.

## Aturan Utama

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

## Pola Halaman yang Disarankan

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

Untuk panel/konten utama, prioritaskan `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, dan `CardFooter` dari shadcn/ui.

## Checklist Sebelum Selesai

- [ ] Komponen interaktif memakai shadcn/ui bila tersedia.
- [ ] Spacing, radius, border, heading, dan layout konsisten dengan halaman lain.
- [ ] Warna memakai token dari `app/globals.css`, bukan hardcoded color.
- [ ] Import memakai alias `@/*`.
- [ ] Jalankan minimal `pnpm lint` dan `pnpm typecheck` jika perubahan cukup besar.
