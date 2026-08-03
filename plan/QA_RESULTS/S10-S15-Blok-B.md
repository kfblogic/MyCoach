# Blok B — S10 Availability, S11 Certificate, S13 Bank Account, S14 Balance/Withdraw, S15 Ratings/Videos/Privacy/Help

Tanggal uji: 28 Jul 2026, 05:45–06:10 WIB
Device trainer: `127.0.0.1:16384` (MuMu) — akun VEXORA

## Prasyarat yang harus disiapkan lewat SQL

| Hal | Nilai |
|---|---|
| Saldo trainer | `trainer.total_points = 500000` + 1 baris `trainer_points_history` (`type=session_income`, `status=in`) |
| PIN transaksi | **direset ke `123456`** — PIN lama tidak diketahui dan menebak berisiko lockout. Hash lama: `$2a$06$lvjtKtNwn/3N7TfmsoQZ7.AeHmhXNcJnzZuDh6y5cOSMzTqfRlxWC` (bisa dikembalikan kapan saja dengan `update trainer_security set pin_hash='<hash lama>' where trainer_id='bc6b6cb0-…'`) |

## Uji fungsional

| Section | Uji | Hasil |
|---|---|---|
| S09/S10 | Service Setting: search, kartu kategori, badge durasi + Verified, harga, tipe booking, toggle aktif | ✅ |
| S10 | Availability dibuka lewat tombol Edit — prefill kategori, 4 tipe booking, durasi 60 min, harga Rp 150.000, 7 hari, 08:00–23:55 | ✅ prefill lengkap |
| S10 | Ubah durasi 60 → 90 min lalu "Perbarui Jadwal" | ✅ `trainer_availability.session_duration_minutes = 90` |
| S11 | Certificate: zona upload, input URL, daftar Saved, draft | ✅ |
| S11 | Pilih file → isi judul → Confirm | ✅ "Certificate berhasil disimpan", muncul di daftar Saved |
| S13 | Saved Bank Account: pilih bank (daftar + logo + search), nama, nomor rekening | ✅ |
| S13 | Save → dialog PIN → PIN benar | ✅ "Bank information saved", kartu Saved Bank tampil dengan tombol Remove |
| S14 | Balance menampilkan saldo + riwayat poin | ✅ Rp 500.000, "Income Sesi +500.000 poin" |
| S14 | Withdraw All → Payment Details (Total Withdraw / Service Fee / Total / Payment Method) | ✅ |
| S14 | Step PIN (`PinBoxInput`, keyboard native) → sukses | ✅ layar "YOUR WITHDRAW SUCCESFUL" |
| S14 | Efek di DB | ✅ saldo → 0, `trainer_points_history` dapat `withdraw_request` (out), 1 baris `trainer_withdraw_requests` |
| S15 | My Ratings | ⚠️ tampil, tapi selalu kosong — lihat Temuan #1 |
| S15 | Manage Video | ✅ "Belum ada video" + tombol Upload Video (fitur memang belum dipromosikan dari Akun) |
| S15 | Privacy Policy | ⚠️ tampil, tapi copy-nya milik customer — lihat Temuan #5 |
| S15 | Help & Support: tab FAQ (hero, kategori, Trending, accordion) & Contact Us (Email/WhatsApp/Instagram/Chat CS) | ✅ |

## Status perbaikan (28 Jul 2026, sesi yang sama)

Empat temuan sedang (#1–#4) **sudah diperbaiki dan diverifikasi ulang di device**:

| Temuan | Perbaikan | Bukti |
|---|---|---|
| #1 My Ratings kosong | layar membaca `training_feedbacks` (bukan `trainer_reviews`); kategori diambil lewat `booking_id` → `bookings.service_category_id` | "5.0 — 3 Ratings" + 3 kartu ulasan bernama, berkomentar, berbadge Gym |
| #2 keypad PIN custom | dialog PIN Bank Account memakai `PinBoxInput` + keyboard native, auto-submit saat 6 digit | PIN diketik lewat keyboard HP → "Bank information saved" |
| #3 saldo tak ikut refresh | listener realtime baris `trainer` + `useFocusEffect` reload | pull-to-refresh di daftar riwayat langsung memperbarui Rp 0 → Rp 75.000 |
| #4 Service Fee kosmetik | RPC `trainer_submit_withdraw` diperbaiki (lihat catatan bug uang di bawah) | request tercatat `points=200000, amount=190000` |

**Bug lebih besar yang ikut ketahuan saat memperbaiki #4**: RPC lama menghitung
`v_amount := p_points * 100`, sementara seluruh UI memperlakukan 1 poin = Rp1 (saldo `500000`
ditampilkan "Rp 500.000"). Permintaan pencairan yang diterima admin karena itu tercatat
**Rp 50.000.000 untuk saldo Rp 500.000** — 100× lipat. Sekarang `amount` = poin dikurangi biaya
layanan, dan RPC menolak penarikan yang lebih kecil dari biaya layanan.
Migration: `supabase/migrations/trainer_submit_withdraw_fix_amount.sql`.

Temuan #5–#7 (copy Privacy Policy, kartu tertimpa header, FAQ password) **sudah diperbaiki** — ternyata
di-fix di commit terpisah `7172592` (28 Jul, sesi yang sama harinya) yang tidak sempat mengupdate laporan
ini. **Diverifikasi ulang live 30 Jul 2026**: Privacy Policy sekarang "Terms that apply to every session
you deliver"/"By accepting bookings on MyCoach" (tanpa "Accept button"/"coach booking", read-only tanpa
tombol Accept — sesuai desain), Saved Bank Account judul tidak lagi tertumpuk kartu, FAQ tidak lagi
memuat "What if I forget my password?" (diganti "What if I forget my transaction PIN?" di tabel `faqs`,
tanpa duplikat "How do I edit my personal information?").

## Temuan

### #1 — SEDANG (SUDAH DIPERBAIKI): My Ratings selalu kosong padahal rating customer sudah masuk

Layar `app/trainer/ratings/index.tsx` membaca tabel `trainer_reviews`, yang **tidak pernah diisi** oleh alur mana pun.
Rating customer yang sebenarnya tersimpan di `training_feedbacks` (`trainer_rating` + `trainer_feedback`, diisi lewat
layar "Training Feedback" saat konfirmasi selesai) dan sudah dipakai untuk menghitung `trainer.rating`.

Bukti: akun uji punya **3 baris `training_feedbacks`** dan `trainer.rating = 5.00`, tapi layar menampilkan
**"0.0 — 0 Ratings — Belum ada rating dari customer."**

Catatan dokumentasi lama ("kosong sampai fitur submit-review customer dibangun") ternyata tidak akurat:
fitur submit-review-nya sudah ada, hanya menulis ke tabel yang berbeda.

### #2 — SEDANG: dialog PIN di Saved Bank Account masih memakai keypad custom

`app/trainer/bankconfig` menampilkan keypad angka buatan sendiri, sedangkan layar PIN lain
(`profile/privacy/pin.tsx`, step PIN di Withdraw) sudah dipindah ke `PinBoxInput` + keyboard native
sesuai keputusan sebelumnya. Tidak konsisten.

### #3 — SEDANG: saldo tidak ikut ter-refresh oleh pull-to-refresh

Setelah `trainer.total_points` berubah di server, layar Balance tetap menampilkan nilai lama
(Rp 0) meski di-pull-to-refresh — riwayat poin di bawahnya sudah menampilkan baris baru. Nilai benar
baru muncul setelah aplikasi di-restart.

### #4 — SEDANG: Service Fee hanya kosmetik

Payment Details memotong Rp 10.000 (Total Rp 490.000), tapi yang dicatat justru nominal penuh:
saldo dipotong 500.000 dan `trainer_points_history`/`trainer_withdraw_requests` mencatat 500.000.
Angka yang dilihat trainer di layar tidak sama dengan yang tercatat.

### #5 — RENDAH (SUDAH DIPERBAIKI): Privacy Policy trainer memakai copy milik customer

Isi layar: "Please read to the bottom to enable the Accept button", "By proceeding with a coach booking,
you agree to the following terms", "By clicking Accept, you confirm…". Layar ini read-only untuk trainer
dan **tidak punya tombol Accept**, serta trainer bukan pihak yang melakukan booking coach.
**Fix** (`app/trainer/privacy-policy/index.tsx`): copy diganti "Terms that apply to every session you
deliver" / "By accepting bookings on MyCoach, you agree to the following terms" — perspektif trainer,
tanpa referensi tombol Accept. Diverifikasi live 30 Jul 2026.

### #6 — RENDAH (SUDAH DIPERBAIKI): kartu status tertimpa header di Saved Bank Account

Kartu "No saved bank yet." / "Saved Bank" naik ke belakang baris judul; teks judul dan kartu bertumpuk.
**Fix** (`app/trainer/bankconfig/index.tsx`): clearance/margin-top terhadap header absolute ditambah.
Diverifikasi live 30 Jul 2026 — kartu "Saved Bank" tampil rapi di bawah judul, tidak tumpang tindih.

### #7 — RENDAH (SUDAH DIPERBAIKI): FAQ masih memuat pertanyaan password

"What if I forget my password?" dan jawabannya ("On the login page, tap Forgot Password…") sudah tidak
berlaku sejak Sign In menjadi OAuth-only. Pertanyaan "How do I edit my personal information?" juga muncul
dua kali (kartu Trending dan daftar accordion).
**Fix**: konten `faqList` hardcode di `FAQScreen.tsx` ternyata dead code (tidak pernah dipakai render) —
data FAQ nyata datang dari tabel `faqs` (`useFaqRealtime`), yang sudah di-update: pertanyaan password
diganti "What if I forget my transaction PIN?" (role `trainer`), dan tidak ada duplikat "How do I edit my
personal information?" (1 baris saja, role `both`). Diverifikasi live 30 Jul 2026 via query DB + tampilan
Trending FAQs di device.

## Tidak bisa dites

| Item | Alasan |
|---|---|
| Withdraw ditolak/disetujui admin | tidak ada UI admin di aplikasi ini |
| Upload video sungguhan | fitur sengaja "Coming Soon"; galeri emulator tidak punya file video |
| Rating yang benar-benar tampil di My Ratings | tabel `trainer_reviews` tidak pernah diisi (Temuan #1) |
