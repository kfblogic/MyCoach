# PLAN: Profile Screen (Menu)

## FIGMA REFERENCE
`Figma_Trainer/Profile/Profile.png`

## SCREEN PURPOSE
Menu utama profile trainer — daftar opsi pengaturan: Edit Profile, Bank, Certificates, Videos, Verification, Privacy, Help.

## NAVIGATION CONTEXT
- **Masuk dari:** Home → Settings icon
- **Route:** `/trainer/profile`
- **Keluar ke:** Sub-screens (edit, bank, certificates, etc.)

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi |
|--------|--------|
| Header | top: back + "Profile" |
| Profile card | below header: avatar, name, role, verification badge |
| Menu list | ScrollView: icon + label + arrow |

### Menu Items
1. Edit Profile → /trainer/profile/edit
2. My Earnings → /trainer/withdraw
3. My Ratings → review list
4. Service Settings → /trainer/specializations
5. Certificates → /trainer/certificate
6. Bank Account → /trainer/bankconfig
7. Videos → video management
8. Privacy Settings → /trainer/profile/privacy
9. Help & Support → FAQ
10. Verify Identity → /trainer/profile/verify

## COMPONENT TREE
```
ProfileMenuScreen
├── LinearGradient
│   ├── Header: back + "Profile" gold
│   ├── Profile Card
│   │   ├── Avatar 80x80
│   │   ├── Name bold
│   │   ├── Role "Trainer"
│   │   └── Verification badge
│   ├── Menu List (ScrollView)
│   │   ├── MenuItem[] (icon gold + label putih + arrow right)
│   │   └── Divider
│   └── Logout button (red)
```

## IMPLEMENTATION PROMPT
```
Buat screen Profile Menu sesuai Figma_Trainer/Profile/Profile.png.

LAYOUT:
1. Header: back button + "Profile" gold bold
2. Profile card:
   - Avatar 80x80 rounded gold border
   - Name putih bold 20px
   - "Trainer" role #888
   - Verification badge (realtime)
   - Tap → /trainer/profile/edit
3. Menu items (masing-masing: icon gold 22px, label putih 15px, arrow right):
   - Edit Profile → /trainer/profile/edit
   - My Earnings → /trainer/withdraw
   - My Ratings → review screen
   - Service Settings → /trainer/specializations
   - Certificates → /trainer/certificate
   - Bank Account → /trainer/bankconfig
   - Videos → video management
   - Privacy Settings → /trainer/profile/privacy
   - Help & Support → FAQ
   - Verify Identity → /trainer/profile/verify
4. Logout button: bg red gelap, text merah, rounded-xl

WAJIB:
- Theme-aware
- Data profil realtime
- Verification badge dinamis
```
