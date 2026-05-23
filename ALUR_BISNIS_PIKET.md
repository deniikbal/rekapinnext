# Alur Bisnis Menu Piket - Rekapinnext

Dokumen ini menjelaskan alur bisnis lengkap pada menu **Piket** di aplikasi **Rekapinnext**. Dokumentasi ini dirancang khusus untuk kebutuhan pengembangan aplikasi mobile (APK), baik sebagai panduan logika sistem maupun integrasi API.

---

## 1. Aktor yang Terlibat

| Aktor | Peran & Hak Akses |
| :--- | :--- |
| **Petugas Piket (OSIS)** | Aktor utama yang mengoperasikan menu Piket. Memiliki wewenang untuk mencari siswa, mencatat pelanggaran, menghapus catatan salah input, dan mengirimkan laporan rekapitulasi ke WhatsApp. |
| **Siswa** | Subjek yang dicatat data pelanggarannya (misal: terlambat, atribut seragam tidak lengkap, berhias berlebihan). |
| **Wali Kelas** | Penerima laporan notifikasi otomatis mengenai pelanggaran (keterlambatan) yang dilakukan oleh siswa di kelasnya masing-masing. |

---

## 2. Prasyarat Sistem (Prerequisites)

Sebelum fitur piket dapat digunakan secara penuh pada APK, sistem backend/admin harus sudah menyiapkan:
1. **Data Siswa & Kelas**: Seluruh data siswa harus sudah dipetakan ke kelas masing-masing.
2. **Nomor WA/ID Grup Kelas**: Setiap kelas harus memiliki data `wa_group_id` wali kelas yang valid agar fitur *Kirim ke Walikelas* berfungsi.
3. **Master Jenis Pelanggaran**: Jenis pelanggaran beserta poinnya (misal: Terlambat = 10 poin) sudah ditentukan.
4. **WhatsApp Gateway**: Layanan pengiriman pesan WhatsApp sudah terhubung dan aktif.

---

## 3. Aturan Penyaringan Kategori Pelanggaran (Filter 3 Jenis Pelanggaran)

Meskipun sistem backend memiliki berbagai jenis pelanggaran di database, menu Piket pada aplikasi klien secara sengaja membatasi interaksi dan tampilan rekap hanya untuk **3 jenis pelanggaran utama** menggunakan penyaringan berbasis teks (*keyword matching*) terhadap respons API `GET /api/violation-types`:

1. **Berhias** (Mencocokkan nama pelanggaran yang mengandung kata kunci `"berhias"`)
2. **Seragam** (Mencocokkan nama pelanggaran yang mengandung kata kunci `"seragam"`)
3. **Terlambat** (Mencocokkan nama pelanggaran yang mengandung kata kunci `"terlambat"`)

### Tujuan Pembatasan pada APK:
* **Pencatatan Cepat (Quick Action)**: Mempermudah petugas piket mencatat pelanggaran di lapangan secara instan hanya dengan satu ketukan (tap) tanpa perlu mencari di daftar puluhan jenis pelanggaran.
* **Penyaringan Statistik**: Menyajikan 3 kartu ringkasan visual (Berhias, Seragam, Terlambat) di bagian atas halaman rekap yang berfungsi sebagai tombol filter cepat.
* **Spesifikasi Pengiriman WA Keterlambatan**: Filter `"terlambat"` secara khusus digunakan untuk memisahkan siswa yang terlambat saat menyusun draf laporan WhatsApp untuk dikirimkan ke wali kelas atau grup piket.

---

## 4. Alur Kerja Utama (Use Case & Flow)

```mermaid
graph TD
    A([Mulai]) --> B[Petugas Piket Buka Halaman Piket]
    B --> C{Pilih Aksi}
    
    C -->|Pencatatan| D[Cari Siswa via Nama/NIS]
    D --> E[Pilih Siswa dari Hasil Pencarian]
    E --> F[Pilih Jenis Pelanggaran]
    F --> G[Simpan Pelanggaran]
    G --> H[Update Data Rekap Lokal]
    
    C -->|Kelola Rekap| I[Lihat Daftar Pelanggaran Hari Ini]
    I --> J{Ada Kesalahan?}
    J -->|Ya| K[Hapus Pelanggaran]
    K --> H
    J -->|Tidak| L[Selesai]
    
    C -->|Pelaporan| M[Pilih Kirim Rekap WA]
    M --> N{Jenis Kirim}
    N -->|Kirim ke Grup WA| O[Muat Daftar Grup WA]
    O --> P[Pilih Grup & Kirim]
    N -->|Kirim ke Walikelas| Q[Kelompokkan Siswa Terlambat per Kelas]
    Q --> R[Kirim Pesan ke Tiap wa_group_id Kelas]
    P --> S[Tampilkan Status Pengiriman]
    R --> S
    S --> L
```

### A. Alur Pencatatan Pelanggaran Siswa
1. **Pencarian Siswa**: Petugas memasukkan minimal 2 karakter (Nama atau NIS) pada kolom pencarian.
   - *Pemicu API:* `GET /api/students` untuk mengambil data siswa.
   - *Aksi UI:* Aplikasi menyaring data siswa secara lokal dan menampilkan maksimal 5 hasil pencarian teratas.
2. **Pemilihan Siswa**: Petugas mengetuk (tap) nama siswa yang sesuai dari hasil pencarian. UI akan beralih ke mode **Pencatatan Detail** untuk siswa terpilih.
3. **Pemilihan Pelanggaran (Quick Action)**: Petugas memilih salah satu jenis pelanggaran cepat yang tersedia (default: *Berhias*, *Seragam*, atau *Terlambat*).
4. **Penyimpanan**: Setelah pelanggaran dipilih, sistem langsung mengirimkan data pencatatan ke server.
   - *Pemicu API:* `POST /api/violations` dengan payload:
     ```json
     {
       "student_ids": [ID_SISWA],
       "violation_type_id": ID_TIPE_PELANGGARAN
     }
     ```
5. **Konfirmasi & Refresh**:
   - Jika sukses, sistem memunculkan notifikasi Toast berhasil, mereset status pencarian siswa, dan memperbarui daftar rekapitulasi lokal.
   - *Pemicu API:* `GET /api/violations?date=YYYY-MM-DD` untuk memperbarui data rekap hari ini.

### B. Alur Manajemen & Pembatalan Rekap Pelanggaran (Hari Ini)
1. **Melihat Rekap**: Petugas dapat berpindah ke Tab **Rekap** untuk melihat seluruh pelanggaran yang dicatat pada hari ini. Pelanggaran dikelompokkan secara otomatis berdasarkan **Nama Kelas**.
2. **Filter Rekap**: Petugas dapat menyaring tampilan rekap berdasarkan kategori pelanggaran (Berhias, Seragam, atau Terlambat) untuk melihat statistik cepat.
3. **Pembatalan (Delete)**: Jika terjadi kesalahan pencatatan:
   - Petugas menekan tombol hapus (ikon tempat sampah) di samping nama siswa pada daftar rekap.
   - Muncul dialog konfirmasi *"Batalkan Pelanggaran?"*.
   - Jika disetujui, sistem mengirimkan request penghapusan ke server.
   - *Pemicu API:* `DELETE /api/violations` dengan payload:
     ```json
     { "id": ID_PELANGGARAN }
     ```
   - UI lokal secara otomatis menghapus baris pelanggaran terkait dari daftar.

### C. Alur Pelaporan Rekapitulasi via WhatsApp
Pelaporan ini bertujuan untuk menginfokan data siswa yang melanggar (khususnya siswa yang terlambat) secara cepat ke pihak sekolah/wali kelas.

#### Opsi 1: Kirim Rekap ke Grup WhatsApp Pilihan
1. Petugas menekan tombol menu (titik tiga) -> **Kirim ke Grup**.
2. Sistem memuat daftar grup WhatsApp yang tersedia di database.
   - *Pemicu API:* `GET /api/whatsapp-settings/groups`
3. Petugas memilih grup tujuan (misal: Grup Guru atau Grup Tatib).
4. Sistem menyusun pesan teks dengan format:
   ```text
   *REKAP SISWA TERLAMBAT*
   _Hari, Tanggal Bulan Tahun_

   *Kelas: [Nama Kelas A]*
   1. [Nama Siswa 1] (*Terlambat*)
   2. [Nama Siswa 2] (*Terlambat*)

   *Kelas: [Nama Kelas B]*
   1. [Nama Siswa 3] (*Terlambat*)

   _Dicatat via Piket OSIS Digital_
   ```
5. Pesan dikirim ke nomor/JID grup WA yang dipilih.
   - *Pemicu API:* `POST /api/piket-wa` dengan payload: `{ "target": "JID_GRUP", "message": "ISI_PESAN" }`

#### Opsi 2: Kirim Rekap Langsung ke Wali Kelas Masing-Masing
1. Petugas menekan tombol menu -> **Kirim ke Walikelas**.
2. Sistem memfilter data pelanggaran hari ini dan menyaring siswa yang memiliki pelanggaran dengan kata kunci **"terlambat"**.
3. Sistem mengelompokkan siswa terlambat berdasarkan kelasnya.
4. Untuk setiap kelas yang memiliki siswa terlambat:
   - Sistem mengambil informasi `wa_group_id` kelas tersebut dari data master kelas.
   - Jika `wa_group_id` tersedia, sistem menyusun pesan rekap khusus kelas tersebut:
     ```text
     *REKAP SISWA TERLAMBAT*
     _Hari, Tanggal Bulan Tahun_
     *Kelas: [Nama Kelas]*

     1. [Nama Siswa Terlambat 1]
     2. [Nama Siswa Terlambat 2]

     _Dicatat via Piket OSIS Digital_
     ```
   - Sistem mengirim pesan tersebut ke nomor/grup WA wali kelas terkait.
     - *Pemicu API:* `POST /api/piket-wa` dengan payload: `{ "target": "WA_GROUP_ID_KELAS", "message": "ISI_PESAN" }`
   - Jika `wa_group_id` kosong/belum diatur, pengiriman untuk kelas tersebut dilewati.
5. Setelah perulangan selesai, sistem menampilkan Toast status:
   - *"Berhasil kirim ke X walikelas"*
   - *"Y kelas dilewati (WA belum diatur)"* (jika ada kelas yang data WA-nya kosong).

---

## 5. Rekomendasi Fitur Tambahan untuk APK Mobile
Agar aplikasi APK berjalan lancar secara native, beberapa aspek teknis berikut perlu diperhatikan:
* **Caching Offline**: Simpan data master siswa (`/api/students`), tipe pelanggaran, dan kelas secara lokal (misal menggunakan SQLite atau Room/Hive) saat aplikasi online pertama kali. Ini membuat pencarian siswa tetap instan meskipun koneksi internet di lapangan sedang lambat.
* **Sinkronisasi Berkala**: Lakukan sinkronisasi data rekap hari ini secara periodik agar daftar rekap petugas piket selalu sinkron jika ada lebih dari 1 petugas piket yang mencatat secara bersamaan.
* **Debouncing Pencarian**: Terapkan *debounce* minimal 300ms pada kolom pencarian nama siswa agar aplikasi tidak melakukan filter data secara terus-menerus setiap kali ada ketikan huruf baru, yang dapat menyebabkan performa UI tersendat.
