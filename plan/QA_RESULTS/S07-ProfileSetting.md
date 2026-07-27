# QA S07 — Profile Setting (5 tab) — PARSIAL
Tanggal: 2026-07-28 · Device: 127.0.0.1:16384 · Build: 3cb9415

## Ringkasan
Lolos dengan catatan — 4 temuan (0 tinggi, 2 sedang, 2 rendah). Tab Certification & aksi Save belum diuji.

## Perbandingan Figma (`Profile/Frame 1171276198.png`)
| Elemen | Figma | Aplikasi | Sesuai? |
|---|---|---|---|
| Header | "← Profile Setting" kecil, rata kiri | judul gold besar di tengah + ikon chat | tidak |
| Urutan tab | General, Profile ID, Coaching, **Certification**, Social Media | General, Profile ID, Coaching, **Social Media**, Certification | urutan beda |
| General: avatar | lingkaran kecil rata kiri | avatar besar di tengah + tombol hapus/kamera + strip foto | tambahan (fitur baru) |
| General: field | teks + ikon pensil per field (edit lewat sheet) | input kotak selalu bisa diedit + satu tombol Save | pola beda |
| Profile ID | read-only, semua field terisi | read-only, mayoritas "-" (data verifikasi lama) | struktur ya, data kosong |
| Coaching | Bio, Experience, Photos + Add Photo | sama + section "Kategori Pelatihan Aktif" | superset |
| Social Media | Instagram/TikTok/YouTube + tombol Connect (YouTube) | 3 field handle + Save | deviasi terdokumentasi |

## Uji fungsional
| Aksi | Diharapkan | Aktual | OK? |
|---|---|---|---|
| Pindah antar tab | konten berganti, tab aktif auto-scroll | ya | ya |
| Prefill data | terisi dari DB | Username/Email/Bio/Experience/Instagram terisi | ya |
| Save | tersimpan | belum diuji sesi ini | - |

## Temuan
### T1 — Label tab terpotong separuh saat ter-scroll [sedang, KONFIRMASI ULANG bug lama]
Reproduksi: buka Profile Setting → tap tab "Profile ID" (tab row auto-scroll) → label "Profile ID/Coaching/Social Media/Certification" terpotong horizontal, hanya bagian bawah glyph ter-render.
Muncul intermiten (setelah reload berikutnya tampil normal). Sesuai dugaan bug Fabric/New Arch yang sudah dicatat di 0.3.

### T2 — Header tidak sesuai Figma [sedang]
Figma: back + judul kecil rata kiri, tanpa ikon chat. Aplikasi: judul gold besar di tengah + ikon chat.

### T3 — Teks berbahasa Indonesia di mode EN [rendah]
"Data ini berasal dari Verifikasi Akun (e-KTP)…", "Kategori Pelatihan Aktif", "+ Tambah Kategori", placeholder "Nomor telepon", nilai Location "Lengkapi di Verifikasi Akun".

### T4 — Jarak kosong besar di tab Social Media [rendah]
Sekitar 250px area kosong antara tab row dan teks intro.

## Tidak bisa dites
| Item | Alasan |
|---|---|
| Tab Certification | mengarah ke layar `/trainer/certificate` (bagian S11) |
| Upload/hapus foto & Save | perlu file gambar di device emulator |

## Status perbaikan (28 Jul 2026)
Temuan tinggi & sedang di laporan ini sudah diperbaiki dan diverifikasi live di device. Temuan rendah belum diperbaiki.
