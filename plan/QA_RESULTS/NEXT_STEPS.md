# Rencana lanjutan QA Live Testing Trainer (setelah batch 1)

Status batch 1: S03, S04, S05, S06, S07 (parsial), S09 (parsial), S18, S19, S20 (parsial), S22 selesai dites.
Semua temuan tinggi, sedang, dan rendah dari batch 1 **sudah diperbaiki** + chat push notification diperbaiki (lihat context.md).

## Data yang sudah tersedia sekarang
| Data | Status |
|---|---|
| Booking Active 2 sesi (29 & 30 Jul 2026 10:00), Gym, Single | ada — sesi 1 `upcoming`, sesi 2 `pending_confirmation` |
| Session plan sesi 1 | ada ("Latihan-dada-bahu") |
| Percakapan chat trainer↔customer berisi pesan | ada |
| Booking completed / cancelled / in_progress | **belum** |
| Saldo trainer > 0 | **belum** (Rp0) |
| Rating trainer | tidak mungkin (UI submit review customer belum dibangun) |

## Urutan sesi berikutnya (1 section per sesi, laporan ke `plan/QA_RESULTS/S{nn}-*.md`)

### ~~S20 lanjutan + S24~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S20-S24-Start-Finish-ShareNotes.md`.
Confirm/Start/Finish/Share Notes semua lolos. 2 temuan tinggi terbuka: notifikasi `session_note_shared` ditolak CHECK constraint,
dan customer bisa melihat trainer belum terverifikasi (RLS `verifications` menutup filter). Reject sesi baru diuji sampai dialog konfirmasi.

### ~~S21 Health Assessment~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S21-Health-Assessment.md`. Wizard 5 step, penyimpanan 5 section, dan summary read-only semua lolos.
Aturan **1 `in_progress` per trainer** akhirnya terbukti di sini (ditolak saat mencoba memulai sesi booking lain).
Sisa temuan hanya rendah (Secondary Goal boleh sama dengan Primary, klaim "pre-filled" tidak terbukti, tidak ada validasi wajib-isi).

### ~~S23 Attachments + S26 Completed/Final Evaluation~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S23-S26-Attachments-Final-Evaluation.md`.
Upload foto, viewer full-screen, rollup Attachments, dan form Final Evaluation semua berfungsi.
**2 temuan tinggi baru**: (a) customer tidak bisa mengonfirmasi sesi ke-2 booking multi-sesi
(feedback di-dedupe per booking) sehingga booking tidak pernah selesai penuh; (b) layar History trainer
tidak punya entry point sama sekali, sehingga Final Evaluation & grid foto sesi selesai tidak terjangkau
(uji dilakukan lewat deep link).

### Lalu S25 Reschedule dan S27 Cancelled
Reschedule: sesi upcoming ≥1 jam dari sekarang → `calendarsessions?mode=reschedule` → confirm.
Cancelled: reject/cancel salah satu booking untuk mengisi tab Cancelled.

### Lalu Blok B sisa: S10 Availability, S11 Certificate, S13 Bank Account, S14 Balance/Withdraw, S15 Help/Privacy/Ratings/Videos
S14 butuh saldo > 0 — paling praktis insert manual lewat Supabase (bukan lewat UI).

### Terakhir: S16/S17 (Chat & Calendar re-verify), S28 i18n sweep, S29 pull-to-refresh sweep, S30 realtime 2 device, S01/S02/S31 (butuh OAuth manual + hati-hati lockout PIN)

## Template prompt sesi berikutnya (salin-tempel)

```
Live testing section: S20 lanjutan (Reject/Start/aturan 1 in_progress) + S24 (Finish Session & Share Notes)

Device trainer: 127.0.0.1:16384 (MuMu, 900x1600) — akun VEXORA
Device customer: 192.168.18.159:34653 (SM-A217F, 720x1600) — akun 4IA07_Kevin Febrian
Acuan Figma: Figma_Trainer/Bookings/Active Bookings/{Confirm,Ready,Finish Session}.png,
             Figma_Trainer/Bookings/{Start Your First Session, Share a Notes Single, Share a Notes Couple-Group}.png
File kode: app/trainer/booking-detail/[bookingId].tsx, app/trainer/schedule/StartChoiceModal.tsx,
           app/trainer/training-finish/index.tsx, app/trainer/training-finish/ShareNotesModal.tsx,
           hooks/trainer/useTrainerCalendarRealtime.ts
Prasyarat data: seed booking baru dari device customer dengan sesi hari ini 1–2 jam dari sekarang.

Langkah: seed data dulu → jalankan alur trainer (Confirm → Start → Finish → Share Notes) →
bandingkan tiap layar 1-1 dengan Figma → uji aturan 1 in_progress & urut waktu → ambil logcat error.

Output: tabel perbandingan Figma, tabel uji fungsional, daftar temuan (severity + reproduksi + screenshot),
daftar yang tidak bisa dites. JANGAN perbaiki apa pun dulu — laporan saja.

Catatan lingkungan (jangan diulang sebagai bug):
- `adb shell input text` yang mengandung dua huruf "r" memicu reload dev-menu RN di MuMu.
- `keyevent 111` (ESC) menutup layar, bukan keyboard.
- Device customer punya notifikasi aplikasi OFF di level OS (allowNoti=false) — push ke customer tidak bisa diuji sampai user mengaktifkannya di Settings.
- Baris input chatroom di device customer tertimpa navigation bar (bug diketahui, belum diperbaiki).
```

## Hal yang perlu keputusan user sebelum lanjut
1. ~~Notifikasi aplikasi di device customer OFF~~ — dicek ulang 28 Jul: "Show notifications" sudah ON di device customer.
2. **Slug Pakasir sudah diganti ke `vex-technology`** — `create-pakasir-payment` (sudah dari sebelumnya) dan `pakasir-webhook` (deploy v5, 28 Jul).
   `create-pakasir-package-payment` sudah diubah di repo tapi **belum di-deploy**. Alur bayar sampai lunas masih belum diuji end-to-end.
3. **Saldo trainer** perlu di-seed manual lewat Supabase untuk menguji Balance/Withdraw (S14).
4. ~~Bug input chat tertimpa navigation bar~~ — sudah diperbaiki 28 Jul (`ChatInput` tidak memakai prop `insetsBottom`).
5. ~~2 temuan tinggi dari S20/S24~~ — **sudah diperbaiki 28 Jul**:
   - `notifications_type_check` sekarang mengizinkan `session_note_shared` (migration `notifications_allow_session_note_shared`), dan error insert notifikasi tidak lagi ditelan.
   - View baru `trainer_verification_status` (user_id + status saja) dipakai `useTrainerRealtime`, dan filternya jadi **fail-closed**. Diverifikasi di device: trainer tanpa verifikasi tidak lagi muncul di daftar coach customer.
6. **Data seed QA masih ada di DB** — 3 booking bertanda `QA seed …` milik trainer VEXORA (sesi 28 Jul 05:00/07:00, 09:00, 11:00). Sengaja dibiarkan untuk S23/S25/S26; hapus kalau mengganggu.
