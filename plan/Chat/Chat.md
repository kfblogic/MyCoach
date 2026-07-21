# PLAN: Chat List Screen

## FIGMA REFERENCE
`Figma_Trainer/Chat/Chat.png`

## SCREEN PURPOSE
Daftar percakapan/chat dengan customer. Menampilkan chat terbaru di atas.

## NAVIGATION CONTEXT
- **Masuk dari:** Home → Messages
- **Route:** `/trainer/message/TrainerChatList`
- **Keluar ke:** Chatroom (tap chat item)

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi | Spesifikasi |
|--------|--------|-------------|
| Header | top | back + "Messages" title |
| Search bar | below header | search + filter |
| Chat List | center | FlatList |
| Empty state | jika tidak ada | illustration + text |

### Chat Item
- Avatar 52x52 rounded
- Customer name bold
- Last message preview (1 line, truncated)
- Time (relative)
- Unread badge (red dot or count)
- Online indicator (green dot)

### Warna
- Unread: gold dot or red badge
- Online: green dot
- Time: #666

## COMPONENT TREE
```
TrainerChatList
├── LinearGradient (colors.gradient)
│   ├── Header
│   │   ├── Back button
│   │   ├── Text "Messages" gold bold
│   │   └── New chat icon
│   ├── Search bar
│   ├── FlatList (ChatList)
│   │   └── ChatItem[]
│   │       ├── Avatar (online indicator)
│   │       ├── Name + last message
│   │       ├── Time
│   │       └── Unread badge
│   └── Empty state
```

## EXISTING FILE
`app/trainer/message/TrainerChatList.tsx`

## IMPLEMENTATION PROMPT
```
Buat screen Chat List sesuai Figma_Trainer/Chat/Chat.png.

Daftar percakapan trainer dengan customer.

Layout:
1. Header: back button + "Messages" gold bold + new chat icon
2. Search bar: icon search + "Search conversations..." placeholder
3. Chat List (FlatList, pull-to-refresh):
   - Each item:
     * Avatar 52x52 rounded (dengan online indicator green dot)
     * Customer name putih bold 15px
     * Last message #888 13px, 1 line, truncated
     * Time (relative: "2m", "1h", "Yesterday")
     * Unread: gold dot/badge + bold name
   - Swipe to delete/archive
4. Empty state: "No conversations yet"

WAJIB:
- Realtime subscription (Supabase channel untuk messages)
- Sort by last message time
- Unread count badge
- Online status indicator
- Theme-aware
```
