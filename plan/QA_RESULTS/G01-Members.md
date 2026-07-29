# G1 — Members list + Members Details (belum pernah live-tested sebelumnya)

Tanggal uji: 29 Jul 2026
Device trainer: `127.0.0.1:16384` (MuMu, 900x1600) — akun VEXORA (1 member: `4IA07_Kevin Febrian`, 3 booking aktif + 2+ history)

Acuan Figma: `Figma_Trainer/Home/Members.png`, `Members Details.png`
Kode: `app/trainer/members/index.tsx`, `app/trainer/members/[customerId].tsx`, `components/trainer/BookingProgressCard.tsx`

## Alur diuji

Home → tap stat card "Total Members" → Members list → search filter → tap member row → Members Details →
tap 1 booking card aktif → `booking-detail`.

## Perbandingan ke Figma

| Elemen | Figma | Implementasi | Match |
|---|---|---|---|
| Members list header | back + "Members" | sama | ✅ |
| Search bar | "Search Members" + icon kanan | sama | ✅ |
| Card member | avatar bulat, nama, status ("Active" hijau / "Last Session tanggal"), icon chat kanan | sama | ✅ |
| Members Details header | cuma back arrow, tanpa teks judul | back arrow + teks **"Bookings"** | ❌ (lihat temuan 1) |
| Profile card | avatar 80x80 + nama | avatar 48x48 + nama (lebih kecil dari Figma) | ⚠️ minor, tetap terbaca |
| "N Active Bookings" | ada | sama | ✅ |
| Card booking (progress bar, kategori+icon, badge Single/Couple/Group, Next Session, Session X/Y) | ada | sama, reuse `BookingProgressCard` | ✅ |
| Badge "Rescheduling Confirmation" | ada di 1 contoh card Figma | ada di kode (`isReschedulePending`) tapi tidak ada data reschedule-pending saat uji → tidak ter-render | tidak bisa diverifikasi visual (lihat "tidak bisa dites") |
| Tombol "Confirm Reschedule" di card | ada di Figma | **tidak ada** — kartu hanya badge, aksi confirm ada di layar lain (`booking-detail`) | sudah didokumentasikan sebagai deviasi disengaja di context.md, bukan temuan baru |
| Section "History" | ada | sama | ✅ |

## Uji fungsional

| Uji | Hasil |
|---|---|
| Home → tap "Total Members" → Members list | ✅ |
| Search dengan kata tidak match (`xyz123notfound`) | ✅ empty-state "Belum ada member." |
| Clear search → list balik penuh | ✅ |
| Tap member row → Members Details | ✅ |
| Data Active Bookings (3) + History (2+) tampil benar, avatar+kategori+progress bar sesuai booking asli | ✅ |
| Tap 1 booking card aktif → navigasi ke `booking-detail` | ✅ (address, tab Detail/Session/Attachments, kategori Gym, Single·For 1 Person semua benar) |
| Pull-to-refresh Members list & Members Details | tidak dites eksplisit (tidak reproduksi masalah dari sweep S29 sebelumnya, kemungkinan besar aman) |

## Temuan

1. **[RENDAH — copy/label salah]** Header Members Details (`app/trainer/members/[customerId].tsx:31`) menampilkan
   teks **"Bookings"** di sebelah tombol back. Figma tidak punya teks judul sama sekali di header screen ini
   (cuma back arrow polos). Label "Bookings" membingungkan karena screen ini isinya profil 1 member + booking dia,
   bukan daftar booking umum (ada screen lain bernama "Bookings" beneran di tab-root). Kemungkinan copy-paste
   dari header lain yang lupa diganti/dikosongkan.
   Reproduksi: Members list → tap member mana pun → lihat header.

2. **[RENDAH — inkonsistensi bahasa]** Empty-state search "Belum ada member." pakai Bahasa Indonesia,
   sementara seluruh UI Members list/Details lainnya 100% Bahasa Inggris (belum masuk kamus `lib/i18n`).
   Pola sama dengan gap i18n yang sudah didokumentasikan untuk layar-layar lain (context.md section i18n) —
   bukan regresi baru, cuma belum ke-cover rollout kamus.

Tidak ada temuan tinggi/sedang — alur inti (list, search, navigasi ke detail, navigasi ke booking-detail) semua
berfungsi benar dan data yang ditampilkan akurat dibanding DB.

## Hal yang tidak bisa dites

- Badge "Rescheduling Confirmation" di kartu Members Details — tidak ada booking berstatus reschedule-pending
  saat sesi ini (draft reschedule bersifat sementara di AsyncStorage, tidak ada di akun test saat ini).
- Multi-member (couple/group) di kartu — akun test cuma 1 member, semua booking single.
- Tap avatar/baris kartu member vs tombol chat — kartu member cuma 1 baris `TouchableOpacity` (seluruh kartu
  klik ke Detail, bukan cuma avatar), sudah sesuai desain existing.
