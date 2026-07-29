# G2 — Coach Profile preview (belum pernah live-tested sebelumnya)

Tanggal uji: 29 Jul 2026
Device trainer: `127.0.0.1:16384` (MuMu, 900x1600) — akun VEXORA

Acuan Figma: `Figma_Trainer/Profile/Coach Profile.png`
Kode: `app/trainer/profile-preview/index.tsx`

## Alur diuji

Akun → tap "See Profile" → Coach Profile preview → scroll penuh sampai section terakhir (Social Media).

## Perbandingan ke Figma

| Elemen | Figma | Implementasi | Match |
|---|---|---|---|
| Avatar + nama + badge verified | ada | ada (`CheckBadgeIcon` gold) | ✅ |
| "X Years Experience • ★ rating (count)" | ada | ada, tapi lihat temuan 1 | ⚠️ |
| Bio | ada | ada ("Professional fitness coach") | ✅ |
| Chip lokasi + social handle inline | ada (Jakarta Selatan, @abdul.karim, @abdulkarim712) | ada (chip lokasi tidak muncul — akun test tidak punya `verifications.city` terisi, cuma chip Instagram tampil) | ✅ (kode benar, data test saja yang kosong) |
| Certification (chip nama) | ada | ada ("screen", "QA Cert" — nama sertifikat data test) | ✅ |
| Review (carousel card) | ada | **selalu kosong** ("Belum ada ulasan.") — lihat temuan 1 | ❌ |
| N Services | ada | "1 Services" — kategori Gym, harga, durasi, booking types semua benar | ✅ |
| N Videos | ada | "0 Videos" (video Coming Soon, sesuai dokumentasi) | ✅ deviasi disengaja |
| Photos grid | ada | ada, 2 foto tampil (lihat "tidak bisa dites" — 1 foto adalah data sampah) | ✅ |
| Social Media (section bawah) | Instagram/TikTok/YouTube chip | Instagram saja tampil (TikTok/YouTube kosong di data test) | ✅ |
| Header "Coach Profile" | teks putih polos, rata kiri sebelah back arrow | teks gold, center-align (style default `BackHeader` shared) | ⚠️ minor, konsisten dengan header lain di app |
| Pull-to-refresh | — | berfungsi (`RefreshControl` terpasang, `onRefresh` gabung 5 sumber) | ✅ |

## Uji fungsional

| Uji | Hasil |
|---|---|
| Akun → See Profile → masuk Coach Profile | ✅ |
| Scroll penuh sampai section terakhir | ✅ tidak ada crash/blank |
| Data Services (kategori, harga, durasi, booking types) akurat vs Service Setting | ✅ |
| Certification chip menampilkan nama sertifikat asli dari `trainer.certificates` | ✅ |
| Videos "0" (belum ada video ter-upload, sesuai video Coming Soon) | ✅ |

## Temuan

1. **[SEDANG — data salah, konfirmasi live]** Section "Review" Coach Profile preview query tabel
   **`trainer_reviews`** (`app/trainer/profile-preview/index.tsx:102-104`, juga dipakai untuk `reviewCount`
   di baris rating "5.0 (0)"). Tabel ini **tidak pernah diisi alur mana pun** — root cause yang sama persis
   dengan bug My Ratings yang sudah diperbaiki sebelumnya (lihat `S10-S15-Blok-B.md` & komentar di
   `app/trainer/ratings/index.tsx:30-32`: rating asli tersimpan di **`training_feedbacks`**). Perbaikan itu
   **hanya diterapkan ke `app/trainer/ratings/index.tsx`**, Coach Profile preview tidak ikut diperbaiki.
   Dampak: akun test yang beneran sudah dapat 3 rating asli (rata-rata `trainer.rating = 5.0`, terverifikasi
   di My Ratings) tetap menampilkan "Belum ada ulasan." dan review count "(0)" di Coach Profile — kombinasi
   `5.0 (0)` terlihat janggal/tidak konsisten (rating ada tapi count kosong).
   Reproduksi: Akun → See Profile → lihat baris rating di bawah nama, dan section "Review".
   Fix yang disarankan: ganti sumber query section Review + `reviewCount` di file ini ke `training_feedbacks`
   (pola sama seperti `app/trainer/ratings/index.tsx`), bukan `trainer_reviews`.

Tidak ada temuan tinggi. Sisanya (header style, tidak ada modal preview sertifikat) sudah didokumentasikan
sebagai deviasi disengaja di `context.md`, bukan bug baru.

## Hal yang tidak bisa dites

- Chip lokasi (`MapPinIcon`) — akun test tidak punya `verifications.city` terisi, tidak bisa diverifikasi
  visual (logic-nya straightforward, kemungkinan besar aman).
- TikTok/YouTube chip Social Media — akun test cuma isi Instagram handle.
- Data foto: salah satu dari 2 foto di grid "Photos" adalah **screenshot aplikasi itu sendiri** (layar
  pencarian trainer customer, bukan foto pelatihan) — jelas data sampah dari sesi QA/seed sebelumnya,
  bukan bug tampilan (grid tetap render foto apa pun yang ada di `trainer_photos` sesuai desain).
