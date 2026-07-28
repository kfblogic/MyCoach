# S16 Chat + S17 Calendar (re-verify) + S28 i18n sweep

Tanggal uji: 28 Jul 2026, 06:45–07:00 WIB
Device trainer: `127.0.0.1:16384` (MuMu) — akun VEXORA

## S16 — Chat (lolos, tanpa perubahan)

| Uji | Hasil |
|---|---|
| Tab-root: judul "CHAT", tanpa tombol back | ✅ |
| Pill filter All / Unread / Active | ✅ Active menyaring berdasarkan status online customer |
| Search bar "Search Chats" + ikon di kanan | ✅ |
| Kartu percakapan: avatar, dot online hijau, pesan terakhir, timestamp | ✅ |
| Tombol floating "+" tidak tertutup tab bar | ✅ |
| Chatroom: header avatar + nama + status Online, ikon search & bookings | ✅ |
| Search in-chat menyorot teks tanpa menyembunyikan pesan lain | ✅ kata "sampai" ter-highlight, pesan lain tetap tampil |
| Template chip (Good Morning / Reminder / Well Done / Check-in) + input row | ✅ |

## S17 — Calendar (lolos, tanpa perubahan)

| Uji | Hasil |
|---|---|
| Judul "CALENDAR" + "7/2026 · 8 Sessions" | ✅ |
| Chevron prev/next bulan | ✅ |
| Day-cell lingkaran, tanggal terpilih gold, dot merah di tanggal bersesi | ✅ dot muncul di 29 & 30 |
| Daftar sesi per tanggal (avatar, kategori, jam, badge Single) | ✅ 6 sesi tanggal 28 |
| Toggle collapse month → week (ikon berubah, drag handle muncul) | ✅ |
| Menu More: Set Availability / Block Time / Pause New Bookings / Vacation Mode | ✅ |
| Tap sesi → booking detail | ✅ membuka `booking-detail`, durasi 90 m sesuai Availability yang baru diubah |

## S28 — i18n sweep

Bahasa diganti lewat Akun → "Language: English" (toggle langsung, bukan layar terpisah).

### Sudah diterjemahkan penuh
Tab bar (Beranda/Chat/Kalender/Booking/Akun), Home (greeting "Selamat Siang", banner verifikasi,
Saldo/Total Member, Blokir Waktu/Jeda Booking Baru/Mode Liburan, Sesi Mendatang, badge "Tunggal"),
Akun (semua menu + section Service/Personal/Aplikasi), Bookings (pill Aktif/Selesai/Dibatalkan,
"Sesi Berikutnya", "Sesi", "Tunggal"), booking-detail (Sesi, Alamat, Ambil Arah, tab
Detail/Sesi/Lampiran, CTA "Tambah Rencana Sesi"), Notification (judul + chip filter).

### Temuan

#### #1 — SEDANG: layar besar masih 100% Bahasa Inggris

Diverifikasi langsung dengan bahasa aktif Indonesia:
- **Service Setting** — "Service Setting", "Add Service", "Search Service", "Start from", "Verified".
- **Balance/Withdraw** — judul "Balance", label "Balance", tombol "Withdraw" (isi riwayat justru
  Bahasa Indonesia hardcode: "Filter Riwayat", "Riwayat Poin", "Permintaan Penarikan"), jadi satu
  layar campur dua bahasa terlepas dari pilihan user.

Sesuai daftar "belum diterjemahkan" di context.md (Availability, Certificate, Address, Bank
Configuration, Members, Profile Setting, Coach Profile, FAQ, Privacy Policy, Videos, Ratings,
booking-cancelled, booking-evaluation) — dikonfirmasi masih berlaku.

#### #2 — SEDANG: badge tipe notifikasi menampilkan nilai mentah dari database

Kartu notifikasi menampilkan `PENDING_CONFIRM_REMINDER`, `UPCOMING`, `RESCHEDULED` — nilai enum
kolom `notifications.type` yang di-uppercase apa adanya, bukan label yang bisa dibaca dan tidak
ikut berganti bahasa. Label peran di bawah judul ("Customer") juga tidak diterjemahkan.

#### #3 — RENDAH: "Single · For 1 People" di tab Detail booking

Baris tipe booking di `booking-detail` tidak ikut diterjemahkan (tetap English saat bahasa
Indonesia), dan bentuk jamaknya salah — "For 1 People" seharusnya "For 1 Person" / "1 Orang".

#### #4 — RENDAH: menu "Deactivate Account" tidak ikut berganti bahasa

Sesuai catatan lama di context.md: item ini berasal dari komponen yang dipakai bareng customer dan
belum di-key ke kamus. Saat bahasa Indonesia, ia jadi satu-satunya item Bahasa Inggris di daftar menu Akun.

## Catatan

Tidak ada perbaikan kode di sesi ini untuk S16/S17 — keduanya lolos apa adanya. Temuan i18n
dikumpulkan sebagai pekerjaan terjemahan lanjutan, bukan bug fungsional.
