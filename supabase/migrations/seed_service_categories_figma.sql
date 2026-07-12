-- ============================================================
-- Selaraskan service_category_groups / service_categories ke
-- taksonomi Figma "What Do You Offer" (7 grup, 22 kategori).
--
-- Data live sebelum migrasi (dicek read-only 2026-07-12):
--   groups: "Kesehatan & Olahraga" (1 baris)
--   categories: "Gym" (Rp200.000), "Pilates" (Rp300.000) — keduanya
--   di bawah grup di atas.
--
-- Strategi: grup lama di-rename jadi grup Figma pertama (bukan
-- dihapus, supaya trainer_specializations yang sudah pakai
-- category_id lama tidak putus relasi), kategori lama
-- di-rename/direassign by name-match, sisanya insert baru.
-- Jalankan manual di Supabase SQL editor.
-- ============================================================

-- 1) Rename grup lama jadi grup Figma pertama
UPDATE service_category_groups
SET name = 'Fitness & Body Training'
WHERE name = 'Kesehatan & Olahraga';

-- 2) Insert 6 grup Figma sisanya (skip kalau nama sudah ada)
INSERT INTO service_category_groups (name)
SELECT v.name FROM (VALUES
  ('Mind-Body & Wellness'),
  ('Sports Skill Coaching'),
  ('Combat & Self Defense'),
  ('Outdoor & Adventure'),
  ('Rehab & Corrective Training'),
  ('Performance & Mental Coaching')
) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM service_category_groups g WHERE g.name = v.name);

-- 3) Rename & reassign kategori existing yang match by name
UPDATE service_categories SET name = 'Fitness' WHERE name = 'Gym';

UPDATE service_categories
SET group_id = (SELECT id FROM service_category_groups WHERE name = 'Mind-Body & Wellness')
WHERE name = 'Pilates';

-- 4) Insert 20 kategori baru sisanya (skip kalau nama sudah ada)
INSERT INTO service_categories (name, group_id, price_per_session)
SELECT v.name, g.id, v.price
FROM (VALUES
  ('Bodybuilding', 'Fitness & Body Training', 250000),
  ('Yoga', 'Mind-Body & Wellness', 150000),
  ('Aerobics', 'Mind-Body & Wellness', 150000),
  ('Football', 'Sports Skill Coaching', 150000),
  ('Racquet', 'Sports Skill Coaching', 150000),
  ('Athletics', 'Sports Skill Coaching', 150000),
  ('Swimming', 'Sports Skill Coaching', 150000),
  ('Golf', 'Sports Skill Coaching', 200000),
  ('Combat', 'Combat & Self Defense', 200000),
  ('Self-Defense', 'Combat & Self Defense', 200000),
  ('Cycling', 'Outdoor & Adventure', 150000),
  ('Running', 'Outdoor & Adventure', 150000),
  ('Hiking', 'Outdoor & Adventure', 150000),
  ('Diving', 'Outdoor & Adventure', 250000),
  ('Skiing', 'Outdoor & Adventure', 250000),
  ('Recovery Training', 'Rehab & Corrective Training', 200000),
  ('Physio Exercise', 'Rehab & Corrective Training', 200000),
  ('Postural Correction', 'Rehab & Corrective Training', 200000),
  ('Sports Psychology', 'Performance & Mental Coaching', 200000),
  ('Mental Coaching', 'Performance & Mental Coaching', 200000)
) AS v(name, group_name, price)
JOIN service_category_groups g ON g.name = v.group_name
WHERE NOT EXISTS (SELECT 1 FROM service_categories c WHERE c.name = v.name);
