# MyCoach Project Context — Customer (Figma_Customer Rebuild, Loading/Popup, Health Assessment)

> Bagian dari [context.md](context.md) yang dipecah karena ukuran file utama melebihi batas karakter. Index utama & arsitektur inti ada di context.md, detail histori sisi customer ada di sini.

- Token Expo disimpan di tabel `push_tokens(user_id, token, platform)` dengan unique `(user_id, token)`; lookup pengiriman by `user_id` saja (tanpa kolom role).
- `lib/auth/registerPushToken.ts`: saat registrasi (dipanggil tiap login), token device **dilepas dari user lain** (`DELETE WHERE token = ? AND user_id <> current`) sebelum upsert ke user aktif. Ini mencegah notifikasi akun lama (mis. trainer) masuk ke device setelah ganti ke akun customer di device yang sama.
- `lib/profile.ts` `handleLogout()`: memanggil `unregisterPushToken()` sebelum `signOut` pada logout normal (saat sesi masih aktif), kecuali `afterDelete`.

## Figma_Customer Rebuild — Fase 1: fondasi + folder "Sigin & SIgnup"

> Rombak panel customer mengikuti `Figma_Customer/` (5 folder, 103 PNG). Gambar Figma jadi acuan utama. Dikerjakan 5 fase: Sign In/Sign Up (fase 1), Home (2), Bookings (3), Profile (4), Chat + restyle Gym Hub (5). Keputusan user: **Gym Hub tetap dipertahankan** (host PAR-Q) dan direstyle, selain itu semua ikut Figma.

- **Pipeline SVG (baru)**: `metro.config.js` memasang `react-native-svg-transformer` (`svg` dipindah dari `assetExts` ke `sourceExts`, harus sebelum `withNativeWind`, `resolveRequest` react-native-maps dipertahankan) + `types/svg.d.ts` + alias `@icons/*` ke `assets/icons/*`. Sebelumnya app tidak bisa mengonsumsi `.svg` sama sekali. Cukup restart Metro `--clear`, **tidak perlu native rebuild**.
- **`assets/icons/` (baru, 113 file)**: salinan `assets_Figma/Icon_Asset_My_Coach_ID/Coach/`. Dua kelas ikon, terpisah bersih tanpa irisan: **90 glyph UI** yang warnanya di-hardcode `#0A0A0A` diganti `currentColor` supaya bisa di-tint; **23 badge kategori** dibiarkan utuh karena sudah membawa lingkaran + warna grupnya sendiri (mis. `fitness.svg` = rect fill `#312E24` + path fill `#EFD36A`), jadi **tidak perlu tabel warna per-kategori**.
- **`lib/icons/categoryIcon.tsx` (baru)**: peta 22 nama `service_categories` ke komponen SVG, fallback `more-sports.svg`. Hanya `Aerobics` yang perlu override manual (ke `zumba.svg`), sisanya cocok dengan slug nama. `lib/icons/index.ts` mengekspor ~30 glyph khas Figma yang tidak ada padanannya di heroicons; ikon UI lain tetap pakai `react-native-heroicons`.
- **Foto Figma asli** (`assets_Figma/Image_Asset_My_Coach_ID/Coach/`, 3000x5312) menggantikan stand-in Unsplash di `assets/auth/*.jpg` + `assets/customer/home-hero.jpg`, diturunkan ke lebar 1080 JPEG q80: **44 MB jadi 892 KB**. Path `require()` existing tidak berubah.
- **`components/ui/AppTabBar.tsx` (baru)**: tab bar generik, daftar tab jadi prop. `components/trainer/TrainerTabBar.tsx` jadi wrapper konfigurasi (5 tab, ikon solid) dan `components/customer/CustomerTabBar.tsx` baru (4 tab Home/Chat/Bookings/Profile, **ikon outline** sesuai Figma customer). `TAB_BAR_SPACER_HEIGHT` di-re-export supaya pemakaian trainer existing tidak berubah.
  - **Perpindahan tab pakai `router.dismissTo()`**, bukan `push`/`navigate`. Keduanya tetap menambah entry sehingga stack menumpuk tiap tap tab (terbukti di device: dari Profile tap Home lalu back malah kembali ke Profile). `dismissTo` pop ke tab bila sudah ada di stack, kalau belum mengganti layar saat ini — kedalaman stack tidak pernah bertambah. Berlaku untuk trainer juga.
  - `app/customer/_layout.tsx` sekarang meniru layout trainer: `SafeAreaProvider` + `LinearGradient` bg + `<Stack>` + `<CustomerTabBar/>` dirender **sekali** sebagai sibling.
- **`components/ui/Navbar.tsx` DIHAPUS** beserta 3 call site-nya (`customer/index.tsx`, `customer/trainer/index.tsx`, `customer/trainer/detail.tsx`). Itu pill 4 ikon yang ditempel manual, jadi dari Activity/Profile tidak ada jalan ke tab lain selain back. `CopilotStep` order 6-9 ikut hilang; order 1-5 di Home tetap utuh sehingga tour tidak terputus.
- **i18n dipecah**: `lib/i18n/dict/shared.ts` (section `common` + `tabBar`, dipakai dua role), `dict/trainer.ts` (pindahan verbatim), `dict/customer.ts` (baru, section ber-prefix `c` seperti `cAuth`, `cPin`, supaya tidak bentrok dengan section trainer bernama sama). `lib/i18n/dict.ts` tinggal penggabung; semua importer existing tidak berubah.
  - **`useTranslation.t()` dapat interpolasi**. Kamus sudah lama mengirim `and {n} more` / `For {n} People` tapi `{n}` tampil mentah karena `t()` tidak pernah mensubstitusi. Placeholder yang tidak diisi sengaja dibiarkan apa adanya supaya kelihatan saat testing.
- **`lib/responsive.ts` (baru)**: helper `cw(percent)` (clamp lebar referensi ke 480) dipromosikan dari `app/trainer/index.tsx` supaya satu aturan dipakai semua layar customer.
- **Flow auth mengikuti Figma**: Splash, Onboarding, lalu **Sign In** (layar `welcome.tsx` tidak lagi dirujuk dari mana pun; Figma customer tidak punya layar Welcome). `redirectOnDeny` di `lib/guards.tsx`, `app/customer/_layout.tsx`, `callback.tsx`, `lib/profile.ts` diarahkan dari `/login` (layar lama 1345 baris yang sudah mati) ke `/sign-in`.
- **Wizard `app/(auth)/signup/index.tsx`: 3 step jadi 2 step.** Field email dihapus (datang dari provider OAuth), step password dihapus, jalur "manual" tidak lagi dipakai — pendaftaran customer OAuth-only sama seperti trainer. Setelah step 2 lanjut ke **Create PIN** lalu `app/(auth)/member-ready` ("YOUR MEMBER PROFILE IS READY!"). Blok "atau lanjutkan dengan Google" hanya muncul kalau layar dibuka **tanpa sesi**.
- **`app/(auth)/signup/role.tsx`**: memilih kartu hanya menandai pilihan; perpindahan lewat tombol **Next** di bawah (sebelumnya tap kartu langsung navigasi, tidak sesuai Figma).
- **PIN customer 4 digit (baru)**: `app/customer/pin/index.tsx` — satu layar untuk semua state PIN Figma (`?mode=create|change|forgot|verify` + layar sukses) sebagai state machine, bukan 5 file mirip. `components/trainer/PinBoxInput.tsx` dipindah ke `components/ui/PinBoxInput.tsx` (dipakai trainer 6 digit, customer 4 digit, dan OTP). Migration `supabase/migrations/customer_pin.sql`: tabel `customer_security` + RPC `customer_has_pin`/`customer_set_pin`/`customer_verify_pin`/`customer_reset_pin`, pola sama `trainer_*_pin` **ditambah lockout 5x/15 menit** karena PIN ini menjaga pembayaran. Tabel RLS-on **tanpa policy** — hanya bisa disentuh lewat `security definer`, `pin_hash` tidak pernah terbaca client. Dipakai untuk otorisasi pembayaran & Top Up (keputusan user).
- **Catatan koreksi**: `components/auth/OtpInput.tsx` **sudah** memakai keyboard native (TextInput tersembunyi) sejak sebelumnya — dugaan awal bahwa ia masih punya keypad custom tidak benar, tidak ada perubahan di situ.

### Bug ditemukan & diperbaiki saat uji perangkat Fase 1 (SM-A225F, akun Google baru)
1. **`ImageLayer` memakai `StyleSheet.absoluteFill` pada `<Image>`** (`components/auth/AutoRotatingBackground.tsx`). Di RN Fabric itu tidak mengikat ukuran ke layar sehingga foto ter-render sekitar 3x viewport — Onboarding & Sign In tampak ter-zoom dan subjeknya terpotong. Ukuran sekarang eksplisit dari `useWindowDimensions()`. Satu perbaikan menyembuhkan kedua layar.
   - Sekaligus: dokumentasi lama soal teknik "blur backdrop + contain" **sudah usang** — `ImageLayer` sejak lama `cover` edge-to-edge, tidak ada hack yang perlu dibuang.
2. **`gen_salt(text) does not exist`** saat membuat PIN. `search_path` dipatok ke `public` saja padahal `pgcrypto` ada di schema `extensions` (fungsi trainer selamat karena tidak memasang `search_path` sama sekali). Diperbaiki jadi `public, extensions` pada 3 fungsi yang memakai `crypt`/`gen_salt`.
3. **`fitness_interests` tersimpan kosong.** `ensureRoleRecord` dipanggil fire-and-forget (`void`), jadi `update` ke tabel `customer` sering jalan sebelum barisnya ada sehingga 0 baris kena dan error ditelan `catch`. Sekarang di-`await` dan error-nya dicatat.
4. **Keyboard mati di langkah "confirm" PIN.** Pemanggil me-remount `PinBoxInput` lewat `key={step}` untuk mengosongkan field, tapi prop `autoFocus` saja tidak memunculkan lagi keyboard. Fokus di-set eksplisit setelah mount.
5. **Stack tab menumpuk** — lihat poin `dismissTo` di atas.

### Terverifikasi live di device
Onboarding (3 slide, foto asli, CTA outline), Sign In (framing foto benar), Select Sign Up (kartu terpilih gold + Next), Complete Registration 2 step (email/password hilang, copy persis Figma, nama ter-prefill dari Google), Create PIN + Confirm + layar sukses, Member Profile Ready, dan Home dengan tab bar persisten (4 tab berpindah benar, cold relaunch tetap masuk Home). Data DB dicek: `role=customer`, `birth_date=2006-07-15` (persis tanggal yang dipilih — helper `toLocalDateString` masih benar, tidak geser), `height`/`weight`, `has_pin=true`, `fitness_interests` terisi 2 item.

### Sisa cacat kecil yang dicatat (belum diperbaiki)
- Latar layar PIN ter-render abu-abu pucat, bukan `#0A0A0A` — dugaan overlay `AppAlert` yang tidak lepas setelah dialog ditutup, belum diinvestigasi.
- `DateField` menampilkan bulan Bahasa Indonesia ("15 Juli 2006") di UI berbahasa Inggris — belum ikut `language` dari i18n.
- Ikon 7 grup minat di wizard step 2 masih heroicons; Figma memakai badge kategori asli yang kini sudah tersedia di `assets/icons/`.
- Isi Home & Profile masih desain lama (garapan Fase 2 & 4).

## Figma_Customer Rebuild — Fase 2: folder "Home" (discovery + transaksi)

- **`app/customer/index.tsx` ditulis ulang** mengikuti `Home.png` (1778 baris turun jadi ~500): hero foto + greeting + bell, kartu Points & Package Sessions, search bar, 10 lingkaran kategori, Upcoming Sessions, promo carousel, Best Coach, Popular Coach Videos. Desain lama (hero biru, "Menu Cepat", "Jenis Latihan", `TRAINING_LIBRARY` hardcoded, copilot tour 5 langkah) **dihapus**.
  - Urutan kategori di Home **dikunci ke daftar Figma** (`HOME_CATEGORY_ORDER`: Fitness, Bodybuilding, Yoga, Athletics, Combat, Cycling, Running, Recovery Training, Sports Psychology), bukan urutan DB. Nama yang belum di-seed dilewati, kekurangannya diisi kategori lain supaya baris tetap penuh.
- **`components/customer/CategoriesSheet.tsx` (baru)**: bottom sheet "For You" + "Other Categories" per grup, sesuai `Categories.png`.
- **`app/customer/notifications/` (baru)**: daftar notifikasi customer di atas `useNotifications` existing + pull-to-refresh. Tap baris **sementara** diarahkan ke `/customer/activity` karena `/customer/booking-detail/[bookingId]` baru dibangun di Fase 3 — jangan lupa di-repoint.
- **`app/customer/videos/` (baru)**: grid sesuai `Videos.png` tapi terkunci "Coming Soon" + tombol **Try Preview** yang membuka `components/trainer/LocalVideoDemoModal` existing (pilih video dari galeri, tersimpan lokal, bisa diputar ulang). Backend komentar/upload sengaja di luar scope — keputusan user: video "coming soon tapi ada spoiler yang bisa dicoba".
- **`hooks/useCoachProfile.ts` (baru)**: seluruh data profil coach di-keyed by `trainerId` (basics, sertifikat, review, video, foto, services). Diangkat dari `app/trainer/profile-preview/index.tsx` yang memuat data sama untuk dirinya sendiri. **UTANG: layar trainer itu belum dimigrasikan ke hook ini**, jadi query-nya masih dobel — sengaja tidak disentuh supaya layar yang sudah terverifikasi tidak berubah di pass yang sama.
  - Sumber review = `training_feedbacks`, **bukan** `trainer_reviews` yang tidak pernah diisi alur mana pun.
- **`app/customer/trainer/detail.tsx` ditulis ulang** jadi Coach Profile sesuai `Coach Profile.png`: avatar kotak, nama + badge verified, pengalaman + rating, bio, chip lokasi & sosial, Certification, Review, N Services, Videos, Photos, Social Media, CTA sticky "Ask Availability". Layar lama (stat card, "About Trainer", chip Expertise) tidak match Figma sama sekali.
  - **Pintu masuk booking pindah ke kartu Services**: tiap kartu bisa ditap dan membawa kategori terpilih ke checkout. Layar lama punya satu tombol "Book Now" yang menebak service termurah; Figma tidak punya tombol itu.
  - `hasCategoryIcon()` baru di `lib/icons/categoryIcon.tsx` — chip sertifikat memakai ikon dokumen kalau nama sertifikat bukan nama kategori, supaya tidak jatuh ke badge "Others" abu-abu.
- **`app/customer/trainer/index.tsx` (Search Result)** direstyle sesuai `Search Result/Coach.png`: search bar + ikon filter, chip kategori aktif, pill **Coach | Videos**, kartu coach (foto kotak, nama + verified, rating, "Start from Rp", jarak berikon pin, penanda "Package Session", chip kategori berikon). Filter booking mode + paket sesi **tidak dihapus**, hanya disembunyikan di balik ikon filter — seluruh logika package-session dan `CategoryPickerModal` tetap utuh.
- **`app/customer/booking/index.tsx` (Checkout)** direstyle sesuai `Checkout.png` + `Payment Details.png` + `Choose Payment Method.png`:
  - Judul pindah ke header bar; ringkasan harga, pemilih metode bayar, dan tombol dipindah ke **bar sticky bawah** (Total → sheet Payment Details, baris metode → sheet Choose Payment Method, tombol "Book Now"). `PaymentSummaryCard` & `PaymentMethodSelector` dipakai ulang apa adanya di dalam sheet.
  - Blok "Informasi Detail" diganti susunan Figma: toggle **Reguler | Package Sessions**, daftar **Session Type** (Single/Couple/Group/Corporate + "For N people"), baris **Add Session Members**, dan kartu **Session** dengan "+ Add Session" plus pensil/hapus per sesi.
  - **Session Type kini bisa dipilih dari checkout** (sebelumnya hanya ikut parameter layar sebelumnya). Beralih ke Single membuang anggota supaya `participantCount` dan harga tidak menghitung orang yang sudah dibuang. Group/Corporate dinonaktifkan saat membayar dengan paket, mengikuti `canUsePackage` yang sudah ada.
  - Menghapus sesi kini bisa per baris; sebelumnya hanya ada "Hapus Semua".
  - Deviasi: pencarian anggota tetap memakai layar `invite-members` existing, tidak dibangun ulang inline seperti Figma.
- **`app/customer/booking/calendarsessions.tsx` (Set Schedule)** direstyle sesuai `Set Schedule.png`: header back + judul, baris jumlah sesi, label "Set Available Slot" + chip jam + legend, daftar sesi dengan pensil/hapus, tombol "Add Session" outline + "Save Session" solid.
  - Chip jam kini punya dua keadaan: slot dalam jam kerja coach yang **gagal lead-time 1 jam ditampilkan redup dan tidak bisa ditekan**, bukan hilang. Sebelumnya slot begitu tidak dirender sama sekali sehingga user tidak tahu jamnya ada tapi terlalu mepet.
  - Deviasi: Figma punya tiga keadaan slot (Not Available / **Tentative** / Available). "Tentative" tidak punya padanan di data mana pun, jadi legend memakai Not Available/Available/Selected daripada mengarang keadaan ketiga.
- **`app/customer/booking/result.tsx`**: saat pembayaran sukses, layar menampilkan versi Figma `Booking Succesful.png` (ikon clipboard-check gold, judul, subtitle, tombol "Back to Home" + "Chat Coach"). Status pending/expired **tetap** memakai tampilan rinci lama karena di situ user butuh detail VA.

### Temuan penting selama Fase 2
- **`canUseLoyalty` di checkout masih hardcode `false`** — opsi pembayaran Points bukan sekadar "nonaktif saat saldo kurang", tapi memang mati total. Mengaktifkannya masuk Fase 4 bersama PIN + keputusan nilai 1 poin.
- **Regresi yang dibuat & diperbaiki sendiri**: rombakan Coach Profile sempat menghilangkan satu-satunya pintu masuk booking (tombol "Book Now" lama diganti "Ask Availability" tanpa pengganti). Ketahuan saat mencoba menembus alur checkout di perangkat. Sekarang kartu Services yang jadi pintu masuknya.
- **`components/ui/BackChatHeader.tsx` dapat backdrop opaque**: header itu absolute tanpa background, jadi konten yang di-scroll lewat **di belakangnya** dan terlihat menembus tombol serta judul (sangat kelihatan di Checkout). Backdrop memakai `colors.bg` + `pointerEvents="none"`. Berlaku untuk 25+ layar di kedua role.

### Terverifikasi live di device (Fase 2)
Home (badge kategori render berbeda per kategori — bukti pipeline SVG bekerja, urutan sesuai Figma), Categories sheet, Coach Profile (termasuk perbaikan "4-7 Years Years Experience", chip sertifikat, dan CTA yang tadinya tertimpa navigation bar), Search Result (termasuk toggle filter), Checkout (bar sticky, sheet Payment Details, pemilihan Session Type Single→Couple, munculnya Add Session Members), Set Schedule.

### Belum terverifikasi / sisa Fase 2
- **Booking Successful belum bisa diuji di perangkat** — butuh pembayaran yang benar-benar selesai.
- **Alur booking belum tembus ujung-ke-ujung**: akun coach uji belum punya `trainer_availability` untuk kategori yang dipakai, sehingga semua tanggal di Set Schedule nonaktif dan sesi tidak bisa dipilih. Kondisi data, bukan bug kode.
- Teks filter di Search Result dan blok T&C di Checkout masih Bahasa Indonesia di layar yang sudah Inggris — bagian dari gap i18n customer yang lebih luas.

## Loading bermerek ikon kategori, popup konsisten, chat lokasi & aksesibilitas

- **`components/ui/CategoryLoader.tsx` (baru)** menggantikan loader berlogo saat sinkronisasi akun: 8 badge kategori Figma asli mengorbit, arc gold luar + cincin dalam berlawanan arah, ripple menyebar, glow radial, dan kategori aktif nge-pop bergantian di tengah. `CategoryLoaderScreen` = versi layar penuh (judul "MyCoach Indonesia" + loader).
  - Dipakai di: splash boot `app/index.tsx` (menggantikan `AppLoader` berlogo — `AppLoader` sendiri **tidak dihapus**, hanya tidak lagi dipakai di sana), `app/(auth)/callback.tsx` (state loading OAuth, menggantikan `ActivityIndicator` polos), Home customer (`app/customer/index.tsx` — tampil saat masuk Home / tepat sesudah login, ditahan minimal 1,5 detik supaya tidak berkedip), Coach Profile, Booking Detail customer, dan tab Bookings customer.
  - **Aksesibilitas**: ikut setelan *Reduce Motion* perangkat (`AccessibilityInfo`) — animasi berhenti, pergantian ikon tetap jalan; `accessibilityRole="progressbar"` + `accessibilityLiveRegion="polite"`.
  - **Responsif**: ukuran default dihitung dari sisi terpendek layar (`Math.min(width, height) * 0.5`, clamp 150–230) sehingga proporsinya sama di HP kecil, HP besar, tablet, dan saat rotasi.
- **`components/ui/AppAlert.tsx` dirombak** supaya popup konsisten di semua layar: lebar kartu `min(layar - margin, 420)`, aman terhadap safe-area, pesan panjang masuk `ScrollView` (kartu tidak melewati tinggi layar), **tombol otomatis ditumpuk vertikal** kalau jumlahnya >2 atau labelnya panjang (sebelumnya "Google Maps"/"Gojek"/"Batal" terhimpit sebaris), target sentuh minimum 48dp, `maxFontSizeMultiplier` supaya font-scaling besar tidak merusak layout, `accessibilityViewIsModal` + `accessibilityRole="alert"`, tap backdrop & tombol back Android menutup dialog **hanya** kalau ada aksi cancel (atau dialog satu tombol).
- **Chat — pesan lokasi**: `components/ui/LocationBubble.tsx` (baru) menampilkan **preview peta** (`react-native-maps` lite mode + marker, non-interaktif) lalu membuka pilihan aplikasi peta saat ditekan: iOS → Apple Maps / Google Maps (`comgooglemaps://`, fallback web), Android → Google Maps (`geo:`, fallback web) / **Gojek** (`gojek://goride?dropoff_latitude=…`). Kalau aplikasi tujuan tidak terpasang, muncul pesan jelas alih-alih diam. Sebelumnya `onPress` lokasi hanya komentar TODO kosong.
- **Chat — 2 bug diperbaiki**:
  1. Lawan bicara tidak pernah muncul di daftar chat untuk booking yang baru dibuat. `hasActiveChatSessions` (disalin identik di `useCustomerChatList` & `useTrainerChatList`) hanya menghitung status `upcoming`/`ongoing`, sedangkan booking baru berstatus `pending_confirmation` — padahal CTA "Ask Availability" di Coach Profile mengarah ke chat. Kedua salinan diganti satu helper `lib/chat/activeChatSessions.ts` yang memakai **blocklist** (`cancelled`/`rejected`/`completed`/`expired`), bukan allowlist.
  2. Pesan teks hilang sesudah dikirim: `handleSend` di `ChatScreen.tsx` hanya membuat placeholder untuk pesan bergambar lalu memakai `prev.map(...)`; untuk pesan teks tidak ada yang cocok, dan pada percakapan yang baru dibuat echo realtime tidak pernah datang (channel baru subscribe sesudah barisnya dibuat). Sekarang pesan di-append kalau placeholder tidak ada.
- **Ceklis baca (biru)** sudah ada sebelumnya dan terverifikasi bekerja dua arah: abu-abu saat belum dibaca, biru + label "Read" begitu `unread_for_<lawan bicara>` jadi 0.
- **`app/trainer/booking-detail/[bookingId].tsx`**: bar CTA bawah dapat `insets.bottom` — sebelumnya tombol Chat / Add Session Plan tertimpa navigation bar sistem.

## Health Assessment — unduh PDF & kirim ke email

- `lib/health/healthReportHtml.ts` (baru) = satu sumber tampilan laporan, dipakai PDF di aplikasi **dan** email supaya isinya tidak pernah berbeda. Bertema terang karena dokumen ini dicetak/dibaca di klien email.
- `app/customer/health-document/index.tsx` dapat tombol **Download PDF** (`expo-print` → `expo-sharing`) dan **Kirim ke Email**. Import `expo-print`/`expo-sharing` dibuat *lazy* (`await import`) supaya binary yang belum di-rebuild tidak meledak saat layar dibuka — tombolnya memberi pesan jelas bahwa butuh rebuild native.
- Edge Function **`send-health-assessment`** (sudah di-deploy, `verify_jwt` aktif) mengirim laporan ke email akun pemanggil lewat Resend. Penerima selalu diambil dari token pemanggil, jadi tidak bisa dipakai mengirim ke alamat orang lain. **Butuh secret `RESEND_API_KEY`** di Supabase; tanpa itu fungsi menjawab 503 dengan pesan yang jelas.
- **Koreksi alur**: Health Assessment diisi **trainer** pada sesi gym pertama; customer hanya menerima hasilnya. Wizard versi customer yang sempat dibuat (`app/customer/health-assessment/`) **dihapus**; menu Health/Goals di Profile dan CTA di booking-detail customer diarahkan ke `/customer/health-document` (read-only, label "View Health Assesment"). Entry point **Gym Hub** ditambahkan lagi ke section Activity di Profile customer.

## Bahasa (i18n lokal) & penghapusan mode terang/gelap

- **Menu "Mode: Terang/Gelap" dihapus** dari Akun/Profile kedua peran (`components/ui/ProfileScreen.tsx`). `ThemeProvider` sendiri **tidak dibongkar** — token `useTheme()` tetap dipakai di seluruh layar, hanya tombol pengubahnya yang hilang, jadi aplikasi konsisten memakai satu tema. Kunci kamus `akun.darkMode`/`akun.lightMode` ikut dihapus. (Sisa toggle tema di `app/(auth)/login/index.tsx` dibiarkan — file itu dead code yang sudah tidak ke-route dari mana pun.)
- **Menu Bahasa untuk dua peran**: `components/ui/LanguageScreen.tsx` (baru, shared) + rute tipis `app/customer/language/index.tsx` dan `app/trainer/language/index.tsx`. Daftar pilihan (English / Bahasa Indonesia) memakai `accessibilityRole="radio"` + target sentuh ≥56dp. Sebelumnya trainer hanya punya toggle sekali-tap di menu, dan customer tidak punya sama sekali.
  - Layar lama `app/customer/laungage/` (salah eja, `onSelect` cuma `console.log`) dan `components/ui/LanguageList.tsx` **dihapus** — keduanya tidak pernah benar-benar mengubah bahasa.
- **Tidak ada layanan terjemahan pihak ketiga** (berbayar maupun gratis) yang dipakai: seluruh terjemahan tersimpan lokal di `lib/i18n/dict/*` dan pilihannya dipersist di AsyncStorage lewat `lib/i18n/store.ts`. Tidak ada kunci API/kuota yang perlu diurus dan aplikasi tetap berjalan offline.
- **Kamus customer diperluas** (`lib/i18n/dict/customer.ts`): section baru `cProfile`, `cHome`, `cBookings`, `cChat`. Layar yang sudah memakai kamus: Profile customer (judul, 3 header section, semua label menu), Home (salam pagi/siang/malam, Points/Package Sessions, placeholder pencarian, "Others", Upcoming Sessions, Best Coach + See Nearby, Popular Coach Videos + See All, label loader), tab Bookings (judul, 4 pill, empty state, loader, isi kartu: tipe booking, badge status, Next Session/Completed in, Session), daftar Chat (judul, filter, placeholder, empty state, alert "tidak ada coach baru"), gelembung chat (placeholder input, label "Read"), dan gelembung lokasi (judul/aksi popup).
  - **Nama kategori tetap apa adanya** (Fitness/Yoga/…) karena datang dari tabel `service_categories`, bukan teks UI — menerjemahkannya berarti menerjemahkan data, di luar cakupan kamus.
- **Loader konsisten di kedua peran**: `CategoryLoader` sekarang juga dipakai di Home trainer (dulu teks "Loading..." polos), daftar Chat & ruang Chat (shared), Certificate trainer, dan Finish Session trainer — melengkapi splash boot, callback OAuth, dan layar-layar customer yang sudah lebih dulu memakainya.

## QA Live Testing — Home & Profile Setting customer (Android), fix header ketiban

Live testing agile scrum di device Android nyata (SM_A217F, role customer). Home (greeting, notif, search, kategori, promo, Best Coach, Video Populer, bottom tab) semua PASS. Ditemukan & diperbaiki:

- **Judul "Customer Profile"/"Trainer Profile" ketiban header** (`components/forms/EditProfileForm.tsx`) — title pakai margin `mt-20` tetap, sedangkan `HeaderActions` (`BackChatHeader.tsx`) posisinya `position:absolute`, butuh `paddingTop` dari helper `useHeaderContentTop()` (pola yang sama sudah dipakai layar lain, lihat root-cause serupa di [context.md](context.md#booking--session-status-flow) soal filter chip Notification). Fix: title dipindah jadi anak pertama `ScrollView` dengan `contentContainerStyle.paddingTop: useHeaderContentTop()`, bukan lagi elemen terpisah di atas `ScrollView` dengan margin tebakan.
- **Nama/avatar/gender blank sesaat di tab Profil** (`hooks/useProfile.ts`) — `supabase.auth.getUser()` kadang balik `{user:null}` (bukan throw error) pas cold-mount pertama sesudah app dibuka/reload, karena sesi auth belum sempat "settle" dari storage. `refresh()` lama langsung nge-set `profile:null` + `loading:false` begitu `u?.id` kosong, jadi UI nyangkut placeholder sampai user pull-refresh manual. Fix: `refresh()` sekarang return `user` yang didapat, efek mount retry sekali (jeda 400ms) kalau `user` kosong di percobaan pertama — bukan cuma retry pas exception seperti percobaan fix pertama (ternyata gak nutup kasus ini krn gak ada error yang di-throw).

Temuan lain (belum ditindak, level info): form Pengaturan Profil customer masih render block alamat lengkap (Provinsi/Kota/Kecamatan/Desa/Kode Pos, `AddressHierarchyPicker`) yang nulis ke kolom `profiles.country/province/city/district/village/postal_code/address_detail/address` — bukan `customer.locations` (jadi tidak melanggar aturan lokasi customer di CLAUDE.md), tapi tidak terpakai flow manapun karena booking/checkout/search customer sekarang murni pakai koordinat AsyncStorage. Kandidat dihapus di kesempatan berikutnya, belum dieksekusi sesi ini.

## Figma_Customer Rebuild — Fase 3 (folder Home lanjutan: Points, Top Up, Videos, Coach, Checkout)

Pass presisi seluruh isi `Figma_Customer/Home/` (24 PNG), diverifikasi langsung di device Android (`SM-A225F`, 720×1600 @300dpi) lewat adb.

- **Home** (`app/customer/index.tsx`): hero memakai aset Figma asli (`assets_Figma/Image_Asset_My_Coach_ID/Coach/Home.png` di-downscale 1200px), kartu Points/Package Sessions dapat ikon + badge `+` (ke Top Up) + chevron rata tengah, kategori 5×2 diperkecil ke ukuran Figma, Best Coach menampilkan `★ rating (jumlah review)`, dan **Popular Coach Videos memakai data `trainer_videos` asli** (bukan placeholder "Coming Soon"). **Bug diperbaiki**: angka Package Sessions selalu 0 karena menjumlahkan `p.remaining_sessions` padahal VM hook mengekspos `remaining`.
- **Ikon**: 4 ikon tidak ada di paket Figma yang dikirim user, dibuat mengikuti gaya paket (stroke `currentColor`, round cap): `coins.svg` (Points), `package-session.svg` (kalender+jam), `gift.svg` (Claim Points), `clock.svg` (chip durasi). Sisanya wajib memakai `assets/icons/*` (salinan identik paket Figma).
- **`getCategoryAccent()`** baru di `lib/icons/categoryIcon.tsx` — memetakan 22 kategori ke warna aksen Figma (Fitness gold, Athletics biru, Recovery ungu, Cycling/Running hijau, Yoga merah, Combat oranye, Psychology abu). Dipakai untuk teks/chip kategori di Home, Search Result, Coach Profile, Services, Review, Package Sessions, dan kartu video.
- **`BackChatHeader` mode `forceDark`** sekarang memakai ikon Figma asli (`back.svg` + `chat.svg`) dan tombol chat squircle `C.surface`. Semua layar customer folder Home memakai mode ini (panah polos tanpa lingkaran, sesuai Figma).
- **Points** (`app/customer/point/index.tsx`) ditulis ulang: kartu "Your Points" (ikon koin + angka Bebas + `1 points ≈ Rp 1.000`) + tombol Claim Points (outline) & Top Up (solid), daftar History hijau/merah, dan modal referral jadi **bottom sheet "Invite & Earn Rewards"** (Points-1.png). Section "Riwayat Pemakaian Paket Sesi" lama dihapus (tidak ada di Figma).
- **Top Up Points (fitur baru, uang asli)**: `app/customer/point/topup/{index,details,result}.tsx`. Nominal memakai **keyboard numerik bawaan perangkat** (keypad pada mockup Figma memang keyboard sistem — permintaan eksplisit user, jangan dibuat keypad gambar). Backend: `supabase/migrations/customer_point_topup.sql` (kolom `payments.customer_id`, `customer_points_history.ref` + unique index sebagai kunci idempotensi, `payment_settings.topup_service_fee`, RPC `customer_credit_topup` service-role-only, policy `payments_select_own`), edge function `create-pakasir-topup-payment`, dan cabang `TOPUP-` di `pakasir-webhook`. **Webhook Pakasir tidak bertanda tangan**, jadi khusus top-up ditambah verifikasi ulang ke API Pakasir + pencocokan nominal; tanpa secret `PAKASIR_API_KEY` poin **tidak** dikredit (fail-closed).
- **Video coach untuk customer (fitur baru)**: `app/customer/videos/index.tsx` (feed + search) dan `app/customer/videos/[videoId].tsx` (player `expo-video` kontrol native, Share, kartu coach, komentar, Related Videos), kartu dipakai bareng lewat `components/customer/VideoCard.tsx`. Backend `supabase/migrations/customer_video_feed.sql`: `trainer_video_views` + RPC `increment_video_view` (1 view/user/hari WIB), `trainer_video_comments` + RLS per-command + realtime, index `trainer_videos(views desc, created_at desc)`. Pustaka animasi latihan lama **pindah ke `/customer/workouts`**.
- **Search Result** (`app/customer/trainer/index.tsx`): header Figma (back + search bar sebaris + tombol chat squircle), kartu coach memakai foto persegi + badge verified + rating berjumlah review + jarak + flag Package Session + chip kategori berwarna. Pill Coach/Videos kini **menukar isi layar** (grid video terfilter kategori), bukan pindah halaman.
- **Coach Profile** (`app/customer/trainer/detail.tsx`): nama sentence-case (bukan Bebas caps), ikon Figma, chip durasi & nama layanan berwarna aksen, "See All" aktif untuk Review dan Services.
- **Layar baru**: `app/customer/trainer/services.tsx` (Services.png, dengan pencarian) dan `app/customer/trainer/reviews.tsx` (Review.png, paginasi + thumbnail dari `training_session_reports.photo_path` — `training_feedbacks` memang tidak punya kolom foto). Loader review diangkat ke `hooks/useCoachReviews.ts` dan dipakai ulang `useCoachProfile` (hapus duplikasi). Index `training_feedbacks(trainer_id, created_at desc)` di `supabase/migrations/coach_reviews_index.sql`.
- **Package Sessions** (`app/customer/package-sessions/index.tsx`) dirombak: kartu ringkasan + Buy Package, dropdown All Types/Single/Couple, kartu per paket (nama kategori berwarna, coach, Next Session, progress bar bersegmen `2 / 5`).
- **Checkout & alamat**: `app/customer/address/index.tsx` jadi layar **Choose Address** Figma (Use Current Location via `expo-location`, kartu alamat + catatan patokan, menu titik tiga, Add Address) di atas `useCustomerLocations` yang sudah ada. Checkout memakai `AddressCard` baru + field **Notes** yang kini benar-benar ditulis ke `bookings.notes` (kolom itu sebelumnya hanya dibaca; jalur paket menulisnya lewat update menyusul karena RPC-nya bersignature tetap), tap kartu menuju Choose Address (route `location-picker` lama tidak pernah punya file). **Anggota sesi (Couple/Group/Corporate) dicari inline** lewat "Search by User ID" di kartu Session Type, tidak lagi pindah ke layar invite-members. Modal T&C, kartu persetujuan, Payment Details, dan Choose Payment Method mengikuti teks/tata letak Figma.
- **Set Schedule** (`app/customer/booking/calendarsessions.tsx`): `react-native-calendars` diganti grid bulan custom (header `M / YYYY` + jumlah sesi + panah, baris nama hari, tanggal 3 status). Logika slot, lead-time 1 jam, dan batas 90 hari tidak berubah.
- **Perbaikan lain**: `logErrorToServer` tidak pernah di-import di `hooks/trainer/useTrainerRealtime.ts` dan `hooks/customer/useCustomerLocations.ts` (setiap cabang error melempar ReferenceError) — sudah diperbaiki. Rating & jumlah review coach kini dihitung dari `training_feedbacks`, bukan kolom `trainer.rating` yang tidak dijaga trigger apa pun.
- **Deviasi tercatat**: banner promo Home masih dirender dari kode (aset banner tidak ada di paket Figma), dan ring "tentative" pada tanggal kalender Figma tidak dibangun (data ketersediaan per-jam tidak punya granularitas itu).

## Figma_Customer Rebuild — Fase 4 (folder Profile)

Acuan: `Figma_Customer/Profile/` (24 PNG + subfolder Help & Support). Semua layar
dark-only token `C`/`F`, header `HeaderActions … forceDark hideChat`, padding
horizontal `cw(4.3)`, ikon wajib dari `assets/icons/*`.

- **Menu Profile** (`components/ui/ProfileScreen.tsx`, cabang customer): pencil di kartu profil dihapus (Figma tidak punya, edit lewat menu Profile Setting), baris "Verification Data" dihapus total, jarak kartu→section dirapatkan. Ikon menu semuanya aset Figma sekarang: Saved Address `bookmark.svg` (**ikon baru**, tidak ada di paket — dibuat mengikuti gaya paket), Privacy Policy `session-plan.svg` (sebelumnya `certification.svg` = karangan bunga, jelas salah), Language `language.svg` (**ikon baru**), Rate This App `star-outline.svg`, Deactivate `cross.svg`, Logout `logout.svg`, semua chevron `chevron-right.svg`.
- **Verifikasi data customer DIHAPUS TOTAL** (keputusan produk): folder `app/customer/profile/verify/*` dihapus, menu-nya hilang. Booking customer memang tidak pernah menggating pada `verifications` — hanya trainer yang butuh approved. Sisi trainer tidak disentuh.
- **Profile Setting** (`app/customer/profile/edit.tsx`) ditulis ulang mengikuti pola trainer: baris display label/value + pencil, tap pencil membuka bottom-sheet 1 field. `components/forms/EditProfileForm.tsx` (form panjang + tombol SAVE) **dihapus** karena tidak dipakai siapa pun lagi. `EditFieldModal` diangkat dari `app/trainer/profile/edit.tsx` ke `components/ui/EditFieldModal.tsx` (shared, dapat opsi `keyboardType`/`suffix`). Height & Weight satu baris satu pencil → sheet 2 field lokal. Birthdate memakai `DateTimePicker` + `toLocalDateString` (hindari geser 1 hari), gender lewat `showAppAlert` 2 aksi, email dikunci.
- **Saved Address**: `app/customer/address/index.tsx` dapat param `?manage=1` — judul "Saved Address", tombol "Use Current Location" disembunyikan, tap kartu = edit (bukan menetapkan lokasi latihan). Tanpa param tetap layar "Choose Address" milik Home/checkout. Ikon kartu diganti `bookmark.svg` (sebelumnya `pin-check.svg` = gembok, salah).
- **Add/Edit Address customer** dibangun ulang: `components/customer/CustomerAddressForm.tsx` (dipakai `addAddress.tsx` & `updateAddress.tsx`). Beda dari `components/forms/AddressForm.tsx` milik trainer — tanpa peta, tanpa nomor telepon, hierarki **Province → City → Subdistrict → Post Code** (Figma tidak punya langkah kelurahan; nama kelurahan ikut dari entri kode pos). Data wilayah dari `lib/regionApi.ts`; daftar kode pos dari `kodepos.vercel.app` dicari per nama kecamatan lalu **difilter ke kecamatan terpilih** (tanpa filter, "Menteng" ikut memulangkan "Menteng Dalam" milik Tebet). Sheet "Search Address" memakai Nominatim; koordinat wajib — kalau user mengisi manual, alamat gabungan di-forward-geocode, gagal → user diminta memakai pencarian.
- **PIN** (`app/customer/pin/index.tsx`): ikon Figma (`pin.svg` gembok, `pin-check.svg` sukses, `profile-check.svg` OTP), langkah PIN baru pada alur change/forgot berbunyi "INPUT YOUR NEW PIN", layar sukses tanpa header (Figma terminal). Step OTP dirombak: `PinBoxInput length={6}` (keyboard bawaan perangkat, `OtpInput` berkeypad gambar tidak dipakai lagi di sini) + tombol "Submit Code" + hitung mundur "Didn't receive the code? 00:xx" dengan tombol Resend.
- **Goals Setting** (`app/customer/goals/index.tsx`, **layar baru**): 4 kartu (Primary Goal, Health Screening (PAR-Q), Lifestyle, Activities Preference), tiap kartu membuka bottom-sheet Cancel/Save. Tidak ada tabel baru — Primary Goal/PAR-Q/Lifestyle menulis ke `customer_health_profiles` (upsert `customer_id`, RLS-nya sudah mengizinkan customer menulis barisnya sendiri), Activities Preference ke `customer.fitness_interests`. `PRIMARY_GOAL_OPTIONS` baru di `lib/health/healthOptions.ts` (kalimat versi customer, beda dari `GOAL_OPTIONS` yang dipakai trainer, kolom sama). `getGroupIcon()`/`getGroupAccent()` baru di `lib/icons/categoryIcon.tsx` memetakan 7 grup kategori ke badge kategori perwakilan.
- **Health Assessment** dirombak jadi 2 layar: `app/customer/health-document/index.tsx` (Active Assesment + History) dan `[assessmentId].tsx` (meta + 5 section collapsible + Download PDF). Loader bersama di `lib/health/customerAssessments.ts` (`loadActiveAssessment`/`loadAssessmentHistory`/`loadAssessmentById`, `validUntil` = +60 hari). **Butuh migration `supabase/migrations/customer_health_history.sql`** (tabel arsip + trigger `BEFORE UPDATE` di `customer_health_profiles` yang menyalin baris lama, SECURITY DEFINER, RLS select-only) — layar tetap jalan tanpa migration itu (error `42P01` ditelan, History kosong). Modal `HealthDetailModal` lama di Gym Hub dihapus (masih membaca shape pra-Fase 5).
- **Transaction History**: chip "Date" pindah ke kanan, badge ikon jadi gold-tint dengan `notes.svg` (booking) / `coins.svg` (top up) — panah hijau/merah dan tanda +/- dihapus sesuai Figma.
- **Privacy Policy**: judul bernomor "1) … 4)" + bullet mengikuti teks Figma persis. Baris "Please read to the bottom to enable the Accept button" **tidak** dipakai — layar ini baca-saja dari menu Profile, tombol Accept-nya hidup di TNC checkout.
- **Help & Support** (`components/ui/FAQScreen.tsx`, shared trainer+customer) **ditulis ulang minimal sesuai Figma**: pill tab FAQ/Contact Us, search, daftar accordion polos. Hero card gold, chip kategori, carousel "Trending FAQs", dan kotak "App Feedback" dihapus (tidak ada di Figma; tombol feedback-nya pun cuma memanggil `alert()` lalu mengosongkan field).
- **Gym Hub dirombak total** (`app/customer/gym/index.tsx`, permintaan eksplisit user): dark-only lewat satu konstanta `GYM_PALETTE` bertoken `C` — karena semua sub-komponen/modal di file itu menerima `palette`, satu objek ini membuat seluruh layar termasuk modal detail sesi ikut tema sekarang, dan cabang light/dark hilang. Susunan baru: kartu lokasi gym → 3 chip ringkasan sesi → "Sedang Berlangsung" → "Paket Latihan Aktif" (`PackageCard` lama) → **"Kesehatan & Assessment"** (kartu Health Assessment dengan status Aktif/Kadaluarsa/Kosong, tanggal berlaku, 5 chip kelengkapan bagian; kartu "Perlu Perhatian" dari baris ber-`risk`; kartu Goals Setting + chip preferensi aktivitas) → "Statistik Latihan" → "Menu Gym" (Riwayat Latihan, Activity Gym, Cari Coach, Pustaka Latihan) → "Coach Sebelumnya". Semua ikon aset Figma.

---

## Documentation Sync Rule
Setiap kali ada perubahan pada script, tampilan, ataupun logika alur program, file dokumentasi ini ([context.md](context.md)), [design.md](design.md), dan [agents.md](agents.md) harus diperbarui agar selaras dengan perubahan tersebut.

## QA Live Testing Customer (putaran ini) — temuan & perbaikan

Diuji langsung di SM-A225F lewat adb (deep link + tap + screenshot + logcat),
akun `arindadeveloper@gmail.com`. Alur yang dijalankan: Home → Coach Profile →
Services → Checkout → Set Schedule → Choose Address → T&C → Book Now → Bookings
(Need Payment) → Chat. Semua menu Profile ikut dibuka satu per satu.

Bug yang ditemukan **dan sudah diperbaiki**:

1. **Lokasi tidak muncul di Checkout setelah dipilih** (fungsional, tinggi).
   `useWorkoutLocation()` hanya memuat sekali saat mount, jadi Checkout yang sudah
   ter-mount tetap menampilkan "No address selected" meski lokasi sudah tersimpan.
   Fix di akar hook (`useFocusEffect` reload) — otomatis memperbaiki semua consumer
   (Checkout, Gym Hub, Home, pencarian coach).
2. **Ikon "Choose Address" berupa gembok** — `AddressCard` memakai `pin-check.svg`
   (padlock) sebagai "BookmarkIcon"; diganti `bookmark.svg`. Pola salah yang sama
   sudah tercatat di design.md.
3. **Konten Home menembus status bar saat di-scroll** — hero memang full-bleed,
   tapi teks di bawahnya lewat di belakang jam/baterai. Ditambah backdrop
   `C.bg` setinggi safe-area yang opacity-nya naik mengikuti scroll.
4. **PIN customer tidak menjaga apa pun** — lihat catatan `pinGate` di CLAUDE.md.
5. **Daftar chat menampilkan penanda mentah `[location]`/`[image]`** — sekarang
   dirender "📍 Lokasi" / "🖼️ Foto".

Terverifikasi bekerja (bukan UI kosong): booking benar-benar masuk DB dan tampil
di tab **Need Payment** dengan badge "Booking Confirmation"; trigger
`trg_notify_trainer_new_booking` mengirim notifikasi ke trainer; chat realtime
dua arah + read receipt; Goals Setting menulis `customer_health_profiles` dan
langsung terbaca di Gym Hub ("Aktif, 1/5 bagian terisi"); slot Set Schedule
diambil dari `trainer_availability` (interval 90 menit sesuai durasi layanan).

---

## Activity Gym, sapu ikon Figma, dan pustaka gerakan (dark-only + Lottie)

### Activity Gym (`app/customer/activity/index.tsx`)

Satu-satunya layar customer yang masih tertinggal dari rombak Figma: memakai
`useTheme()` (light/dark), heroicons, dan emas legacy `#E7CA66`. Sekarang ikut
folder Figma Customer seperti layar lain — dark-only token `C`/`F`, ikon paket
Figma, `HeaderActions … forceDark`, dan skala `cw()`.

Cara pindahnya sengaja lewat **palet shim** `P` di file itu: objek dengan bentuk
yang sama seperti `colors` dari `useTheme()` (`surface`, `border`, `text`,
`subtext`, `placeholder`, `input`, …) tapi isinya token `C`. Dengan begitu ~80
pemakaian `colors.*` di seluruh file tidak perlu disentuh satu per satu. Pola
yang sama dipakai `GYM_PALETTE` di Gym Hub. Warna status pindah dari warna
Tailwind acak (`#22c55e`, `#a855f7`, `#F59E0B`, …) ke konstanta `ACCENT` yang
memetakan palet Accent Figma (main + surface berpasangan).

Perubahan lain di layar ini:
- Header custom (dua tombol lingkaran di dalam `LinearGradient`) diganti
  `HeaderActions` supaya panah back & tombol chat identik dengan layar lain.
  Gradient header ikut dibuang; latar layar sekarang rata `C.bg`.
- `Dimensions.get("window")` tingkat-modul (dievaluasi sekali saat bundel dimuat)
  diganti `useWindowDimensions()` — sheet "Tambah Sesi" tadinya salah tinggi
  setelah rotasi / di split-screen.
- Semua sheet bawah menambahkan `useSafeAreaInsets().bottom` ke `paddingBottom`;
  sebelumnya tombol kirim tertimpa navigation bar Android.
- Sheet "Ajukan Kendala" dibungkus `KeyboardAvoidingView` (field kendala tadinya
  ketutup keyboard), dan target sentuh baris/tombol dinaikkan ke ≥44dp.
- Judul memakai Bebas Neue (`F.heading`), kartu statistik dapat ikon Figma
  (`training`/`bookings-complete`/`flash`).

### Sapu ikon Figma di area customer

Seluruh layar & komponen customer pindah dari `react-native-heroicons` ke paket
Figma lewat `@lib/icons`. Supaya diff-nya kecil dan tidak menyentuh JSX,
polanya adalah **alias saat impor**:

```ts
import { CrossIcon as XMarkIcon, SearchIcon as MagnifyingGlassIcon } from "@lib/icons";
```

Kontrak propnya sama (`{size, color, style}`), jadi pemakaian di JSX tidak
berubah. `svgIcon()` diperbaiki agar meneruskan `style` — sebelumnya tidak, dan
setiap pemakaian yang memberi `marginTop`/`opacity` gagal dikompilasi.

`lib/icons/index.tsx` diperluas: seluruh 113 ikon di
`assets_Figma/Icon_Asset_My_Coach_ID/Coach` kini punya ekspor (sebelumnya baru
sebagian). Tiga glyph baru digambar mengikuti gaya paket (viewBox 768, stroke
`currentColor`, round cap) karena tidak ada padanannya: `pause.svg`,
`restart.svg`, `warning.svg`.

**Gap yang tersisa**: `ChartBarIcon` (grafik batang di `ActivityChart.tsx`)
masih heroicons — paket Figma tidak punya glyph grafik. Pemetaan yang tidak
persis tapi sengaja dipilih: Fire → `lighting.svg`, Bolt/Sparkles → `flash.svg`,
Trophy → `finish-flag.svg`, CreditCard → `bank.svg`, CurrencyDollar →
`coins.svg`, GlobeAlt → `language.svg`, Heart → `health.svg`,
ShieldCheck/CheckBadge → `verified.svg`.

### Pustaka gerakan: figur & Lottie

`components/customer/ExerciseAnimation.tsx` ditulis ulang dari figur garis
(stickman: `<Line>` + lingkaran kepala) menjadi karakter bervolume — batang
tubuh melebar di bahu dan menyempit di pinggang, singlet + celana pendek,
sepatu, rambut, bahu bulat, dan bayangan lantai.

Bug penting yang ditemukan saat uji perangkat: geometri badan awalnya dihitung
dari jarak **bahu kiri ke bahu kanan**. Pada pose tampak samping (push-up,
plank, crunch, glute bridge, mountain climber) kedua bahu hampir menumpuk,
sehingga badan ter-render setipis garis dan figurnya tidak terbaca. Sekarang
lebar diukur **tegak lurus tulang belakang** (`mid(bahu) → mid(pinggul)`) dengan
batas bawah = tebal dada dilihat dari samping.

**Lag di daftar** berasal dari 9 figur yang beranimasi serentak; tiap tick
`setInterval` me-render ulang seluruh pohon SVG. Sekarang thumbnail **diam** di
fase 0.5 (titik terdalam gerakan, sekaligus paling informatif) dan sorot otot
justru dinyalakan di thumbnail. Animasi hanya berjalan di layar pemutar
(`app/customer/workouts/[exerciseId].tsx`), satu figur saja.

`MuscleMap.tsx` ikut diperbaiki: siluet yang tadinya tumpukan `<Rect>` diganti
path badan dengan pinggang menyempit + anggota badan mengecil. Koordinat di
`SHAPES` sengaja tidak diubah supaya letak sorotan otot tetap pas.

**Jalur animasi 3D (dipilih user, aset belum ada)**: `lottie-react-native`
dipasang dan `ExerciseAnimation` sudah memutar Lottie bila gerakan itu punya
aset — kalau tidak, jatuh ke figur vektor. Registrasinya di
`lib/workouts/media.ts` (`require()` wajib literal karena Metro me-resolve aset
saat bundling), file `.json` ditaruh di `assets/workouts/` (lihat README di
folder itu untuk syarat lisensi/ukuran/loop). Belum ada satu pun file terpasang,
jadi yang tampil sekarang masih figur vektor.

> Catatan build: `lottie-react-native` butuh rebuild native. Build pertama gagal
> dengan `does not contain a CMakeLists.txt file` untuk
> `react_codegen_lottiereactnative` — `:app:configureCMakeDebug` berjalan sebelum
> `:lottie-react-native:generateCodegenArtifactsFromSchema` selesai. Menjalankan
> `npx expo run:android` sekali lagi menyelesaikannya.

## Checkout — Session Type & Reguler/Package sesuai konfigurasi trainer, Address Maps diperkuat, Gym Hub, Video like, OTA update

- **Checkout: Session Type & Reguler dibatasi ke yang benar-benar dijual trainer**: `app/customer/booking/index.tsx` sekarang menarik `trainer_availability.booking_types` (union per kategori terpilih) jadi `allowedTypes`, dan render pilihan Single/Couple/Group/Corporate hanya yang ada di situ (sebelumnya selalu 4-4nya walau trainer cuma set 1). Tab "Reguler" ikut disable kalau `trainer_specializations.price` untuk kategori itu = 0 (`regularEnabled=false` di `AddEditServiceModal` trainer) — dulu Reguler selalu bisa dipilih walau trainer cuma jual Package Sessions. `bookingMode` auto-pindah ke tipe pertama yang valid kalau tipe aktif sebelumnya tidak diizinkan.
- **Address Maps customer diperkuat** (`components/customer/CustomerAddressForm.tsx`, dipakai `/customer/address`): dulu cuma search Nominatim tanpa preview titik peta (koordinat "buta"). Sekarang ada `MapView` + `Marker` draggable begitu koordinat terisi (dari Search Address atau GPS), tap-di-peta & drag-pin memicu reverse-geocode (Nominatim, gratis) yang mengisi ulang Street/Province/City/Subdistrict/Post Code sesuai titik pasti. Tombol baru "Gunakan Lokasi Saya" (`expo-location`) muncul sebelum ada titik; setelah ada titik, tombol yang sama pindah ke dalam panel peta. Diverifikasi live via adb (GPS -> reverse geocode -> auto-isi region & jalan, benar).
- **Booking status realtime — fix + fallback**: `hooks/useBookingsRealtime.ts` channel `bookings` dulu TANPA filter (dengar semua baris semua customer — berat & rawan tidak konsisten); sekarang difilter `customer_id=eq.<uid>`. Ditambahkan juga fallback `useFocusEffect(() => reloadBookings())` di `app/customer/index.tsx` (Home) dan `app/customer/gym/index.tsx` (Gym Hub) supaya status booking (mis. `pending_confirmation` -> `upcoming` setelah trainer konfirmasi) pasti sinkron begitu layar dibuka lagi, walau event realtime sempat tidak sampai (app baru resume dari background).
- **Gym Hub — menu "Pustaka Latihan" (Animasi Gerakan) dihapus**: item menu ke-6 (workouts/`/customer/workouts`) dicabut dari grid Menu Gym `app/customer/gym/index.tsx`, termasuk import icon `GymTrainingIcon`/`training.svg` yang jadi tidak terpakai. Route `/customer/workouts` & komponen `ExerciseAnimation` dibiarkan ada di kode (dead code), tidak dihapus filenya.
- **Video coach — Like ditambahkan, timestamp komentar jadi tanggal+jam eksplisit**: migration `supabase/migrations/customer_video_likes.sql` (**sudah di-apply**) — tabel `trainer_video_likes` (video_id+user_id, togglable) + kolom `trainer_videos.likes` disinkronkan lewat trigger (bukan RPC increment seperti views, karena like bisa di-toggle). Hook baru `hooks/customer/useVideoLikes.ts` (optimistic update + realtime channel difilter per `video_id`, ringan). `app/customer/videos/[videoId].tsx` dapat tombol Like (ikon hati baru `assets/icons/heart.svg`, gaya sama ikon custom lain di folder ini) di sebelah Share; timestamp komentar diganti dari relatif ("X menit lalu") jadi `formatPublished()` (tanggal + jam eksplisit). Views counter & Share (native share sheet) sudah berfungsi dari sebelumnya (Fase 3), tidak diubah.
- **Views video — dedupe harian dicabut**: `increment_video_view` RPC (`customer_video_feed.sql`) awalnya membatasi 1 view/user/hari lewat tabel `trainer_video_views`. Migration `supabase/migrations/video_views_no_dedupe.sql` (**sudah di-apply**) mengganti fungsinya jadi increment polos tanpa cek dedupe — sesuai permintaan user, views harus naik tiap kali video dibuka, termasuk ditonton berulang oleh user yang sama. Tabel dedupe lama dibiarkan ada (tidak dipakai lagi, tidak di-drop). Client tidak berubah (`countedRef` di `[videoId].tsx` cuma mencegah RPC terpanggil dobel dalam 1 kali mount, bukan mencegah hitungan ulang antar kunjungan).
- **OTA update (EAS Update) diaktifkan**: `expo-updates` sudah terpasang & `app.json` (`updates.url`, `runtimeVersion.policy: "appVersion"`) + `eas.json` (channel development/preview/production) sudah terkonfigurasi sebelumnya tapi tidak ada kode yang benar-benar memanggilnya. `lib/otaUpdate.ts` (baru) — `checkForOtaUpdate()` dipanggil di `app/_layout.tsx` saat app dibuka: cek update, unduh diam-diam, lalu `showAppAlert` menawarkan restart. Di-guard `Updates.isEnabled`/`__DEV__` supaya aman di dev client (tidak crash — diverifikasi live). **Cara publish update**: `eas update --branch <production|preview|development> --message "..."` dari terminal (butuh login EAS, dijalankan manual oleh user) — hanya untuk perubahan JS/bundle; perubahan native (permission baru, dependency native baru) tetap wajib rilis lewat Play Store/App Store biasa.

## Address & Maps — akurasi ditingkatkan + pencarian bertahap + koreksi trainer nempel permanen

- **Audit vs Shopee/Gojek/Grab**: peta yang tampil sudah Google Maps asli (`PROVIDER_GOOGLE`, gratis untuk Maps SDK mobile — beda dari Places/Geocoding API yang berbayar). Search & reverse-geocode pakai Nominatim (OpenStreetMap, gratis tanpa API key) — sudah dioptimalkan maksimal: GPS `Location.Accuracy.Highest` (naik dari `Balanced`) di `CustomerAddressForm.tsx` & `location-picker/index.tsx`, reverse-geocode dengan `zoom=18` (presisi level bangunan, sebelumnya default/coarser). Dipertimbangkan Bing/Azure Maps sebagai alternatif — ditolak karena butuh akun Azure + kartu pembayaran (beda dari Nominatim yang benar-benar tanpa signup), dan tidak ada bukti coverage POI Indonesia-nya lebih baik dari OSM.
- **Pencarian bertahap per-kata** (`lib/nominatimSearch.ts`, `fetchNominatimResults()` — dipakai bareng `CustomerAddressForm.tsx` & `location-picker/index.tsx`, menggantikan fetch langsung yang terduplikasi di masing-masing file): query informal seperti "kost griya putra depok" dicoba utuh dulu, kalau nol hasil, kata TERAKHIR dibuang lalu dicoba lagi (biasanya kata terakhir itu nama kota yang terlalu menyempitkan pencarian nama tempat kecil), diulang sampai dapat hasil atau tersisa 1 kata.
- **"Buka di Maps" trainer** (navigasi Google Maps/Apple Maps langsung ke titik booking, `lib/openMapsNavigation.ts`) — sebelumnya cuma ada di `booking-detail`, sekarang juga di `booking-cancelled` dan History (`components/customer/history/SessionDetailModal.tsx`, modal shared trainer+customer — customer juga dapat tombol ini di riwayatnya sendiri, sengaja tidak dibedakan per role karena harmless & komponennya memang shared).
- **Koreksi titik lokasi trainer nempel permanen** (solusi "gratis tapi akurat" — ide startup: gak nyari geocoder lebih pintar, tapi kasih titik yang manusia/trainer betulkan sekali dipakai selamanya). Trainer geser pin di `components/trainer/LocationCorrectionModal.tsx` (tombol "Koreksi Titik" di booking-detail) → RPC `save_location_correction` (migration `customer_location_corrections.sql`, verifikasi trainer pemanggil beneran pernah booking dgn customer itu) menyimpan ke tabel `customer_location_corrections` di-key per `customer_id` + grid ~111m dari titik asli. Checkout (`app/customer/booking/index.tsx`, kedua jalur — beli online & pakai Package Sessions) memanggil `lib/customer/locationCorrections.ts` (`getCorrectedCoords`) sebelum menyimpan `bookings.address` — kalau ada koreksi tersimpan utk titik itu, otomatis dipakai menggantikan titik mentah GPS/search customer. Biaya Rp 0, murni Postgres.
- **Kategori layanan trainer tidak boleh dobel** (temuan sekaligus fix — lihat context-trainer.md untuk detail penuh): ditemukan data produksi dobel nyata (trainer test 2x Fitness, 2x Self-Defense) yang bikin `AddEditServiceModal` sempat gagal & checkout bingung tipe sesi mana yang valid. Sudah dibersihkan + ditutup via `unique(trainer_id, category_id)` constraint (`unique_trainer_category_per_service.sql`) — checkout sekarang bisa lebih percaya bahwa 1 kategori = 1 baris config yang konsisten.
