# S21 — Health Assessment (wizard 5 step + summary view)

Tanggal uji: 28 Jul 2026, 04:05–04:14 WIB
Device trainer: `127.0.0.1:16384` (MuMu) — akun VEXORA
Acuan Figma: `Figma_Trainer/Bookings/Health Assesment.png` … `-5.png`, `Succesful.png`
File kode: `app/trainer/schedule/CustomerHealthModal.tsx`, `app/trainer/schedule/StartChoiceModal.tsx`

Prasyarat: 2 booking di-seed lewat SQL, masing-masing 1 sesi hari ini berstatus `ongoing`
(customer 4IA07_Kevin Febrian belum punya baris `customer_health_profiles`).

## Perbandingan Figma

| Layar | Figma | Aplikasi | Status |
|---|---|---|---|
| Entry point | modal Start: Start Training / Complete Assessment | sama | ✅ |
| Header wizard | ikon clipboard + "HEALTH ASSESSMENT" + catatan pre-filled | sama, copy verbatim | ✅ |
| Progress bar | 5 segmen gold | sama, terisi bertahap | ✅ |
| Step 1 Goals | Primary/Secondary Goal dropdown + Target Weight | sama (9 opsi goal) | ✅ |
| Step 2 PAR-Q | Medical Conditions & Previous Injury multi-chip + Medication Yes/No | sama | ✅ |
| Step 3 Lifestyle | 8 chip single-select + Dietary Preference Yes/No | sama | ✅ |
| Step 4 Body Measurement | Height/Weight/BMI auto/Waist/Body Fat | sama, BMI live (170cm/75kg → 26.0) | ✅ |
| Step 5 Physical | Posture multi-chip + 5 skala Poor–Excellent + Movement Limitation + Overall | sama | ✅ |
| Layar sukses | "HEALTH ASSESSMENT COMPLETED" + Continue | sama | ✅ |
| Summary (profil sudah ada) | Valid Until / Completed in / Assessment for / Assessed by + 5 card read-only | sama | ✅ |
| Tombol "Download PDF" di summary | ada di Figma | **tidak dibangun** — diganti "LANJUTKAN START PELATIHAN" | ⚠️ deviasi lama, sudah terdokumentasi |

## Uji fungsional

| Uji | Hasil |
|---|---|
| Buka wizard dari StartChoiceModal → Complete Assessment | ✅ |
| Navigasi Next/Previous antar 5 step | ✅ |
| BMI dihitung otomatis dari height+weight | ✅ 75 / 1,70² = 26.0 |
| Submit step 5 → layar sukses | ✅ |
| Continue → sesi benar-benar dimulai | ✅ alert "Pelatihan Dimulai", sesi jadi `in_progress` |
| Semua 5 section tersimpan ke `customer_health_profiles` | ✅ `goals_data`, `parq_data`, `lifestyle_data`, `body_measurement_data`, `physical_data` terisi lengkap; `filled_by_trainer_name` = "Vexora Tech" |
| Buka lagi untuk customer yang sudah punya profil → summary read-only | ✅ Valid Until 28 Sept 2026 (= created_at + 2 bulan), semua nilai cocok dengan yang diisi |
| **Aturan 1 `in_progress` per trainer (lintas booking)** | ✅ **terbukti** — sesi 09:00 masih berjalan, tap "LANJUTKAN START PELATIHAN" di booking 11:00 ditolak: "Masih ada sesi lain yang sedang berlangsung. Selesaikan dulu sebelum memulai sesi baru." (uji ini gagal dilakukan di sesi S20 karena tidak ada 2 booking hari ini) |

## Temuan

### #1 — RENDAH: Secondary Goal masih menawarkan pilihan yang sama dengan Primary Goal

Setelah Primary Goal = "Weight Loss", dropdown Secondary Goal tetap menampilkan "Weight Loss".
Tidak ada validasi yang mencegah dua goal identik.

### #2 — RENDAH: klaim "pre-filled from the member's profile" tidak terbukti

Header wizard menyatakan sebagian data sudah diisi otomatis dari profil member, tapi step 4
(Height/Weight) tetap kosong padahal `customer` punya kolom tinggi/berat dari wizard pendaftaran.
Entah kolom itu memang kosong untuk akun uji, atau pre-fill-nya belum tersambung — perlu dicek terpisah.

### #3 — RENDAH: tidak ada validasi wajib-isi di wizard

Semua step bisa dilewati dengan Next tanpa memilih apa pun; Submit tetap diterima meski
Waist Circumference / Body Fat / Posture kosong. Tidak jelas mana yang wajib.

## Catatan lain

- Angka progress "Session X/Y" di booking-detail dan kartu Bookings **tetap tidak konsisten**
  (booking yang sesinya `in_progress` menampilkan `0/1`, booking yang belum dimulai menampilkan `1/1`) —
  sama dengan temuan #6 di `S20-S24-Start-Finish-ShareNotes.md`, bukan temuan baru.
- Data seed dari sesi ini **dibiarkan di DB** (3 booking `QA seed …` milik trainer VEXORA)
  agar bisa dipakai untuk S23/S25/S26 berikutnya.
