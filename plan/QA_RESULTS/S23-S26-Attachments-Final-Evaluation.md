# S23 Attachments + S26 Completed / Final Evaluation

Tanggal uji: 28 Jul 2026, 04:25–04:40 WIB
Device trainer: `127.0.0.1:16384` (MuMu) — akun VEXORA
Device customer: `192.168.18.159:34653` (SM-A217F) — akun 4IA07_Kevin Febrian
Acuan Figma: `Figma_Trainer/Bookings/Completed Bookings/Attachments.png`, `Booking Successful.png` (= form evaluasi akhir)
File kode: `app/trainer/booking-detail/[bookingId].tsx`, `components/trainer/SessionAttachmentsModal.tsx`,
`app/trainer/booking-evaluation/[bookingId].tsx`, `app/customer/feedback/index.tsx`

## Prasyarat data

Booking `dec078a7` (2 sesi) harus semua `completed`. Sesi 05:00 diselesaikan lewat jalur asli
(customer → Activity → "Konfirmasi & Beri Feedback"). **Sesi 07:00 tidak bisa** — lihat Temuan #1 —
sehingga statusnya dipaksa `completed` lewat SQL supaya S23/S26 tetap bisa diuji.

## Uji fungsional

| Uji | Hasil |
|---|---|
| Customer konfirmasi selesai sesi 1 → `completed` | ✅ status berubah, RPC `complete_booking_session` jalan |
| Customer konfirmasi selesai sesi 2 (booking sama) | ❌ **diblokir** — lihat Temuan #1 |
| Booking muncul di tab Bookings → Completed, progress 2/2 | ✅ "Completed in 2026-07-28" |
| Attachments tab (booking selesai) rollup read-only | ✅ Health Assessment + Coach Notes + Training/Nutrition Recommendation tampil |
| Link "Health Assessment" dari Attachments tab | ✅ buka summary read-only, isi cocok |
| Coach Notes di Attachments tab menampilkan semua sesi | ❌ hanya sesi pertama — lihat Temuan #3 |
| Form Final Evaluation (Coach Notes rollup) | ✅ **menampilkan kedua sesi** ("sesi" + "mantap") |
| Isi Training + Nutrition Recommendation → Submit | ✅ "Evaluasi akhir berhasil dikirim", `final_evaluation_submitted_at` terisi |
| Rekomendasi muncul di Attachments tab setelah submit | ✅ |
| Entry point ke form Final Evaluation dari UI | ❌ **tidak ada** — lihat Temuan #2 (dibuka lewat deep link `my-coach://` untuk uji ini) |
| Attachments (booking aktif): empty state "No Attachments" | ✅ sesuai Figma |
| Tap empty state → modal Attachments + "Upload Foto" | ✅ |
| Upload foto dari galeri | ✅ baris `booking_attachments` tersimpan, `storage_path` benar |
| Tap foto → viewer full-screen + tombol tutup | ✅ |
| Tombol hapus per-foto | ✅ tampil (ikon trash merah) |
| "Unduh Semua" / "Bagikan" (mode completed) | ❌ tidak terjangkau — lihat Temuan #4 |

## Temuan

### #1 — TINGGI: booking multi-sesi tidak pernah bisa selesai penuh dari sisi customer

`app/customer/feedback/index.tsx` memeriksa feedback yang sudah ada dengan
`.eq("booking_id", …).eq("customer_id", …)` — **per booking**, tanpa tanggal/jam sesi. Padahal update
status sesi di layar yang sama dilakukan **per sesi**.

Akibatnya, begitu customer mengirim feedback untuk sesi pertama, layar konfirmasi sesi berikutnya
langsung terbuka dalam keadaan terkunci ("Feedback already submitted", tombol non-aktif) dan sesi itu
**tidak akan pernah** keluar dari `waiting_customer_confirm`. Booking dengan >1 sesi tidak bisa mencapai
status selesai penuh lewat jalur normal, sehingga Final Evaluation & rollup Attachments juga tidak pernah aktif.

Reproduksi: booking 2 sesi → trainer selesaikan kedua sesi → customer konfirmasi sesi 1 (berhasil) →
buka konfirmasi sesi 2 → form terkunci.

Perbaikan yang masuk akal: kunci feedback per (booking, sesi) — atau pisahkan aksi "konfirmasi selesai"
dari "beri feedback" sehingga konfirmasi tetap bisa dilakukan per sesi.

### #2 — TINGGI: layar History trainer tidak punya entry point, Final Evaluation jadi tidak terjangkau

Sejak `TrainerTabBar` diarahkan ke `/trainer/bookings`, satu-satunya rujukan tersisa ke `/trainer/history`
adalah fallback push-notification (`app/trainer/_layout.tsx:45`) dan tombol di layar Notification.
Tidak ada menu/tab yang membukanya.

Semua CTA yang hanya ada di History ikut tidak terjangkau:
- chip "Isi Evaluasi Akhir" / "Lihat Evaluasi Akhir" (**satu-satunya** pintu ke `booking-evaluation`)
- chip "Lihat Foto Sesi" (SessionAttachmentsModal mode `completed`)
- chip "Health Assessment" (duplikat — versi di booking-detail masih ada)

Uji S26 di dokumen ini hanya bisa dilakukan lewat deep link
`my-coach://trainer/booking-evaluation/<bookingId>`.

Perbaikan: pindahkan chip evaluasi akhir ke tab Attachments `booking-detail` (tempat rollup-nya sudah ada),
atau kembalikan entry point ke History.

### #3 — SEDANG: Coach Notes di tab Attachments hanya menampilkan satu sesi

Booking punya 2 laporan sesi dengan feedback "sesi" dan "mantap". Form Final Evaluation menampilkan
keduanya, tapi kartu "Coach Notes" di tab Attachments `booking-detail` hanya menampilkan "sesi".

### #4 — SEDANG: foto sesi tidak bisa dilihat lagi setelah booking selesai

Tab Attachments untuk booking yang sudah selesai berubah jadi rollup teks; grid foto
(`SessionAttachmentsModal` mode `completed`, lengkap dengan "Unduh Semua" dan "Bagikan") tidak
dipanggil dari mana pun di shell baru — satu-satunya pemanggilnya ada di History yang tidak terjangkau
(Temuan #2). Foto yang di-upload trainer selama booking berjalan jadi tidak bisa diakses setelahnya.

### #5 — RENDAH: grid Attachments di belakang modal tidak ikut ter-refresh

Setelah upload berhasil, isi modal langsung menampilkan foto baru, tapi tab di belakangnya masih
menampilkan empty state "No Attachments" sampai layar dibuka ulang.

### #6 — RENDAH: tombol "Submit Feedback" customer tertimpa navigation bar

`app/customer/feedback/index.tsx` — tombol di bawah layar tertutup navigation bar sampai kontennya
di-scroll. Kelas bug yang sama dengan input chatroom yang sudah diperbaiki (bottom inset tidak diterapkan).

## Tidak bisa dites

| Item | Alasan |
|---|---|
| "Unduh Semua" & "Bagikan" foto sesi | mode `completed` tidak terjangkau (Temuan #4) |
| Chip-chip di History (evaluasi, foto, health assessment) | layar tidak terjangkau (Temuan #2) |
| Rollup Coach Notes untuk booking couple/group | tidak ada data booking couple/group |
