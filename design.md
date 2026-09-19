# MyCoach Design Guidelines & System

This file defines the styling rules, fonts, color tokens, and layout guidelines for the MyCoach application, including support for light and dark themes.

## Styling Engine
- The project uses **Tailwind CSS** integrated via **NativeWind (v4)**.
- Base configurations are managed in [`tailwind.config.js`](tailwind.config.js) and applied globally in [`global.css`](global.css).

## Typography

### Font Families
| Role | Family | Usage |
|------|---------|-------|
| Branding / Logo | `Moul_400Regular` (`font-moul`) | Logo mark, splash — loaded via `@expo-google-fonts/moul` |
| Heading | `Bebas Neue` | Screen titles, section headers |
| Body / UI | `Open Sauce One` | All other text (subtitle, body, button, caption) |

### Type Scale (dari Figma Style Guide)
| Token | Font | Size | Weight | Line Height |
|-------|------|------|--------|-------------|
| Heading/L | Bebas Neue | 48px | 400 | 1.5 |
| Heading/M | Bebas Neue | 40px | 400 | 1.5 |
| Heading/S | Bebas Neue | 32px | 400 | 1.5 |
| Subtitle 1/Regular | Open Sauce One | 18px | 400 | 1.5 |
| Subtitle 1/Medium | Open Sauce One | 18px | 500 | 1.5 |
| Subtitle 1/SemiBold | Open Sauce One | 18px | 600 | 1.5 |
| Subtitle 2/Regular | Open Sauce One | 16px | 400 | 1.5 |
| Subtitle 2/Medium | Open Sauce One | 16px | 500 | 1.5 |
| Subtitle 2/SemiBold | Open Sauce One | 16px | 600 | 1.5 |
| Body 1/Regular | Open Sauce One | 14px | 400 | 1.5 |
| Body 1/Medium | Open Sauce One | 14px | 500 | 1.5 |
| Body 1/SemiBold | Open Sauce One | 14px | 600 | 1.5 |
| Body 2/Regular | Open Sauce One | 12px | 400 | 1.5 |
| Body 2/Medium | Open Sauce One | 12px | 500 | 1.5 |
| Body 2/SemiBold | Open Sauce One | 12px | 600 | 1.5 |
| Button/Regular | Open Sauce One | 14px | 400 | 1.5 |
| Button/Medium | Open Sauce One | 14px | 500 | 1.5 |
| Button/SemiBold | Open Sauce One | 14px | 600 | 1.5 |
| Button S/Regular | Open Sauce One | 12px | 400 | 1.5 |
| Button S/Medium | Open Sauce One | 12px | 500 | 1.5 |
| Button S/SemiBold | Open Sauce One | 12px | 600 | 1.5 |
| Caption/Regular | Open Sauce One | 10px | 400 | 1.5 |
| Caption/Medium | Open Sauce One | 10px | 500 | 1.5 |
| Caption/SemiBold | Open Sauce One | 10px | 600 | 1.5 |
| Caption S/Regular | Open Sauce One | 8px | 400 | 1.5 |
| Caption S/Medium | Open Sauce One | 8px | 500 | 1.5 |
| Caption S/SemiBold | Open Sauce One | 8px | 600 | 1.5 |

> Letter spacing semua token = 0. Semua heading pakai Bebas Neue Regular (bukan Bold).

## Color System

### Figma Design Tokens (Source of Truth)

#### Neutral
| Token | Hex |
|-------|-----|
| Neutral/10 | `#FFFFFF` |
| Neutral/20 | `#F5F5F5` |
| Neutral/30 | `#EDEDED` |
| Neutral/40 | `#E0E0E0` |
| Neutral/50 | `#C2C2C2` |
| Neutral/60 | `#9E9E9E` |
| Neutral/70 | `#757575` |
| Neutral/80 | `#616161` |
| Neutral/90 | `#404040` |
| Neutral/100 | `#1C1C1C` |
| Neutral/Background | `#0A0A0A` |

#### Primary (Gold)
| Token | Hex |
|-------|-----|
| Primary/Main | `#EFD36A` |
| Primary/Surface | `#312E24` |
| Primary/Border | `#FAF0CD` |
| Primary/Hover | `#C7B058` |

#### Accent
| Token | Main | Surface |
|-------|------|---------|
| Blue | `#499FE8` | `#202930` |
| Orange | `#E0974D` | `#2F2821` |
| Purple | `#8D6AFF` | `#272432` |
| Yellow | `#CCB914` | `#2D2B1B` |
| Green | `#2AC659` | `#1D2D22` |
| Red | `#E56D61` | `#302423` |
| Grey | `#808080` | `#262626` |

#### Semantic / Support
| Token | Main | Surface | Border | Hover |
|-------|------|---------|--------|-------|
| Success | `#5CB489` | `#EEFFF6` | `#B8DBCA` | `#367A59` |
| Danger | `#CB3A31` | `#FFF4F2` | `#EEB4B0` | `#BD251C` |
| Warning | `#FAAD14` | `#FFF7E8` | `#FCE4B6` | `#E19600` |

### Legacy Brand Aliases (masih dipakai di existing code)
- **gold0:** `#E7CA66` → pakai `Primary/Main #EFD36A` untuk implementasi baru
- **gold1:** `#C79B44` → pakai `Primary/Hover #C7B058` untuk implementasi baru
- **gold2:** `#BA8D3A` → pakai `Primary/Hover #C7B058` untuk implementasi baru
- **coal / coalDark:** `#0A0A0A` / `#000000` → `Neutral/Background #0A0A0A`

### Theme Gradients & Backgrounds

Components that render a full-screen background gradient (like `GradientPage`) must dynamically apply colors based on the user's active theme selection.

#### 1. Light Mode Background
- **Gradient Colors:** `["#FFFFFF", "#F7F7F7", "#EFEFEF"]`
- **Text Color:** Charcoal/Dark Grey (`#0A0A0A` or equivalent dynamic classes like `text-[#0a0a0a]`)
- **Card Background:** White or Semi-transparent Light Grey (`rgba(240, 240, 240, 0.8)`)

#### 2. Dark Mode Background
- **Gradient Colors:** `["#000000", "#1C1B1B", "#0D0D0D"]`
- **Text Color:** Pure White (`#FFFFFF` or Tailwind `text-white`)
- **Card Background:** Semi-transparent dark grey / charcoal (`rgba(30, 30, 30, 0.8)`)

#### 3. Auth, Login & Signup Screens Theming Standards (legacy `welcome.tsx` only)
> Sejak rombak Figma "Intro & Login", RoleSelect (`signup/role.tsx`) dan seluruh wizard registrasi **pindah ke sistem dark-only §4 di bawah**, bukan lagi light/dark `useTheme()`. Section ini sekarang hanya berlaku untuk `welcome.tsx` (di luar scope grup Figma tersebut).
- **Floating Theme Toggles:** Circle toggles positioned in a responsive top row (`w-full flex-row justify-end`) inside the screen's SafeAreaView or padded container on primary auth screens (Welcome, Login, SignUp index, and RoleSelect).
  - Light mode style: `rgba(240, 240, 240, 0.9)` background with `rgba(0, 0, 0, 0.1)` borders and a `#D6B24E` icon.
  - Dark mode style: `rgba(30, 30, 30, 0.8)` background with `rgba(255, 255, 255, 0.1)` borders and a `#D6B24E` icon.
- **Welcome Screen Background:** The Welcome screen uses a full-screen animated GIF background via `expo-image` without a translucent overlay, so the GIF appears fully opaque behind the logo, buttons, and theme toggle.
- **LogoMark & LogoMarkSmall Components:**
  - Standard gold accent icon tinting (`#C79B44`) remains constant.
  - Sub-labels (such as the "INDONESIA" text) must dynamically shift foreground colors to prevent low-contrast overlaps: `#0a0a0a` in Light Mode and `#ffffff` in Dark Mode.
- **SignUp Interactive Options & Cards:**
  - Light mode: Warm gold-cream `#F5EBC3` background with a thin `#C79B44` border and `#0a0a0a` text.
  - Dark mode: Dark gold-olive `#7A6430` background with a `#C79B44` border and white text.
- **Form Fields (TextInputs & address selectors):**
  - Light mode: Soft gray-white `#F9FAFB` or `#F3F4F6` background, thin borders, charcoal/dark-gray text (`#1F2937`), and `#7C7257` placeholders.
  - Dark mode: Dark charcoal `#111111` or `#1C1B1B` background, gold `#C79B44` borders, `#F3E8C9` or white text, and `#d3c49c` placeholders.

#### 4. Figma "Intro & Login" Rebuild (dark-only, both roles)
- Token source: `components/auth/AuthTokens.ts` — `C` (colors, mirrors Figma Style Guide: `bg:#0A0A0A`, `primary:#EFD36A`, `error:#E56D61`, `success:#2AC659`, dst) dan `F` (font family keys yang benar-benar ter-load lewat `useFonts()`, bukan display name Figma langsung — `F.heading = "BebasNeue_400Regular"`, `F.body = "OpenSauceOne_400Regular"`).
- **Font**: heading Bebas Neue (`@expo-google-fonts/bebas-neue`). Body seharusnya Open Sauce One tapi paket itu tidak ada di Google Fonts — **sementara pakai Inter** (`@expo-google-fonts/inter`) sampai file `.ttf` Open Sauce One asli ditaruh user di `assets/fonts/OpenSauceOne/` dan di-wire ulang di `app/_layout.tsx`.
- **Icon**: semua icon di layar auth pakai `react-native-heroicons` (solid untuk icon besar/status seperti lock, shield-check, trophy, map-pin, magnifying-glass; outline untuk eye/eye-off/back), lewat wrapper `components/auth/icons.tsx`. Bukan re-create SVG custom — aset icon asli Figma tidak bisa di-export otomatis oleh Claude maupun user dari file ini, jadi dipakai padanan visual terdekat dari library yang sudah jadi dependency app.
- **Foto hero/onboarding**: `assets/auth/hero-sign-in.jpg` + `onboarding-1/2/3.jpg`, sumber Unsplash (lisensi bebas komersial, tanpa atribusi wajib, crop portrait 1080×1440 fokus wajah/subjek) sebagai pengganti sementara karena foto asli Figma tidak bisa di-export user. Ditampilkan lewat `components/auth/AutoRotatingBackground.tsx` (auto-cycle + crossfade 6 detik, teknik blur-backdrop+contain — lihat poin di bawah), bukan `Image`/`ImageBackground` statis langsung.
- **Komponen shared**: `AuthStepShell` (header back + skip opsional + progress bar N-segmen — dipakai wizard customer 3-step, wizard trainer 5-step, dan onboarding 3-slide; onboarding sendiri **tidak** pakai slot skip-nya, sesuai Figma tanpa tombol Skip). **Chrome header dikoreksi** (ditemukan pixel-check ulang vs Figma `Sign Up/Complete Registration*.png` — klaim sebelumnya "back-circle" salah): panah back **polos tanpa lingkaran/border** (`BackIcon` warna `C.textPrimary`), judul pakai `F.bodySemiBold` sentence-case ukuran kecil (BUKAN `F.heading` Bebas Neue all-caps besar) — pola sama dipakai modal "Add Certifications" & header custom Create PIN di `trainer-quiz.tsx`. `OtpInput` (6 kotak + keypad numerik custom docked), `DateField` (birthdate picker + icon `CalendarDaysIcon`/`ChevronDownIcon`, border gold saat aktif, `@react-native-community/datetimepicker`), `LocationHierarchyPicker` (picker hierarkis negara/provinsi/kota/kecamatan/desa+kode pos, dark-only C/F, dipakai trainer wizard step 1 — menggantikan `LocationSearchSheet` lama yang sudah dihapus), `AutoRotatingBackground` (background foto auto-cycle full-visible, dipakai Sign In & Welcome), `categoryGroupStyle.tsx` (icon+warna per 7 grup kategori fixed, dipakai wizard customer step2 & wizard trainer step4).
- **Gender pill (♂/♀)**: wizard customer step1 & wizard trainer step1 menampilkan glyph unicode `♂`/`♀` (bukan icon library — heroicons tidak punya simbol gender) sebelum label "Male"/"Female", warna glyph ikut state aktif (`C.primary` saat terpilih).
- **Select Sign Up (`signup/role.tsx`)**: kedua kartu MEMBERS/COACH render **neutral** (border/teks sama, `C.border`+`C.textSecondary`/`C.textPrimary`) — tidak ada bias highlight statis ke salah satu kartu di luar interaksi user (state loading per-kartu tetap dipertahankan).
- **Trainer wizard step "Add Your Profile Photo"**: avatar circle (`wp("38%")`, border `C.border`) berisi preview foto atau `CameraFillIcon` placeholder; tap membuka `Alert.alert` pilihan "Ambil Foto" (kamera) / "Pilih dari Galeri", keduanya lewat `expo-image-picker` + resize `expo-image-manipulator` (pola sama `EditProfileForm.tsx`). Hint row "No Glasses/No Mask/No Face Mask" pakai `NoSignIcon` (heroicons `NoSymbolIcon`, padanan visual terdekat — tidak ada icon kacamata/masker spesifik di heroicons).
- **Keyboard avoidance (iOS)**: setiap layar auth dengan form panjang harus bungkus `ScrollView` dengan `KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined}` (pola `sign-in/index.tsx`) — tanpa ini keyboard iOS menutupi input paling bawah tanpa auto-scroll.
- **Trainer wizard step "What Do You Offer"**: grup kategori collapsible (`ChevronUpIcon`/`ChevronDownIcon`), tiap baris kategori pakai icon-badge berwarna dari `categoryGroupStyle` + `Switch` native (bukan checkbox lingkaran) untuk aktif/nonaktif, dan tombol pill border-gold "Edit" (muncul hanya saat aktif) yang membuka **Service Settings** sebagai overlay in-place di komponen yang sama (bukan route terpisah) — header overlay ganti jadi nama kategori + tombol back untuk menutup, progress bar disembunyikan selama overlay terbuka.
- **Gambar full-visible di semua rasio device**: foto sumber rasio tetap (3:4) tapi layar device (HP/tablet/iPad) rasionya macam-macam — `resizeMode="cover"` polos akan motong foto di rasio ekstrem. Teknik yang dipakai: layer belakang foto `cover`+`blurRadius` (isi penuh container, jadi backdrop, tidak ada celah kosong) + layer depan foto sama tapi `resizeMode="contain"` (seluruh foto utuh tanpa terpotong) — sama seperti pola full-bleed artwork Spotify/Apple Music.
- **Sign In & Welcome layout**: `AutoRotatingBackground` full-screen + `LinearGradient` overlay gelap (`rgba(10,10,10,0.35)→C.bg`) supaya teks tetap kontras di atas foto. `LogoMark` **besar & di tengah** (`wp("30%")`, `forceDark`) di atas form. Form di-anchor ke bawah (`ScrollView` `justifyContent:"flex-end"`) dengan padding/gap dipangkas (font judul turun ke ~24, gap antar field ~1-1.5% hp) supaya muat satu layar tanpa scroll panjang di device standar; `ScrollView` tetap dipertahankan sebagai fallback kalau keyboard mempersempit viewport. `welcome.tsx` dark-only penuh, tidak ada lagi tombol toggle theme.
- **`components/ui/AppLoader.tsx`**: loading state bermerek dipakai di boot splash & momen full-screen loading lain — cincin `react-native-svg` gold (`#EFD36A`, `strokeLinecap="round"`, ~28% keliling) berputar linear konstan (motif lintasan/stopwatch premium, bukan spinner border-radius generik), logo icon pulse halus (`scale 1↔1.045`, `opacity 0.92↔1`), wordmark "MyCoach"/"INDONESIA" (Moul + gradient gold, gaya sama `LogoMark` tapi disusun manual di bawah ring — bukan reuse langsung `LogoMark` karena sizing-nya belum proporsional di container kecil) + caption kecil (Open Sauce One). Splash boot (`app/index.tsx`) pakai bg `LinearGradient` gold-tint tipis ke hitam, bukan flat hitam. Tidak dipakai untuk spinner inline di dalam tombol (tetap `ActivityIndicator` polos, sesuai konvensi tombol gold existing).
- **`LogoMark`/`LogoMarkSmall` prop `forceDark`**: dipakai di semua layar dark-only Figma (auth + welcome) supaya subtext "INDONESIA" selalu putih, tidak ikut state `ThemeContext` global (lihat context.md untuk detail bug yang diperbaiki).
- Semua layar dalam scope ini (Onboarding, Sign In, Select Sign Up, wizard registrasi, Forgot/Reset Password, OTP, Trainer Ready) **tidak** memanggil `useTheme()` — selalu dark (`C.bg = #0A0A0A`), sesuai Figma yang tidak punya varian light mode untuk grup ini.

#### 5. Trainer Area Theming Standards
- Trainer route layouts and full-screen trainer pages must use `colors.gradient` from `useTheme()` instead of hardcoded dark gradients.
- Trainer cards, form panels, chat surfaces, modals, and picker overlays should use shared theme tokens from `ThemeContext`: `surface`, `surfaceAlt`, `surfaceMuted`, `border`, `input`, `placeholder`, `iconSurface`, and `shadow`.
- Trainer dashboard cards, availability forms, specialization cards/modals, chat list/chat room surfaces, profile verification, withdrawal, certificate, notification, calendar, and training-finish backgrounds must keep the gold accent while switching readable surfaces and text between light and dark modes.
- In light mode, trainer cards use white or soft-gray surfaces with charcoal text and subtle neutral borders. In dark mode, trainer cards use charcoal/black surfaces with gold-tinted borders and white or gray text.
- Trainer address management, privacy policy menus, certificate upload, bank configuration, verification data, FAQ, and customer service screens must not keep hardcoded dark panels in light mode. Inputs, pickers, modal cards, list cards, and empty states should use `colors.input`, `colors.surface`, `colors.surfaceMuted`, `colors.border`, `colors.text`, `colors.subtext`, and `colors.placeholder`.
- Shared menu rows such as `MenuItem` must resolve their default label color from the active theme. Only pass an explicit `textColor` for semantic exceptions such as destructive actions or warning states.

**Exception — Home folder (Home, Balance/Withdraw, Members, Notification, Block Time/Pause New Bookings/Vacation Mode, Exercise Library) is dark-only**, sama seperti flow Sign In/Sign Up: layar-layar ini pakai token `C`/`F` dari `components/auth/AuthTokens.ts` langsung, tidak lagi `useTheme()`. Keputusan eksplisit user (Figma folder ini cuma render dark) — jangan dikembalikan ke `useTheme()` kalau menyentuh layar ini lagi. `components/ui/BackChatHeader.tsx` dapat prop opsional `forceDark?: boolean` untuk kasus ini (chrome-nya juga beda: tombol back polos tanpa lingkaran, tombol chat squircle `borderRadius:16` bukan lingkaran — lihat context-trainer.md untuk detail).

---

## Styling Best Practices
1. **Dynamic Tailwind Themes:** Always use dynamic colors checking the current theme state from `useTheme()` hook:
   ```tsx
   const { theme, colors } = useTheme();
   // Dynamic texts:
   <Text className={theme === 'light' ? 'text-[#0a0a0a]' : 'text-white'}>Hello</Text>
   ```
2. **Gold Accent Icons:** Keep icons colored in gold (`#D6B24E` or `#E7CA66`) for branding consistency regardless of the theme.
3. **Glassmorphism Overlay:** For card headers and list inputs, use semi-transparent background colors with subtle borders matching the active theme.
4. **Responsive Header Buttons:** Tombol header (back/chat) memakai ukuran responsif berbasis `wp()` (lingkaran `wp(11)` dengan ikon `wp(5.5)`), latar `colors.iconSurface` + border `colors.border`, ditempatkan dalam satu row `justify-between` agar simetris. Hindari posisi absolute dengan padding piksel tetap untuk header utama.

## Customer Activity Screen (`app/customer/activity/index.tsx`)
- Seluruh layar theme-aware (light/dark) lewat `useTheme()`: header gradient (`#FFFBEB→#FFF3D6` light, `#1A1500→#0F0F0F` dark), kartu booking, indikator flow, badge status, section header, stat cards, dan empty state.
- Header memuat baris tombol back & chat yang simetris/responsif di dalam gradient (bukan overlay absolute), diikuti judul "My Activity" dan kartu statistik.
- **AddSessionModal** = bottom sheet yang bisa **swipe-down untuk menutup** (`PanResponder` + `Animated.translateY`, drag handle di atas). Tanggal dipilih lewat komponen `Calendar` (react-native-calendars, theme mengikuti `colors`), waktu dipilih dari **chip slot** yang dihasilkan dari `trainer_availability`. Tombol kirim nonaktif/redup sampai tanggal & jam dipilih.
- **Detail sesi per-booking**: `BookingCard` dengan >1 sesi menampilkan tombol "Lihat detail N sesi" yang membuka daftar sesi (nomor, tanggal • jam, dan pill status per-sesi via `sessionStatusInfo`). Booking dengan status sesi berbeda diberi tanda "status campuran" agar 1 kartu tetap utuh namun rincian tiap sesi tetap terlihat.

## Customer Gym Hub (`app/customer/gym/index.tsx`) — Menu Home

Gym Hub dirombak dari section-scroll ke **home menu** dengan koordinat sebagai pusat sistem:

- **Header**: Blok info lokasi aktif (nama, alamat, koordinat) di bawah title. Jika belum set → prompt kuning "Atur Sekarang". Tap → location picker.
- **Stats chips**: 3 chip (Berlangsung/Hari Ini/Upcoming) — compact, horizontal.
- **Ongoing banner**: max 1 PackageCard; "+N sesi lainnya" → Activity Gym.
- **Menu grid 2×3** (5 item + 1 full-width):
  - Data Kesehatan → `/customer/health-document`
  - Riwayat Pelatihan → bottom sheet kompak (horizontal cards)
  - Riwayat Trainer → bottom sheet kompak + rebook check 15km
  - Lokasi Gym → location picker
  - Cari Trainer → `/customer/trainer` + workoutLoc params
  - Activity Gym (full-width) → `/customer/activity?gymOnly=true`

**Card Design — Kompak Horizontal:**
- **History report cards**: `[ikon] | kategori + tanggal | trainer • durasi • kkal | [latihan tags] | [chevron]` — ~72px height.
- **Past trainer cards**: `[initials] | nama + kategori + sesi | jarak + status | [Pesan Ulang]` — ~56px height. Tombol disabled + abu jika >15km.

**Activity Gym**: Parameter `?gymOnly=true` → filter bookings by category mengandung "gym"/"fitness"/"personal training". Judul berganti "Activity Gym".

**TrainingDetailModal — tombol aksi:**
- **Konfirmasi Selesai** (gold) — hanya saat `waiting_customer_confirm`.
- **Tambah Sesi** (biru `#3B82F6`) — hanya saat `upcoming`. Buka `TambahSesiModal` (bottom-sheet: `Calendar` react-native-calendars + chip slot dari `useTrainerAvailabilityRealtime`, lead-time 1 jam) → "Lanjut ke Pembayaran" navigate `/customer/booking?skipTnc=true`.
- **Ajukan Kendala** (merah `#EF4444`, outline) — kecuali `cancelled`/`completed`. Buka `ComplaintModal` (bottom-sheet: info auto read-only di `surfaceMuted`, TextInput kendala, grid upload foto maks 3 dengan thumbnail + tombol hapus). Tombol "Pesan Ulang" lama dihapus.

## Customer — Activity Gym & ikon Figma lintas layar

- **`app/customer/activity/index.tsx` dark-only.** Layar ini memakai palet shim `P`
  (bentuknya meniru `colors` dari `useTheme()`, isinya token `C`) plus konstanta
  `ACCENT` yang memetakan palet Accent Figma berpasangan main+surface. Jangan
  kembalikan ke `useTheme()`; sama seperti Gym Hub dan folder Home trainer, layar
  ini dikunci gelap.
- **Header & latar konsisten.** Setiap layar customer memakai `HeaderActions`
  (panah back Figma polos, tombol chat squircle) dengan `forceDark`, dan container
  terluarnya `{{ flex: 1, backgroundColor: C.bg }}`. Tidak ada lagi header custom
  berisi dua tombol lingkaran di dalam gradient.
- **Ikon.** Sumbernya `@lib/icons` (paket Figma
  `assets_Figma/Icon_Asset_My_Coach_ID/Coach`), bukan `react-native-heroicons`.
  Saat mengganti ikon di layar lama, impor dengan alias nama lama
  (`import { CrossIcon as XMarkIcon } from "@lib/icons"`) supaya JSX tidak perlu
  disentuh — kontrak propnya sama (`{size, color, style}`).
  Glyph tambahan yang digambar mengikuti gaya paket: `pause.svg`, `restart.svg`,
  `warning.svg`. Belum ada padanan Figma untuk grafik batang (`ChartBarIcon` di
  `ActivityChart.tsx` masih heroicons).
- **Responsif.** Ukuran font/ikon/padding memakai `cw()`, ritme vertikal `hp()`,
  lebar kartu `wp()`. Target sentuh minimal 44dp. Sheet bawah wajib menambahkan
  `useSafeAreaInsets().bottom` ke `paddingBottom`, dan tinggi layar dibaca lewat
  `useWindowDimensions()` (bukan `Dimensions.get()` tingkat modul) supaya benar
  setelah rotasi dan di split-screen.

## Customer Home Workout (pustaka gerakan)

- **Figur** (`components/customer/ExerciseAnimation.tsx`) berupa karakter
  bervolume: batang tubuh melebar di bahu & menyempit di pinggang, singlet emas,
  celana pendek, sepatu, rambut, bahu bulat, bayangan lantai. Lebar badan diukur
  tegak lurus tulang belakang — bukan dari jarak bahu kiri-kanan — supaya pose
  tampak samping (push-up, plank, crunch) tidak ter-render setipis garis.
- **Thumbnail di daftar DIAM** pada fase 0.5 (titik terdalam gerakan) dengan
  sorot otot menyala; animasi hanya berjalan di layar pemutar. Sembilan figur
  beranimasi serentak membuat daftar nge-lag karena tiap tick me-render ulang
  seluruh pohon SVG.
- **Animasi 3D** dipasang lewat Lottie: taruh `.json` di `assets/workouts/` dan
  daftarkan di `lib/workouts/media.ts`. Gerakan yang punya aset memakai Lottie,
  sisanya tetap figur vektor.

## Trainer Exercise Library (baru)
Fitur baru total (tabel `exercises`, lihat context-trainer.md), shared read-only library. List 2-kolom **tanpa foto** (kartu cuma nama+muscle group, sesuai Figma). Detail exercise: tiap step pakai **kotak placeholder ikon** (`TrainingIcon` gold di atas `C.primarySurface`, ukuran ~88x88) menggantikan foto asli — tidak ada foto latihan asli yang tersedia untuk di-seed, pola sama dengan foto stand-in di flow lain.

## Trainer Schedule & History (theme & header)
- **Header inline**: `trainer/history` & `trainer/schedule` memakai header back/chat **inline** (row dalam alur layout, `wp(11)` lingkaran, `colors.iconSurface`+`colors.border`), bukan `HeaderActions` floating absolute.
- **Detail sesi (schedule)**: daftar sesi pada bottom sheet menampilkan kartu per-sesi dengan tombol aksi sesuai status; sesi terkunci menampilkan alasan ("Selesaikan sesi sebelumnya/ yang berlangsung dulu").
- **Training history**: kartu per-sesi dikelompokkan ke section status; sesi selesai terpisah dari yang aktif; label "Sesi X/Y".
- **Gating verifikasi**: layar trainer yang butuh approved menampilkan empty-state gembok "Butuh Verifikasi" + tombol ke `/trainer/profile/verify`. Menu terkunci di dashboard memakai ikon `LockClosedIcon` + opacity redup.

## Customer Health Document (`app/customer/health-document/index.tsx`)
- Theme-aware via `useTheme()`, header inline `BackHeader`. Menampilkan kartu PAR-Q (pill jawaban hijau/oranye, blok "Perlu Perhatian" untuk jawaban "Ya") dan gaya hidup, plus meta "Diperbarui / oleh". Empty-state ramah bila belum ada data.

## Trainer — Akun, Home, dan Profile Setting (perbaikan QA batch 1)
- **Menu Akun** (`components/ui/ProfileScreen.tsx`, branch trainer): tiap baris menu wajib punya ikon kiri gold `#d6b25e` ukuran `wp(4.5)` (tablet `wp(2.2)`) sesuai Figma — Service Setting `ClipboardDocumentListIcon`, My Ratings `StarIcon`, Earnings `BanknotesIcon`, Saved Bank Account `BuildingLibraryIcon`, Change PIN `LockClosedIcon`, Address `MapPinIcon`, Profile Setting `Cog6ToothIcon`, Verify Account `ShieldCheckIcon`, Help & Support `QuestionMarkCircleIcon`, Privacy Policy `DocumentTextIcon`, Language `GlobeAltIcon`, Mode `Sun/MoonIcon`, Rate This App `HandThumbUpIcon`. Menu customer tidak berubah (masih tanpa ikon).
- Judul tab-root trainer (mis. "PROFILE") berada di luar `ScrollView`; beri `paddingBottom` (≈`hp(1.5)`) supaya baris pertama konten tidak terpotong tepat di bawah judul.
- **Kartu "Active Schedule Blocks"** (Home): surface `#312E24` + border `#E7CA6650`, judul gold, tiap baris = ikon kind + label + "Active until …" + pill "End" berborder merah `#E56D61`. Muncul hanya bila ada `trainer_schedule_blocks` yang belum lewat.
- **Tab pill Profile Setting** (`app/trainer/profile/edit.tsx`): row `ScrollView horizontal` (sesuai Figma — label tab pertama sengaja terpotong sebagian di tepi kiri saat scroll ke kanan), padding atas pakai `useHeaderContentTop(8)` (bukan hardcode `hp(12)`) supaya tidak clip di iOS. Pill rounded-rect `borderRadius:14` + `borderWidth:1` (bukan full-capsule tanpa border) — aktif = `backgroundColor:C.primarySurface`+`borderColor:C.primary`+teks `C.primary`, inaktif = `backgroundColor:C.surface`+`borderColor:C.border`+teks `C.textSecondary`. Catatan: versi sebelumnya sempat dipaksa `flexWrap` (2 baris) karena diduga ada bug render Fabric saat `ScrollView horizontal`+`borderWidth` dipakai bersamaan (label jadi sliver) — setelah live-test ulang di device, kombinasi ini aman; jangan kembalikan ke `flexWrap` kecuali bug itu terbukti muncul lagi.
- **Badge status booking** punya 2 varian: semua sesi belum dikonfirmasi = "Booking Confirmation" merah (`#E56D61`, surface `#302423`); sebagian sudah dikonfirmasi = "Pending Confirmation" oranye (`#E0974D`, surface `#2F2821`). Reschedule pending tetap merah "Rescheduling Confirmation".
- **Field di modal gelap** (mis. `ScheduleBlockModal`) tidak boleh pakai `colors.input` — di dark theme warnanya hampir sama dengan `colors.surface` kartu modal sehingga field terlihat "tanpa kotak". Pakai surface lebih terang (`#1F1F1F` dark / `#F1F1F1` light).
- **Kartu Service Setting**: ikon kategori = badge kecil `wp(8)` sejajar judul (bukan lingkaran setinggi kartu), ikon search di sisi kanan input.
- **Header layar form trainer** mengikuti Figma: `BackChatHeader` dengan prop `title` (teks kecil rata kiri di samping tombol back) + `hideChat` bila layar Figma-nya tidak punya ikon chat — bukan judul besar gold di tengah.

## Address Screens (customer & trainer)
- `ListAddress` & `AddressForm` theme-aware; judul memakai Bahasa Indonesia ("Alamat Saya", "Tambah Alamat", "Edit Alamat").
- Tombol simpan di `AddressForm` = gradient gold full-width tanpa ikon, dengan aksi "Batal" sebagai teks subtle di bawahnya.
- Modal pemilih wilayah (provinsi/kab/kec/desa) memiliki input pencarian dengan filter real-time + indikator jumlah hasil.

## Customer Area (Figma_Customer rebuild)

- **Bottom tab bar**: `components/ui/AppTabBar.tsx` (shared trainer+customer). Customer memakai **ikon outline** (`react-native-heroicons/outline`) sesuai Figma customer, trainer tetap solid. Tab aktif memakai gold Figma `#EFD36A` (bukan `#E7CA66` legacy), tab non-aktif `colors.subtext`. Surface `colors.surface` + garis atas `colors.border`, inset bawah lewat `SafeAreaView edges={["bottom"]}` — layar tab root **tidak boleh** memasang inset bawah lagi, cukup `TAB_BAR_SPACER_HEIGHT` sebagai padding konten.
- **Ikon kategori**: dipakai apa adanya dari `assets/icons/*.svg` lewat `lib/icons/categoryIcon.tsx`. Badge-nya sudah termasuk lingkaran + warna grup dari Figma, jadi **jangan** dibungkus lagi dengan lingkaran berwarna sendiri atau di-tint. Glyph UI di folder yang sama sudah diubah ke `currentColor` sehingga bisa diberi prop `color`.
- **Foto full-bleed**: aset Figma dikirim rasio 9:16 (setinggi layar). Pakai `ImageLayer` (`components/auth/AutoRotatingBackground.tsx`) yang memasang ukuran eksplisit dari `useWindowDimensions()` + `resizeMode="cover"`, lalu `LinearGradient` transparan ke `C.bg` di bagian bawah sebagai area teks — pola ini dipakai Onboarding & Sign In. **Jangan** memasang `StyleSheet.absoluteFill` pada `<Image>`: di RN Fabric itu tidak mengikat ukuran ke layar dan foto ter-render jauh lebih besar dari viewport.
- **Skala responsif**: `cw()` dari `lib/responsive.ts` untuk fontSize/ukuran ikon/padding/gap (clamp lebar referensi ke 480 supaya tidak meledak di tablet), `wp()` untuk lebar kartu/kolom, `hp()` untuk ritme vertikal, px tetap untuk hairline dan radius kecil.
- **PIN customer** memakai 4 kotak (`PinBoxInput length={4}`), trainer tetap 6. Keduanya memakai keyboard native lewat TextInput tersembunyi — tidak ada keypad custom.

## Customer — folder Figma "Home" (pass presisi)

- Semua layar folder ini **dark-only** memakai token `C`/`F` dari `components/auth/AuthTokens.ts`, dan headernya memakai `HeaderActions` dengan prop `forceDark` (panah back polos tanpa lingkaran + tombol chat squircle `borderRadius:16` berlatar `C.surface`, ikon Figma `back.svg`/`chat.svg`).
- **Padding horizontal layar = `cw(4.3)`** (16 dari lebar referensi Figma 375). Radius kartu `cw(3.2)`, jarak antar kartu `hp("1.4%")`.
- **Warna kategori** diambil dari `getCategoryAccent()` (`lib/icons/categoryIcon.tsx`): teks nama kategori memakai `main`, chip/badge memakai `surface`. Badge ikon kategori (SVG Figma) tetap tidak boleh di-tint atau dibungkus lingkaran tambahan.
- **Input angka/nominal wajib memakai keyboard bawaan perangkat** (`TextInput` + `keyboardType="number-pad"`). Keypad yang terlihat pada mockup Figma adalah keyboard sistem, bukan komponen yang harus digambar ulang — pengecualian hanya PIN (`PinBoxInput`, sudah native juga).
- **Ikon di luar paket Figma**: kalau sebuah glyph tidak ada di `assets/icons/`, buat SVG baru dengan gaya paket (viewBox rapi, `stroke="currentColor"`, `stroke-linecap="round"`) dan catat sebagai deviasi — jangan memakai heroicons di layar folder ini. Yang sudah dibuat: `coins.svg`, `package-session.svg`, `gift.svg`, `clock.svg`.
- **Kartu video** (`components/customer/VideoCard.tsx`): thumbnail rasio 4:3 radius `cw(2.2)`, chip coach (avatar + nama) menempel kiri-atas thumbnail, di bawahnya baris kategori berwarna + jumlah views, lalu judul 2 baris.

## Customer — folder Figma "Profile"

- Semua layar folder ini **dark-only** token `C`/`F`, header `HeaderActions … forceDark hideChat`, padding horizontal `cw(4.3)`, radius kartu `cw(3.2)`, jarak antar kartu `hp("1.4%")`.
- **Baris display + pencil** (Profile Setting): label kecil `C.textSecondary` di atas, value putih di bawah, ikon `edit.svg` gold di ujung kanan, **tanpa kotak/border**. Tap pencil membuka `components/ui/EditFieldModal.tsx` (bottom-sheet 1 field + Cancel/Save) — komponen shared trainer & customer.
- **Sheet pilihan** (Primary Goal, PAR-Q, Activities Preference, region picker): bottom-sheet `C.bg` radius `cw(6)`, header `← Judul ×`, breadcrumb pilihan induk memakai chip `C.primarySurface` + teks `C.primary` **kapital**, baris opsi kartu `C.surface`; state terpilih = **border gold + teks gold**, bukan fill gold. Sheet yang menyimpan data punya baris tombol `Cancel` (outline gold) + `Save` (solid gold); sheet cascading wilayah tidak (pilih = langsung lanjut).
- **Pill tab** (Help & Support): aktif `C.primarySurface` + teks `C.primary`, non-aktif `C.surface` + teks `C.textMuted`, radius `cw(2.2)`. Tidak ada kapsul gold solid.
- **Badge ikon transaksi/menu**: kotak radius kecil `C.primarySurface` dengan glyph `C.primary` — bukan lingkaran berwarna per-status.
- **Ikon di luar paket Figma** yang dibuat untuk folder ini (gaya paket: viewBox 768, `stroke="currentColor"`, `stroke-width` 64–72, round cap): `bookmark.svg`, `language.svg`, `download.svg`.
- **Gym Hub** memakai palette gelap tunggal `GYM_PALETTE` (token `C`) — layar ini tidak lagi mengikuti toggle light/dark, sama seperti folder Home trainer.

## Loading, Popup, dan Aksesibilitas (lintas role)

- **Loading bermerek** memakai `components/ui/CategoryLoader.tsx` (badge kategori Figma mengorbit + arc gold + ripple + glow). Ini standar untuk semua momen tunggu yang terasa lama: boot/sinkronisasi akun, callback OAuth, masuk Home, muat profil coach, muat daftar booking. **Jangan** pakai loader berlogo (`AppLoader`) untuk momen sinkronisasi akun lagi, dan jangan pakai `ActivityIndicator` polos untuk layar penuh — sisakan `ActivityIndicator` hanya untuk spinner kecil di dalam tombol/baris.
  - Ukuran default menyesuaikan sisi terpendek layar (clamp 150–230) supaya konsisten di HP, tablet, dan saat rotasi. Warna emas yang dipakai `#EFD36A` (Primary/Main), bukan `#E7CA66` legacy.
  - Wajib hormati *Reduce Motion* perangkat: animasi berhenti, informasi tetap tersampaikan.
- **Popup** wajib lewat `showAppAlert()` (`components/ui/AppAlert.tsx`), bukan `Alert.alert` native. Aturan tampilannya:
  - Lebar kartu `min(lebar layar - margin, 420)`, padding ikut `cw()`, menghormati safe-area atas/bawah.
  - Pesan panjang otomatis bisa di-scroll; kartu tidak boleh melewati tinggi layar.
  - Tombol ditumpuk vertikal begitu jumlahnya >2 atau ada label panjang — jangan paksa sebaris karena label seperti "Google Maps" akan terpotong di layar sempit.
  - Target sentuh minimal 48dp, teks tombol `maxFontSizeMultiplier` supaya font-scaling besar tidak merusak layout.
  - Backdrop dan tombol back Android hanya menutup dialog kalau ada aksi `cancel` (atau dialog satu tombol) — dialog konfirmasi destruktif tidak boleh bisa ditutup diam-diam.
- **Pesan lokasi di chat** ditampilkan sebagai kartu preview peta (non-interaktif) + baris label; seluruh kartu jadi tombol yang membuka pemilih aplikasi peta sesuai platform (Apple Maps/Google Maps di iOS, Google Maps/Gojek di Android).
- **Bar aksi sticky di bawah layar** wajib menambahkan `useSafeAreaInsets().bottom` ke `paddingBottom`; tanpa itu tombolnya tertimpa navigation bar Android.

## Trainer Profile Folder — pola tambahan (Figma_Trainer/Profile)

- **Kartu "kondisi tap-select" (Regular/Package Sessions, dsb.)**: card berisi judul+deskripsi, `borderColor: C.primary` + judul jadi warna gold saat aktif, `borderColor: C.border` + judul putih saat tidak aktif — dipakai untuk pilihan yang punya penjelasan teks, sebagai pengganti `Switch` toggle polos kalau Figma menunjukkan card deskriptif (bukan baris label+switch).
- **Pill durasi/pilihan tunggal (30/60/90 min, dsb.)**: state aktif = **border gold + fill sama dengan state tidak aktif** (`C.surface`/`C.surfaceAlt`), teks jadi gold. BUKAN fill solid gold dengan teks gelap — itu pola tombol utama (CTA), bukan pill pilihan.
- **Progress bar 3-segmen wizard** (`components/verify/VerifyProgressBar.tsx`): 3 bar tipis sejajar, segmen ≤ step aktif = `C.primary`, sisanya = `C.border`. Dipakai di alur Verify Your ID trainer; pola ini bisa dipakai ulang untuk wizard multi-step lain yang butuh progress indicator serupa (bukan dot-stepper, bukan angka).
- **Baris display+pencil (Profile Setting General tab)**: Label kecil abu-abu di atas, value putih bold di bawah, ikon pencil (`EditIcon`, `edit.svg`) di ujung kanan — TIDAK ada kotak/border di sekeliling value (beda dari `FieldRow` lama yang taruh value dalam kotak bordered). Tap pencil membuka bottom-sheet 1-field (`EditFieldModal`: label + TextInput + Cancel/Save), bukan edit inline langsung di halaman.
- **`lib/icons`'s `PinIcon` vs `components/auth/icons`'s `PinIcon`**: dua simbol beda modul, nama sama. `@lib/icons` punya `pin.svg` = ikon padlock/PIN keamanan; `@components/auth/icons` = heroicons `MapPinIcon` (lokasi asli). Untuk ikon lokasi/map-pin di layar baru, pakai `LocationIcon` (`@lib/icons`, dari `location.svg`) — JANGAN `PinIcon` dari `@lib/icons`.

---

## Documentation Sync Rule
Setiap kali ada perubahan pada script, tampilan, ataupun logika alur program, file dokumentasi ini ([design.md](design.md)), [context.md](context.md), dan [agents.md](agents.md) harus diperbarui agar selaras dengan perubahan tersebut.

## Responsif Tablet & "Ukuran Tampilan" (lintas role)

- `wp()/hp()` **bukan** lagi dari `react-native-responsive-screen`: `metro.config.js` meng-alias paket itu ke `lib/responsiveScreen.ts`, yang membatasi lebar acuan (`MAX_CONTENT_WIDTH = 560`) & tinggi acuan (`MAX_CONTENT_HEIGHT = 940`). Di HP hasilnya identik; di tablet/iPad UI tidak lagi "ngezoom". `cw()` (`lib/responsive.ts`) sudah clamp REF 480.
- Root layout (`app/_layout.tsx`) membungkus `<Stack>` dengan kolom `maxWidth: MAX_CONTENT_WIDTH` + `alignSelf: center` — di tablet konten terpusat, sisi kiri/kanan latar `C.bg`.
- **Tampilan & Ukuran** (persen, seperti pengaturan HP) — `lib/displayScale.ts` (AsyncStorage `display_prefs_v2`, migrasi dari `display_size_v1`): **Ukuran Layar** 85–125% (pengali `cw/wp/hp`, semua dimensi), **Ukuran Teks** 80–150% (pengali tambahan fontSize/lineHeight/letterSpacing lewat `lib/ScaledText.tsx`, menggantikan `Text` RN via alias Metro — hanya font yang di-set eksplisit ikut skala), **Ukuran Ikon** 80–150% (pengali `size` di `svgIcon()`). Layar `components/ui/DisplaySettingsScreen.tsx` (route `/customer/display` & `/trainer/display`, menu "Tampilan & Ukuran" di Akun/Profile) memakai chip persen + pratinjau live + Terapkan/Atur Ulang; Terapkan me-remount subtree root lewat `useDisplayKey()`. Perubahan alias Metro butuh `expo start --clear`.
- **Ikon**: seluruh app kini memakai paket Figma via `@lib/icons` (tidak ada lagi impor `react-native-heroicons`/`@expo/vector-icons`). Pengecualian: logo brand Google & Apple (`components/auth/icons.tsx`, SVG custom). Ikon baru bergaya paket: `check-circle, x-circle, info, eye, eye-off, settings, thumb-up, chart-bar, trophy, fire, phone, sun, moon`. Padanan kurang tepat (perlu mata desainer): `NoSymbol`→X, `Sparkles/LightBulb`→`LightingIcon`, `Fingerprint`→`LockSquare`, `card-outline`→`BankIcon`.
- **StatusTag** (`components/trainer/StatusTag.tsx`): pill oranye "Sedang Izin" (Block Time/Pause/Vacation, ketuk = akhiri) & abu "Libur" — Home, Akun, Coach Profile preview.

- **Alert vs Modal di iOS**: `Modal` RN dialihkan ke `lib/ScaledModal.tsx` (alias Metro) yang mencatat modal terbuka (`lib/modalStack.ts`). Di iOS, `showAppAlert()` saat ada modal terbuka dirender **inline di modal teratas** (`InlineAppAlert`) — iOS hanya bisa menampilkan satu Modal native. Android tetap memakai Modal terpisah. Host alert memakai `<Modal noTrack>`. Belum diverifikasi di perangkat iOS (hanya lewat flag paksa di Android).
