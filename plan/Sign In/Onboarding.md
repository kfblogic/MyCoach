# PLAN: Onboarding Screen

## FIGMA REFERENCE
- `Figma_Trainer/Sign In/Onboarding.png` (Slide 1)
- `Figma_Trainer/Sign In/Onboarding-1.png` (Slide 2)
- `Figma_Trainer/Sign In/Onboarding-2.png` (Slide 3)

## SCREEN PURPOSE
3-slide carousel pengenalan fitur aplikasi untuk pengguna baru (first launch only). Setiap slide memiliki ilustrasi, judul, deskripsi, dan dot indicator. Slide ketiga memiliki tombol "Get Started" yang mengarah ke Welcome screen.

## NAVIGATION CONTEXT
- **Masuk dari:** Splash Screen (first launch)
- **Keluar ke:** `/welcome` (setelah slide 3 → tekan "Get Started")
- **Swipe:** Horizontal swipe antar slide

## VISUAL DESIGN SPECS

### Layout (per slide)
| Elemen | Posisi | Spesifikasi |
|--------|--------|-------------|
| Ilustrasi Image | top 15% | width: wp("70%"), height: hp("35%"), resizeMode: contain |
| Dot indicator | below illustration | 3 dots, active: gold, inactive: gray |
| Judul | below dots | fontSize: wp("5.5%"), bold, text center |
| Deskripsi | below judul | fontSize: wp("3.5%"), subtext, text center, paddingHorizontal: wp("8%") |
| Skip button | top-right | fontSize: 14, subtext |
| Next / Get Started button | bottom 10% | lebar: wp("80%"), height: hp("6%"), borderRadius: 50 |

### Warna
- Background: dark mode solid (#000 atau #0D0D0D) — auth screens dark-only
- Ilustrasi: full color image
- Dot active: `#D6B24E` / gold
- Dot inactive: `#333` atau `rgba(255,255,255,0.2)`
- Judul: `#FFFFFF`
- Deskripsi: `#A0A0A0`
- Button: gold `#D6B24E` dengan text hitam
- Skip: `#666`

### Typography
- Judul: Inter/Open Sauce, Bold, 22px
- Deskripsi: Inter, Regular, 14px
- Button: Inter, Bold, 16px
- Skip: Inter, Medium, 14px

## COMPONENT TREE
```
OnboardingScreen
├── View (flex-1, bg-black)
│   ├── TouchableOpacity "Skip" (absolute top-right)
│   │   └── Text "Skip"
│   ├── FlatList/PagerView (horizontal, pagingEnabled)
│   │   └── Slide[]
│   │       ├── Image (illustrasi)
│   │       ├── View (dot indicators)
│   │       │   └── View[] (3 dots, active/inactive)
│   │       ├── Text (judul)
│   │       └── Text (deskripsi)
│   └── View (absolute bottom)
│       └── TouchableOpacity (Next / Get Started)
│           └── Text
```

## DIMENSIONS & SPACING
- Horizontal padding slides: `wp("6%")`
- Gap between elements: 16-20px
- Illustration height: `hp("35%")`
- Button width: `wp("80%")`, height: `hp("6.5%")`
- Border radius button: 50 (full pill)

## THEME COMPLIANCE
- **Auth screen → dark-only**: tidak menggunakan `useTheme()`
- Background: `#000000` atau `#0D0D0D`
- Semua text putih/abu-abu
- Menggunakan AuthTokens (C / F) untuk warna konstan

## RESPONSIVE SPECS
- Illustration: `hp("35%")`, jangan terlalu besar
- Text: `wp("5.5%")` untuk judul, `wp("3.5%")` untuk deskripsi
- Button width: `wp("80%")` — tidak full width agar ada padding

## EXISTING FILE REFERENCE
`app/(auth)/onboarding/index.tsx` — Sudah ada implementasi dengan 3 slides

## IMPLEMENTATION PROMPT
```
Buat ulang screen Onboarding sesuai Figma_Trainer/Sign In/Onboarding.png dan varian -1, -2.

Ini adalah 3-slide carousel untuk first-time user onboarding. 

Data slides (3 items):
1. Ilustrasi gym/coach — "Welcome to MyCoach" — "Your personal training journey starts here"
2. Ilustrasi schedule — "Manage Your Schedule" — "Easily manage your training sessions"
3. Ilustrasi community — "Connect with Trainers" — "Find the best trainers for your goals"

Spesifikasi layout per slide:
- Image: center, width wp("70%"), height hp("35%"), resizeMode contain
- Dot indicator: 3 dots horizontal, active gold (#D6B24E), inactive gray (#444)
- Judul: putih, fontSize wp("5.5%"), fontWeight 800, textAlign center
- Deskripsi: #A0A0A0, fontSize wp("3.5%"), textAlign center, paddingHorizontal wp("8%")
- Skip button: absolute top-right, padding 16px, text #888
- Button bottom: jika slide<3 → "Next" icon arrow, jika slide=3 → "Get Started" gold bg, hitam text

WAJIB:
- Auth screen → dark-only, jangan panggil useTheme()
- Background: #000000 solid
- Gunakan Animated.FlatList dengan pagingEnabled untuk swipe horizontal
- Dot indicator animasi mengikuti scroll position (Animated.View translateX)
- Skip button hanya muncul di slide 1 & 2
```
