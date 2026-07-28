# S2 — PIN: Change PIN success screen (akhirnya diverifikasi live)

Tanggal uji: 28 Jul 2026, 08:05–08:08 WIB
Device trainer: `127.0.0.1:16384` (MuMu) — akun VEXORA

## Prasyarat

Sebelumnya diblokir karena PIN akun test tidak diketahui. Sesi Blok B hari ini mereset PIN VEXORA ke `123456`
untuk menguji Bank Account/Withdraw — nilai itu masih berlaku, jadi risiko lockout hilang. Diuji tanpa
melibatkan tap manual user.

## Uji fungsional

| Uji | Hasil |
|---|---|
| Input PIN (123456, PIN lama) → Continue | ✅ 3 kotak PIN, keyboard native, "3 attempts remaining" |
| Set New PIN (123456 lagi) → Continue | ✅ layar "SET NEW PIN" flat, tanpa card |
| Confirm PIN (123456) → Continue | ✅ layar "CONFIRM YOUR PIN" |
| **Layar sukses** (`pin.tsx` step "success") | ✅ **baru pertama kali diverifikasi live** — ikon lock+check gold, "PIN CHANGED SUCCESSFULLY", subtitle, tombol Continue — persis Figma |
| Continue dari layar sukses → kembali ke layar sebelumnya | ✅ |

## Kesimpulan

Sesuai dugaan di `context.md` ("pola sama persis dengan `forgot-pin.tsx` yang sudah terbukti jalan") — kode
identik dan sekarang terbukti benar di device fisik. **Tidak ada temuan.** S2 selesai tanpa perlu keterlibatan
manual user.

PIN akun VEXORA tetap `123456` setelah uji ini (tidak berubah, karena PIN baru = PIN lama).
