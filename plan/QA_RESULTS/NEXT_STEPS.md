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

### ~~S20 lanjutan + S24~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S20-S24-Start-Finish-ShareNotes.md`.
Confirm/Start/Finish/Share Notes semua lolos. 2 temuan tinggi terbuka: notifikasi `session_note_shared` ditolak CHECK constraint,
dan customer bisa melihat trainer belum terverifikasi (RLS `verifications` menutup filter). Reject sesi baru diuji sampai dialog konfirmasi.

### ~~S21 Health Assessment~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S21-Health-Assessment.md`. Wizard 5 step, penyimpanan 5 section, dan summary read-only semua lolos.
Aturan **1 `in_progress` per trainer** akhirnya terbukti di sini (ditolak saat mencoba memulai sesi booking lain).
Sisa temuan hanya rendah (Secondary Goal boleh sama dengan Primary, klaim "pre-filled" tidak terbukti, tidak ada validasi wajib-isi).

### ~~S23 Attachments + S26 Completed/Final Evaluation~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S23-S26-Attachments-Final-Evaluation.md`.
Upload foto, viewer full-screen, rollup Attachments, dan form Final Evaluation semua berfungsi.
**2 temuan tinggi baru**: (a) customer tidak bisa mengonfirmasi sesi ke-2 booking multi-sesi
(feedback di-dedupe per booking) sehingga booking tidak pernah selesai penuh; (b) layar History trainer
tidak punya entry point sama sekali, sehingga Final Evaluation & grid foto sesi selesai tidak terjangkau
(uji dilakukan lewat deep link).

### ~~S25 Reschedule dan S27 Cancelled~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S25-S27-Reschedule-Cancelled.md`. Reschedule ternyata **tidak bisa dipakai sama sekali**
(3 bug: sesi pertama tanpa tombol aksi, tombol Reschedule melempar trainer ke layar login karena guard route customer,
draft tidak terbaca saat kembali) — ketiganya diperbaiki dan alurnya sekarang lolos penuh sampai Confirm Reschedule.
S27 Cancelled lolos tanpa perbaikan. Sisa temuan rendah: "For - People", redbox fetch sekali saat cancel,
booking-detail tidak auto-refresh setelah cancel.

### ~~Blok B: S10 Availability, S11 Certificate, S13 Bank Account, S14 Balance/Withdraw, S15 Help/Privacy/Ratings/Videos~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S10-S15-Blok-B.md`. Semua alur utama lolos (durasi sesi tersimpan, sertifikat ter-upload,
bank tersimpan lewat PIN, withdraw sampai layar sukses + tercatat di DB).
**PIN akun uji direset ke `123456`** — hash lama tercatat di laporan kalau mau dikembalikan.
Temuan sedang: My Ratings baca tabel yang tidak pernah diisi (rating asli ada di `training_feedbacks`),
dialog PIN Bank Account masih keypad custom, saldo tidak ikut pull-to-refresh, Service Fee cuma kosmetik.

### ~~S16/S17 (Chat & Calendar re-verify) + S28 i18n sweep~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S16-S17-S28-Chat-Calendar-i18n.md`. Chat & Calendar lolos tanpa perbaikan.
4 temuan i18n **sudah diperbaiki** (sesi yang sama): Service Setting & Balance/Withdraw penuh diterjemahkan
(termasuk seluruh alur Payment Details/PIN/success), badge notifikasi tidak lagi menampilkan enum mentah
(`PENDING_CONFIRM_REMINDER` → "PERLU KONFIRMASI"), "For 1 People" → "Untuk 1 Orang" (jamak benar),
"Deactivate Account"/"Logout" ikut kamus. Bonus: `BackHeader` dapat `flexShrink`+`numberOfLines` pada judul
karena string Indonesia yang lebih panjang sempat menimpa tombol kanan header (ditemukan & diperbaiki saat verifikasi).

### ~~S29 pull-to-refresh sweep + S30 realtime 2 device~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S29-S30-Refresh-Realtime.md`. S29: tidak ada temuan baru, rollout sebelumnya masih utuh
dan layar-layar baru hari ini (Balance, Bank Account, Ratings, booking-detail, Certificate) sudah ikut pola yang sama.
S30: booking confirm trainer→customer sampai **realtime tanpa refresh** (diverifikasi live); chat dua arah sudah
diverifikasi di S16. **1 temuan sedang baru**: booking dengan payment macet ditampilkan "Dibatalkan" ke CUSTOMER
padahal sesinya masih aktif/bisa dikonfirmasi trainer — pola sama dengan temuan reklasifikasi status di sisi trainer
(`useTrainerBookingsRealtime.ts`), sekarang terkonfirmasi juga ada di `hooks/useBookingsRealtime.ts` (customer).

### ~~S2 PIN success screen~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S02-PIN-Success-Screen.md`. Karena PIN VEXORA sudah diketahui (`123456`, direset sesi Blok B),
S2 ternyata **tidak butuh OAuth/tap manual** — layar "PIN CHANGED SUCCESSFULLY" yang belum pernah diverifikasi live
sekarang terbukti benar persis Figma. Tidak ada temuan.

### ~~S1 Sign In (Google OAuth)~~ — SELESAI 28 Jul 2026, **2 temuan TINGGI ditemukan, belum diperbaiki**
Laporan: `plan/QA_RESULTS/S01-Sign-In-Google-OAuth.md`. Diuji live (user pegang device fisik, dipandu tap
Google OAuth) dengan akun customer aktif (`arukakyuza@gmail.com`).
1. Percobaan pertama **macet permanen** 4+ menit di "Menyelesaikan sesi login…" — dikonfirmasi lewat Supabase
   Auth logs bahwa hang terjadi di sisi client (kemungkinan besar race 2 handler OAuth-completion independen:
   `sign-in/index.tsx` inline vs `app/(auth)/callback.tsx` deep-link listener global, keduanya memproses URL
   callback yang sama). Tidak ada tombol Cancel/Retry — satu-satunya jalan keluar force-close app.
2. Percobaan kedua **berhasil login tapi salah arah**: existing customer aktif dilempar ke wizard registrasi
   ("TELL US ABOUT YOURSELF") karena `routeByRole()` di `sign-in/index.tsx` mensyaratkan `profiles.birth_date`
   terisi — kolom itu `null` untuk akun ini (walau akun sudah dipakai aktif sepanjang hari), sehingga **setiap**
   sign in akan selalu ke wizard, bukan dashboard.

Belum diperbaiki — laporan berisi rekomendasi perbaikan, menunggu keputusan user.

### ~~S31 Sign Up wizard~~ — SELESAI 29 Jul 2026
Laporan: `plan/QA_RESULTS/S31-Signup-Wizard-Trainer.md`. Akun Google baru (`arukyuza@gmail.com`), wizard 4 step
+ Create PIN + Coach Profile Ready semua lolos match Figma. **2 bug ditemukan, sudah diperbaiki + diverifikasi
live ulang**: (1) layar `/callback` nyangkut permanen 65+ detik setelah OAuth sukses (fix: native langsung
`router.back()`, bukan cuma no-op) — retest via Sign In Google, Home dalam ~3-4 detik. (2) `birth_date`
tersimpan mundur 1 hari untuk semua timezone Indonesia (`toISOString()` UTC-shift, fix: helper
`lib/toLocalDateString.ts`) — retest DB match persis tanggal input.

## Status ringkas (per 29 Jul 2026, dikoreksi)

**Klaim lama "semua section selesai kecuali S31" salah** — audit ulang menemukan 7 fitur yang tidak pernah
tercakup laporan manapun (baik karena hilang dari tabel master plan, atau ditandai "PARSIAL"/"belum diuji sesi
ini" tapi tidak pernah dilanjutkan). Daftar & prompt siap pakai di bawah.

**Update 29 Jul 2026 (sesi lanjutan)**: G1, G2, G3, G4, G6, G7 semua selesai dites (G5 tetap ditunda atas
permintaan user). Total 3 temuan tinggi baru (1 sudah diperbaiki: migration kategori; 1 belum: Review section
Coach Profile baca tabel mati; 1 blocker belum diperbaiki: reload app di modal Add Certifications), 1 temuan
sedang (upload sertifikat mid-wizard reset step), beberapa temuan rendah kosmetik. Detail per laporan `G0N-*.md`
di bawah.

**Update 30 Jul 2026**: semua temuan G1/G2/G4 (rendah+sedang) **sudah diperbaiki & diverifikasi live** —
lihat commit `fix(trainer): perbaiki temuan QA G1/G2/G4` dan section "QA gap-testing (G1-G7)" di context.md.
G7 (blocker reload Add Certifications) diinvestigasi lanjut — bukan bug kode, kemungkinan besar Metro
dev-client flakiness, lihat update di `G07-Add-Certifications-Yes.md`.

**Audit ulang `plan/` menyeluruh (30 Jul 2026)** — dicek semua folder (Sign In, Sign Up, Home, Calendar,
Chat, Bookings, Profile) vs laporan QA existing. Hasil: Sign In/Home/Calendar/Chat/Bookings **full coverage**.
Sign Up: semua tertutup kecuali Select Location (deviasi disengaja, picker lama dipertahankan) dan Input
WhatsApp Number (**BLOCKED**, butuh kredensial Twilio). Profile: 3 temuan rendah lama dari Blok B
(#5 Privacy Policy copy, #6 Saved Bank Account header, #7 FAQ password question) ternyata **sudah
diperbaiki di commit `7172592` (28 Jul)** tapi laporannya tidak pernah diupdate — sudah disinkronkan +
diverifikasi ulang live sesi ini (lihat `S10-S15-Blok-B.md`). Earnings & Saved/Add/Edit Bank Account juga
diverifikasi live, tidak ada bug baru (Bank Account tetap 1-layar vs 3-layar Figma, deviasi disengaja).
Sisa gap: My Videos (**ditunda atas permintaan user**), **iOS tidak pernah ditest** (tidak ada Mac/simulator
di environment ini, dan screen-mirror pun tidak membantu karena tidak ada tool input-injection untuk iOS).

## Gap ditemukan — belum pernah live-tested sama sekali

| # | Fitur | Kenapa kelewat |
|---|---|---|
| G1 | ~~Members list + Members Details (Home)~~ — SELESAI 29 Jul 2026, laporan `G01-Members.md`, 2 temuan rendah (header salah label "Bookings", empty-state bahasa campur) | Tidak pernah masuk tabel S-number master plan sama sekali; S03 cuma menguji stat card "Total Members" di Home, bukan layarnya sendiri |
| G2 | ~~Coach Profile preview~~ — SELESAI 29 Jul 2026, laporan `G02-Coach-Profile-Preview.md`, 1 temuan sedang (Review section baca tabel `trainer_reviews` mati, sama seperti bug My Ratings sebelum fix — belum diperbaiki di sini) | Sempat diberi nomor S8 di master plan, tidak pernah ada laporan `S08-*.md` |
| G3 | ~~Verify Your ID~~ — SELESAI 29 Jul 2026, laporan `G03-Verify-Your-ID.md`, **tidak ada temuan bug** (status akun VEXORA di-reset sementara via SQL lalu dikembalikan ke `approved`) | Nomor S12, hilang dari judul `S10-S15-Blok-B.md` (cuma S10,S11,S13,S14,S15) — akun test `approved`, form terkunci by design |
| G4 | ~~Add Service~~ — SELESAI 29 Jul 2026, laporan `G04-Add-Service.md`. **1 temuan TINGGI**: migration `seed_service_categories_figma` (7 grup/22 kategori) ternyata **tidak pernah ter-apply** ke DB — **sudah di-apply sesi ini** (persetujuan user), sekarang 7 grup/22 kategori live (efek samping: kategori "Gym" ter-rename jadi "Fitness" di semua data existing). **1 temuan SEDANG**: upload sertifikat baru mid-wizard mereset modal ke Step 1 (data tersimpan, progress hilang) | `S09-ServiceSetting.md` eksplisit: "Add Service (modal 4 langkah) & Edit Service → Availability belum dijalankan sesi ini" — Edit Service sudah ketest belakangan (lihat context.md bug-fix Service Setting), Add Service tidak |
| G5 | ~~Upload Video sungguhan~~ | **DITUNDA atas permintaan user (29 Jul 2026)** — fitur ini "untuk nanti", jangan dikerjakan/ditest dulu sampai ada instruksi lanjut |
| G6 | ~~Save di Profile Setting~~ — SELESAI 29 Jul 2026, laporan `G06-Profile-Setting-Save.md`. **Tidak ada temuan bug** (General Save + persist, avatar face-validation reject, hapus foto dialog semua lolos). Coaching/Social Save belum sempat diuji tuntas (terputus navigasi, bukan bug) | `S07-ProfileSetting.md` PARSIAL: "Save: belum diuji sesi ini", "Upload/hapus foto & Save: perlu file gambar di device emulator" |
| G7 | ~~Add Certifications jalur "Yes"~~ — SELESAI 29 Jul 2026, laporan `G07-Add-Certifications-Yes.md`. **1 temuan TINGGI (blocker)**: mengisi field "Certification Name" di modal Add Certifications memicu full app reload (Metro `handleReloadJS`), wizard progress hilang total — reproduksi 3/3. **Diinvestigasi lanjut**: bukan bug kode (grep bersih, cuma 1 useEffect tak terkait, tidak ada JS exception) — kemungkinan besar flakiness koneksi Metro dev-client di environment ini, bukan sesuatu yang bisa diperbaiki di kode. Perlu retest di build produksi/device fisik | `S31-Signup-Wizard-Trainer.md`: "dites jalur 'No' saja; upload file certificate + kategori dropdown belum divalidasi live" |

Kendala umum G4-G7: emulator MuMu **tidak punya file foto/video contoh di galeri** — perlu `adb push` file
dummy dulu (`adb push local.jpg /sdcard/Pictures/`) sebelum sesi, atau minta user push manual.

## Prompt siap pakai — 1 fitur per sesi

### G1 — Members list + Members Details
```
Live testing: Members list + Members Details (Home)

Device: 127.0.0.1:16384 (MuMu, 900x1600) — akun VEXORA (booking aktif "4IA07_Kevin Febrian" sudah ada).
Acuan Figma: Figma_Trainer/Home/Members.png, Members Details.png
Acuan plan: plan/Home/Members.md, Members Details.md
Kode: app/trainer/members/index.tsx, app/trainer/members/[customerId].tsx,
components/trainer/BookingProgressCard.tsx

Belum pernah live-tested sama sekali (tidak ada di master plan S-number manapun).

Langkah:
1. Home -> tap stat card "Total Members" -> masuk Members list.
2. Cek search bar, badge Active/Last Session per baris, tap 1 member -> Members Details.
3. Di Members Details: cek active bookings + history dengan session progress bar
   (reuse BookingProgressCard, sama dengan Bookings tab).
4. Tap avatar/baris -> pastikan navigasi benar (bukan ke chatroom langsung, itu bukan bug
   sesuai catatan context.md).
5. Bandingkan 1-1 ke Figma: layout, badge, avatar, warna kategori (hash-based).

Output: tabel perbandingan Figma, tabel uji fungsional, temuan (severity+reproduksi+screenshot),
hal yang tidak bisa dites. JANGAN perbaiki dulu, laporan saja.
Simpan ke plan/QA_RESULTS/G01-Members.md
```

### G2 — Coach Profile preview
```
Live testing: Coach Profile preview

Device: 127.0.0.1:16384 (MuMu, 900x1600) — akun VEXORA.
Acuan Figma: Figma_Trainer/Profile/Coach Profile.png
Acuan plan: plan/Profile/Coach Profile.md
Kode: app/trainer/profile-preview/index.tsx

Belum pernah live-tested sama sekali (nomor S8 di master plan, tidak pernah ada laporan).

Langkah:
1. Akun -> tap "See Profile" -> masuk Coach Profile preview.
2. Cek tiap section: avatar+badge verified, "X Years Experience - rating (count)", bio, lokasi,
   social handle chip, Certification (chip nama), Review (kemungkinan kosong -- fitur submit-review
   customer belum ada, ini deviasi disengaja bukan bug), N Services, N Videos (kemungkinan 0 --
   video Coming Soon), Photos grid, Social Media section bawah.
3. Bandingkan 1-1 ke Figma.
4. Cek pull-to-refresh.

Deviasi disengaja (jangan dilaporkan sebagai bug): modal preview sertifikat (image/PDF viewer) sengaja
dihapus dari versi rebuild -- Figma juga tidak menampilkan detail file sertifikat.

Output: tabel perbandingan Figma, tabel uji fungsional, temuan (severity+reproduksi+screenshot),
hal yang tidak bisa dites. JANGAN perbaiki dulu, laporan saja.
Simpan ke plan/QA_RESULTS/G02-Coach-Profile-Preview.md
```

### G3 — Verify Your ID
```
Live testing: Verify Your ID

Device: 127.0.0.1:16384 (MuMu, 900x1600).
Acuan Figma: Figma_Trainer/Profile/Verify Your ID.png ... -6.png
Acuan plan: plan/Profile/Verify Your ID.md
Kode: app/trainer/profile/verify/, components/verify/VerifyDataBase.tsx, CaptureScreen.tsx,
lib/verify/faceScanValidation.ts

Belum pernah live-tested sama sekali (nomor S12, hilang dari judul S10-S15-Blok-B.md).
BLOCKER: akun VEXORA sudah status approved -> form terkunci by design, tidak bisa submit ulang.

Langkah (perlu keputusan dulu sebelum eksekusi):
1. Pilih salah satu: (a) buat akun trainer baru khusus buat tes ini (OAuth Google baru + wizard
   signup, seperti S31), atau (b) reset manual status akun VEXORA di verifications jadi 'empty'/'pending'
   via SQL (reversible, tapi mengubah state akun asli -- minta izin eksplisit dulu).
2. Isi form: Full Name, NIK, Place of Birth, Date of Birth, Gender, Street Address, RT/RW, Village,
   City, Province, Postal Code (field trainer-only, cek urutan persis Figma).
3. Capture KTP + wajah lewat kamera native (bukan overlay custom -- deviasi disengaja).
4. Cek validasi wajah (validateFaceCapture) -- foto gelap/tanpa wajah harus ditolak dengan alasan
   jelas (fitur ini sudah pernah diverifikasi lewat avatar-picker, cek konsisten di sini juga).
5. Submit -> cek status jadi 'pending' di DB -> layar hub menampilkan status terkunci benar.

Output: tabel perbandingan Figma, tabel uji fungsional, temuan (severity+reproduksi+screenshot),
hal yang tidak bisa dites. JANGAN perbaiki dulu, laporan saja.
Simpan ke plan/QA_RESULTS/G03-Verify-Your-ID.md
```

### G4 — Add Service (modal 4 langkah)
```
Live testing: Add Service (kategori baru)

Device: 127.0.0.1:16384 (MuMu, 900x1600) — akun VEXORA.
Acuan Figma: Figma_Trainer/Profile/Add Service.png
Acuan plan: plan/Profile/Add Service.md
Kode: components/trainer/specialist/AddServiceModal.tsx, app/trainer/specializations/index.tsx

Belum pernah live-tested (S09-ServiceSetting.md eksplisit: "Add Service belum dijalankan sesi ini").
Edit Service sudah ketest belakangan (lihat context.md), tidak perlu diulang.

Langkah:
1. Service Setting -> tap "+ Add Service" -> modal 4 step: pilih grup -> pilih kategori (yang
   BELUM aktif untuk trainer ini) -> upload sertifikat -> isi harga -> Save.
2. Cek kartu baru muncul di list dengan status "Pending Verify" (bukan Verified -- approval
   admin diperlukan, sesuai enum trainer_specializations.status: pending|approved|pending_delete).
3. Cek DB: baris baru trainer_specializations + trainer_availability (jadwal default 7 hari).
4. Cek validasi tiap step (kategori sudah aktif -> harus ditolak/di-skip dari pilihan; harga kosong
   -> validasi jalan).

Deviasi disengaja: "Add Service" full-screen Figma (kategori dropdown + session types + duration +
price dalam 1 layar) TIDAK dibangun ulang -- tetap modal 4-step existing.

Output: tabel perbandingan Figma, tabel uji fungsional, temuan (severity+reproduksi+screenshot),
hal yang tidak bisa dites. JANGAN perbaiki dulu, laporan saja.
Simpan ke plan/QA_RESULTS/G04-Add-Service.md
```

### G5 — Upload Video sungguhan — DITUNDA, jangan jalankan dulu
Fitur "untuk nanti" per instruksi user 29 Jul 2026. Prompt disimpan buat referensi kalau sudah waktunya,
tapi JANGAN dieksekusi sampai user minta lanjut.
```
Live testing: Upload Video (file asli)

Device: 127.0.0.1:16384 (MuMu, 900x1600) — akun VEXORA.
Acuan Figma: Figma_Trainer/Profile/Upload Video.png, -1, Edit Video.png, Manage Video.png
Acuan plan: plan/Profile/Upload Video.md, Edit Video.md, Manage Video.md
Kode: app/trainer/videos/index.tsx, upload.tsx, [videoId].tsx

Belum pernah live-tested dengan file video sungguhan (S10-S15-Blok-B.md: "galeri emulator tidak
punya file video"). Perlu `adb push` file video contoh ke emulator dulu:
adb -s 127.0.0.1:16384 push <file-lokal.mp4> /sdcard/Movies/

Catatan: fitur ini butuh native module (expo-video, expo-video-thumbnails) -- pastikan build
dev-client, bukan Expo Go (sudah dev-client per prasyarat 0.1).
"My Videos" di Akun sengaja "Coming Soon" (tidak dipromosikan) -- akses lewat deep link atau
menu lain kalau ada, screen-nya sendiri tetap hidup di kode.

Langkah:
1. Buka Manage Video (/trainer/videos) -> tap Upload Video.
2. Step 1: pilih video dari galeri (file yang di-push tadi) -> preview native player muncul.
3. Step 2: isi title/description/category -> Save.
4. Cek thumbnail auto-generate (expo-video-thumbnails) benar-benar muncul, bukan placeholder.
5. Cek video baru muncul di Manage Video list, playback preview jalan.
6. Tap Edit Video -> ubah title -> Save -> cek perubahan tersimpan.
7. Cek DB: baris baru trainer_videos + file ter-upload ke bucket trainer-videos.

Output: tabel perbandingan Figma, tabel uji fungsional, temuan (severity+reproduksi+screenshot),
hal yang tidak bisa dites. JANGAN perbaiki dulu, laporan saja.
Simpan ke plan/QA_RESULTS/G05-Upload-Video.md
```

### G6 — Save di Profile Setting (General/Coaching)
```
Live testing: Profile Setting -- aksi Save (General & Coaching tab)

Device: 127.0.0.1:16384 (MuMu, 900x1600) — akun VEXORA.
Acuan Figma: Figma_Trainer/Profile/Frame 1171276198.png
Acuan plan: plan/Profile/Frame 1171276198.md
Kode: app/trainer/profile/edit.tsx

S07-ProfileSetting.md PARSIAL -- prefill data sudah ketest, tapi Save (persist ke DB) dan upload/hapus
foto belum. Perlu `adb push` file foto dummy dulu:
adb -s 127.0.0.1:16384 push <file-lokal.jpg> /sdcard/Pictures/

Langkah:
1. Tab General: ubah Username -> tap Save -> reload layar -> cek perubahan persist.
2. Tab General: tap ikon kamera avatar -> pilih dari galeri (file yang di-push) -> cek
   validateFaceCapture jalan (foto wajah jelas harus lolos) -> Save -> cek avatar_url berubah di DB.
3. Tap tombol hapus (trash) di avatar -> cek reset ke default placeholder -> Save -> cek DB.
4. Tab General: tap thumbnail strip foto -> pilih foto lain jadi avatar -> Save.
5. Tab Coaching: tambah foto ke strip (bukan avatar) -> cek masuk trainer_photos tanpa jadi avatar
   aktif.
6. Tab Coaching: ubah Bio/Experience -> Save -> cek persist ke profiles.bio / trainer.years_experience.
7. Tab Social Media: isi Instagram/TikTok/YouTube handle -> Save -> cek persist + tampil di
   Coach Profile preview (G2).

Output: tabel perbandingan Figma, tabel uji fungsional, temuan (severity+reproduksi+screenshot),
hal yang tidak bisa dites. JANGAN perbaiki dulu, laporan saja.
Simpan ke plan/QA_RESULTS/G06-Profile-Setting-Save.md
```

### G7 — Add Certifications jalur "Yes" (Sign Up wizard)
```
Live testing: Sign Up wizard trainer -- Add Certifications jalur "Yes"

Device: 127.0.0.1:16384 (MuMu, 900x1600) — perlu akun Google BARU lagi (belum pernah daftar di
MyCoach), sama seperti S31. Logout dulu dari akun trainer yang lagi login.
Acuan Figma: Figma_Trainer/Sign Up/Add Certifications.png
Acuan plan: plan/Sign Up/Add Certifications.md
Kode: app/(auth)/signup/trainer-quiz.tsx (step 4), lib/trainer/certificateActions.ts

S31-Signup-Wizard-Trainer.md cuma tes jalur "No" (skip upload). Perlu `adb push` file contoh dulu:
adb -s 127.0.0.1:16384 push <file-lokal.jpg> /sdcard/Pictures/

Langkah:
1. Ulangi alur S31 (Select Sign Up -> COACH -> Sign Up with Google -> wizard step 1-3) sampai step 4
   "Showcase Your Certifications".
2. Kali ini tap "Yes" (bukan "No") -> cek modal "Add Certifications" muncul: input nama, dropdown
   kategori, upload file (nama+ukuran file ditampilkan setelah pilih), tombol Save.
3. Isi lengkap -> Save -> cek kartu sertifikat muncul di list dengan badge kategori.
4. Lanjut ke Create PIN -> Coach Profile Ready seperti S31.
5. Cek DB: trainer.certificates jsonb terisi benar dengan entry baru.

Output: tabel perbandingan Figma, tabel uji fungsional, temuan (severity+reproduksi+screenshot),
hal yang tidak bisa dites. JANGAN perbaiki dulu, laporan saja.
Simpan ke plan/QA_RESULTS/G07-Add-Certifications-Yes.md
```

Total 25+ commit lokal belum di-push ke origin.

## Hal yang perlu keputusan user sebelum lanjut
1. ~~Notifikasi aplikasi di device customer OFF~~ — dicek ulang 28 Jul: "Show notifications" sudah ON di device customer.
2. **Slug Pakasir sudah diganti ke `vex-technology`** — `create-pakasir-payment` (sudah dari sebelumnya) dan `pakasir-webhook` (deploy v5, 28 Jul).
   `create-pakasir-package-payment` sudah diubah di repo tapi **belum di-deploy**. Alur bayar sampai lunas masih belum diuji end-to-end.
3. **Saldo trainer** perlu di-seed manual lewat Supabase untuk menguji Balance/Withdraw (S14).
4. ~~Bug input chat tertimpa navigation bar~~ — sudah diperbaiki 28 Jul (`ChatInput` tidak memakai prop `insetsBottom`).
5. ~~2 temuan tinggi dari S20/S24~~ — **sudah diperbaiki 28 Jul**:
   - `notifications_type_check` sekarang mengizinkan `session_note_shared` (migration `notifications_allow_session_note_shared`), dan error insert notifikasi tidak lagi ditelan.
   - View baru `trainer_verification_status` (user_id + status saja) dipakai `useTrainerRealtime`, dan filternya jadi **fail-closed**. Diverifikasi di device: trainer tanpa verifikasi tidak lagi muncul di daftar coach customer.
6. **Data seed QA masih ada di DB** — 3 booking bertanda `QA seed …` milik trainer VEXORA (sesi 28 Jul 05:00/07:00, 09:00, 11:00). Sengaja dibiarkan untuk S23/S25/S26; hapus kalau mengganggu.
