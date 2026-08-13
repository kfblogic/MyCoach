# Urutan Apply Migrasi Panel Admin

15 berkas, ditulis untuk rombak total panel admin. Urutannya penting: yang di
bawah bergantung pada `is_admin()` yang didefinisikan ulang oleh berkas pertama.

Semua berkas idempoten — aman dijalankan ulang.

## Sebelum menjalankan apa pun

Jalankan query audit di [`README_live_state_2026-08.md`](README_live_state_2026-08.md)
dan tempel hasilnya ke sana. Skema dasar ~40 tabel tidak pernah ter-track di
repo mana pun; snapshot itu satu-satunya ground truth yang ada.

Lalu, sekali saja:

```bash
supabase db dump --schema public -f supabase/migrations/0000_baseline_schema.sql
```

## Urutan

| # | Berkas | Isi | Wajib sebelum |
|---|---|---|---|
| 1 | `admin_rls_readonly_baseline.sql` | Definisi ulang `is_admin()` + policy baca admin 50 tabel | semua |
| 2 | `admin_rls_write_policies.sql` | Policy tulis admin 18 tabel | 3–15 |
| 3 | `admin_storage_policies.sql` | Baca bucket privat | — |
| 4 | `profiles_account_status.sql` | Kolom blokir/tangguh/hapus + `is_active_user()` | 9, 14 |
| 5 | `admin_audit_log.sql` | Tabel jejak aksi + RPC `log_admin_action` | — |
| 6 | `verifications_admin_review.sql` | Hak admin approve/reject KYC | — |
| 7 | `service_categories_icon.sql` | `icon_key` + `icon_url` + backfill 22 kategori + bucket | — |
| 8 | `booking_complaints.sql` | Skema komplain (dipindah dari luar folder) | 9 |
| 9 | `booking_complaints_admin_resolution.sql` | Kolom resolusi + policy UPDATE pertama | — |
| 10 | `packages_admin_crud.sql` | Policy paket + index halaman keuangan | — |
| 11 | `conversations_admin_flagging.sql` | Penandaan + trigger read-only admin | — |
| 12 | `moderation_columns.sql` | `hidden_at` ulasan & komentar, status moderasi video | — |
| 13 | `exercises_admin_crud.sql` | CRUD pustaka gerakan | — |
| 14 | `notifications_admin_broadcast.sql` | Broadcast + RPC fan-out | — |
| 15 | `legal_documents_and_faqs.sql` | Dokumen legal + FAQ + hapus log error | — |
| 16 | `admin_dashboard_stats.sql` | RPC statistik dashboard | — |
| 17 | `site_profile_social_alignment.sql` | Kolom sosial yang benar-benar dirender footer | — |

Berkas 8 sudah pernah dijalankan manual sebelumnya di sebagian environment;
`create table if not exists` membuatnya aman diulang.

## Setelah apply

```bash
cd Web-MyCoach
node scripts/rls-check.mjs
```

Harus keluar dengan kode 0. Skrip itu menguji ulang persis kelas kebocoran yang
sudah pernah terjadi di proyek ini (lihat `rls_hardening_customer_data.sql`).

## Deploy edge function

```bash
supabase functions deploy admin-set-user-status
```

Tanpa ini tombol blokir dan tangguhkan di panel gagal. Function itu yang
memanggil `auth.admin.signOut(uid, 'global')`; tanpanya, memblokir seseorang
tidak mengakhiri sesi yang sedang berjalan.

## Yang masih menunggu snapshot `pg_policies`

`moderation_columns.sql` sengaja TIDAK mengubah policy SELECT milik customer
pada `training_feedbacks` dan `trainer_video_comments`. Idealnya keduanya
mendapat `and hidden_at is null` supaya penyembunyian ditegakkan database, bukan
hanya oleh query aplikasi. Itu belum dilakukan karena isi policy-nya tidak ada
di repo, dan mengubah policy yang belum pernah dibaca bisa memutus akses baca
customer yang sekarang berjalan normal.

Setelah snapshot ada, tulis ALTER-nya berdasarkan definisi asli — bukan tebakan.
