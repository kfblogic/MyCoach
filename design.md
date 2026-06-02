# MyCoach Design Guidelines & System

This file defines the styling rules, fonts, color tokens, and layout guidelines for the MyCoach application, including support for light and dark themes.

## Styling Engine
- The project uses **Tailwind CSS** integrated via **NativeWind (v4)**.
- Base configurations are managed in [`tailwind.config.js`](tailwind.config.js) and applied globally in [`global.css`](global.css).

## Typography
- **Core Font Family:** `Moul_400Regular` (from `@expo-google-fonts/moul`).
  - Loaded dynamically in root `_layout.tsx`.
  - Defined in Tailwind as `font-moul`.

## Color System

### Brand Theme Colors
- **gold0:** `#E7CA66` (Primary accents, highlight buttons)
- **gold1:** `#C79B44` (Middle accents, active state borders)
- **gold2:** `#BA8D3A` (Darker accents, pressed states)
- **coal:** `#0a0a0a` (Default dark background base)
- **coalDark:** `#000000` (Pitch black background base)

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

#### 3. Auth, Login & Signup Screens Theming Standards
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

#### 4. Trainer Area Theming Standards
- Trainer route layouts and full-screen trainer pages must use `colors.gradient` from `useTheme()` instead of hardcoded dark gradients.
- Trainer cards, form panels, chat surfaces, modals, and picker overlays should use shared theme tokens from `ThemeContext`: `surface`, `surfaceAlt`, `surfaceMuted`, `border`, `input`, `placeholder`, `iconSurface`, and `shadow`.
- Trainer dashboard cards, availability forms, specialization cards/modals, chat list/chat room surfaces, profile verification, withdrawal, certificate, notification, calendar, and training-finish backgrounds must keep the gold accent while switching readable surfaces and text between light and dark modes.
- In light mode, trainer cards use white or soft-gray surfaces with charcoal text and subtle neutral borders. In dark mode, trainer cards use charcoal/black surfaces with gold-tinted borders and white or gray text.
- Trainer address management, privacy policy menus, certificate upload, bank configuration, verification data, FAQ, and customer service screens must not keep hardcoded dark panels in light mode. Inputs, pickers, modal cards, list cards, and empty states should use `colors.input`, `colors.surface`, `colors.surfaceMuted`, `colors.border`, `colors.text`, `colors.subtext`, and `colors.placeholder`.
- Shared menu rows such as `MenuItem` must resolve their default label color from the active theme. Only pass an explicit `textColor` for semantic exceptions such as destructive actions or warning states.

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

## Customer Gym Hub — Timeline Latihan (`app/customer/gym/index.tsx`)
- Timeline latihan **digabung per paket (booking)**: 1 kartu `PackageCard` per booking, bukan per-sesi. Kartu menampilkan kategori, trainer, **1 badge status agregat** (prioritas: waiting_customer_confirm → in_progress → ongoing → pending_confirmation → upcoming), chip jadwal & alamat, dan bar **"Progres paket X/Y selesai"** berwarna **netral/emas** (`palette.accent`) — bukan warna status sesi, agar tidak ambigu.
- Tombol **"Lihat detail N sesi"** membuka rincian tiap sesi (nomor, tanggal • jam, pill status per-sesi via `statusInfo`); booking dengan status beda ditandai "status campuran". Baris sesi aktif bisa ditekan untuk membuka detail/laporan sesi.

## Trainer Schedule & History (theme & header)
- **Header inline**: `trainer/history` & `trainer/trainercalendar` memakai header back/chat **inline** (row dalam alur layout, `wp(11)` lingkaran, `colors.iconSurface`+`colors.border`), bukan `HeaderActions` floating absolute.
- **Detail sesi (schedule)**: daftar sesi pada bottom sheet menampilkan kartu per-sesi dengan tombol aksi sesuai status; sesi terkunci menampilkan alasan ("Selesaikan sesi sebelumnya/ yang berlangsung dulu").
- **Training history**: kartu per-sesi dikelompokkan ke section status; sesi selesai terpisah dari yang aktif; label "Sesi X/Y".
- **Gating verifikasi**: layar trainer yang butuh approved menampilkan empty-state gembok "Butuh Verifikasi" + tombol ke `/trainer/profile/verify`. Menu terkunci di dashboard memakai ikon `LockClosedIcon` + opacity redup.

## Customer Health Document (`app/customer/health-document/index.tsx`)
- Theme-aware via `useTheme()`, header inline `BackHeader`. Menampilkan kartu PAR-Q (pill jawaban hijau/oranye, blok "Perlu Perhatian" untuk jawaban "Ya") dan gaya hidup, plus meta "Diperbarui / oleh". Empty-state ramah bila belum ada data.

## Address Screens (customer & trainer)
- `ListAddress` & `AddressForm` theme-aware; judul memakai Bahasa Indonesia ("Alamat Saya", "Tambah Alamat", "Edit Alamat").
- Tombol simpan di `AddressForm` = gradient gold full-width tanpa ikon, dengan aksi "Batal" sebagai teks subtle di bawahnya.
- Modal pemilih wilayah (provinsi/kab/kec/desa) memiliki input pencarian dengan filter real-time + indikator jumlah hasil.

---

## Documentation Sync Rule
Setiap kali ada perubahan pada script, tampilan, ataupun logika alur program, file dokumentasi ini ([design.md](design.md)), [context.md](context.md), dan [agents.md](agents.md) harus diperbarui agar selaras dengan perubahan tersebut.
