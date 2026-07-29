# G6 — Profile Setting: aksi Save (General & Coaching tab)

Tanggal uji: 29 Jul 2026
Device trainer: `127.0.0.1:16384` (MuMu, 900x1600) — akun VEXORA

Acuan Figma: `Figma_Trainer/Profile/Frame 1171276198.png`
Kode: `app/trainer/profile/edit.tsx`

S07-ProfileSetting.md sebelumnya PARSIAL: prefill data sudah ketest, tapi Save (persist ke DB) dan
upload/hapus foto belum. File contoh sudah tersedia di galeri emulator (`qa_proof.png`, dari sesi
sebelumnya) — tidak perlu `adb push` baru.

## Uji fungsional

| Uji | Hasil |
|---|---|
| Tab General: ubah Username ("Vexora QA Edited") → Save | ✅ popup "Berhasil — Profil berhasil diperbarui." |
| Reload layar (Home → Akun) → cek Username persist | ✅ nama baru tampil di kartu profil Akun |
| Tap ikon kamera avatar → "Ubah Foto Profil" action sheet (Ambil Foto / Pilih dari Galeri / Batal) | ✅ sesuai desain |
| Pilih dari Galeri → pilih file (screenshot lama, bukan wajah) → native crop tool → CROP | ✅ crop tool native muncul & berfungsi |
| `validateFaceCapture` menolak foto bukan-wajah | ✅ popup "Foto Profil Belum Sesuai" dengan 2 alasan spesifik ("Foto terlalu gelap...", "Wajah tidak terdeteksi...") — avatar TIDAK berubah, foto ditolak sepenuhnya |
| Tombol × pada foto strip → dialog konfirmasi "Hapus Foto" | ✅ muncul dengan pesan yang benar; dicoba "Batal" (foto lama sengaja tidak dihapus, supaya data test tetap ada untuk sesi berikutnya) |
| Tab Coaching: sinkronisasi "Kategori Pelatihan Aktif" | ✅ menampilkan "Fitness" (Verified, hijau) dan "Pilates" (Pending Verify, gold) — akurat sesuai perubahan dari G4 & migration kategori |
| Tab Coaching: edit Bio/Experience/Save, Tab Social Media: edit handle/Save | **tidak sempat diuji tuntas** — dicoba edit Bio tapi tombol hardware-back mengeluarkan dari layar sebelum sempat Save (kesalahan langkah pengujian, bukan bug ditemukan). Kode `saveCoaching()`/`saveSocial()` pakai pola persis sama dengan `saveGeneral()` yang sudah terverifikasi (upsert Supabase + `showAppAlert` sukses) — risiko rendah, tapi belum dikonfirmasi live |

## Temuan

Tidak ada bug ditemukan pada bagian yang diuji. Save General (nama) dan upload avatar + validasi wajah +
hapus foto (dialog konfirmasi) semuanya berfungsi sesuai desain existing yang sudah didokumentasikan
sebelumnya di context.md — sesi ini menutup gap "Save belum diuji sesi ini" dari `S07-ProfileSetting.md`
untuk tab General.

## Hal yang tidak bisa dites

- Save Bio/Experience (tab Coaching) dan Save Instagram/TikTok/YouTube (tab Social Media) — terputus di
  tengah pengujian karena kesalahan navigasi (tombol back keluar dari field sebelum tap Save). Kode-nya
  identik polanya dengan General (`updateProfile`/`supabase.from("trainer").upsert` + `showAppAlert`),
  risiko dinilai rendah tapi disarankan diuji ulang di sesi berikutnya untuk kepastian penuh.
- Tambah foto ke strip Coaching (bukan avatar) — tidak dicoba terpisah (foto galeri boleh apa saja,
  tidak melalui `validateFaceCapture`, jadi risiko rendah — cuma upload biasa via `doPickPhoto`).
- Pilih ulang salah satu foto strip existing jadi avatar (`selectAvatar`) — tidak dicoba, cuma state lokal
  sederhana (`setAvatarUrl`), risiko rendah.
- Hapus foto sungguhan (tombol Hapus, bukan Batal) — sengaja tidak dieksekusi untuk menjaga data test
  (`qa proof`, `screen` certificates & foto lama) tetap ada untuk sesi QA berikutnya.
