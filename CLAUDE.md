# CLAUDE.md — MyCoach Project Instructions

## Bahasa

Gunakan **Bahasa Indonesia** untuk semua komunikasi dengan user.  
Kode, nama variabel, nama fungsi, dan komentar teknis tetap dalam Bahasa Inggris.

## Aturan Commit

Setiap perubahan selesai → **wajib commit** ke branch yang diinginkan user (default: `main`).  
Tanya user sebelum push ke remote.

### Format Conventional Commits

```
<type>(<scope>): <deskripsi singkat>
```

**Tipe:** `feat` / `fix` / `refactor` / `style` / `chore` / `docs` / `test` / `perf`

**Aturan subject:** ≤50 karakter, huruf kecil, tanpa titik, imperatif.

**Scope:** nama modul — `auth`, `booking`, `trainer`, `customer`, `payment`, `notification`, dll.

**Contoh:**
```
feat(booking): tambah status pending_confirmation
fix(auth): perbaiki token expiry check
style(trainer): update warna card ke dark mode
```

### Alur Commit

1. Selesai perubahan
2. **Tanya user dulu** — "Mau di-commit sekarang? Ke branch mana?"
3. Jika iya: stage file spesifik (bukan `git add -A`) → commit
4. Tanya user jika perlu push ke remote

### Larangan

- **JANGAN** auto-commit tanpa konfirmasi user
- **JANGAN** tambahkan `Co-Authored-By` atau trailer apapun di commit message
- Commit message hanya berisi: subject line + body opsional (jika perlu jelaskan KENAPA)

## Dokumentasi Project

File berikut harus selalu sinkron dengan kode — update jika ada perubahan:

@agents.md
@context.md
@design.md
