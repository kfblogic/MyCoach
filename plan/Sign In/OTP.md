# PLAN: OTP Verification Screen

## FIGMA REFERENCE
`Figma_Trainer/Sign In/OTP.png`

## SCREEN PURPOSE
Verifikasi kode OTP 6-digit yang dikirim ke email/phone user. Digunakan di berbagai flow: forgot password, registrasi, verifikasi akun.

## NAVIGATION CONTEXT
- **Masuk dari:** Forgot PIN, Sign Up, atau flow verifikasi
- **Keluar ke:** Reset password screen / berhasil verifikasi

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi | Spesifikasi |
|--------|--------|-------------|
| Back button | top-left | 40x40 rounded |
| OTP Input boxes | center | 6 boxes, 44x52, border bottom gold |
| Title | above input | "OTP Verification" |
| Timer | below input | countdown 60s, gold |
| Resend link | below timer | after timer habis |
| Verify button | below | gold bg, full width |

### Warna
- Box empty: border #444
- Box filled: border gold, text gold
- Timer: gold text

## COMPONENT TREE
```
OTPScreen
├── TouchableOpacity (back)
├── Text "OTP Verification"
├── Text (sent to message)
├── View (otp boxes row)
│   └── TextInput[] 6x (single digit each)
├── Text (timer countdown)
├── TouchableOpacity "Resend OTP" (disabled until timer habis)
└── TouchableOpacity "Verify" (gold button)
```

## IMPLEMENTATION PROMPT
```
Buat screen OTP Verification sesuai Figma_Trainer/Sign In/OTP.png.

6-digit OTP input dengan auto-advance antar field.

Layout:
1. Back button gold icon
2. Title "OTP Verification" putih bold 22px
3. Subtitle "Enter the OTP sent to your email" #888 14px
4. 6 OTP input boxes horizontal:
   - Masing-masing: 44x52, border bottom 2px
   - Empty: border #444
   - Filled: border gold, text gold center bold 20px
   - Auto-advance ke next box saat terisi
   - Auto-backspace ke prev box saat dihapus
5. Timer: "Resend code in 00:30" gold
6. "Resend OTP" link (aktif setelah timer 0)
7. Verify button: gold bg, hitam bold, full width, height hp("6.5%")

WAJIB:
- Auto-submit saat 6 digit terisi
- Paste support (clipboard)
- Haptic feedback tiap digit
- Timer countdown dari 60 detik
- Loading state verify
```
