# PLAN: Input PIN Screen

## FIGMA REFERENCE
`Figma_Trainer/Sign In/Input PIN.png`

## SCREEN PURPOSE
Meminta user memasukkan PIN 6-digit untuk verifikasi atau login cepat. Alternatif dari password biasa. Digunakan setelah user memilih opsi "Login with PIN" atau untuk konfirmasi transaksi.

## NAVIGATION CONTEXT
- **Masuk dari:** Sign In (opsi PIN) atau dari menu profile settings
- **Keluar ke:** `/trainer` (berhasil) atau kembali ke Sign In

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi | Spesifikasi |
|--------|--------|-------------|
| Title | top | "Enter PIN" fontSize: 22, bold |
| Subtitle | below title | "Enter your 6-digit PIN to continue" |
| PIN Dots | center | 6 bulatan, diameter 14px, active: gold, inactive: #333 |
| Hidden Input | behind dots | auto-focus, numeric keyboard |

### Warna
- Background: #000 (auth dark-only)
- Dots active: #D6B24E (gold), filled
- Dots inactive: outline #444 atau bg #1A1A1A
- Title: #FFFFFF
- Subtitle: #888

### Typography
- Title: Bold, 22px
- Subtitle: Regular, 14px
- PIN digit: Bold, 20px (terlihat di dot)

## COMPONENT TREE
```
InputPINScreen
├── View (flex-1, bg-black)
│   ├── TouchableOpacity (back)
│   │   └── ArrowLeftIcon
│   ├── Text "Enter PIN"
│   ├── Text "Enter your 6-digit PIN to continue"
│   ├── View (pin dots row)
│   │   └── View[] 6x (circle, filled/unfilled)
│   ├── TextInput (hidden, autoFocus, keyboardType: numeric, maxLength: 6)
│   └── TouchableOpacity "Forgot PIN?"
│       └── Text gold
```

## DIMENSIONS & SPACING
- Pin dot diameter: 14px
- Gap antar dot: 12px
- Form vertical gap: 24px
- Back button: 40x40, rounded-full

## THEME COMPLIANCE
- Dark-only (auth screen)

## RESPONSIVE SPECS
- PIN dots: gunakan fixed size (14-16px) saja
- Layout vertikal terpusat

## IMPLEMENTATION PROMPT
```
Buat screen Input PIN sesuai Figma_Trainer/Sign In/Input PIN.png.

Screen untuk memasukkan PIN 6-digit keamanan.

Layout:
1. Back button (arrow left) absolute top-left
2. Title "Enter PIN" putih bold 22px, centered
3. Subtitle "Enter your 6-digit PIN to continue" #888 14px, centered
4. 6 PIN dots (circles) horizontal centered
   - Filled: bg gold #D6B24E
   - Empty: border #444, bg transparan
5. Hidden TextInput (autoFocus, numeric, maxLength 6, opacity 0)
6. "Forgot PIN?" link gold

WAJIB:
- Auto-focus input saat screen mount
- Submit otomatis saat 6 digit terisi
- Haptic feedback on each digit
- Wrong PIN → shake animation + error message
```
