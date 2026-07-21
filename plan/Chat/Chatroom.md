# PLAN: Chatroom Screen

## FIGMA REFERENCE
`Figma_Trainer/Chat/Chatroom.png`

## SCREEN PURPOSE
Screen percakapan realtime dengan customer. Menampilkan bubble chat, keyboard input, dan fitur tambahan.

## NAVIGATION CONTEXT
- **Masuk dari:** Chat List → tap item
- **Route:** `/trainer/message`
- **Keluar ke:** Back to chat list, Booking info, Search in chat

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi | Spesifikasi |
|--------|--------|-------------|
| Header | top | back + avatar + name + online status + action icons |
| Messages | center | FlatList, bubble chat, inverted |
| Input bar | bottom | text input + send button + attachment |

### Header Detail
- Back button (arrow left)
- Customer avatar 40x40 + name + "Online" / "Last seen..."
- Search icon → search in chat
- Booking icon → view booking info

### Chat Bubble
- Trainer (right): gold bg, white text, rounded-2xl
- Customer (left): dark bg #1A1A1A, white text, rounded-2xl
- Timestamp below bubble
- Read receipts (double check)

## COMPONENT TREE
```
ChatroomScreen
├── LinearGradient (colors.gradient)
│   ├── Header
│   │   ├── Back button
│   │   ├── Avatar + Name + Online status
│   │   ├── Search icon
│   │   └── Booking icon
│   ├── Messages FlatList (inverted)
│   │   └── MessageBubble[]
│   │       ├── Bubble (gold/white sesuai sender)
│   │       ├── Text content
│   │       ├── Time
│   │       └── Read receipt
│   └── InputBar
│       ├── Attachment button (paperclip/plus)
│       ├── TextInput (multiline)
│       └── Send button (arrow, gold)
```

## IMPLEMENTATION PROMPT
```
Buat screen Chatroom sesuai Figma_Trainer/Chat/Chatroom.png.

Chat realtime antara trainer dan customer.

LAYOUT:

1. HEADER:
   - Back button (arrow left)
   - Customer avatar 40x40 rounded
   - Customer name white bold 15px
   - Online status: green dot + "Online" atau "Last seen..."
   - Search icon → search messages
   - Booking icon → /trainer/schedule booking detail

2. MESSAGES LIST (FlatList, inverted):
   - Bubble chat:
     * Trainer (sent): bg gold #D6B24E, text hitam, border bottom-right radius lebih kecil
     * Customer (received): bg #1A1A1A, text putih, border bottom-left radius lebih kecil
     * Max width: 80%
     * Padding: 12x16
     * Border radius: 16-20
   - Timestamps: #666 11px, di bawah bubble
   - Read receipts: double check icon jika sudah dibaca
   - Typing indicator: animated dots
   - Date separator: "Today", "Yesterday", date

3. INPUT BAR (fixed bottom):
   - Attachment button (PaperClipIcon / PlusIcon)
   - TextInput: multiline, max 4 lines, bg #1A1A1A, border gold 0.2
   - Send button: PaperAirplaneIcon in gold circle

4. IN-CHAT FEATURES:
   - Image sharing (tap → preview)
   - Booking info card (shared booking details)
   - Share session notes

WAJIB:
- Realtime messages via Supabase channel
- KeyboardAvoidingView (Platform.OS specific)
- Inverted FlatList (messages dari bawah)
- Auto-scroll ke pesan terbaru
- Image attachment preview modal
- Theme-aware
- Typing indicator
- Online/last seen status realtime
```
