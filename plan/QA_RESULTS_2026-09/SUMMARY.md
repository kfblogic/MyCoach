# QA 2026-09 — Ringkasan Uji Lintas Role

Perangkat: Samsung SM-A225F (adb), Expo dev + Metro. Akun uji: trainer `techvexoraglobal@gmail.com`, customer `arindadeveloper@gmail.com`.

## Hasil (PASS/FAIL)

| Area | Hasil | Catatan |
|---|---|---|
| Ukuran Tampilan (Kecil/Normal/Besar) | PASS | Menu di Akun trainer & Profile customer; subtree remount lewat `key`. |
| Lock PIN — remount (ganti ukuran) | **BUG → FIXED** | Remount memicu lock lagi. Fix: `unlockedUser` per-role di `AppLockGate`, cocokkan user id, reset di SIGNED_OUT. Diverifikasi. |
| Lock PIN — overlay Android | **BUG → FIXED** | `KeyboardAvoidingView behavior="height"` menyisakan tinggi lama → konten bocor di bawah overlay. Fix: `behavior` undefined di Android. |
| Login Google trainer ↔ customer | PASS | ~10–14 dtk; overlay PIN muncul setelah login trainer. |
| Customer Home / Coach Profile / Search | PASS | Data profil, sertifikat, layanan cocok dengan sisi trainer. |
| Checkout mengikuti konfigurasi trainer | PASS | Self-Defense: hanya tipe Group (sesuai Service Setting). Pembayaran asli tidak dieksekusi. |
| Vacation Mode trainer → customer | PASS | Tag "Sedang Izin" tampil & persisten setelah re-login; Vexora hilang dari Best Coach & Search customer. Tombol "Akhiri" menghapus tag. |
| Ikon Figma seluruh app | PASS | Tidak ada impor `react-native-heroicons`/`@expo/vector-icons` tersisa (kecuali komentar). Logo Google/Apple SVG custom. |
| Audit routing statis | PASS | 124 rute; semua `router.push/replace`, `href`, `backTo` literal menunjuk rute yang ada (3 temuan = prefix template `/${id}`). |
| Tampilan & Ukuran (persen) | PASS | Layar/Teks/Ikon 80–150%, pratinjau live, efek global terverifikasi di Home/Akun. |
| Alert inline di modal (iOS) | PARSIAL | Diuji via flag paksa di Android (tampil, tanpa crash); belum di perangkat iOS. |
| Upload video asli | BELUM | Tidak ada file video di perangkat. Layar upload dirender & divalidasi visual. |
| Web admin (jarak) | BELUM | Migration belum di-apply (MCP Supabase Unauthorized). Kode admin siap, di-commit lokal, push web ditolak (remote lebih baru). |

## Load test (100 user, read-only, anon key)
`node scripts/loadtest/run.mjs 100 5` → 2.500 request, 0 error. p50 ≈ 120 ms, p95 ≈ 0,65–1,1 s, max 7 s (outlier tunggal).

## Probe RLS anon (`scripts/loadtest/anon_probe.mjs`)
31 tabel sensitif dicoba baca tanpa login. Hanya `trainer_videos` terbaca (feed publik, disengaja). Sisanya 0 baris / tabel tidak ada.

## Belum dikerjakan / risiko
- Migration `payment_settings_max_trainer_distance.sql` belum di-apply → batas jarak jatuh ke 8 km.
- Tag/visibility video & status moderasi butuh migration baru.
- `ios.supportsTablet` sudah `true` di `app.json`; baru berlaku setelah native build (EAS), tidak lewat OTA.
- Audit RLS mendalam (`get_advisors`), audit routing/modal iOS penuh, uji role admin di web, uji tablet fisik.
- Peringatan RN "Open debugger to view warnings" muncul di customer — belum ditelusuri.
