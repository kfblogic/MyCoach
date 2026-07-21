# PLAN: Splash Screen

## FIGMA REFERENCE
`Figma_Trainer/Sign In/Splash Screen.png`

## SCREEN PURPOSE
Layar pertama saat aplikasi dibuka. Menampilkan logo dan animasi loading singkat sambil memeriksa session auth (login/non-login). Setelah selesai, routing otomatis ke Onboarding (jika pertama kali) atau Welcome (jika sudah pernah lihat onboarding).

## NAVIGATION CONTEXT
- **Masuk dari:** App boot (app/index.tsx → resolveBootPath)
- **Keluar ke:** `/onboarding` (first launch) atau `/welcome`
- Waktu tampil: maks ~2 detik

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi | Ukuran |
|--------|--------|--------|
| Background gradient | full screen | 100% width, 100% height |
| Logo MyCoach | center | 120x120 (wp("30%")) |
| App name "MyCoach" | below logo | fontSize: 24, fontWeight: 800 |
| Tagline (opsional) | below name | fontSize: 12, subtext color |
| Loading spinner/bar | bottom 20% | width: 40%, height: 3 |

### Warna
- Background: `colors.gradient` (dari ThemeContext)
- Logo: gold accent `#D6B24E` atau putih
- Text: `colors.text`
- Loading: gold accent `#D6B24E`

### Typography
- App name: Inter/Open Sauce, Bold, 24px
- Tagline: Inter, Regular, 12px → `colors.subtext`
- Font loading: expo-google-fonts (Inter)

## COMPONENT TREE
```
SplashScreen
├── LinearGradient (colors.gradient)
│   ├── View (flex-1, justify-center, items-center)
│   │   ├── Image/Icon (Logo MyCoach)
│   │   │   - source: assets/logo.png atau heroicons
│   │   │   - size: wp("30%")
│   │   ├── Text ("MyCoach")
│   │   │   - color: colors.accent
│   │   │   - fontSize: wp("6%"), fontWeight: 800
│   │   └── Text (tagline optional)
│   └── View (absolute, bottom: hp("10%"))
│       └── ActivityIndicator (color: colors.accent)
```

## THEME COMPLIANCE
- Menggunakan `useTheme()` → `colors.gradient` untuk background
- Semua text menggunakan `colors.text` / `colors.subtext`
- Ikon/logo menggunakan `colors.accent`

## RESPONSIVE SPECS
- Logo: `wp("30%")` max 150px
- Vertical centering dengan flexbox
- Bottom loading: `hp("10%")` dari bottom

## EXISTING FILE REFERENCE
`app/index.tsx` — Sudah ada implementasi splash screen dengan:
- Animated loader spinner
- resolveBootPath logic
- Font loading via expo-font
- Transition ke route tujuan

## IMPLEMENTATION PROMPT
```
Buat ulang screen Splash Screen sesuai Figma_Trainer/Sign In/Splash Screen.png.

Screen ini adalah entry point aplikasi MyCoach (trainer version). 
Gunakan komponen-komponen berikut:
- LinearGradient dengan colors.gradient dari useTheme()
- Logo MyCoach (bisa dari Image asset atau icon heroicons)
- Text "MyCoach" dengan warna colors.accent, fontSize wp("6%"), bold
- ActivityIndicator dengan warna colors.accent di bagian bawah

Screen berlangsung singkat (~1-2 detik) lalu auto-redirect:
- Jika tidak ada session → /onboarding
- Jika ada session → /trainer

Gunakan Animated API atau Reanimated untuk fade-in logo.
Durasi animasi: 800ms.

WAJIB:
- Gunakan useTheme() untuk dynamic colors
- widthPercentageToDP (wp), heightPercentageToDP (hp) untuk semua ukuran
- Tidak ada navbar/header
- Full screen gradient background
```
