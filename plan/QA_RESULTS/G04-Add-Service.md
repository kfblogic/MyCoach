# G4 — Add Service (modal 4 langkah, kategori baru)

Tanggal uji: 29 Jul 2026
Device trainer: `127.0.0.1:16384` (MuMu, 900x1600) — akun VEXORA

Acuan Figma: `Figma_Trainer/Profile/Add Service.png`
Kode: `components/trainer/specialist/AddServiceModal.tsx`, `app/trainer/specializations/index.tsx`,
`lib/trainer/specializationActions.ts`

## Alur diuji

Service Setting → "+ Add Service" → step 1 (grup) → step 2 (kategori Pilates, belum aktif) → step 3
(upload sertifikat baru dari galeri + pilih) → step 4 (harga, validasi max, submit).

## Temuan TINGGI — taksonomi kategori Figma (7 grup/22 kategori) ternyata tidak pernah ter-apply ke DB nyata

`context.md` mencatat: *"Taksonomi kategori diselaraskan ke Figma (7 grup/22 kategori) via
`supabase/migrations/seed_service_categories_figma.sql`"*. Dicek langsung ke Supabase project (`MyCoach`,
`udarzatkwekcxrzekbkn`):

- `select count(*) ... group by group_name` → **hanya 1 grup** ("Kesehatan & Olahraga") dengan **2 kategori**
  (Gym, Pilates), dibuat `2025-12-30` dan `2026-01-10` — jauh sebelum sesi kerja "Figma_Trainer Rebuild".
- `list_migrations` (Supabase MCP) → migration `seed_service_categories_figma` **tidak ada** di daftar
  migration yang ter-apply, walau file `.sql`-nya ada di repo (`supabase/migrations/seed_service_categories_figma.sql`).

**Dampak nyata**: step 1 "Add Service" cuma menampilkan 1 kartu grup (bukan 7), step 2 cuma 2 kategori
(bukan 22). Ini juga berarti **wizard Sign Up trainer step 4 "What Do You Offer"** dan **Home banner promo**,
mana pun fitur yang mengandalkan `categoryGroupStyle.tsx`/hash-warna 7-grup, di produksi nyata cuma pernah
diuji dengan 1-2 kategori riil — cakupan visual (icon+warna per grup berbeda) tidak pernah benar-benar
terlihat variatif di data sungguhan.

**Ini murni gap operasional (migration lupa dijalankan), bukan bug kode** — migration filenya sendiri ada
dan benar, tinggal belum pernah dieksekusi ke project Supabase yang dipakai testing/produksi ini.

**UPDATE — sudah di-apply 29 Jul 2026** (persetujuan user): migration dijalankan via Supabase MCP
`apply_migration`. Hasil terverifikasi: **7 grup / 22 kategori** sekarang live (Combat & Self Defense: 2,
Fitness & Body Training: 2, Mind-Body & Wellness: 3, Outdoor & Adventure: 5, Performance & Mental Coaching: 2,
Rehab & Corrective Training: 3, Sports Skill Coaching: 5). **Efek samping yang perlu diketahui**: migration
me-rename kategori "Gym" existing menjadi **"Fitness"** (by name-match, `category_id` tidak berubah jadi
relasi `trainer_specializations`/`trainer_availability` tetap utuh) — artinya semua tampilan yang sebelumnya
menunjukkan "Gym" (Service Setting VEXORA, Home upcoming session, booking-detail, dst — booking test yang
sudah ada sepanjang sesi-sesi QA sebelumnya) sekarang akan menampilkan **"Fitness"**. Ini bukan bug, memang
begitu isi migration-nya (nama kategori Figma memang "Fitness" bukan "Gym") — dicatat di sini supaya sesi QA
berikutnya tidak bingung kalau kartu yang tadinya berlabel "Gym" tiba-tiba jadi "Fitness".

## Temuan SEDANG — Upload Sertifikat Baru mereset wizard ke Step 1

Di step 3, tap "Upload Sertifikat Baru" → pilih file dari document picker → upload berhasil (dikonfirmasi:
sertifikat baru "qa proof" benar tersimpan & muncul di list saat modal dibuka ulang) — **tapi modal langsung
menutup diri ke Step 1** ("Langkah 1 dari 4"), bukan tetap di Step 3 dengan sertifikat baru otomatis terpilih
seperti yang dimaksud komentar kode:
```
// Sertifikat baru diupload lewat tombol "Upload Sertifikat Baru" (di bawah), lalu otomatis
// terpilih begitu list `certificates` (dari parent) bertambah panjang.
```
(`components/trainer/specialist/AddServiceModal.tsx:57-65`)

**Root cause**: `uploadNewCertificate()` memanggil `onCertificatesChanged?.()` → di parent
(`app/trainer/specializations/index.tsx`) ini trigger `reloadCerts()`/`reloadSpecs()` yang men-set
`loading=true` sebentar → screen **induk** (bukan cuma modal) balik ke full-screen "Memuat kategori,
spesialisasi & sertifikat..." → begitu render ulang, `Modal visible` prop kemungkinan sempat `false`→`true`
lagi (unmount/remount), memicu `useEffect` reset (`AddServiceModal.tsx:90-98`) yang menyetel ulang
`step` ke 1 dan semua state (`chosenGroupId`, `chosenCategoryId`, dst) ke default.

**Dampak**: trainer harus mengulang pilih grup+kategori dari awal setelah upload sertifikat baru
(hanya sertifikat yang "diingat" — persisten di DB — sisanya hilang dari alur). Reproduksi 100% (dicoba
sekali, langsung terjadi).

## Uji fungsional (selebihnya lolos)

| Uji | Hasil |
|---|---|
| Step 1: pilih grup (cuma 1 tersedia, lihat temuan tinggi) | ✅ tampil, bisa dipilih |
| Step 2: kategori "Pilates" (belum aktif untuk trainer ini) dipilih | ✅ Gym (sudah aktif) tetap muncul di daftar — **tidak ada exclude kategori aktif** dari pilihan (lihat catatan di bawah) |
| Step 3: pilih sertifikat existing / upload baru | ✅ (upload sukses, cuma UX-nya yang bermasalah — temuan sedang di atas) |
| Step 4: validasi harga > maksimal kategori (Rp 500.000 vs limit Rp 300.000) | ✅ ditolak, popup "Harga terlalu tinggi — Maksimal ... Rp 300.000." |
| Step 4: harga valid (Rp 150.000) → Simpan | ✅ kartu baru "Pilates" muncul di list dengan badge "Pending Verify" (bukan "Verified") |
| DB `trainer_specializations` | ✅ baris baru `status='pending'`, `price=150000`, `is_active=true`, `category_id` Pilates benar |
| DB `trainer_availability` untuk kategori baru | **Tidak ada baris sama sekali** — lihat catatan di bawah |

## Catatan tambahan (bukan bug, tapi worth dicatat)

- **Kategori yang sudah aktif (Gym) TIDAK di-exclude dari pilihan step 2** — trainer bisa memilih ulang
  kategori yang sudah dia miliki. NEXT_STEPS.md menduga ini "harus ditolak/di-skip dari pilihan" tapi kode
  tidak melakukan filter itu sama sekali (`groups.find(...).categories.map(...)` tanpa filter status aktif).
  Tidak dicoba submit ulang Gym (fokus waktu ke jalur kategori baru), jadi belum dikonfirmasi apakah backend
  akan menolak duplikat atau membuat baris `trainer_specializations` kedua untuk kategori yang sama.
- **Tidak ada default `trainer_availability`** dibuat untuk kategori baru lewat jalur "Add Service" ini
  (beda dari wizard Sign Up trainer yang menurut context.md membuat jadwal default 7 hari 06:00-21:00).
  Service "Pilates" baru muncul di Service Setting list (durasi fallback ke `service_categories.session_minutes`
  = 60 menit, sesuai pola fallback yang sudah didokumentasikan), tapi **customer tidak akan bisa benar-benar
  booking kategori ini** sampai trainer membuka layar Availability dan mengatur jadwal sendiri secara manual —
  tidak ada hint/CTA di layar Service Setting yang mengarahkan trainer ke sana setelah Add Service selesai
  (tombol "Edit" ada, tapi trainer harus tahu sendiri untuk menekannya).

## Hal yang tidak bisa dites

- Submit ulang kategori yang sudah aktif (Gym) — tidak dicoba, lihat catatan di atas.
- Approval admin (status pending → approved) — di luar scope UI trainer.
