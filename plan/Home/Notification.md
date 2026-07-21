# PLAN: Notification Screen

## FIGMA REFERENCE
`Figma_Trainer/Home/Notification.png`

## SCREEN PURPOSE
Menampilkan notifikasi realtime tentang booking, sesi, dan aktivitas customer.

## NAVIGATION CONTEXT
- **Masuk dari:** Home → Notification icon
- **Route:** `/trainer/notification`

## IMPLEMENTATION PROMPT
```
Buat screen Notification sesuai Figma_Trainer/Home/Notification.png.

Layout:
1. Header: back + "Notifications" gold title
2. List notifikasi (FlatList):
   - Icon tipe notifikasi (booking, payment, health, chat)
   - Title bold
   - Body/subtitle
   - Time (relative: "2m ago", "1h ago")
   - Unread indicator (gold dot)
3. "Mark all as read" link
4. Empty state: "No notifications yet"

WAJIB:
- Realtime subscription (Supabase channel)
- Read/unread state
- Tap → navigate ke screen terkait
- Swipe to delete
- Theme-aware
```
