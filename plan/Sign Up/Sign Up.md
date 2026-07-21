# PLAN: Sign Up Screen

## FIGMA REFERENCE
`Figma_Trainer/Sign Up/Sign Up.png`

## SCREEN PURPOSE
Role selection screen — "MEMBERS" (Customer) atau "COACH" (Trainer). Digunakan saat registrasi pengguna baru untuk menentukan tipe akun.

## NAVIGATION CONTEXT
- **Masuk dari:** Welcome → "Create Account"
- **Keluar ke:** `/signup` (customer) atau `/signup/trainer-quiz` (trainer)

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi | Spesifikasi |
|--------|--------|-------------|
| Back button | top-left | arrow left |
| Image/Ilustrasi | center-top | dual role illustration |
| Title | below image | "Join as a coach or member" |
| Member Card | kiri | card with person icon, "MEMBERS" |
| Coach Card | kanan | card with coach icon, "COACH" |

### Warna
- Dark-only bg #000
- Cards: bg #1A1A1A, border gold tingan
- Selected card: border gold lebih tebal

## COMPONENT TREE
```
RoleSelectScreen
├── TouchableOpacity (back)
├── Image/Icon (dual role illustration)
├── Text "Choose your role"
├── View (cards row)
│   ├── TouchableOpacity (MEMBERS card)
│   │   ├── UserGroupIcon
│   │   ├── Text "MEMBERS"
│   │   └── Text "I want to find a coach"
│   └── TouchableOpacity (COACH card)
│       ├── AcademicCapIcon / StarIcon
│       ├── Text "COACH"
│       └── Text "I am a professional coach"
```

## IMPLEMENTATION PROMPT
```
Buat screen Sign Up / Role Select sesuai Figma_Trainer/Sign Up/Sign Up.png.

Screen pemilihan role: MEMBERS atau COACH.

Layout:
1. Back button top-left (arrow, gold)
2. Illustration center (icon dual role atau people icon) 80x80 gold
3. Title "Join as a coach or member" putih bold 22px centered
4. Subtitle "Choose your role to get started" #888 14px centered
5. Dua kartu side-by-side horizontal:
   - MEMBERS card: bg #1A1A1A, border radius 20, border gold 0.2
     - UserGroupIcon 32px gold
     - "MEMBERS" gold bold 16px
     - "I want to book a coach" #888 12px
   - COACH card: same style
     - AcademicCapIcon 32px gold
     - "COACH" gold bold 16px  
     - "I am a professional coach" #888 12px
   - Width: wp("42%") each
   - Selected: border gold 2px solid

WAJIB:
- Auth screen → dark-only
- Selection state visual (border berubah saat dipilih)
- Tekan salah satu → navigate ke form registrasi sesuai role
```
