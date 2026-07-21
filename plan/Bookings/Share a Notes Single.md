# PLAN: Share a Notes (Single)

## FIGMA REFERENCE
- `Figma_Trainer/Bookings/Share a Notes Single.png`
- `Figma_Trainer/Bookings/Share a Notes Single-1.png`

## SCREEN PURPOSE
Trainer berbagi catatan sesi dengan customer (single customer).

## NAVIGATION CONTEXT
- **Masuk dari:** Finish Session
- **Keluar ke:** Session detail

## IMPLEMENTATION PROMPT
```
Buat screen Share a Notes Single sesuai Figma_Trainer/Bookings/Share a Notes Single.png.

Layout:
1. Header: back + "Session Notes"
2. Notes textarea (write notes about the session)
3. Customer name + avatar
4. "Share with Customer" button gold
5. Preview notes yang sudah dishare
6. Timestamp

WAJIB:
- Save ke session_notes table
- Real-time update ke customer
```
