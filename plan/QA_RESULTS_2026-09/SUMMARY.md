# QA 2026-09 — Ringkasan Uji Lintas Role

Perangkat: Samsung SM-A225F (adb), Expo dev + Metro. Akun uji: trainer `techvexoraglobal@gmail.com`, customer `arindadeveloper@gmail.com`.

## Hasil (PASS/FAIL)

| Area | Hasil | Catatan |
|---|---|---|
| Lock PIN — remount (ganti ukuran) | **BUG → FIXED** | Remount memicu lock lagi. Fix: `unlockedUser` per-role di `AppLockGate`, cocokkan user id, reset di SIGNED_OUT. Diverifikasi. |
| Lock PIN — overlay Android | **BUG → FIXED** | `KeyboardAvoidingView behavior="height"` menyisakan tinggi lama → konten bocor di bawah overlay. Fix: `behavior` undefined di Android. |
| Login Google trainer ↔ customer | PASS | ~10–14 dtk; overlay PIN muncul setelah login trainer. |
| Customer Home / Coach Profile / Search | PASS | Data profil, sertifikat, layanan cocok dengan sisi trainer. |
| Checkout mengikuti konfigurasi trainer | PASS | Self-Defense: hanya tipe Group (sesuai Service Setting). Pembayaran asli tidak dieksekusi. |
| Vacation Mode trainer → customer | PASS | Tag "Sedang Izin" tampil & persisten setelah re-login; Vexora hilang dari Best Coach & Search customer. Tombol "Akhiri" menghapus tag. |
| Ikon Figma seluruh app | PASS | Tidak ada impor `react-native-heroicons`/`@expo/vector-icons` tersisa (kecuali komentar). Logo Google/Apple SVG custom. |
| Audit routing statis | PASS | 124 rute; semua `router.push/replace`, `href`, `backTo` literal menunjuk rute yang ada (3 temuan = prefix template `/${id}`). |
| Tampilan & Ukuran (persen) | PASS | Layar/Teks/Ikon 80–150%, pratinjau live, efek global terverifikasi di Home/Akun. |
| Alert inline di modal (iOS) | PARSIAL | Diuji via flag paksa di Android (tampil, tanpa crash); belum di perangkat iOS. |
| Upload video asli | PASS | Video uji direkam dengan `screenrecord` (3,2 MB, 7 dtk). Picker → pratinjau + ukuran/durasi → progress (16%→selesai) → alert sukses. DB: row + thumbnail + video (3.269.632 B, `video/mp4`) identik dengan file sumber; tampil di Akun & Manage Video (views/likes/tanggal-jam). Hapus → row & kedua objek storage hilang. Batas server DIUKUR: 52.428.800 B (50 MiB) diterima, +1 B ditolak 413 (bucket tanpa `file_size_limit`; batas global proyek). Batas app diturunkan 200→50 MB dengan pra-cek sebelum upload (uji: video 53 MB ditolak dengan pesan jelas; 18 MB berhasil). Kategori default = layanan trainer (Self-Defense), bukan kategori pertama sistem. **Bug pembatalan**: Batalkan saat fase thumbnail diabaikan → diperbaiki dengan flag `cancelled` di setiap fase; diuji: pesan "Upload dibatalkan", 0 row, 0 objek sisa. Belum diuji: jaringan putus di tengah upload; file 30–50 MB dengan jaringan lambat. Naikkan batas >50 MB butuh Dashboard > Storage > file size limit (paket berbayar). |
| Lock PIN vs picker sistem | **BUG → FIXED** | Memilih video dari picker Android memicu background→active → PIN muncul. Fix: `lib/security/pickerGuard.ts` membungkus fungsi picker expo; AppLockGate melewati kunci bila kembali dari picker (kecuali > 15 mnt). Diverifikasi: pilih video tidak lagi meminta PIN. |
| Batas jarak (DB) | PASS | Migration di-apply lewat `npx supabase@latest db query --linked` (login CLI; MCP masih Unauthorized). Kolom `payment_settings.max_trainer_distance_km` ada, default 8. Policy baca `authenticated` sudah ada sebelumnya, jadi tidak ditambah. |
| Batas jarak (web admin → device) | BELUM | Kode admin sudah di-push (`f15bc48`); perlu customer dengan lokasi gym aktif + akun admin untuk uji ujung-ke-ujung. |

## Load test (100 user, read-only, anon key)
`node scripts/loadtest/run.mjs 100 5` → 2.500 request, 0 error. p50 ≈ 120 ms, p95 ≈ 0,65–1,1 s, max 7 s (outlier tunggal).

## Probe RLS anon (`scripts/loadtest/anon_probe.mjs`)
31 tabel sensitif dicoba baca tanpa login. Hanya `trainer_videos` terbaca (feed publik, disengaja). Sisanya 0 baris / tabel tidak ada.

## Belum dikerjakan / risiko
- Tag/visibility video & status moderasi butuh migration baru.
- `ios.supportsTablet` sudah `true` di `app.json`; baru berlaku setelah native build (EAS), tidak lewat OTA.
- Audit RLS mendalam (`get_advisors`), uji role admin di web, uji iOS/tablet fisik.
- Toast RN "Open debugger to view warnings" masih muncul di dev; log hanya menunjukkan error transien hot-reload.

## Audit RLS via SQL (baca-saja, `pg_policies`)
- Semua tabel `public` memakai RLS. Policy tulis terbuka (`true`) hanya `contact_messages` INSERT (form kontak, disengaja).
- **TEMUAN TINGGI — `profiles_select_authenticated` (`using (true)`)**: setiap user login (mis. customer) bisa membaca SELURUH baris `profiles` termasuk `email`, `phone`, `address`/`address_detail`, `birth_date`, `height`, `weight`, `is_admin`, `account_status` milik semua user. Perbaikan butuh desain: view/RPC informasi publik (nama, avatar, bio, role, gender) + policy baris (milik sendiri, admin, lawan booking/chat) dan penyesuaian pembaca profil di app + web admin. Belum diubah (risiko merusak layar yang membaca nama/avatar).
- **TEMUAN SEDANG — `authenticated can insert notifications`** (`with_check: auth.role()='authenticated'`): user login bisa menyisipkan notifikasi untuk user MANA PUN (spoofing/phishing). Perbaikan: insert lewat RPC security definer dengan validasi relasi (booking/chat) dan cabut policy insert langsung.
- Rendah: `error_log_anon_insert` (anon bisa spam log), `trainer_video_likes_read` & `trainer_photos_select_all` terbuka (publik by design).

### Status perbaikan temuan `profiles`
- Tahap 1 (view + RPC) di-apply; app dimigrasi (30 titik baca). Simulasi transaksi ter-rollback dengan policy dicabut: customer melihat 1 baris `profiles` (sendiri), 26 baris `profiles_public`, kontak customer lain 0 baris; trainer melihat kontak customer yang pernah booking (1) dan 0 untuk yang tidak.
- Tahap 2 (cabut policy `true`) DI-APPLY oleh user (`supabase db query --linked -f ...step2_lockdown.sql`). Policy SELECT `profiles` kini hanya `profiles_select_own` + `admin_read_profiles`; trigger pembayaran jadi definer. Verifikasi device: trainer (Chat, Members, Member Detail, Bookings Completed) dan customer (Best Coach, Search, Chat, Bookings) menampilkan nama/avatar normal. Probe anon: `profiles`, `customer`, `trainer` 0 baris. TEMUAN TINGGI `profiles` = TERTUTUP.

## Advisor keamanan Supabase (`supabase db advisors --linked --type security`)
- ERROR ×4 `security_definer_view`: `profiles_public` (disengaja), `trainer_verification_status` & `trainer_schedule_blocks_public` (disengaja, kini dicabut dari anon), `v_customer_package_usage_history` (dibuat security_invoker).
- WARN `anon_security_definer_function_executable` ×25 & `authenticated_...` ×32: dicabut/dipersempit di `security_hardening_rpc_views.sql` (fungsi internal hanya service_role; RPC client hanya authenticated; `is_admin`/`is_active_user` sengaja tetap karena dipakai policy RLS).
- **Temuan nyata**: `ensure_referral_code(p_user_id)` tanpa cek pemilik — anon bisa membaca/membuat kode referral user lain (fraud poin). Diperbaiki (guard pemilik/admin).
- WARN `auth_leaked_password_protection`: tidak relevan (login OAuth-only).
- WARN `function_search_path_mutable` `touch_site_section`: dikunci.
- Simulasi (transaksi ter-rollback): anon ditolak untuk fungsi/view yang dicabut; customer tetap bisa memakai RPC & view miliknya; `notify_trainer_new_booking_for` ditolak untuk customer.
- **Semua migration keamanan SUDAH di-apply** (notifications step1+2, security_hardening_rpc_views, profiles step1+2).
- Verifikasi pasca-apply: advisor security kini ERROR×3 (view definer yang disengaja) + WARN anon-exec ×2 (`is_admin`, `is_active_user`, disengaja) + WARN authenticated-exec ×25 (RPC client yang memeriksa `auth.uid()`) + leaked-password (N/A). Probe anon: semua view/RPC/insert `notifications` ditolak (401/404). Device customer (Points, Home, Search, Chat) dan trainer (Chat, Members, Bookings) normal tanpa error JS.

## Sisi customer — video coach (device customer, 2026-09-19)
- PASS: video baru muncul di Home ("Popular Coach Videos") & layar Videos (avatar+nama coach, kategori berwarna, views, tanggal+jam); layar player memutar video sampai selesai; like (hati merah, tersimpan 1 baris `trainer_video_likes`, `likes`=1); komentar tersimpan dengan nama penulis (via `profiles_public`).
- **TEMUAN (produksi)**: `increment_video_view` di DB adalah versi LAMA (naik tanpa batas, tabel `trainer_video_views` tidak ada) — `customer_video_feed.sql` bagian 1 belum pernah ter-apply. Siapa pun yang login bisa menggelembungkan views dengan memanggil RPC berulang. Migration `customer_video_views_dedupe.sql` disiapkan (simulasi transaksi: 3 panggilan/hari → +1). MENUNGGU di-apply user.
- Diperbaiki di kode: placeholder "Write a commentar" → "Write a comment", "1 Comments" → "1 Comment", angka views di player ikut naik setelah dihitung.

## Uji penetrasi DB (simulasi role dalam transaksi ter-rollback) — sesi lanjutan
- **Baca** (anon/customer/trainer, semua tabel & view `public`): ditemukan (a) `customer` terbaca penuh oleh setiap customer (alamat `locations`, `points`, `referral_code`), (b) `trainer` terbaca penuh oleh customer (`total_income`, `total_points`, `certificates_draft`), (c) `trainer_video_likes` terbaca anon, (d) `error_log` baris tanpa user terbaca anon (rendah). (a)(b)(c): migration `customer_trainer_privacy_step1.sql` (view `trainer_public`, RPC `resolve_customer_code` — SUDAH live) + `..._step2_lockdown.sql` (cabut policy, tulis ulang policy availability & likes — MENUNGGU di-apply). App sudah dipindah (commit `e772b34`). Bonus: pencarian anggota booking oleh TRAINER (booking-detail/cancelled/training-finish) sebelumnya selalu gagal karena RLS; kini lewat RPC.
- **Tulis** (UPDATE/DELETE pada baris milik pihak ketiga): tidak ada penulisan lintas-tenant. Temuan bisnis: peserta booking bisa mengganti `trainer_id`/`customer_id` booking miliknya → trigger `bookings_protect_ownership` (SUDAH live, diuji: diblokir; update notes tetap jalan). Residual: status sesi (JSON `sessions`) masih bisa diubah kedua pihak lewat update langsung (tidak ada state machine di server).
- **Storage**: `verification`, `certificate`, `chat-images` privat (list anon = 0, URL publik 400, upload anon ditolak 403). Residual: `training-session-photos` bucket PUBLIK (foto sesi latihan customer terbuka bagi siapa pun yang tahu URL) — rekomendasi jadikan privat + signed URL (perubahan app).
- **Beban**: 200 user paralel × 5 putaran, 9 endpoint (REST/RPC/Storage), 9.000 request: 0 error 5xx, p50 ≈ 130 ms, p95 ≤ 0,7 s, p99 ≤ 1,8 s; penolakan anon (RPC 404, view 401) tetap cepat.

## Smoke test halaman, komunikasi lintas-role, Edge Functions (sesi lanjutan)
- **Halaman**: 112 rute statis dibuka via deep link + deteksi error JS/layar kosong. Customer 45 rute & trainer ~46 rute render tanpa error JS. Temuan & perbaikan: `customer/booking/invite-members` crash tanpa parameter `mode` (fix), `trainer/customer-preview` loader tanpa akhir tanpa parameter (fix), **tidak ada error boundary** — error render meninggalkan layar kosong permanen (fix: `ErrorBoundary` global di `app/_layout.tsx`, diuji: tombol Coba Lagi/Kembali). Residual: file `*Modal.tsx` di dalam `app/trainer/**` menjadi rute (mis. `ShareNotesModal` crash bila dibuka langsung); sebaiknya dipindah ke `components/`.
- **Komunikasi customer ↔ trainer (device)**: customer kirim chat → trainer menerima (urutan teratas + badge unread 1); riwayat, read receipt, peta lokasi, gambar tampil; video trainer → customer melihat/like/komentar → trainer melihat "2 Views · 1 Like".
- **Edge Functions (probe tanpa login)**: 4 fungsi TIDAK ter-deploy di produksi (404): `create-pakasir-topup-payment` (Top Up poin), `send-pin-reset-otp` & `verify-pin-reset-otp` (Forgot PIN — terlihat sebagai error "Edge Function returned a non-2xx" di layar), `verify-whatsapp-otp`. **Butuh deploy manual** (+ secret PAKASIR_API_KEY, GOWA_*).
- **KRITIS diperbaiki di kode (butuh deploy)**: `push-chat-notification` memakai service role dan mempercayai body — siapa pun dengan anon key bisa mengirim push berisi teks bebas ke user mana pun. Kini wajib JWT pengirim, peserta percakapan dari DB, teks dibatasi 200 karakter. `create-midtrans-transaction` (tak dipakai app, tanpa auth, jumlah dari client) dinonaktifkan (410). `confirm-package-payment` diaudit: aman (memverifikasi status `payments`).

## Uji tampilan tablet / iPhone / ponsel kecil + admin web (sesi akhir)
- **Device fisik dengan emulasi `wm size/density`**: tablet 800×1280 dp & 1067×1707 dp (trainer + customer), iPhone 390×844, iPhone SE 375×667, ponsel 320×568 dp + font sistem 1,3×. Konten terpusat di kolom ≤560 dp di tablet (tidak "ngezoom"), tab bar ikut dibatasi. Temuan & perbaikan: layar Tampilan & Ukuran/Bahasa tertimpa header di ponsel kecil + font besar (padding atas kini `useHeaderContentTop`); label "Bodybuilding" terpotong di tengah kata pada 375 dp (font disusutkan per panjang kata); teks upload tidak rata tengah.
- **iPad**: `supportsTablet: true` + `orientation: portrait` tanpa `requireFullScreen` ditolak App Store Connect → `ios.requireFullScreen: true` ditambahkan. Belum diuji di iPhone/iPad sungguhan (butuh build EAS/TestFlight).
- **Admin web (Playwright/Chrome headless)**: 23 rute admin tanpa login semua redirect ke `/login`, 0 respons data Supabase saat logged-out, login kredensial salah menampilkan "Invalid login credentials" tanpa menyimpan sesi, payload XSS/SQLi di field login tidak dieksekusi, 0 page error; login tanpa overflow di 375/820/1440 px. Situs publik (`/`, `/members`, `/trainers`, `/blog`, 3 artikel): 200, 0 error konsol, 0 overflow horizontal, 0 gambar rusak. BELUM: uji halaman admin dalam sesi login (butuh kredensial admin).

## Status apply (user) — sesi akhir
- SUDAH di-apply & diverifikasi: `customer_video_views_dedupe.sql` (tabel `trainer_video_views` ada), `customer_trainer_privacy_step2_lockdown.sql` (policy SELECT `customer` = own+admin, `trainer` = owner+admin, likes = own/pemilik video; probe anon `customer`/`trainer` 0 baris; device customer: Home, Search coach, Best Coach normal).
- MENUNGGU user: `secrets list` (cek RESEND_API_KEY, ADMIN_NOTIFY_FROM, PIN_RESET_FROM, PAKASIR_*, GOWA_*) dan deploy 7 Edge Function (push-chat-notification, create-midtrans-transaction, send-whatsapp-otp, create-pakasir-topup-payment, send-pin-reset-otp, verify-pin-reset-otp, verify-whatsapp-otp). Sampai deploy: celah push-chat terbuka; Top Up, Forgot PIN, verifikasi WhatsApp gagal di produksi.
- `push-chat-notification` DEPLOYED (user): probe anon key & tanpa auth → 401 Unauthorized (celah push palsu tertutup); chat sah customer→trainer dari device tetap terkirim tanpa error. Pengiriman push ke perangkat penerima belum teramati (hanya 1 device fisik).
- `secrets list`: ada GOWA_*, MIDTRANS_*, SMTP_*, APP_BASE_URL, SUPABASE_*; BELUM ada RESEND_API_KEY (Forgot PIN → 503) dan PAKASIR_API_KEY (Top Up gagal-aman, poin tidak dikredit). PAKASIR_PROJECT_SLUG/PIN_RESET_FROM/ADMIN_NOTIFY_FROM punya nilai bawaan.

## Edge Function lanjutan (sesi akhir)
- 7 fungsi ter-deploy (user). Probe anon: tidak ada 404; push-chat 401; midtrans lama 410; topup 401 (wajib JWT; user meminta Pakasir dihentikan sementara — jangan disentuh lagi sampai pembaruan Pakasir user selesai).
- **Forgot PIN**: selain `RESEND_API_KEY` belum ada, tabel `email_otps` TIDAK ada di produksi (migration `email_otp.sql` tak pernah ter-apply) — sudah di-apply (RLS aktif, tanpa policy). Klien kini menampilkan pesan error asli server (`lib/functionError.ts`) bukan "non-2xx". OTP email & WhatsApp memakai `crypto.getRandomValues` (sebelumnya `Math.random`).
- **`delete-account`** (ada di produksi, tidak pernah ada di repo → kini tercatat): nama bucket salah (`verification-assets`, `training-photos` tak ada) sehingga KTP/selfie & foto sesi TIDAK PERNAH terhapus saat akun dihapus (kepatuhan UU PDP). Diperbaiki + penyapuan folder pemilik di avatars/verification/certificate/trainer-videos/trainer-photos. BUTUH DEPLOY ULANG. Residual: `chat-images` & `training-session-photos` per-user tidak tersapu penuh (path berbasis percakapan/booking).
- `create-pakasir-payment` ada di produksi tapi tak ada di repo — TIDAK diaudit/dicatat (Pakasir sedang dibekukan).
- Uji Forgot PIN di device setelah deploy: sebelum kunci → "Layanan email belum dikonfigurasi." (pesan asli tampil, bukan non-2xx); setelah RESEND_API_KEY terpasang (nilai SALAH = anon key Supabase, bukan `re_...`) → "Gagal mengirim email kode." dan baris `email_otps` tercatat (hash 64 char, TTL valid). Alur autentikasi→tabel→rate limit→panggilan Resend terbukti jalan; tinggal kunci Resend yang benar.
- `delete-account` ter-deploy; anon → 401, GET → 405. Penghapusan file sungguhan BELUM diuji (butuh akun uji sekali pakai).

## Update 2026-09-20 (sesi lanjutan)

- **Lock PIN trainer**: idle 15 menit (`IDLE_MINUTES`), sentuhan di dalam `Modal` kini mereset idle lewat `lib/security/activityBus.ts` + `lib/ScaledModal.tsx`. Dev build terverifikasi benar; build/OTA di device user perlu diperbarui agar keluhan "terkunci saat aktif" hilang.
- **Kalender trainer**: badge jumlah sesi per tanggal (hijau = semua terkonfirmasi, oranye = ada `pending_confirmation`), pill "N perlu konfirmasi" di header bulan, ringkasan hari terpilih. Terverifikasi di device (tgl 13: badge "1", "1 sesi · semua terkonfirmasi").
- **Forgot PIN / SMTP**: secret host/port/user/from sudah diset; masih 535 karena `SMTP_PASSWORD` untuk noreply@mycoachid.com belum diganti user. Kode + `error_log` diagnosis siap.
- **MyCoach-Web** (admin 5199 + publik 5198): typecheck, build admin, build publik, paritas skema, konsistensi lintas peran (5 lulus), regresi RLS anon (9 lulus, 0 gagal) semua hijau. Situs publik: 7 rute × HP/desktop tanpa overflow/error konsol. Skrip `verify-all`/`consistency-check` diperbaiki (path app `MyCoach` → `MyCoach-Aplikasi`).
- **Belum**: uji admin dalam sesi login (perlu user login sendiri — kredensial tidak boleh diketik agen); RLS customer/admin di `rls-check` butuh `RLS_*_EMAIL`.

## Update 2026-09-20 (OTA + admin login)
- **OTA production** terbit (runtime 1.0.1): android `247dbe21-…`, ios `7b83901b-…` (commit 8a81d98). Export `--platform=all` gagal karena bundle web butuh `@lottiefiles/dotlottie-react` → publish per platform.
- **Admin dalam sesi login (dilogin user)**: 28 rute sidebar render tanpa error JS/overflow; Pengaturan memuat batas jarak 8 km; verifikasi 0 pending. Aksi tulis (simpan/setujui/hapus) tidak diuji di produksi.
- **Probe skema (anon REST)**: `trainer_availability.prices_by_type`, `trainer_video_comments`, `email_otps`, `payment_settings.max_trainer_distance_km` ADA. `customer_health_history` TIDAK ADA → `supabase/migrations/customer_health_history.sql` belum ter-apply (riwayat Health Assessment customer error). MENUNGGU user.
- `exercises` kosong (seed contoh belum jalan).

## Uji produksi admin — https://dashboard.mycoachid.com (2026-09-20, sesi login admin oleh user)
- **Deploy**: cPanel File Manager, docroot `/home/mycoachi/dashboard.mycoachid.com`; bundle `index-B6IPJ6wC.js` = build lokal; header keamanan aktif; SPA deep link OK; prosedur di `MyCoach-Web/docs/DEPLOY_ADMIN.md`.
- **Tanpa login**: 5 rute terproteksi (termasuk rute tak dikenal) redirect ke `/login`, 0 error konsol.
- **Dengan login**: 28 halaman sidebar render (0 error JS/unhandled rejection, 0 overflow horizontal). Transaksi Masuk (12 transaksi) & Keluar (4 permintaan penarikan), modal Gerakan Baru, Pengaturan (batas jarak 8 km) OK. Drawer detail user: 7 trainer × 7 tab + 15 customer × 5 tab = 0 error.
- **TEMUAN**: `https://dashboard.mycoachid.com/**` belum ada di Redirect URLs Supabase Auth (hanya skema app + `localhost:8081/**`). "Forgot Password" admin memakai `${origin}/reset-password` → tautan email tidak akan kembali ke admin. Perlu ditambahkan user di Authentication → URL Configuration.
- Tidak diuji (menulis data produksi): simpan pengaturan, setujui/tolak penarikan, hapus/blokir akun, kirim notifikasi.

## Migration diterapkan + OTA final (2026-09-20)
- Ter-apply ke produksi: `customer_health_history`, `session_status_integrity`, `training_session_photos_private`, `chat_append_message_rpc`. Verifikasi: tabel history ada; RPC `append_chat_message` & `complete_booking_session` → 401 untuk anon; URL publik foto sesi → 400; trigger `bookings_guard_session_status` terpasang; bucket `training-session-photos` privat.
- Uji trigger (`scripts/sql/test_session_status_integrity.sql`, transaksi di-rollback): 8/8 PASS; 0 sisa data uji (poin/booking 2099 = 0).
- OTA production: android `a844b87d-11c3-4582-888a-37c699b6c368`, ios `d5a7d343-cb84-4772-8a4d-f622d3d072bb` (runtime 1.0.1).
- Residual: perubahan tanggal/jam sesi dengan status tetap belum dipaksa lewat RPC; uji tulis 100 user (`write_sim.mjs`) menunggu akun uji; SMTP_PASSWORD & rotasi kunci ditunda atas permintaan user.

## Uji device setelah migration (2026-09-20, trainer di device Samsung, dev build = kode repo terbaru)
- Startup: versi 1.0.1, tanpa error JS di logcat; kunci PIN muncul saat cold start (benar).
- **Chat via RPC atomik `append_chat_message`**: pesan uji dikirim dari trainer → centang ganda, tanpa error; di admin `/chat` pesan tersimpan tepat 1× (preview daftar + thread), tidak ada duplikat.
- Belum di device: konfirmasi sesi selesai oleh customer (butuh device/akun customer; jalur DB sudah PASS 8/8) dan chat dua arah bersamaan (butuh `write_sim.mjs` + akun uji).

## Integritas sesi v2 (2026-09-20)
- `session_status_integrity_v2.sql` ter-apply: menutup pemindahan sesi tanpa konfirmasi trainer (customer memberi status `upcoming` sendiri), penghapusan sesi senyap, pembatalan customer <1 jam via update langsung, dan pembatalan trainer langsung tanpa persetujuan; `customer_refund_for_booking` wajib sesi `cancelled`.
- Uji SQL (rollback): v2 13/13 PASS; regresi v1 8/8, uang+chat 9/9; 0 sisa data. Klien lama yang memakai update langsung untuk kasus itu akan menerima error server (disengaja) — klien baru memakai RPC (lihat context.md).
- Belum diuji di device: alur pembatalan/reschedule di layar History customer & trainer setelah perubahan klien.
- Temuan yang belum diputuskan: refund poin memakai harga/100 (10x lebih besar dari nilai 1 poin = Rp 1.000).
