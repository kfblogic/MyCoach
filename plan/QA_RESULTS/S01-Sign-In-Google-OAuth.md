# S1 — Splash, Onboarding, Sign In (Google OAuth, akun existing)

Tanggal uji: 28 Jul 2026, 20:11–20:28 WIB
Device: SM-A217F (fisik, dipegang user) — akun **4IA07_Kevin Febrian** (`arukakyuza@gmail.com`, `role=customer`,
akun asli yang dipakai aktif sepanjang sesi QA hari ini — booking, chat, feedback, dst)

Metodologi: logout dari Akun → tap "Sign In with Google" → pilih akun yang sama → tap "Lanjutkan" di layar
consent Google. Diulang 2× untuk memastikan reproducible. Root cause dikonfirmasi lewat Supabase Auth logs
(`mcp__claude_ai_Supabase__get_logs`, service `auth`) dan query langsung ke `profiles`.

## Perbandingan Figma

Layar Splash, Onboarding (3 slide tanpa Skip di tombol bawah — Skip di header), Welcome (LOGIN/CREATE ACCOUNT),
dan Sign In (hero foto + "WELCOME BACK!" + tombol Google/Apple asli) **semuanya cocok Figma persis** — tidak ada
temuan visual. Masalah yang ditemukan murni fungsional, di balik layar.

## Temuan

### #1 — TINGGI: percobaan Sign In pertama macet permanen di "Menyelesaikan sesi login…"

Percobaan pertama (logout → Sign In with Google → pilih akun → consent) **macet 4+ menit** di layar
`app/(auth)/callback.tsx`, tulisan "Menyelesaikan sesi login…" (`setMessage` tepat sebelum
`supabase.auth.setSession()`), spinner tetap berputar tanpa pernah selesai atau menampilkan error.

**Bukti dari Supabase Auth logs**: request `GET /authorize` (redirect ke Google) dan `GET /callback`
(Google kembali ke Supabase, status 302) **berhasil** pada `2026-07-28T13:16:09Z`. Tapi **tidak ada satupun
request `/token` atau `/user` sesudahnya** dari sesi ini — berarti hang terjadi di sisi **client**, bukan
network/server: kode sudah menerima URL callback dengan token (terbukti dari teks "Menyelesaikan sesi login…"
yang baru muncul setelah token berhasil di-parse), tapi panggilan `supabase.auth.setSession()` /
`supabase.auth.getUser()` tidak pernah benar-benar dieksekusi ke jaringan — konsisten dengan **deadlock di
lock internal `@supabase/supabase-js` GoTrueClient**.

**Root cause paling mungkin — dua handler independen memproses URL callback yang sama**:
- `app/(auth)/sign-in/index.tsx` membuka OAuth lewat `WebBrowser.openAuthSessionAsync(...)` dan memproses
  hasil redirect-nya sendiri secara inline (baris ~251).
- `app/(auth)/callback.tsx` **juga** mendengarkan URL yang sama lewat `Linking.useLinkingURL()` (listener
  deep-link global, aktif di seluruh app).

Begitu OS mengirim deep link `my-coach://callback#access_token=...`, **kedua handler menerima URL yang sama
dan sama-sama memanggil `setSession`/`exchangeCodeForSession` secara bersamaan** — salah satu menang, yang
lain kemungkinan terjebak menunggu lock internal client yang tidak pernah dilepas. Tidak ada timeout atau
tombol Cancel/Retry di `callback.tsx` selama `status === "loading"`, jadi user benar-benar terjebak — satu-
satunya jalan keluar adalah force-close aplikasi.

**Efek setelah force-close + reopen**: aplikasi kembali ke layar **Onboarding** (bukan dashboard) — sesi
login tidak pernah tersimpan sama sekali, walau Google/Supabase sudah menganggap login berhasil di sisi
mereka.

### #2 — TINGGI: existing customer aktif diarahkan balik ke wizard registrasi setiap Sign In

Percobaan kedua (setelah restart) **berhasil login** (tidak macet), tapi mendarat di layar **"TELL US ABOUT
YOURSELF"** — step 1 wizard registrasi customer (`app/(auth)/signup/index.tsx`) — bukan ke Home/dashboard.
Menekan tombol back ternyata mengungkap Home (customer) **sudah termuat di baliknya**, lengkap dengan
walkthrough tour "Panduan 1/6" (yang hanya tampil di kunjungan pertama ke Home) — mengonfirmasi kedua
navigasi (ke wizard dan ke Home) terjadi hampir bersamaan, race yang sama dengan Temuan #1.

**Root cause dikonfirmasi lewat kode + query DB**: `routeByRole()` di `app/(auth)/sign-in/index.tsx`
(baris 185-190):

```js
const { data: profCheck } = await supabase
  .from("profiles").select("gender, birth_date").eq("id", userId).maybeSingle();
if (!profCheck?.gender || !profCheck?.birth_date) {
  return `/signup?role=${role}&from=oauth`;
}
```

Query ke `profiles` untuk akun ini: `gender = 'male'`, **`birth_date = null`**. Akun ini adalah customer
**aktif** yang dipakai sepanjang hari untuk booking, chat, dan feedback — bukan akun baru — tapi karena kolom
`birth_date` kosong (mungkin karena akun ini dibuat lewat jalur yang tidak mengisinya, atau field itu memang
opsional di suatu titik), **setiap kali sign in, customer ini akan selalu dilempar ke wizard registrasi**
alih-alih dashboard mereka. Gerbang "lengkapi profil dulu" ini sepertinya dimaksudkan hanya untuk user OAuth
yang benar-benar baru, tapi tidak membedakan "baru daftar" vs "sudah lama pakai tapi kebetulan field ini
kosong".

## Dampak gabungan

Kedua temuan berarti: **Sign In dengan Google untuk akun ini secara konsisten bermasalah** — either macet
permanen (kemungkinan besar tergantung timing race kedua handler), atau berhasil tapi salah arah ke wizard
registrasi. Tidak ada jalur normal yang benar-benar membawa user ke dashboard dengan mulus.

## Rekomendasi perbaikan (belum dikerjakan — untuk diputuskan)

1. **Hilangkan salah satu handler OAuth-completion.** `sign-in/index.tsx` sudah memproses hasil
   `WebBrowser.openAuthSessionAsync` secara inline dan lengkap (termasuk `routeByRole`) — `callback.tsx`
   kemungkinan jadi kode peninggalan alur lama yang belum dihapus. Pastikan hanya satu jalur yang aktif
   memproses deep link `my-coach://callback`.
2. **Tambah timeout + tombol Retry/Cancel** di `callback.tsx` (atau di manapun proses OAuth akhir berjalan)
   supaya status "loading" tidak bisa macet selamanya tanpa jalan keluar bagi user.
3. **Perbaiki syarat redirect ke wizard**: jangan pakai `!birth_date` sendirian sebagai penentu "user baru".
   Idealnya cek dari `auth.users.created_at` (baru saja terdaftar) atau tandai eksplisit lewat kolom/flag
   "onboarding_completed", bukan menyimpulkan dari kelengkapan field yang bisa saja memang sengaja dikosongkan
   pengguna lama.

## Status perbaikan (28-29 Jul 2026, sesi yang sama)

Kedua temuan **sudah diperbaiki dan diverifikasi ulang live** dengan akun yang sama:

| Perbaikan | Detail |
|---|---|
| #1 — dua handler race | `app/(auth)/callback.tsx` sekarang `return` di awal effect kalau `Platform.OS !== "web"` — screen ini jadi no-op di native, satu-satunya handler OAuth-completion di native tinggal alur inline `WebBrowser.openAuthSessionAsync` di tiap layar (`sign-in`, `signup`, `trainer-quiz`). Web tidak terpengaruh (redirect penuh lewat `window.location.href`, tetap butuh `callback.tsx`). |
| #2 — existing user dilempar ke wizard | `routeByRole()` di `app/(auth)/sign-in/index.tsx` sekarang hanya redirect ke `/signup?role=...` kalau `user.created_at` (dari Supabase Auth, bukan `profiles`) masih dalam 10 menit terakhir — sinyal "baru saja OAuth pertama kali", bukan sekadar "kebetulan field kosong". |

**Verifikasi ulang**: logout → Sign In with Google → pilih akun yang sama, diulang **2×** setelah perbaikan.
Keduanya langsung mendarat di Home (bukan wizard) dalam ~15-20 detik, tanpa macet di
"Menyelesaikan sesi login…" sama sekali. Sebelumnya 0 dari 2 percobaan berhasil bersih.

## Tidak sempat diuji

- Sign In dengan Apple (belum dicoba — device Android, Apple Sign In sengaja untuk semua platform tapi jalur
  non-iOS pakai WebBrowser juga, kemungkinan bug yang sama berlaku).
- Sign In akun **trainer** (baru dicoba dengan akun customer; trainer VEXORA tidak di-logout karena sedang
  dipakai transaksi PIN/withdraw sepanjang hari — device trainer tidak disentuh untuk S1 supaya tidak
  mengulang risiko yang sama pada akun yang masih dipakai).
- S31 (Sign Up wizard, akun Google baru) — menyusul, dilaporkan terpisah.
