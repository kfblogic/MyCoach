# PLAN: Sign In Screen

## FIGMA REFERENCE
`Figma_Trainer/Sign In/Sign In.png`

## SCREEN PURPOSE
Login screen untuk trainer yang sudah memiliki akun. Form input email/phone + password, opsi "Remember Me", link "Forgot Password?", dan tombol Login. Juga menyediakan opsi login dengan Google/Apple.

## NAVIGATION CONTEXT
- **Masuk dari:** Welcome screen (tombol "Login")
- **Keluar ke:** `/trainer` (berhasil login) atau `/forgotpassword`
- **Alternate:** Register link ke `/signup/role`

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi | Spesifikasi |
|--------|--------|-------------|
| Back button | top-left | icon arrow-left, padding 12px |
| Title "Sign In" | top area | fontSize: wp("6%"), bold |
| Subtitle | below title | fontSize: 13, subtext |
| Email/Phone Input | middle | height: hp("6.5%"), borderRadius: 16, bg: #1A1A1A |
| Password Input | below email | same style + eye toggle |
| Remember Me checkbox | below password | row, checkbox custom gold |
| Forgot Password link | right of remember | text gold |
| Login Button | below | height: hp("6.5%"), bg: gold, full width margin |
| Divider "or continue with" | below login | row with lines |
| Google & Apple buttons | below divider | icon + text, outline style |
| Register link | bottom | "Don't have account? Register" |

### Warna
- Background: #000 (auth dark-only)
- Input bg: #1A1A1A, border: rgba(214,178,94,0.2)
- Input text: #FFFFFF
- Placeholder: #666
- Gold accent: #D6B24E
- Button text (Login): #000000
- Error text: #FF4444

### Typography
- Title: Bold, 24px
- Input: Regular, 15px
- Button: Bold, 16px
- Links: Medium, 13px
- Divider text: Regular, 12px, #666

## COMPONENT TREE
```
SignInScreen
├── ScrollView/KeyboardAvoidingView
│   ├── View (header)
│   │   ├── TouchableOpacity (back)
│   │   │   └── ArrowLeftIcon
│   │   ├── Text "Sign In"
│   │   └── Text "Welcome back! Please enter your credentials"
│   ├── View (form)
│   │   ├── TextInput (Email/Phone)
│   │   │   - placeholder: "Email or Phone Number"
│   │   │   - keyboardType: email-address
│   │   ├── TextInput (Password)
│   │   │   - placeholder: "Password"
│   │   │   - secureTextEntry toggle with eye icon
│   │   ├── View (remember + forgot row)
│   │   │   ├── TouchableOpacity (checkbox)
│   │   │   │   └── View (custom checkbox gold/transparent)
│   │   │   │   └── Text "Remember Me"
│   │   │   └── TouchableOpacity "Forgot Password?"
│   │   └── TouchableOpacity (Login)
│   │       └── Text "Login"
│   ├── View (divider)
│   │   ├── View (line)
│   │   ├── Text "or continue with"
│   │   └── View (line)
│   ├── View (social buttons)
│   │   ├── TouchableOpacity (Google)
│   │   └── TouchableOpacity (Apple)
│   └── View (register link)
│       ├── Text "Don't have an account?"
│       └── TouchableOpacity "Register"
```

## DIMENSIONS & SPACING
- Form padding horizontal: `wp("6%")`
- Input height: `hp("6.5%")`, min 48px
- Border radius inputs & button: 16px
- Gap antar elemen form: 16px
- Divider: 2px line height, width 30% each side

## THEME COMPLIANCE
- Auth screen → dark-only, jangan panggil useTheme()
- Background #000, konsisten dengan seluruh auth flow

## RESPONSIVE SPECS
- Input width: 100% - padding (otomatis)
- Button width: 100% (dalam padding container)
- Social button width: 48% each (side by side)

## EXISTING FILE REFERENCE
`app/(auth)/sign-in/index.tsx` — implementasi existing

## IMPLEMENTATION PROMPT
```
Buat ulang screen Sign In sesuai Figma_Trainer/Sign In/Sign In.png.

Screen untuk login trainer dengan form email/phone + password.

Layout (scrollable, keyboard-avoiding):
1. Header:
   - Back button (arrow left icon, warna putih, bg #1A1A1A rounded-full 40x40)
   - Title "Sign In" putih bold 24px
   - Subtitle "Welcome back! Please sign in to continue." #888 13px

2. Form:
   - Email/Phone Input: bg #1A1A1A, border gold 0.2 opacity, borderRadius 16, height hp("6.5%"), 
     paddingLeft 16, placeholder "Email or phone number", color putih
   - Password Input: same style, dengan eye icon toggle (kanan) untuk show/hide password
   - Remember Me: row (checkbox kotak gold custom + text putih 13px)
   - Forgot Password: text gold, align right, tekan → /forgotpassword
   - Login Button: full width, bg gold #D6B24E, text hitam bold 16px, height hp("6.5%"), borderRadius 16

3. Divider: "or continue with" di tengah, two horizontal lines #333

4. Social login:
   - Google: outline (border #333, bg transparan) → icon Google + text "Google"
   - Apple: same style → icon Apple + text "Apple"
   - Masing-masing width 48%, height hp("5.5%"), borderRadius 14

5. Bottom:
   - "Don't have an account?" text #666
   - "Register" link gold → /signup/role

WAJIB:
- Auth screen → dark-only, NO useTheme()
- KeyboardAvoidingView + ScrollView
- Loading state di button Login
- Error message handling (invalid email/password)
- Form validation: email format, password min 6 chars
```
