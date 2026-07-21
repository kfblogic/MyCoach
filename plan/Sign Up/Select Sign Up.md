# PLAN: Select Sign Up Method Screen

## FIGMA REFERENCE
`Figma_Trainer/Sign Up/Select Sign Up.png`

## SCREEN PURPOSE
Memilih metode registrasi: Email, Google, atau Apple. Disajikan setelah memilih role.

## NAVIGATION CONTEXT
- **Masuk dari:** Role Select
- **Keluar ke:** Form registrasi (email) atau OAuth flow

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi |
|--------|--------|
| Back | top-left |
| Icon | center-top |
| Title | center |
| Email button | center |
| Google button | center |
| Apple button | center |
| Login link | bottom |

## IMPLEMENTATION PROMPT
```
Buat screen Select Sign Up Method sesuai Figma_Trainer/Sign Up/Select Sign Up.png.

Layout:
1. Back button top-left
2. Illustration icon 72x72 gold centered
3. Title "Create Your Account" putih bold 22px
4. Subtitle "Choose a sign up method" #888 14px
5. Tiga tombol metode registrasi vertical:
   - "Sign up with Email" — gold bg, hitam text, icon envelope
   - "Sign up with Google" — outline style, icon Google, putih text
   - "Sign up with Apple" — outline style, icon Apple, putih text
   - Masing-masing: full width (dalam padding), height hp("6.5%"), borderRadius 16
6. Bottom: "Already have an account? Sign In" link gold

WAJIB:
- Dark-only
- Loading state saat OAuth
```
