-- Bank Account multi-akun (Figma_Trainer/Profile: "Saved Bank Account" list + Add + Edit).
-- trainer_bank_accounts sebelumnya 1 baris per trainer (unique/PK di trainer_id, di-upsert
-- onConflict "trainer_id"). Drop constraint itu supaya trainer bisa punya >1 rekening; identitas
-- baris pindah ke `id` (uuid) yang sudah ada di tabel.
DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = ANY(con.conkey)
    WHERE rel.relname = 'trainer_bank_accounts'
      AND con.contype IN ('u', 'p')
      AND att.attname = 'trainer_id'
      AND array_length(con.conkey, 1) = 1
  LOOP
    EXECUTE format('ALTER TABLE public.trainer_bank_accounts DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

-- Pastikan `id` tetap primary key (identitas baris untuk update/delete per akun).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    WHERE rel.relname = 'trainer_bank_accounts' AND con.contype = 'p'
  ) THEN
    ALTER TABLE public.trainer_bank_accounts ADD PRIMARY KEY (id);
  END IF;
END $$;

-- RLS tetap per trainer_id = auth.uid() (asumsi policy sudah begini sebelumnya; re-apply aman).
ALTER TABLE public.trainer_bank_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "trainer_bank_accounts_own" ON public.trainer_bank_accounts;
CREATE POLICY "trainer_bank_accounts_own" ON public.trainer_bank_accounts
  FOR ALL
  USING (trainer_id = auth.uid())
  WITH CHECK (trainer_id = auth.uid());
