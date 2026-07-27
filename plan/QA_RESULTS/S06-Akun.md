# QA S06 — Akun (Profile root)
Tanggal: 2026-07-28 · Device: 127.0.0.1:16384 · Build: 3cb9415

## Ringkasan
Lolos dengan catatan — 3 temuan (0 tinggi, 2 sedang, 1 rendah)

## Perbandingan Figma (`Profile/Profile.png`)
| Elemen | Figma | Aplikasi | Sesuai? |
|---|---|---|---|
| Judul "PROFILE" | ada | ada | ya |
| Avatar + nama | ada | ada + gender & bio | tambahan |
| Joined + User ID + copy | satu baris di bawah nama | blok terpisah di bawah avatar | sebagian |
| Banner Verify your ID | gold | hijau "Account Verified" (status approved) | deviasi terdokumentasi |
| My Videos + Manage | grid 2 video | kartu "Coming Soon" + spoiler | deviasi terdokumentasi |
| Menu Service/Personal/App | tiap baris **ada ikon kiri** | **tanpa ikon** (kecuali Verify Account, Language, Dark Mode) | tidak |
| Deactivate / Logout | tidak di Figma | ada di bawah | tambahan |

## Uji fungsional
| Aksi | Diharapkan | Aktual | OK? |
|---|---|---|---|
| Scroll sampai bawah | semua menu terjangkau | ya, sampai Logout | ya |
| Tap Language | toggle EN↔ID seluruh app | ya (tab bar & menu ikut berubah) | ya |
| Tap Profile Setting | buka `profile/edit` | ya | ya |
| Tap Service Setting | buka Service Setting | ya, tapi memicu render error (lihat S09 T1) | sebagian |

## Temuan
### T1 — Judul "PROFILE" menimpa konten saat discroll [sedang]
Judul dirender di atas konten tanpa background; saat discroll, "My Videos" & badge "Coming Soon" terlihat menembus di belakang judul.
Reproduksi: Akun → scroll satu layar ke bawah → amati area judul.
Dugaan lokasi: `components/ui/ProfileScreen.tsx` (header trainer + paddingTop ScrollView)

### T2 — Menu tanpa ikon kiri [sedang]
Figma memberi ikon pada tiap baris menu (Service Setting, My Ratings, Earnings, Saved Bank Account, Change PIN, Profile Setting, Help & Support, Privacy Policy). Aplikasi menampilkan teks polos.

### T3 — Label campur bahasa [rendah]
Mode EN masih menampilkan "Laki-laki" untuk gender; Deactivate Account & Logout tidak ikut berubah saat switch ke ID (sudah tercatat di S28).

## Status perbaikan (28 Jul 2026)
Temuan tinggi & sedang di laporan ini sudah diperbaiki dan diverifikasi live di device. Temuan rendah belum diperbaiki.
