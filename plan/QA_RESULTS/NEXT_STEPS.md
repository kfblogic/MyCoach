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

### Sesi berikutnya — S20 lanjutan + S24 (butuh seed dulu)
Seed: dari device customer buat booking baru dengan sesi **hari ini, 1–2 jam dari sekarang** (lead time 1 jam) supaya sesi bisa di-Start.
Uji: Reject sesi, StartChoiceModal, aturan hanya 1 `in_progress` per trainer, urutan sesi harus berurutan waktu, Finish Session + ShareNotesModal.

### Lalu S21 Health Assessment
Wizard 5 step (customer belum punya `customer_health_profiles`) → submit → buka lagi untuk cek summary view read-only.

### Lalu S23 Attachments + S26 Completed/Final Evaluation
Butuh booking yang semua sesinya `completed` (hasil sesi di atas). Uji upload foto, unduh, share, rollup Coach Notes + Training/Nutrition Recommendation.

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
1. **Notifikasi aplikasi di device customer masih OFF di level OS** — aktifkan manual di Settings > Apps > MyCoach > Notifications supaya push ke customer bisa diverifikasi.
2. **Halaman pembayaran Pakasir kena Cloudflare challenge** di device customer → booking tidak pernah lunas. Untuk menguji alur `pending_payment` → lunas, perlu keputusan: pakai akun/lingkungan pembayaran lain, atau update `payments` manual lewat Supabase.
3. **Saldo trainer** perlu di-seed manual lewat Supabase untuk menguji Balance/Withdraw (S14).
4. **Bug input chat tertimpa navigation bar** (sisi customer) — mau diperbaiki sekarang atau masuk daftar QA sisi customer nanti?
