# Rencana Fitur Kenaikan Kelas

Dokumen ini menjadi acuan implementasi fitur **Tahun Ajaran** dan **Kenaikan Kelas** pada aplikasi RekapinNext.

## Latar Belakang

Saat ini data kelas siswa masih disimpan sebagai kelas aktif pada field:

```text
students.classroom_id
```

Belum ada struktur database khusus untuk menyimpan **tahun ajaran** dan **riwayat kelas siswa**. Karena itu, sebelum membuat fitur kenaikan kelas, perlu dibuat fondasi data agar histori kelas lama tetap aman dan laporan lintas tahun tidak rusak.

## Urutan Implementasi yang Disarankan

### 1. Tambahkan tabel `academic_years`

Buat tabel untuk menyimpan daftar tahun ajaran.

Contoh struktur:

```text
academic_years
- id
- name
- start_date
- end_date
- is_active
- created_at
- updated_at
- deleted_at
```

Contoh data:

```text
2024/2025
2025/2026
2026/2027
```

Catatan:

- Hanya boleh ada satu tahun ajaran aktif.
- Tahun ajaran aktif dipakai sebagai default untuk fitur absensi, pelanggaran, penghargaan, laporan, dan kenaikan kelas jika nanti dibutuhkan.

---

### 2. Tambahkan tabel `student_classroom_history`

Buat tabel untuk menyimpan riwayat kelas siswa per tahun ajaran.

Contoh struktur:

```text
student_classroom_history
- id
- student_id
- classroom_id
- academic_year_id
- status
- started_at
- ended_at
- created_at
- updated_at
```

Contoh status:

```text
active
promoted
graduated
moved
```

Contoh histori:

```text
Andi - 2024/2025 - X 1
Andi - 2025/2026 - XI MIPA 2
Andi - 2026/2027 - XII MIPA 2
```

Catatan:

- `students.classroom_id` tetap boleh dipakai sebagai kelas aktif/current class.
- `student_classroom_history` dipakai untuk histori dan laporan lintas tahun ajaran.

---

### 3. Buat script untuk mengisi histori awal dari data sekarang

Setelah tabel tahun ajaran dan histori dibuat, perlu script migrasi awal.

Aturan pengisian awal:

- Siswa aktif yang punya `classroom_id` dimasukkan ke tahun ajaran berjalan.
- Alumni bisa diabaikan atau ditandai status `graduated`.
- Siswa aktif tanpa `classroom_id` perlu dicek ulang, kemungkinan besar adalah alumni atau data belum lengkap.

Contoh logika:

```text
Ambil tahun ajaran aktif saat ini.
Ambil semua siswa aktif dengan classroom_id tidak null.
Masukkan ke student_classroom_history sebagai status active.
```

Contoh hasil:

```text
student_id: 1
classroom_id: X 1
academic_year_id: 2025/2026
status: active
started_at: awal tahun ajaran
ended_at: null
```

---

### 4. Buat halaman Tahun Ajaran

Buat halaman/menu untuk mengelola data tahun ajaran.

Contoh lokasi menu:

```text
Dashboard > Data Master > Tahun Ajaran
```

Fitur minimal:

- Tambah tahun ajaran.
- Edit tahun ajaran.
- Hapus/nonaktifkan tahun ajaran jika belum dipakai.
- Set tahun ajaran aktif.

Field form:

```text
Nama tahun ajaran
Tanggal mulai
Tanggal selesai
Status aktif
```

Catatan:

- Saat satu tahun ajaran dijadikan aktif, tahun ajaran lain otomatis menjadi tidak aktif.
- Perlu konfirmasi sebelum mengganti tahun ajaran aktif.

---

### 5. Buat halaman Kenaikan Kelas

Buat halaman khusus untuk proses kenaikan kelas.

Contoh lokasi menu:

```text
Dashboard > Kenaikan Kelas
```

Fitur utama:

#### A. Luluskan kelas XII

Untuk siswa kelas XII, prosesnya adalah mengubah status siswa menjadi alumni/lulus.

Contoh proses:

```text
XII ... -> alumni
```

Catatan:

- Karena menu alumni sudah ada, proses ini harus mengikuti mekanisme alumni yang sudah berjalan.
- Bisa mengubah `students.status` menjadi `alumni`.
- Bisa mengosongkan `students.classroom_id` jika alumni memang ditampilkan dari siswa tanpa kelas.
- Simpan histori terakhir sebagai `graduated`.

#### B. Mapping kelas XI ke XII

Untuk siswa kelas XI, proses kenaikan bisa berbasis mapping kelas lama ke kelas baru.

Contoh mapping:

```text
XI MIPA 1 -> XII MIPA 2
XI MIPA 2 -> XII MIPA 1
XI IPS 1  -> XII IPS 1
```

Aturan:

- Admin memilih kelas lama.
- Admin memilih kelas tujuan.
- Semua siswa pada kelas lama dipindah ke kelas tujuan.
- Histori tahun ajaran lama ditutup.
- Histori tahun ajaran baru dibuat.
- `students.classroom_id` diperbarui ke kelas tujuan.

#### C. Import kelas X ke XI

Untuk siswa kelas X, karena pembagian kelas XI diacak, proses terbaik adalah import data.

Format import yang disarankan:

```text
nis,nama,kelas_baru
12345,Andi,XI MIPA 2
12346,Budi,XI IPS 1
```

Aturan:

- Sistem mencocokkan siswa berdasarkan NIS.
- Jika NIS tidak ditemukan, tampilkan error di preview.
- Jika kelas tujuan tidak ditemukan, tampilkan error di preview.
- Admin harus melihat preview sebelum menyimpan.
- Setelah disimpan, `students.classroom_id` diperbarui dan histori baru dibuat.

---

## Alur Proses Kenaikan Kelas yang Aman

1. Admin memilih tahun ajaran asal.
2. Admin memilih tahun ajaran tujuan.
3. Admin memilih jenis proses:
   - Luluskan kelas XII.
   - Mapping XI ke XII.
   - Import X ke XI.
4. Sistem menampilkan preview.
5. Admin validasi data.
6. Admin klik proses.
7. Sistem menjalankan transaksi database:
   - Tutup histori lama.
   - Buat histori baru.
   - Update `students.classroom_id` atau status alumni.
8. Sistem mencatat aktivitas ke `activity_logs` jika diperlukan.

## Catatan Penting

- Jangan langsung update massal `students.classroom_id` tanpa preview.
- Proses kenaikan kelas sebaiknya menggunakan transaksi database.
- Pastikan proses bisa dicek sebelum final.
- Pertimbangkan fitur rollback jika memungkinkan.
- Pastikan laporan lama tetap bisa membaca data berdasarkan histori kelas dan tahun ajaran.

## Prioritas Pengerjaan

Urutan pengerjaan:

1. Tambahkan tabel `academic_years`.
2. Tambahkan tabel `student_classroom_history`.
3. Buat script untuk mengisi histori awal dari data sekarang.
4. Buat halaman Tahun Ajaran.
5. Buat halaman Kenaikan Kelas.
6. Tambahkan fitur luluskan XII.
7. Tambahkan fitur mapping XI ke XII.
8. Tambahkan fitur import X ke XI.
