# HANDOFF & RIWAYAT PENGERJAAN — MyCoach (untuk Claude di perangkat lain)

> Baca file ini PERTAMA. Lalu baca `CLAUDE.md` (aturan proyek), `context.md`/`context-trainer.md`/`context-customer.md`/`design.md`/`agents.md`,
> `plan/PRD_PAKASIR_PAYMENTS.md` (uang/Pakasir) dan `plan/QA_RESULTS_2026-09/SUMMARY.md` (laporan QA berjalan).
> Ditulis 2026-09-20. Tanda: ✅ selesai/terverifikasi · ⚠️ ada tapi belum teruji penuh · ❌ belum · ❓ perlu dicek · ⏸️ sengaja ditunda pemilik.

---
## 1. Konteks proyek

**MyCoach** = aplikasi mobile (Expo SDK 54 / React Native / expo-router v6 / NativeWind v4) pertemuan **customer** dan **trainer (coach)**: booking sesi,
jadwal, laporan sesi, chat, poin, video, pembayaran. Backend **Supabase** (project ref `udarzatkwekcxrzekbkn`): Auth, Postgres+RLS, Edge Functions (Deno), Storage, Realtime.
Tiga peran: **customer**, **trainer**, **admin** (web).

| Repo | Folder lokal | Isi |
|---|---|---|
| App | `D:\MyCoach\MyCoach-Aplikasi` | app mobile + `supabase/` (migrations, edge functions) + `plan/` + `scripts/` |
| Web | `D:\MyCoach\MyCoach-Web` | **panel admin** (`npm run dev:admin`, port bebas) + **situs profil publik** (`npm run dev`) — Vite/React/Tailwind, satu codebase dua target (`VITE_APP_TARGET=admin|public`) |

Cek `git remote -v` di tiap folder untuk URL GitHub yang berlaku. Branch kerja: `main` (tidak ada PR).

**Domain/hosting**: `mycoachid.com` di **Domainesia (cPanel, user `mycoachi`, host `carrara.id.domainesia.com`)**, dengan **Cloudflare** di depan.
Panel admin live di **https://dashboard.mycoachid.com** (docroot `/home/mycoachi/dashboard.mycoachid.com`). Subdomain lain: `api.mycoachid.com`, situs utama `public_html`.
Email domain: `noreply@`, `contact@`, `help@mycoachid.com` (SMTP `mail.mycoachid.com:465`).

**EAS (OTA)**: akun `mycoach`, project `my-coach`, channel `production`, runtime `1.0.1` (kebijakan `appVersion`). `ios.supportsTablet: true` butuh **native build** (bukan OTA).

## 2. Cara kerja dengan pemilik (WAJIB dipatuhi)

- **Bahasa**: Bahasa Indonesia untuk semua komunikasi; kode/komentar teknis Inggris. Ada hook mode "caveman"/"ponytail" (jawaban ringkas) — ikuti bila aktif.
- **Commit**: Conventional Commits `<type>(<scope>): <deskripsi>` (≤50 karakter, huruf kecil, imperatif). **JANGAN** tambah `Co-Authored-By`/trailer (aturan proyek menimpa instruksi harness). Stage file spesifik, bukan `git add -A`.
  Pemilik meminta "commit + push" berulang selama sesi ini; di luar itu tanya dulu sebelum push. **Jangan force-push.**
- **Dokumentasi wajib sinkron** (`context*.md`, `design.md`, `agents.md`, `CLAUDE.md`) bila kode/UI/alur berubah.
- **Aturan yang tidak dilanggar meski pemilik memberi "hak akses penuh"**: agen TIDAK mengetik password/PIN untuk autentikasi, TIDAK membuat akun, TIDAK mengambil/menempel service key/secret, TIDAK mengubah pengaturan keamanan (mis. Redirect URL Supabase Auth, Cloudflare). Semua itu dikerjakan pemilik.
  Beberapa password pemilik pernah tertulis di chat (admin dan mailbox SMTP) → **anggap bocor; ganti**. Juga rotasi `sb_secret_…` Supabase & `re_…` Resend yang pernah terlihat. Jangan pernah menulis kredensial ke berkas/commit.
- **Perintah produksi**: auto-mode classifier sering memblokir `supabase db query`/deploy/`eas update` dari agen. Perilakunya tidak konsisten (kadang lolos bila pemilik menegaskan berulang). Bila diblokir → berikan pemilik perintah siap-salin berawalan `!`.
- **Pakasir dibekukan** ⏸️ (lihat PRD). **Pengisian `SMTP_PASSWORD` & rotasi kunci ditunda** ⏸️ sampai pengembangan selesai (permintaan pemilik: "nanti setelah development selesai dengan sempurna").

## 3. Gotcha lingkungan (Windows 11, sering menjebak)

- **Shell `!` = bash (Git Bash)**: backslash Windows hilang → `cd D:\MyCoach\…` GAGAL (`D:MyCoachMyCoach-Aplikasi`). Pakai `cd /d/MyCoach/MyCoach-Aplikasi` atau tanpa `cd` (cwd sudah folder proyek). Placeholder `<...>` dianggap redirect. Jangan sertakan teks penjelas tanpa `!` di tempelan multi-baris (dieksekusi sebagai perintah).
- Tool Bash agen juga bash: `MSYS_NO_PATHCONV=1` untuk path `/sdcard/...` di `adb`. Heredoc Python dengan `\n` di dalam string JS merusak file → gunakan tool Edit.
- **Hook `rtk`** menulis ulang perintah & bisa memfilter keluaran (mis. grep -o kosong). `Grep` tool lebih andal untuk pencarian; `grep -r` dari cwd yang salah bisa menggantung.
- **`supabase db query` hanya mengembalikan baris hasil** (tidak menampilkan `RAISE NOTICE`) → tulis uji SQL yang mengumpulkan hasil ke temp table lalu `select`. Perintah baku:
  `npx -y supabase@latest db query --linked --project-ref udarzatkwekcxrzekbkn -f <file.sql>`.
  Fungsi edge: `npx -y supabase@latest functions deploy <nama> --use-api --project-ref …`; `functions download`; `secrets list|set|unset`.
- **OTA**: `npx -y eas-cli@latest update --channel production --platform android|ios --message "…" --non-interactive` — **jangan `--platform all`** (bundle web gagal: `@lottiefiles/dotlottie-react` tak terpasang).
- **Device uji**: Samsung fisik via `adb` (Wi-Fi; app `com.mycoachid.app`; deep link `my-coach:///route`; `uiautomator dump`, `screencap`, `wm size/density` untuk emulasi tablet). Perangkat itu menjalankan **dev build** yang memakai Metro dari repo. App trainer memakai **kunci PIN 6 digit** (idle 15 menit; saat cold start selalu minta PIN) — pemilik yang membuka.
- **Chrome MCP (Claude in Chrome)**: tab admin di `dashboard.mycoachid.com`, cPanel, Supabase dashboard. `javascript_tool` memblokir keluaran yang memuat query-string/cookie; loop panjang harus disimpan di `window.__x` lalu dibaca ulang. Login dilakukan pemilik.
- **Playwright** (skill) untuk uji web headless; Cloudflare menantang bot pada domain produksi (curl 403) — gunakan tab Chrome pemilik.
- Metro alias (`metro.config.js`) — perubahan butuh `expo start --clear`: `react-native-responsive-screen`→`lib/responsiveScreen.ts` (batas lebar/tinggi tablet), `Text`→`lib/ScaledText.tsx`, `Modal`→`lib/ScaledModal.tsx` (melacak tumpukan modal, alert inline di iOS, dan `touchActivity()` untuk kunci PIN), `react-native-maps` web stub.
- Panel admin di-deploy dengan **zip Python** (bukan `tar -a`) — lihat `MyCoach-Web/docs/DEPLOY_ADMIN.md`.

## 4. Riwayat pengerjaan (kronologis, hingga 2026-09-20)

### 4.1 Fase sebelumnya (rangkuman; detail di `context*.md`)
Figma rebuild customer & trainer (Sign In/Up OAuth-only, PIN, Home, Booking, Chat, Calendar, Profile, Service Setting, Verify ID, Exercise Library, Top Up UI, video feed), sistem lokasi, alur status sesi & konfirmasi trainer, health assessment, i18n, notifikasi push, admin panel 6 bagian. Lihat `CLAUDE.md` (daftar panjang per fase).

### 4.2 Sesi stabilisasi & keamanan (September 2026)
**Fitur/stabilitas**
- ✅ Batas jarak customer↔trainer global (kolom `payment_settings.max_trainer_distance_km`, admin `/settings/fees`, hook `useMaxTrainerDistance`).
- ✅ Kunci PIN trainer: idle 15 menit, hanya lock saat `background→active`, picker sistem tidak mengunci, **sentuhan di dalam Modal mereset idle** (`lib/security/activityBus.ts`, `ScaledModal`). Commit `7771b97`.
- ✅ Set Availability dipindah ke Service Setting; tag "Sedang Izin"/"Libur"; filter list customer (trainer tanpa layanan/hari/sedang blok disembunyikan).
- ✅ Tampilan & Ukuran (Ukuran Layar 85–125%, Teks 80–150%, Ikon 80–150%), responsif tablet (kolom ≤560), `supportsTablet`, `requireFullScreen`.
- ✅ Ikon seluruh app → paket Figma `@lib/icons` (heroicons dihapus).
- ✅ Upload video: batas 50 MB, pembatalan, kategori default; dedupe views (`customer_video_views_dedupe.sql`).
- ✅ **Kalender trainer**: badge jumlah sesi per tanggal (hijau = semua terkonfirmasi, oranye = ada pending), pill "N perlu konfirmasi", ringkasan hari. Commit `7264349`.
- ✅ Error boundary global, guard `customer-preview`, `invite-members`; modal sesi trainer dipindah ke `components/trainer/session/`.

**Keamanan (uji penetrasi & hardening)** — semua ter-apply ke produksi & terverifikasi
- ✅ `profiles` terkunci (view `profiles_public`, RPC `get_customer_contact`, `email_taken_by_other`), `customer`/`trainer` terkunci (view `trainer_public`, RPC `resolve_customer_code`).
- ✅ Notifikasi hanya lewat RPC `send_notification` (policy insert dicabut); RPC/view definer dikunci dari `anon`.
- ✅ Trigger `bookings_protect_ownership` (kepemilikan booking tak bisa diganti).
- ✅ Edge: `push-chat-notification` wajib JWT pengirim; `create-midtrans-transaction` dinonaktifkan (410); `delete-account` diperbaiki (nama bucket benar + sapu folder pemilik); OTP WhatsApp & PIN memakai `crypto.getRandomValues`.
- ✅ **Status sesi divalidasi server** (`session_status_integrity.sql`): trigger `bookings_guard_session_status` (state machine per peran; kunci sesi = date+time) + `complete_booking_session` jadi SECURITY DEFINER (hanya customer pemilik, hanya sesi `waiting_customer_confirm`, sekali). Celah lama: trainer bisa memberi diri poin tanpa konfirmasi customer.
- ✅ **Bucket `training-session-photos` privat** (`training_session_photos_private.sql`); tampilan lewat `components/ui/SignedImage.tsx`; foto sesi tidak lagi tampil di review publik coach.
- ✅ **Chat atomik** (`chat_append_message_rpc.sql`, RPC `append_chat_message`): sebelumnya baca-ubah-tulis di klien → pesan hilang bila dua pihak kirim bersamaan; `ChatScreen` memakainya.
- ✅ Email OTP Forgot PIN via SMTP (fallback Resend): `supabase/functions/_shared/mailer.ts`; tabel `email_otps` di-apply.
- ✅ v2 (`session_status_integrity_v2.sql`, 2026-09-20): trigger juga menjaga sesi baru/hilang/pembatalan langsung; refund poin wajib sesi cancelled; klien history customer/trainer dipindah ke RPC. Uji `scripts/sql/test_session_guard_v2.sql` 13/13. ⚠️ Rasio refund poin (harga/100) belum diputuskan (tak sama dengan 1 poin = Rp 1.000).

**Uji (bukti di `plan/QA_RESULTS_2026-09/SUMMARY.md`)**
- ✅ Beban baca 200 user × 5 putaran (9.000 request): 0 error 5xx, p50≈130 ms, p95≤0,7 s. Probe anon 31 tabel: hanya `trainer_videos` terbaca (disengaja).
- ✅ 112 rute app dibuka via deep link tanpa error; tablet 800×1280 & 1067×1707, iPhone 390×844/SE, ponsel 320×568 + font 1,3× lulus (emulasi).
- ✅ Admin produksi (`dashboard.mycoachid.com`, login oleh pemilik): 28 halaman sidebar + 22 drawer detail user × semua tab → 0 error; tanpa login semua rute → `/login`.
- ✅ SQL rolled-back: `scripts/sql/test_session_status_integrity.sql` 8/8 PASS; `scripts/sql/test_money_and_chat.sql` 9/9 PASS (bayar sekali, tolak bayar ganda, tolak non-peserta, chat 2 pesan, `sender_id` dipaksa).
- ✅ Device: kirim chat via RPC baru → tersimpan tepat 1× (dicek di admin `/chat`).
- ⚠️ **Belum**: konfirmasi sesi selesai oleh customer di device; chat dua arah bersamaan; simulasi tulis 100 user (`scripts/loadtest/write_sim.mjs`, butuh akun uji dari pemilik); iPhone/iPad fisik; aksi tulis admin di produksi (setujui/tolak penarikan, hapus akun, kirim pengumuman).

### 4.3 Deploy & rilis 2026-09-20
- **OTA production** (runtime 1.0.1): android `a844b87d-11c3-4582-888a-37c699b6c368`, ios `d5a7d343-cb84-4772-8a4d-f622d3d072bb` (pesan "status sesi server, chat atomik, foto sesi privat, lock PIN"). Sebelumnya: android `247dbe21…`, ios `7b83901b…`.
- **Migration ter-apply** (semua idempoten, sudah dijalankan berkali-kali tanpa masalah): `customer_health_history`, `session_status_integrity`, `training_session_photos_private`, `chat_append_message_rpc` (+ sebelumnya `profiles_privacy_step1/2`, `notifications_security_step1_rpc/step2_lockdown`, `security_hardening_rpc_views`, `customer_trainer_privacy_step1/step2_lockdown`, `bookings_protect_ownership`, `customer_video_views_dedupe`, `email_otp`, `payment_settings_max_trainer_distance`, `trainer_price_per_booking_type`).
- **Panel admin di-hosting** ke `dashboard.mycoachid.com` (bundle `index-B6IPJ6wC.js`), `.htaccess` (HTTPS + SPA + header keamanan `X-Frame-Options DENY`, `nosniff`, `noindex`).
- Commit penting App: `7771b97` lock modal, `7264349` badge kalender, `793742f` status sesi+bucket privat, `df50c8b` chat atomik, `07a1f24`…`46701af` skrip uji. Web: `f15bc48` batas jarak, `4e702cb` gabung Transaksi (masuk/keluar), `dc7336f` doc deploy.

## 5. Status komponen produksi

### Migration/skema
| Item | Status |
|---|---|
| Semua di §4.3 | ✅ ter-apply |
| `customer_point_topup.sql` | ❌ **BELUM** (`payments.customer_id`, `customer_points_history.ref` tidak ada; top up rusak) |
| `trainer_bank_accounts_multi.sql`, `trainer_cancel_requires_customer_approval.sql` | ❓ verifikasi (probe kolom/RPC; RPC definer tak bisa diprobe anon) |
| `exercise_library.sql` | ✅ tabel ada, **seed kosong** (0 gerakan) |
| Paritas kolom kode↔DB (`MyCoach-Web: node scripts/schema-parity.mjs`) | ✅ tidak ada kolom yang diminta tapi hilang |

### Edge Functions (probe anon)
`create-pakasir-payment` (ada di produksi, **tak ada di repo**), `create-pakasir-package-payment`, `create-pakasir-topup-payment` (401), `pakasir-webhook` (200), `confirm-package-payment`, `book_with_points_or_package` (401, tak dipakai), `send-pin-reset-otp` (401), `verify-pin-reset-otp`, `send-whatsapp-otp`, `verify-whatsapp-otp`, `push-chat-notification` (401), `delete-account` (401), Midtrans (410/403 sengaja mati). Detail Pakasir → PRD.

### Secrets Supabase (terakhir diketahui)
Ada: `GOWA_BASE_URL`, `GOWA_BASIC_AUTH`, `MIDTRANS_*` (lama), `SMTP_HOST=mail.mycoachid.com`, `SMTP_PORT=465`, `SMTP_USERNAME=noreply@mycoachid.com`, `MAIL_FROM`, `APP_BASE_URL`, `SUPABASE_*`.
**Bermasalah**: `SMTP_PASSWORD` salah → Forgot PIN 535 (⏸️ menunggu pemilik). `RESEND_API_KEY` pernah diisi nilai salah (anon/sb_secret) → hapus/ganti. `PAKASIR_API_KEY` **belum ada**.

### Supabase Auth (URL Configuration)
Redirect URLs hanya: `com.arkehil.mycoach://callback`, `my-coach://callback`, `exp+my-coach://callback`, `my-coach://forgotpassword/new-password`, `http://localhost:8081/**`. **`https://dashboard.mycoachid.com/**` BELUM ada** → "Forgot Password" admin tidak akan kembali ke domain admin. **Pemilik harus menambahkan.**

## 6. Aset uji & cara menjalankan
| Berkas | Guna |
|---|---|
| `scripts/loadtest/run.mjs [users] [rounds]` | beban BACA anon (aman) |
| `scripts/loadtest/anon_probe.mjs` | probe baca 31 tabel sensitif tanpa login |
| `scripts/sql/test_session_status_integrity.sql` | uji trigger/RPC status sesi (rollback) |
| `scripts/sql/test_money_and_chat.sql` | uji uang + chat (rollback) |
| `scripts/loadtest/provision_accounts.mjs [N]` | **dijalankan pemilik** (`SERVICE_ROLE_KEY=… node …`): buat 1 trainer + N customer uji → `.accounts.json` (gitignored) |
| `scripts/loadtest/write_sim.mjs [N] [msgs]` | uji TULIS: booking, percobaan curang, konfirmasi trainer, chat bersamaan, penyelesaian sesi + cek uang |
| `scripts/loadtest/deprovision_accounts.mjs` | **dijalankan pemilik**: hapus akun uji + data |
| `MyCoach-Web: npm run verify` | typecheck panel+app, build admin/publik, paritas skema, konsistensi lintas peran, regresi RLS anon (RLS customer/admin butuh `RLS_*_EMAIL`) |
Perintah baku uji SQL: lihat §3.

## 7. Backlog terurut (apa yang belum selesai)

**A. Menunggu pemilik (tidak bisa oleh agen)**
1. Tambah Redirect URL `https://dashboard.mycoachid.com/**` di Supabase Auth.
2. (ditunda) `SMTP_PASSWORD` baru untuk `noreply@mycoachid.com` + reset password; uji Forgot PIN di device.
3. (ditunda) Rotasi kunci yang pernah bocor; ganti semua password yang pernah tertulis di chat.
4. Jalankan `provision_accounts.mjs` (service key) → agen boleh jalankan `write_sim.mjs` (100 user) → pemilik `deprovision_accounts.mjs`.
5. Apply `customer_point_topup.sql`, set `PAKASIR_API_KEY`, redeploy fungsi Pakasir — **hanya setelah** pemilik menyatakan pembaruan Pakasir selesai (PRD Fase 0–2).

**B. Bisa dikerjakan agen**
1. ~~Reschedule lewat RPC + validasi sesi hilang/baru~~ ✅ selesai (v2).
2. Putuskan rasio refund poin (`customer_refund_for_booking` harga/100 vs 1 poin = Rp 1.000) sebelum bayar-dengan-poin diaktifkan.
3. Booking yatim `pending_payment`: job kedaluwarsa (butuh keputusan waktu — PRD §5.7).
4. ✅ `create-pakasir-payment` di-download & diaudit (tidak aman: tanpa auth/kepemilikan, nominal dari klien). Versi aman ada di repo, BELUM di-deploy — tinjau + uji sandbox + deploy oleh pemilik saat Pakasir dibuka (PRD P0-2).
5. Exercise Library kosong (0 gerakan): JANGAN di-seed otomatis — admin punya CRUD dan tabel kemungkinan sengaja dikosongkan; tanya pemilik dulu. (`exercise_library.sql` berisi 4 contoh tanpa `on conflict`, tidak aman dijalankan ulang.)
6. Uji device dua sisi (customer konfirmasi selesai) bila ada akun uji/perangkat kedua.
7. Uji aksi tulis admin dengan data uji (setujui/tolak penarikan, blokir akun).
8. ✅ `delete-account` kini menyapu `training-session-photos` (`trainer-<uid>`, `attachments/<uid>`, `complaints/<uid>`) — **BUTUH DEPLOY ULANG oleh pemilik** (`functions deploy delete-account --use-api`); `chat-images` per-percakapan masih belum tersapu.
9. Web: `package-lock.json` modified (noise `peer`) — biarkan/reset.
10. Bersihkan sisa Midtrans (`app/payment/finish.tsx`, `create-midtrans-transaction`, `package_payments`).

**C. Fitur produk tertunda**: tag "Libur" untuk hari tak tersedia sudah ada; bayar dengan poin (`canUseLoyalty=false`); paket Group/Corporate; live-camera overlay KTP real-time; provider WhatsApp OTP resmi (kini GOWA unofficial — risiko banned).

## 8. Keputusan & alasan (jangan dibalik tanpa alasan)
- Pakasir dibekukan: pemilik akan memperbarui sisi Pakasir. Jangan sentuh alur uang sebelum kabar.
- Semua notifikasi WhatsApp/OTP tetap **GOWA** (risiko restriksi diterima sadar pemilik); ada rate limit 3/15 menit per nomor + 8/menit per device.
- Foto sesi customer **tidak** tampil di review publik (privasi > dekorasi).
- Chat: tetap satu array JSON per percakapan (jangan migrasi tabel pesan sekarang), tapi tulis lewat RPC atomik.
- Poin: customer 1 poin = Rp 1.000; trainer 1 poin = Rp 1; withdraw fee Rp 10.000; biaya top up Rp 2.000; pajak 5%; biaya booking Rp 5.000 (nilai produksi, bisa diubah admin `/settings/fees`).
- Admin & customer Home/Points/Activity/Gym Hub & seluruh area trainer Home = **dark-only** (`C`/`F` dari `components/auth/AuthTokens.ts`), jangan kembalikan ke `useTheme()`.

## 9. Peta berkas penting
- Aturan/konteks: `CLAUDE.md`, `context.md`, `context-trainer.md`, `context-customer.md`, `design.md`, `agents.md`.
- Keamanan: `supabase/migrations/{profiles_privacy_*,notifications_security_*,security_hardening_*,customer_trainer_privacy_*,bookings_protect_ownership,session_status_integrity,training_session_photos_private,chat_append_message_rpc}.sql`.
- Kunci PIN: `components/security/AppLockGate.tsx`, `lib/security/activityBus.ts`, `lib/ScaledModal.tsx`; PIN customer `lib/customer/pinGate.ts`.
- Booking/pembayaran: `app/customer/booking/index.tsx`, `components/modal/PaymentWebviewModal.tsx`, `app/payment/finish.tsx`, `hooks/customer/usePointTopup.ts`, `app/customer/point/topup/*`, `supabase/functions/{pakasir-webhook,create-pakasir-*,confirm-package-payment}`.
- Trainer sesi: `hooks/trainer/useTrainerCalendarRealtime.ts`, `app/trainer/calendar/index.tsx`, `app/trainer/training-finish/index.tsx`, `app/customer/feedback/index.tsx`.
- Chat: `components/ui/ChatScreen.tsx`. Foto privat: `components/ui/SignedImage.tsx`, `lib/getBucketUrl.ts`.
- Admin: `MyCoach-Web/src/admin/**`, `src/AppAdmin.tsx`, `src/components/ui/AdminSidebar.tsx`, `docs/DEPLOY_ADMIN.md`, `docs/QA_ADMIN.md`, `docs/VERIFIKASI.md`.
- Laporan QA: `plan/QA_RESULTS_2026-09/SUMMARY.md` (terbaru), `plan/QA_RESULTS/*` (batch trainer lama), `plan/QA_LIVE_TESTING_TRAINER.md`.

## 10. Checklist saat melanjutkan di perangkat baru
1. `git clone` kedua repo (App & Web) ke folder bersebelahan bernama **`MyCoach-Aplikasi`** dan **`MyCoach-Web`** (skrip Web mengasumsikan `../MyCoach-Aplikasi`); `npm ci` di keduanya; salin `.env` (tidak ada di git; berisi `EXPO_PUBLIC_SUPABASE_URL/ANON_KEY`, Web: `VITE_SUPABASE_*`).
2. Login `supabase` CLI & `eas` (akun `mycoach`) bila perlu; login Chrome pemilik untuk admin/cPanel/Supabase.
3. Baca §2–§3 dan `CLAUDE.md`; jalankan `npx tsc --noEmit` (App) & `npm run typecheck` (Web) sebagai baseline.
4. Tanyakan pemilik: status pembaruan Pakasir, dan apakah item backlog A sudah dikerjakan.
5. Setiap perubahan: uji → perbarui dokumen terkait → commit terpisah (Conventional Commits) → push setelah pemilik setuju.
