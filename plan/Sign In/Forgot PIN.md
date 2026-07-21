# PLAN: Forgot PIN Screen

## FIGMA REFERENCE
- `Figma_Trainer/Sign In/Forgot PIN.png`
- `Figma_Trainer/Sign In/Forgot PIN-1.png`

## SCREEN PURPOSE
Flow lupa PIN. Meminta user memasukkan email/phone untuk menerima link reset PIN, kemudian mengirim OTP verifikasi.

## NAVIGATION CONTEXT
- **Masuk dari:** Sign In → "Forgot PIN" atau Input PIN → "Forgot PIN?"
- **Keluar ke:** OTP screen atau kembali ke Sign In

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi | Spesifikasi |
|--------|--------|-------------|
| Back button | top-left | icon arrow |
| Icon/Illustration | center-top | lock/security icon 64x64 |
| Title | below icon | "Forgot PIN" bold 22px |
| Subtitle | below title | instruction text 14px |
| Email/Phone Input | center | height hp("6.5%"), borderRadius 14 |
| Send Button | below input | gold bg, text hitam, bold |
| Back to Login link | bottom | text gold |

### Warna
- Dark-only background #000
- Gold #D6B24E untuk aksen
- Text putih
- Input bg #1A1A1A

## COMPONENT TREE
```
ForgotPINScreen
├── View
│   ├── TouchableOpacity (back)
│   ├── LockClosedIcon (64x64, gold)
│   ├── Text "Forgot PIN"
│   ├── Text instructions
│   ├── TextInput (email/phone)
│   ├── TouchableOpacity "Send OTP" (gold button)
│   └── TouchableOpacity "Back to Login"
```

## IMPLEMENTATION PROMPT
```
Buat screen Forgot PIN sesuai Figma_Trainer/Sign In/Forgot PIN.png.

Screen lupa PIN dengan flow send OTP ke email/phone.

Layout:
1. Back button top-left
2. Lock icon (heroicons LockClosedIcon) 64x64 gold centered
3. Title "Forgot PIN" putih bold 22px
4. Subtitle "Enter your registered email or phone number to receive a password reset OTP" #888 14px
5. Input email/phone: bg #1A1A1A, border gold 0.2, borderRadius 14, placeholder "Email or phone number"
6. Send OTP button: full width, gold bg #D6B24E, hitam bold 16px, height hp("6.5%")
7. "Back to Login" gold link

WAJIB:
- Validasi input tidak kosong
- Loading state saat send OTP
- Success → otomatis navigate ke OTP screen
- Error handling dengan Alert
```
