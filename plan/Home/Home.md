# PLAN: Trainer Home Dashboard

## FIGMA REFERENCE
`Figma_Trainer/Home/Home.png`

## SCREEN PURPOSE
Main dashboard trainer setelah login. Menampilkan stats, profil, quick access menu, jadwal hari ini, customer baru, dan chart income mingguan.

## NAVIGATION CONTEXT
- **Masuk dari:** Login / after splash (default route untuk trainer)
- **Keluar ke:** Semua sub-screen (Profile, Schedule, History, dll)
- **Route:** `/trainer`

## VISUAL DESIGN SPECS

### Layout (ScrollView vertical)
| Section | Posisi | Tinggi |
|---------|--------|--------|
| Header (welcome + icons) | top | ~80px |
| Stats Cards (Points, Sessions, Customers) | below header | ~100px |
| Profile Overview Card | below stats | ~200px |
| Quick Access Grid (6 menu items) | below profile | ~250px |
| Today's Session | below quick access | ~120px |
| New Customers | below today | ~200px |
| Weekly Income Chart | bottom | ~280px |

### Warna
- Background: `colors.gradient` (light/dark mode)
- Gold accent: `#D6B24E` / `#E7CA66`
- Cards: `colors.surface` + border `colors.border`
- Text: `colors.text` / `colors.subtext`

### Header Detail
- Left: "Welcome back," + firstName gold
- Right: 4 icon buttons (Settings, Notifications, Agreement, Guide)
- Icons: bg `colors.iconSurface`, border `colors.border`, rounded-full

### Stats Cards
- 3 cards horizontal (Points, Sessions, Customers)
- Each: icon in gold-tinted bg, value in gold bold, label subtext
- Tap → navigate ke screen masing-masing

### Quick Access Grid
- 2 columns, 3 rows
- Icons: Chat, History, Schedule, Availability, Customer Health
- Locked items (jika belum verified): reduced opacity + lock icon

## COMPONENT TREE
```
TrainerHomeScreen
├── LinearGradient (colors.gradient)
│   └── ScrollView (RefreshControl)
│       ├── Header
│       │   ├── Text "Welcome back," (subtext)
│       │   ├── Text firstName (gold bold 22px)
│       │   └── View (icons row)
│       │       ├── Settings icon (→ /trainer/profile)
│       │       ├── Notification icon (→ /trainer/notification) + badge
│       │       ├── Agreement icon (modal)
│       │       └── Guide icon (copilot)
│       ├── Stats Row
│       │   ├── Points Card (→ /trainer/withdraw)
│       │   │   ├── StarIcon in gold bg
│       │   │   ├── Text value (gold bold)
│       │   │   └── Text "Points"
│       │   ├── Sessions Card (→ /trainer/schedule)
│       │   └── Customers Card (→ /trainer/history)
│       ├── Profile Overview Card
│       │   ├── Avatar (rounded, gold border)
│       │   ├── Name (bold)
│       │   ├── Contact details (Email, Phone, Address, Gender, Bio)
│       │   ├── Verification Badge (realtime: Verified/Pending/Unverified)
│       │   └── Preview Profile button (gold)
│       ├── Quick Access Grid
│       │   ├── Messages (→ chat list)
│       │   ├── History (→ /trainer/history) [locked if unverified]
│       │   ├── Schedule (→ /trainer/schedule) [locked if unverified]
│       │   ├── Availability (→ /trainer/availability) [locked if unverified]
│       │   └── Customer Health (→ /trainer/customer-health) [locked if unverified]
│       ├── Today's Session Card
│       │   ├── Title "Today's Session"
│       │   ├── Customer avatar + name
│       │   └── Time
│       ├── New Customers List
│       │   ├── Title "New Customers" + "View All"
│       │   ├── Customer rows (avatar, name, sessions count)
│       │   └── StarIcon
│       └── Weekly Income Chart
│           ├── Title "Weekly Income" + growth %
│           └── LineChart (react-native-chart-kit)
```

## THEME COMPLIANCE
- FULL theme support: `useTheme()` → `colors.gradient`, `colors.surface`, `colors.text`
- Light mode: bg putih/abu, text hitam
- Dark mode: bg hitam/abu gelap, text putih

## RESPONSIVE SPECS
- ALL sizes: `wp()` / `hp()` dari `react-native-responsive-screen`
- Stats cards: `flex: 1` dengan gap 8px
- Quick access items: `width: "47%"` (2 columns)
- Chart width: `Dimensions.get("window").width - 60`
- Border radius: 16-24 (rounded-2xl/3xl)

## EXISTING FILE
`app/trainer/index.tsx` — 1092 lines, implementasi sudah ada

## KEY DIFFERENCES FROM CURRENT (yang perlu diperbaiki)
1. Figma mungkin memiliki layout yang berbeda — pastikan mengikuti gambar referensi
2. Pastikan verification badge realtime update
3. Copilot tour steps sudah terintegrasi

## IMPLEMENTATION PROMPT
```
Buat ulang Trainer Home Dashboard sesuai Figma_Trainer/Home/Home.png.

Ini adalah halaman utama trainer setelah login. Wajib mengikuti layout Figma dengan sangat presisi.

STRUKTUR HALAMAN (ScrollView vertical):

1. GRADIENT BACKGROUND: LinearGradient dengan colors={colors.gradient}

2. HEADER (row, justify-between, padding horizontal 24px):
   - LEFT: Text "Welcome back," (colors.subtext, 14px) + Text nama depan (gold #E7CA66, 22px, bold, dengan 👋)
   - RIGHT: 4 icon buttons (masing-masing 44x44, bg colors.iconSurface, border colors.border, rounded-full):
     - Settings: Cog6ToothIcon gold 22px → /trainer/profile
     - Notification: BellIcon gold 24px → /trainer/notification + red dot badge jika unread > 0
     - Agreement: DocumentCheckIcon gold → modal TrainerAgreementModal
     - Guide: LightBulbIcon 25px gold bg #E7CA66 → start() copilot

3. STATS ROW (3 cards, horizontal, di dalam card surface):
   - Points: StarIcon gold, value (realtime dari DB), label "Points" → /trainer/withdraw
   - Sessions: ClockIcon gold, count hari ini, "Sessions" → /trainer/schedule  
   - Customers: UserGroupIcon gold, unique count, "Customers" → /trainer/history
   - Masing-masing: bg colors.surfaceAlt, padding 16, borderRadius 16, border colors.border

4. PROFILE OVERVIEW CARD (bg colors.surface, rounded-3xl, border colors.border):
   - Avatar: 80x80 rounded-full, border gold 2px
   - Name: colors.text, 20px, bold
   - Contact details (masing-masing row: icon gold + label + value):
     * EnvelopeIcon → Email
     * PhoneIcon → Phone
     * MapPinIcon → Address
     * UserCircleIcon → Gender
     * DocumentTextIcon → Bio
   - Verification Badge (REALTIME dari tabel verifications):
     * Approved: bg hijau gelap, CheckBadgeIcon, text "Verified"
     * Pending: bg kuning gelap, ExclamationTriangleIcon, text "Pending Verification"
     * Unverified: bg merah gelap, ExclamationTriangleIcon, text "Unverified"
   - Preview Profile button: bg gold #D6B24E, text hitam bold, rounded-2xl, → /trainer/profile-preview

5. QUICK ACCESS GRID (2 columns, flex-wrap, justify-between):
   - Messages: ChatBubbleOvalLeftIcon → /trainer/message/TrainerChatList
   - History: ClockIcon → /trainer/history (locked jika unverified)
   - Schedule: CalendarDaysIcon → /trainer/schedule (locked jika unverified)
   - Availability: PlayCircleIcon → /trainer/availability (locked jika unverified)
   - Customer Health: DocumentCheckIcon → /trainer/customer-health (locked jika unverified)
   - Locked items: opacity 0.55, LockClosedIcon overlay top-right

6. TODAY'S SESSION CARD (bg colors.surface):
   - Title "Today's Session" + time
   - Customer avatar + name + category
   - Empty state: "Tidak ada sesi hari ini"

7. NEW CUSTOMERS LIST:
   - Title "New Customers" + "View All" gold link
   - Maks 3 customer: avatar 40x40, name, sessions count, star icon

8. WEEKLY INCOME CHART:
   - Title "Weekly Income" + growth %
   - LineChart (bezier, 7 hari)
   - chartConfig: gradient bg sesuai theme, gold line/dots

WAJIB:
- Gunakan useTheme() untuk theme-aware styling
- wp()/hp() untuk semua ukuran
- Pull-to-refresh dengan RefreshControl
- SkeletonLoader untuk loading state data
- Realtime updates untuk points dan verification status
- CopilotStep untuk walkthrough guide
```
