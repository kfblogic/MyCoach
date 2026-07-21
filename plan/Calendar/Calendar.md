# PLAN: Calendar Screen

## FIGMA REFERENCE
- `Figma_Trainer/Calendar/Calendar.png`
- `Figma_Trainer/Calendar/Calendar-1.png`

## SCREEN PURPOSE
Calendar view jadwal trainer — menampilkan booking di setiap tanggal dengan color-coded dots.

## NAVIGATION CONTEXT
- **Masuk dari:** Home → Schedule atau tab bar
- **Route:** `/trainer/schedule`
- **Keluar ke:** Booking detail (tap tanggal)

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi | Spesifikasi |
|--------|--------|-------------|
| Header | top | back + title + chat icon |
| Search bar | below header | icon search + input |
| Calendar | center | react-native-calendars |
| Legend | below calendar | color dots + labels |
| Booking list | below legend | cards vertical |
| Filter modal | overlay | bottom sheet |

### Warna Calendar
- Calendar bg: #141414
- Day text: #E7CA66
- Today: green #22c55e
- Selected: gold #C79B44
- Marked dots: amber/blue/green/purple (sesuai status)
- Arrow: gold

### Legend
- Amber: Perlu konfirmasi
- Green: Hari ini
- Gold: Upcoming
- Purple: Latihan aktif

### Booking Cards
- Top color bar 3px (sesuai status)
- Customer initial circle
- Name + category
- Date + time
- Status pill
- "Sesi tambahan" badge (jika ada)

## COMPONENT TREE
```
TrainerCalendarScreen
├── LinearGradient (colors.gradient)
│   ├── Header
│   │   ├── Back button (arrow left)
│   │   ├── Title "Jadwal Saya"
│   │   ├── Subtitle "Kelola semua booking & sesi latihan"
│   │   └── Chat icon
│   ├── Search + Filter bar
│   ├── Calendar (react-native-calendars)
│   │   └── MarkedDates (dots per status)
│   ├── Legend (4 items horizontal)
│   ├── Booking List (FlatList)
│   │   └── BookingCard[]
│   │       ├── Color bar top
│   │       ├── Customer initial circle
│   │       ├── Name + Category
│   │       ├── Date + Time
│   │       ├── StatusPill
│   │       └── ArrowRight
│   └── Filter Modal (bottom sheet)
│       ├── Time range picker
│       ├── Category selector
│       └── Day chips
```

## THEME COMPLIANCE
- Calendar bg: #141414 (dark mode dominan, sesuaikan untuk light mode)
- Card bg: colors.surface
- Filter modal: bottom sheet style

## RESPONSIVE SPECS
- Calendar width: 100% - padding
- Booking card: full width dalam padding
- Filter modal: maxHeight 80%

## EXISTING FILE
`app/trainer/schedule/index.tsx` — 958+ lines

## IMPLEMENTATION PROMPT
```
Buat ulang screen Calendar/Schedule trainer sesuai Figma_Trainer/Calendar/Calendar.png dan Calendar-1.png.

Screen ini menampilkan kalender jadwal trainer dengan booking list dan filter.

LAYOUT:

1. HEADER:
   - Back button (arrow left, 40x40 rounded-full, bg colors.iconSurface, border colors.border)
   - Title "Jadwal Saya" gold bold wp("6%")
   - Subtitle "Kelola semua booking & sesi latihan" #555 11px
   - Chat icon right (→ /trainer/message/TrainerChatList)
   - Pending count badge (amber bg, bell icon, "N perlu konfirmasi")

2. SEARCH + FILTER:
   - Search input: bg #141414, border gold 0.2 opacity, borderRadius 14, icon search, placeholder "Cari customer..."
   - Filter icon button (AdjustmentsHorizontalIcon gold) → modal

3. CALENDAR (react-native-calendars):
   - Theme: bg #141414, dayTextColor #E7CA66, monthTextColor #C79B44
   - Today: green #22c55e
   - Selected date: gold bg
   - MarkedDates: dots color-coded per status
   - On day press → filter booking list

4. LEGEND (4 items):
   - Amber dot "Perlu konfirmasi"
   - Green dot "Hari ini"
   - Gold dot "Upcoming"
   - Purple dot "Latihan aktif"

5. BOOKING LIST (ScrollView, vertical):
   - Label: "Semua Jadwal" atau "Jadwal — YYYY-MM-DD"
   - Card per booking:
     * Top bar 3px color sesuai status
     * Customer initial circle (colored bg + border)
     * Customer name white bold
     * Category #666
     * Date + time #777
     * Status pill (color-coded, text label)
     * "Sesi tambahan" badge (amber, jika has_pending_sessions)
     * Arrow right icon
   - Empty state: calendar icon + "Tidak ada jadwal"

6. FILTER MODAL (bottom sheet):
   - Background: #141414, border top gold 0.2
   - Time range: start - end (wheel picker)
   - Category dropdown
   - Day chips (Senin-Minggu, toggle)
   - Reset + Terapkan buttons

7. DETAIL MODAL (bottom sheet saat tap card):
   - Customer info section
   - Status card (icon + label + desc)
   - Location card (address + navigation button)
   - Sessions list (per-sesi dengan action buttons)
   - Bottom action bar: Confirm/Reject/Start/Done/Cancel/Message

WAJIB:
- Full theme support (useTheme)
- wp()/hp() untuk semua ukuran
- Realtime data dari useTrainerCalendarRealtime
- Filter berdasarkan date, category, day, search
- Per-session actions (confirm, reject, start, done, cancel)
- Bottom sheet style modals (swipe down to close via PanResponder)
- Verification gate (jika belum verified → lock screen)
- WheelPicker untuk time selection
```
