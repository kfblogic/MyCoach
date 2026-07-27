# QA S09 — Service Setting — PARSIAL
Tanggal: 2026-07-28 · Device: 127.0.0.1:16384 · Build: 3cb9415

## Ringkasan
Gagal (1 temuan tinggi) — total 3 temuan (1 tinggi, 0 sedang, 2 rendah). Add/Edit Service belum diuji.

## Perbandingan Figma (`Profile/Service Setting.png`)
| Elemen | Figma | Aplikasi | Sesuai? |
|---|---|---|---|
| Header | back + "Service Setting" kecil + tombol "Add Service" | back + judul besar + pill "+ Add Service" | mendekati |
| Search bar | ikon kaca pembesar di **kanan** | ikon di **kiri** | tidak |
| Kartu: ikon kategori | bulat kecil (~36px) di kiri judul | lingkaran besar (~130px) di kiri kartu | tidak |
| Kartu: baris info | nama, "Start from 200.000", tipe booking, badge durasi | + nama grup ("Kesehatan & Olahraga"), + badge "Verified", "Start from Rp 150.000" | superset |
| Aksi kartu | toggle + Edit + hapus | toggle + tombol upload + Edit + hapus | tambahan tombol upload |

## Uji fungsional
| Aksi | Diharapkan | Aktual | OK? |
|---|---|---|---|
| Buka Service Setting (fresh app) | list kategori tampil | tampil benar (Gym, 60 m, Verified, Rp150.000, Single/Couple/Group/Corporate) | ya |
| Buka Service Setting setelah membuka Profile Setting tab Coaching | list tampil | **Render Error merah, layar jadi blank total** | **tidak** |

## Temuan
### T1 — Render Error: channel realtime bentrok → layar blank [TINGGI]
Pesan: `cannot add 'postgres_changes' callbacks for realtime:realtime-trainer-specs-<uid> after 'subscribe()'`
Reproduksi: Akun → Profile Setting → tab Coaching (memuat `useSpecializationsRealtime`) → back → Akun → Service Setting.
Aktual: redbox muncul; setelah Dismiss layar hitam kosong, tombol back keluar dari aplikasi (harus force-stop + relaunch).
Root cause: `hooks/useSpecializationsRealtime.ts:88` memakai topic statis `realtime-trainer-specs-${trainerId}` padahal komentar di baris 42 menyatakan topic harus disuffix `instanceId` — variabel `instanceId` (baris 43) tidak pernah dipakai. Dua mount bersamaan memakai topic sama → collide. Pola bug identik dengan yang sudah diperbaiki di `useVerificationStatus`.
Catatan: di build release ini akan jadi unhandled promise rejection (tanpa redbox), tapi layar tetap gagal render.

### T2 — Ikon kategori jauh lebih besar dari Figma [rendah]
Lingkaran ikon memakan ~1/3 lebar kartu; Figma memakai badge kecil di samping nama kategori.

### T3 — Posisi ikon search berbeda [rendah]
Figma menaruh ikon kaca pembesar di kanan input, aplikasi di kiri.

## Tidak bisa dites
| Item | Alasan |
|---|---|
| Add Service (modal 4 langkah) & Edit Service → Availability | belum dijalankan sesi ini (lanjut S09/S10 berikutnya) |
| Efek toggle `is_active` ke pencarian customer | belum di-enforce (deviasi diketahui) |

## Status perbaikan (28 Jul 2026)
Temuan tinggi & sedang di laporan ini sudah diperbaiki dan diverifikasi live di device. Temuan rendah belum diperbaiki.
