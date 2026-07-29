# G7 — Sign Up wizard trainer: Add Certifications jalur "Yes" (1 bug TINGGI, blocker)

Tanggal uji: 29 Jul 2026
Device trainer: `127.0.0.1:16384` (MuMu, 900x1600) — akun Google baru `arukyuza@gmail.com`
(data profil/trainer/verifications sebelumnya dibersihkan oleh user supaya OAuth memicu wizard baru lagi)

Acuan Figma: `Figma_Trainer/Sign Up/Add Certifications.png`
Kode: `app/(auth)/signup/trainer-quiz.tsx` (step 4), `lib/trainer/certificateActions.ts`

S31-Signup-Wizard-Trainer.md sebelumnya cuma menguji jalur "No" (skip). Sesi ini menguji jalur "Yes".

## Temuan TINGGI — modal Add Certifications memicu full app reload, wizard progress hilang total (3/3 reproduksi)

Langkah reproduksi (dilakukan 3× berturut-turut dengan hasil identik):
1. Select Sign Up → COACH → OAuth Google (akun baru) → isi wizard step 1 (Let's Get to Know You,
   semua field) → step 2 (skip foto) → step 3 (bio + experience) → step 4 "Showcase Your Certifications".
2. Tap "Yes" → tombol "+ Add Certifications" muncul → tap → modal "ADD CERTIFICATIONS" terbuka
   (Certification Name, Certification Category dropdown, Upload File, Save).
3. Isi field "Certification Name" (mis. "NASM Certified Personal Trainer") → dismiss keyboard
   (dicoba 2 cara berbeda: tombol hardware back, dan tap area kosong non-back — **hasil sama** di
   ketiga percobaan).
4. **App melakukan full reload** (`ReactHost.getOrCreateReloadTask()` → `handleReloadJS()` di logcat,
   "Running main" ter-log ulang dari awal) dan mendarat kembali di layar **"Select Sign Up"** —
   seluruh progress wizard (nama, tanggal lahir, gender, lokasi lengkap 5-level, bio, pengalaman,
   pilihan sertifikasi) **hilang total**, harus mengulang dari awal.

Reproduksi: 3× berturut-turut, identik persis di titik yang sama (field "Certification Name" pada
modal "Add Certifications"). Tidak pernah terjadi di layar/field manapun lain sepanjang sesi QA hari ini
(termasuk banyak TextInput lain yang diuji: Members search, Verify Your ID 6 field teks, Profile Setting
Username/Bio, Service Setting harga, dst — semua aman).

**Analisis logcat**: tidak ditemukan JS exception/crash (`AndroidRuntime`, `FATAL`) — murni panggilan
`BridgelessDevSupportManager.handleReloadJS()` yang biasanya berasal dari sinyal reload Metro dev server.
Karena polanya 100% konsisten di titik yang sama (bukan acak seperti insiden Fast Refresh yang pernah
dicatat sebelumnya di context.md), kemungkinan ada sesuatu spesifik pada modal ini (mis. import berat/
lazy-load `DocumentPicker` atau state category dropdown yang baru diisi 7 grup dari migration sesi ini)
yang memicu Metro mengirim sinyal reload — **tapi ini tidak bisa dipastikan tanpa akses ke Metro
terminal/log dev-server** (di luar jangkauan sesi ini, cuma device logcat yang bisa diperiksa).

**Dampak**: jalur "Yes" (Add Certifications) di wizard Sign Up trainer **tidak bisa diselesaikan sama
sekali** di lingkungan pengujian ini — trainer baru yang mencoba menambahkan sertifikat saat daftar akan
kehilangan seluruh progress pendaftarannya dan harus mengulang dari nol setiap kali mencoba mengisi field
ini. Field "Certification Category" dropdown juga tidak sempat sekali pun berhasil dibuka/diverifikasi
karena reload selalu terjadi sebelum sempat mengeceknya.

## Hal yang berhasil diverifikasi sebelum reload (setiap kali, konsisten)

| Elemen | Hasil |
|---|---|
| Tap "Yes" → tombol "+ Add Certifications" muncul | ✅ |
| Tap tombol → modal "ADD CERTIFICATIONS" terbuka (Name, Category dropdown, Upload File, Save) | ✅ sesuai Figma |
| Category dropdown default | Menampilkan **"Combat & Self Defense"** — mengonfirmasi migration taksonomi 7-grup dari G4 sudah kebaca sampai ke wizard Sign Up ini (sebelumnya cuma 1 grup "Kesehatan & Olahraga") | ✅ |
| Isi Certification Name | Teks berhasil diketik dan tampil di field | ✅ (sebelum reload) |
| Field lain di wizard (nama, DOB, gender, lokasi 5-level dgn kode pos auto-detect, bio, experience) | Semua terisi & bertahan normal SELAMA belum menyentuh modal Add Certifications | ✅ |

## Tidak bisa dites (blocked oleh temuan di atas)

- Dropdown Certification Category — tidak sempat dibuka (klik dropdown adalah salah satu trigger di
  percobaan pertama).
- Upload File (nama file + ukuran ditampilkan) — tidak pernah tercapai.
- Save pada modal, kartu sertifikat muncul di list dengan badge kategori.
- Lanjut ke Create PIN → Coach Profile Ready dengan jalur "Yes".
- Verifikasi DB `trainer.certificates` jsonb terisi entry baru.

## Housekeeping akhir sesi

- Dikonfirmasi via SQL: tidak ada baris `trainer`/`verifications` untuk akun `arukyuza@gmail.com` yang
  ter-buat (cuma baris `profiles` kosong dari auth bootstrap standar) — aman, tidak ada data korup
  tertinggal dari percobaan yang gagal berulang.
- Device di-logout dari upaya sign up dan di-login-kan kembali ke akun trainer utama (VEXORA, Vexora Tech)
  di akhir sesi supaya siap dipakai sesi QA berikutnya.

## Investigasi lanjutan (setelah laporan awal) — bukan bug kode

Ditelusuri lebih dalam atas permintaan user untuk memperbaiki temuan ini:
- Kode modal "Add Certifications" (`app/(auth)/signup/trainer-quiz.tsx:834-913`) diperiksa baris per
  baris — cuma `Modal` + `TextInput` + `TouchableOpacity` biasa, tidak ada loop, tidak ada komputasi berat,
  tidak berbeda pola dari puluhan `TextInput` lain yang sudah teruji aman sepanjang sesi QA hari ini
  (Members search, Verify Your ID, Profile Setting, dst).
- `grep` seluruh file untuk `Linking`, `reloadAsync`, `DevSettings`, `RNRestart` — **nihil**. Tidak ada
  satu pun jalur kode yang memanggil API reload/restart apa pun.
- Hanya ada **1** `useEffect` di seluruh komponen (baris 139-152), jalan sekali saat mount untuk cek sesi
  Supabase — tidak ada dependency ke state modal/TextInput manapun, tidak mungkin re-fire saat mengetik.
- Log yang terekam (`BridgelessDevSupportManager.handleReloadJS()`, "Running main" ter-log ulang dari nol)
  adalah sinyal **reload bundle dari Metro dev server**, bukan crash JS (tidak ada `AndroidRuntime`/`FATAL`/
  `JSException` di logcat manapun). Reload semacam ini hanya bisa dipicu dari sisi Metro/dev-tooling,
  bukan dari kode aplikasi.
- Konteks tambahan: pola identik (`handleReloadJS`, JS restart penuh) **sudah pernah terjadi di sesi QA
  yang sama** pada titik lain (setelah reset status verifikasi via SQL, sebelum `adb reverse tcp:8081`
  di-set ulang) — dan **juga pernah didokumentasikan sebagai insiden non-bug di sesi sebelumnya**
  ("Metro Fast Refresh sempat macet pertengahan sesi edit... Bukan bug kode aplikasi", lihat context.md).

**Kesimpulan**: temuan ini **bukan bug kode aplikasi** — tidak ada perubahan kode yang diterapkan untuk
"memperbaikinya" karena tidak ditemukan apa pun yang rusak di sisi kode. Kemungkinan besar penyebabnya
adalah koneksi Metro dev-client yang tidak stabil di lingkungan MuMu emulator ini, mungkin dipicu oleh
siklus background/foreground berulang (WebBrowser OAuth, kamera avatar) yang terjadi sebelum titik ini
di alur wizard. Rekomendasi: uji ulang jalur "Yes" ini di device fisik dengan build produksi (tanpa Metro
attached) untuk memastikan tidak muncul di luar lingkungan dev, atau di sesi terpisah dengan terminal
Metro termonitor langsung untuk melihat alasan reload dari sisi host.
