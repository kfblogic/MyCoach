# S20 (lanjutan) + S24 — Confirm / Reject / Start / Finish / Share Notes

Tanggal uji: 28 Jul 2026, 03:20–03:55 WIB
Device trainer: `127.0.0.1:16384` (MuMu) — akun VEXORA
Device customer: `192.168.18.159:34653` (SM-A217F) — akun 4IA07_Kevin Febrian
Acuan Figma: `Figma_Trainer/Bookings/Active Bookings/{Confirm,Ready,Finish Session}.png`, `Bookings/{Start Your First Session,Share a Notes Single}.png`

## Prasyarat data

Booking baru **di-seed lewat SQL** (bukan lewat device customer). Alasan: alur checkout customer tidak bisa dijalankan
karena Vexora Tech tidak muncul di daftar coach (lihat Temuan #2). Seed:
`bookings dec078a7-…` — 2 sesi hari ini (05:00 & 07:00), Gym, Single, dua-duanya `pending_confirmation`.

## Perbandingan Figma

| Layar | Figma | Aplikasi | Status |
|---|---|---|---|
| Booking detail — badge + progress | badge status, "Session X/Y", address + Get Direction, pill Detail/Session/Attachments | sama | ✅ |
| Session tab — sesi `pending_confirmation` | tombol Reject + Confirm per sesi | sama | ✅ |
| Dialog konfirmasi/tolak | — (tidak ada di Figma) | `Alert` Bahasa Indonesia, teks jelas | ✅ (konvensi app) |
| Session tab — sesi siap mulai | tombol Start Session | "Mulai Pelatihan" (hanya sesi paling awal) | ✅ |
| Start Your First Session | modal 2 pilihan: Start Training / Complete Assessment | sama persis, copy verbatim | ✅ |
| Bottom CTA saat `in_progress` | "Finish Session" hijau | sama | ✅ |
| Finish Session form | Figma cuma shell, bukan form | form existing (durasi/kalori/latihan/kebutuhan/feedback/foto) | ✅ (deviasi lama, terdokumentasi) |
| Share a Notes (single) | ikon clipboard-check, "SESSION COMPLETED", 1 textarea, Submit | sama persis | ✅ |
| Coach Notes di sesi selesai | blok collapsible | sama, muncul setelah submit laporan | ✅ |

## Uji fungsional

| Uji | Hasil |
|---|---|
| Confirm sesi 1 → `upcoming` | ✅ alert "Sesi Dikonfirmasi", notifikasi `booking_confirmed` masuk DB |
| Dialog Reject muncul & bisa dibatalkan | ✅ ("Tolak Sesi … Customer akan diberitahu", BATAL/TOLAK) |
| Auto `upcoming → ongoing` untuk sesi hari ini | ✅ setelah kedua sesi dikonfirmasi, tombol Mulai muncul |
| Aturan urut waktu (hanya sesi paling awal boleh mulai) | ✅ sesi 07:00 hanya dapat Batalkan/Reschedule selama 05:00 belum selesai |
| StartChoiceModal → "Start Training" | ✅ sesi jadi `in_progress`, CTA berubah jadi Finish Session |
| Aturan 1 `in_progress` per trainer | ⚠️ **tidak teruji** — UI tidak pernah menampilkan 2 tombol Start sekaligus (sudah dikunci aturan urut waktu). Guard-nya ada di `startSession`, tapi tidak bisa dipicu dari UI |
| Finish Session → form → Kirim | ✅ validasi menolak submit sebelum latihan/kebutuhan/foto diisi |
| Share Notes muncul otomatis setelah Kirim | ✅ |
| Share Notes → Submit | ✅ baris `session_notes` tersimpan |
| Notifikasi ke customer untuk Share Notes | ❌ **gagal** — lihat Temuan #1 |
| Status sesi setelah Finish | ✅ `waiting_customer_confirm` + `done_at`/`started_at` terisi |
| Notifikasi `training_done` ke customer | ✅ masuk DB (2 sesi, 2 notifikasi) |
| Coach Notes tampil di sesi selesai | ✅ |

## Temuan

### #1 — TINGGI: notifikasi "Catatan Sesi Dibagikan" tidak pernah terkirim (gagal diam-diam)

`lib/trainer/sessionNotesActions.ts:37` menyisipkan `notifications.type = "session_note_shared"`, tapi constraint
`notifications_type_check` di DB hanya mengizinkan:
`upcoming, ongoing, canceled, rescheduled, booking_confirmed, booking_rejected, booking_cancelled, training_done, pending_confirm_reminder`.

Insert selalu ditolak Postgres, dan error-nya **ditelan** oleh `.then(undefined, () => {})` pada baris yang sama —
tidak ada log, tidak ada alert. Baris `session_notes` tetap tersimpan, jadi dari sisi trainer terlihat sukses.

Reproduksi: Finish Session → isi catatan di Share a Notes → Submit → cek `notifications` → tidak ada baris baru untuk customer.
Verifikasi DB: `session_notes` = 1 baris, `notifications` type `session_note_shared` = 0 baris.

Perbaikan: tambahkan `session_note_shared` ke CHECK constraint (migration), dan jangan telan error insert notifikasi.

### #2 — TINGGI: customer melihat trainer yang BELUM terverifikasi

Aturan domain: "Customer hanya melihat trainer `approved`". Kenyataannya di device customer, daftar coach menampilkan
**Aliya Raihana** dan **Unknown Coach** — dua-duanya tidak punya baris `verifications` sama sekali — sedangkan dua trainer
yang **approved** (Kevin, Vexora Tech) tidak muncul.

Sebab: `hooks/trainer/useTrainerRealtime.ts` mengambil daftar approved dari tabel `verifications`, tapi RLS tabel itu hanya
punya policy `va_owner_all` (`user_id = auth.uid()`) dan `va_admin_all`. Customer tidak boleh membaca baris trainer,
jadi query balik **0 baris**; baris 311 lalu menganggap ini "filter tidak tersedia"
(`verifBlocked = approvedTrainerIds.size === 0`) dan **melewati filter sepenuhnya** → semua trainer tampil.

Trainer approved yang hilang adalah efek terpisah: filter radius 15 km. Lokasi gym customer = Sudirman (-6.2088, 106.8294),
lokasi Vexora = Depok (-6.3646, 106.8360) ≈ 17 km. Trainer **tanpa** lokasi tidak pernah tersaring (`distanceKm === null`
selalu lolos), jadi justru trainer tak lengkap yang bertahan di daftar.

Dampak: booking bisa diarahkan ke trainer yang belum diverifikasi; sekaligus membuat alur checkout customer tidak bisa dites
dengan trainer uji.

### #3 — SEDANG: booking dianggap "Cancelled" di tab Bookings padahal sesinya masih aktif

Booking `a56a3ef4` (sesi 29 & 30 Jul, satu `upcoming` satu `pending_confirmation`) tidak muncul di tab **Active**.
`hooks/trainer/useTrainerBookingsRealtime.ts:226-235` menandai booking sebagai `cancelled` bila pembayaran masih pending
lebih dari 1 jam. Reklasifikasi ini **hanya di UI** — `bookings.sessions` di DB tidak berubah, dan sesi yang sama tetap
muncul sebagai aktif di Calendar dan booking-detail. Satu booking jadi tampil dengan dua status berbeda tergantung layar.

### #4 — SEDANG: input chat tertimpa navigation bar (sudah diperbaiki sesi ini)

`components/ui/ChatScreen.tsx` — `ChatInput` menerima prop `insetsBottom` tapi tidak pernah men-destructure/memakainya,
sehingga baris input berada persis di bawah navigation bar Android; tombol kirim tidak bisa ditekan di device customer.
Sudah diperbaiki (`paddingBottom: 12 + insetsBottom`) dan diverifikasi di device.

### #5 — SEDANG: webhook Pakasir menolak callback slug baru (sudah diperbaiki sesi ini)

`create-pakasir-payment` sudah memakai slug `vex-technology`, tapi `pakasir-webhook` dan
`create-pakasir-package-payment` masih default `mycoach` → semua callback dibuang dengan "project mismatch",
pembayaran tidak pernah jadi `paid`. Webhook sudah di-deploy ulang (v5) dengan default `vex-technology`.
`create-pakasir-package-payment` sudah diubah di repo tapi **belum di-deploy** (alur paket tidak dipakai sesi ini).

### #6 — RENDAH: angka "Session X/Y" tidak konsisten

Urutan yang terlihat: `0/2` (dua sesi pending) → `0/2` (satu dikonfirmasi) → `1/2` (dua dikonfirmasi) → `0/2` (sesi 1 mulai).
Angka turun lagi saat sesi berjalan, padahal tidak ada sesi yang mundur statusnya.

### #7 — RENDAH: "Upcoming Sessions" di Home masih menampilkan sesi yang sudah selesai

Setelah sesi 05:00 selesai (`waiting_customer_confirm`), kartu Upcoming Sessions di Home masih menampilkan sesi 05:00,
bukan sesi berikutnya (07:00).

### #8 — RENDAH: pesan validasi Finish Session tidak spesifik

Submit tanpa latihan/kebutuhan/foto hanya menampilkan "Semua form wajib diisi." — tidak menyebut field mana yang kurang.
Tiga field wajib itu juga tidak ditandai wajib di UI.

### #9 — RENDAH: sesi `waiting_customer_confirm` tanpa penanda status

Di Session tab, sesi yang menunggu konfirmasi customer tampil polos (hanya tanggal + Coach Notes), tanpa badge
yang menjelaskan kenapa tidak ada aksi apa pun.

## Tidak bisa dites

| Item | Alasan |
|---|---|
| Aturan 1 `in_progress` lintas booking | butuh 2 booking dengan sesi hari ini yang keduanya bisa di-Start; aturan urut waktu selalu mengunci lebih dulu |
| Alur booking customer (checkout → pembayaran) | trainer uji tidak muncul di daftar coach (Temuan #2) |
| Complete Assessment (S21) | sengaja dilewati; dijadwalkan sebagai section terpisah |
| Push notification ke device customer | app notification device sudah ON (dicek ulang), tapi tidak diuji ulang di sesi ini |
