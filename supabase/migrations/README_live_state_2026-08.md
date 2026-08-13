# Snapshot state live Supabase — Agustus 2026

Skema dasar (~40 tabel) dibuat langsung lewat dashboard Supabase dan **tidak
pernah ter-track di repo mana pun**. Folder `migrations/` ini hanya berisi patch
inkremental. Artinya: setiap asumsi soal tipe kolom, nullability, dan isi policy
adalah asumsi, bukan fakta.

File ini adalah satu-satunya ground truth yang kita punya. Jalankan query di
bawah di **SQL editor Supabase** (jalan sebagai `postgres`, bypass RLS), lalu
tempel hasilnya ke bagian yang disediakan.

> Akses MCP Supabase di sesi Claude ini **permission denied**, jadi query ini
> harus dijalankan manual. Bukan opsional — migrasi Sprint 8 dan Sprint 9
> bergantung pada hasilnya.

---

## 0. Dump skema dasar (sekali saja, paling penting)

Lewat Supabase CLI di terminal:

```bash
supabase db dump --schema public -f MyCoach/supabase/migrations/0000_baseline_schema.sql
```

Read-only, dan mengubah ketidaktahuan terbesar proyek ini jadi satu file.

---

## 1. CHECK constraint `notifications.type`

**Kenapa kritis.** Repo memuat tiga definisi yang saling bertentangan atas
constraint yang sama, tanpa urutan apply yang bisa ditentukan dari repo:

| File | Jumlah type |
|---|---|
| `notify_trainer_new_booking.sql:16` | 12 |
| `notifications_allow_session_note_shared.sql:6` | 10 (tanpa `booking_updated`, `new_booking_request`) |
| `trainer_points_and_stale_sessions.sql:145` | 11 |

Masing-masing melakukan `drop constraint` lalu `add constraint` — yang
ter-apply terakhir yang menang. Menyisipkan `notifications.type` yang tidak
terdaftar **tidak sekadar gagal insert**: dia me-rollback seluruh transaksi
induknya. Karena trigger notifikasi berjalan di dalam transaksi booking, efek
nyatanya adalah booking gagal diam-diam dengan pesan generik.

```sql
select conname, pg_get_constraintdef(oid) as def
from pg_constraint
where conrelid = 'public.notifications'::regclass;
```

**Hasil (tempel di sini):**

```
(belum diisi)
```

---

## 2. Body `is_admin()` sebelum diubah

`admin_rls_readonly_baseline.sql` menimpa fungsi ini. Simpan versi lamanya dulu
supaya ada jalan mundur.

```sql
select pg_get_functiondef('public.is_admin()'::regprocedure);
```

**Hasil (tempel di sini):**

```
(belum diisi)
```

---

## 3. Seluruh policy RLS aktif

Dipakai Sprint 8: `moderation_columns.sql` perlu menambahkan
`and hidden_at is null` ke policy SELECT customer-facing pada
`training_feedbacks` dan `trainer_video_comments`. Itu satu-satunya file yang
boleh mengubah policy yang bukan kita tulis, dan tidak boleh ditulis tanpa dump
ini.

```sql
select schemaname, tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;
```

**Hasil (tempel di sini):**

```
(belum diisi)
```

---

## 4. Tabel tanpa satu pun policy

Tabel di daftar ini yang RLS-nya **menyala** = terkunci total untuk semua client.
Tabel yang RLS-nya **mati** = terbuka penuh untuk siapa pun yang punya anon key.
Keduanya perlu diketahui sebelum melangkah.

```sql
select t.tablename,
       c.relrowsecurity as rls_enabled
from pg_tables t
join pg_class c on c.oid = format('public.%I', t.tablename)::regclass
where t.schemaname = 'public'
  and not exists (
    select 1 from pg_policies p
    where p.schemaname = 'public' and p.tablename = t.tablename
  )
order by t.tablename;
```

**Hasil (tempel di sini):**

```
(belum diisi)
```

---

## 5. Verifikasi setelah apply Sprint 1

Setelah `admin_rls_readonly_baseline.sql`, `admin_rls_write_policies.sql`, dan
`admin_storage_policies.sql` di-apply:

```sql
-- harus mengembalikan ~50 baris admin_read_* dan ~18 baris admin_write_*
select cmd, count(*)
from pg_policies
where schemaname = 'public' and policyname like 'admin\_%'
group by cmd;

-- pastikan is_admin() security definer + stable + search_path terkunci
select proname, prosecdef, provolatile, proconfig
from pg_proc
where proname = 'is_admin' and pronamespace = 'public'::regnamespace;
-- harapan: prosecdef = true, provolatile = 's', proconfig berisi search_path
```

**Hasil (tempel di sini):**

```
(belum diisi)
```

---

## 6. Edge function yang hanya ada di hosted

`admin-create-user`, `admin-update-user`, `admin-delete-user` dipanggil
`Web-MyCoach/src/lib/adminUsers.ts` tapi source-nya **tidak ada di disk mana
pun**. Satu salah-edit di dashboard menghapus jalur pembuatan user secara
permanen.

```bash
cd Web-MyCoach
supabase functions download admin-create-user
supabase functions download admin-update-user
supabase functions download admin-delete-user
```

Lalu commit hasilnya. `Web-MyCoach` belum punya `supabase/config.toml` —
contoh blok `[functions.*]` ada di `MyCoach/supabase/config.toml`.

- [ ] sudah diunduh dan di-commit

---

## 7. Rotasi anon key

`Web-MyCoach/.env` (berisi `VITE_SUPABASE_ANON_KEY`) ter-track di git —
`.gitignore` hanya meng-ignore `*.local`. Sudah ditambahkan ke `.gitignore`,
tapi key yang sudah pernah ter-commit tetap ada di riwayat.

```bash
cd Web-MyCoach
git rm --cached .env
```

Lalu rotasi anon key di dashboard Supabase dan perbarui environment variable di
host (Vercel/Netlify/dll).

- [ ] `.env` di-untrack
- [ ] anon key dirotasi
- [ ] env host diperbarui
