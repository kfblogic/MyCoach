# S31 — Sign Up Wizard Trainer (Google OAuth, akun baru)

Device: 127.0.0.1:16384 (MuMu, 900x1600). Akun uji: `arukyuza@gmail.com` (Google, genuinely baru — belum
pernah dipakai di MyCoach; dicek beda dari `arukakyuza@gmail.com` yang dipakai S1). OAuth Google berhasil
diotomasi via adb sampai layar "Choose an account", input password akun baru dilakukan manual oleh user
(kredensial tidak dibagikan ke sesi ini).

Alur diuji penuh: Select Sign Up → COACH → Sign Up with Google → OAuth → wizard 4 step (Let's Get To Know
You → Add Profile Photo → Build Coaching Profile → Showcase Certifications) → Create PIN (buat+konfirmasi)
→ Coach Profile Ready → Home trainer. Diverifikasi ulang lewat query Supabase langsung (bukan cuma visual).

## Tabel perbandingan Figma

| Step | Figma | Implementasi | Match? |
|---|---|---|---|
| Select Sign Up | Kartu MEMBERS/COACH neutral, highlight saat tap | Sama persis | ✅ |
| Sign Up as Coach (OAuth gate) | Tombol Google/Apple | Sama | ✅ |
| Step 1 "Let's Get To Know You" | Fullname, birthdate, gender pill, lokasi cascading | Sama, nama+gender ter-hydrate dari Google | ✅ |
| Step 2 "Add Your Profile Photo" | Avatar + 4 hint (No Glasses/No Mask/No Face Mask/Good Lighting) | Sama, dialog kamera/galeri sesuai | ✅ |
| Step 3 "Build Your Coaching Profile" | Bio + chip pengalaman (tanpa kategori/harga) | Sama | ✅ |
| Step 4 "Showcase Your Certifications" | Yes/No + list sertifikat | Sama (dites jalur "No") | ✅ |
| Create PIN + Confirm PIN | Flat, native keyboard, tanpa card | Sama | ✅ |
| Coach Profile Ready | Icon weightlifter custom, "Start Now" | Sama | ✅ |

## Tabel uji fungsional

| Item | Hasil |
|---|---|
| OAuth hang (fix S1) di jalur Sign In | Tidak diuji ulang di sesi ini (fokus Sign Up) |
| OAuth Sign Up sampai server exchange | Sukses (`auth.users.created_at`/`last_sign_in_at` cocok waktu tap) |
| Redirect balik ke app tanpa macet permanen | **GAGAL** — lihat Temuan #1 |
| Location picker cascading (provinsi→kota→kecamatan→desa) + kode pos auto-detect | Berfungsi, kode pos `13910` terisi otomatis dari Cakung Barat |
| Birthdate picker (default ~20 tahun lalu) | Berfungsi, tapi nilai tersimpan ke DB salah — lihat Temuan #2 |
| PIN native keyboard (buat + konfirmasi) | Berfungsi, `trainer_security.pin_hash` tersimpan |
| Query DB akhir: `profiles.role` | `trainer` ✅ |
| Query DB akhir: baris `verifications` | Tidak ada baris (status client-side "empty") — **sesuai desain**, bukan bug |
| Query DB akhir: `trainer.years_experience`, `.locations` | Terisi benar sesuai input |
| Push notifikasi "Pendaftaran Berhasil!" muncul | Ya |

## Temuan

### #1 — TINGGI: layar `/callback` nyangkut permanen setelah OAuth Sign Up sukses (native)

- **Reproduksi**: Sign Up as Coach → Sign Up with Google → pilih akun baru → Lanjutkan. Setelah ~13 detik
  server exchange sukses (dikonfirmasi `auth.users.last_sign_in_at` match waktu tap), tapi UI stuck di
  "Memproses autentikasi…" (`app/(auth)/callback.tsx`) **selama 65+ detik**, tidak pernah lanjut sendiri.
  Tombol hardware back berhasil menutup layar ini dan mengungkap wizard step 1 di baliknya — **sudah
  ter-hydrate benar** (nama dari Google terisi), jadi proses signup sebenarnya sudah selesai, cuma
  ketutup layar callback yang tidak pernah dismiss dirinya sendiri.
- **Root cause**: `redirectTo: "my-coach://callback"` di `trainer-quiz.tsx` (dan `sign-in/index.tsx`) sama
  persis dengan route `app/(auth)/callback.tsx`. Deep link ini men-trigger DUA hal: (a) inline handler di
  `trainer-quiz.tsx` yang memproses `WebBrowser.openAuthSessionAsync()` sendiri (ini yang sukses,
  terbukti dari hydrate nama), dan (b) expo-router auto-navigate ke screen `/callback` (comment di baris
  60-69 file itu bilang ini "juga" ke-trigger). Fix S1 sebelumnya bikin efek `/callback` no-op di native
  (`if (Platform.OS !== "web") return;`) untuk menghindari race lock di `supabase-js` — tapi TIDAK
  mencegah SCREEN-nya sendiri ter-mount dan macet di state default `"loading"`/"Memproses autentikasi…"
  selamanya karena efek yang no-op itu juga tidak pernah memanggil navigasi keluar.
- **Dampak**: user awam pasti mengira app hang/mati (tidak ada tombol keluar/cancel di state loading),
  padahal signup-nya sendiri sudah beres di background. Satu-satunya jalan keluar yang ditemukan: tombol
  back hardware Android (di iOS kemungkinan tidak ada padanan gesture yang jelas).
- **Saran fix**: di `callback.tsx`, bagian native (`Platform.OS !== "web"`) jangan cuma `return` diam —
  panggil `router.back()` atau `router.replace()` ke rute sebelumnya begitu mount, supaya screen ini tidak
  pernah terlihat sama sekali di native (bukan cuma efeknya yang no-op, tapi screen-nya sendiri harus
  langsung menyingkir).

### #2 — SEDANG: `birth_date` tersimpan mundur 1 hari (timezone bug, reproduce 100% untuk WIB/WITA/WIT)

- **Reproduksi**: pilih tanggal lahir "15 Juli 1998" di date picker (step 1) → submit wizard → DB
  `profiles.birth_date = "1998-07-14"`.
- **Root cause**: `app/(auth)/signup/trainer-quiz.tsx:352` (dan `app/(auth)/signup/index.tsx:175` di
  wizard customer — bug yang sama, dua tempat) memakai
  `birthDate.toISOString().slice(0, 10)` untuk konversi `Date` → string tanggal. `toISOString()` selalu
  mengonversi ke UTC. Untuk semua timezone Indonesia (WIB/WITA/WIT = UTC+7/+8/+9, selalu lebih maju dari
  UTC), tanggal lokal tengah malam bergeser mundur ke hari sebelumnya di UTC — bug ini reproduce untuk
  **setiap** user Indonesia yang mengisi wizard, bukan edge case.
- **Saran fix**: format tanggal pakai komponen lokal (`getFullYear()`/`getMonth()`/`getDate()`) bukan
  `toISOString()`, di kedua file (`trainer-quiz.tsx` dan `signup/index.tsx`).

### #3 — RENDAH: navigasi cascading location picker "melompat" otomatis tanpa jeda visual jelas

- Setelah pilih Provinsi (DKI Jakarta), tap area "Kota/Kabupaten" langsung membuka modal **Kecamatan**
  (bukan Kota) — ternyata Kota sudah ter-pilih otomatis (default ke opsi pertama hasil fetch) sebelum modal
  Kota sempat dibuka manual. Pola sama berulang untuk Kecamatan→Desa (auto-lanjut ke modal Desa langsung
  setelah pilih Kecamatan). Fungsinya tetap benar (data akhir konsisten dan bisa diedit ulang via field
  masing-masing), tapi tidak ada indikasi visual bahwa Kota/Kecamatan sudah keisi otomatis sebelum modal
  berikutnya terbuka — berpotensi membingungkan user yang tidak sadar sudah memilih kota tertentu tanpa
  sengaja.

## Tidak bisa/tidak sempat dites

- **WhatsApp Number + OTP** — BLOCKED, provider Twilio/WhatsApp Business belum ada (sudah terdokumentasi
  sebelumnya di `context.md`).
- **Sign Up with Apple** — tidak diuji (di luar scope, tidak ada Apple ID test).
- **Upload sertifikat asli (jalur "Yes")** — dites jalur "No" saja; upload file certificate + kategori
  dropdown belum divalidasi live di sesi ini.
- **Upload foto profil asli (kamera/galeri dengan file sungguhan)** — dialog picker dikonfirmasi muncul
  benar, tapi tidak lanjut upload file karena emulator tidak API foto contoh yang representatif.
- **Retry Temuan #1 untuk konfirmasi determinisme** — hanya direproduksi 1×; tidak diulang untuk
  memastikan apakah selalu terjadi atau race-condition kadang lolos (pola sama seperti bug S1 yang dulu
  sempat "lolos" 2/2 percobaan sebelum ternyata tetap ada race). Disarankan retest setelah fix diterapkan.
