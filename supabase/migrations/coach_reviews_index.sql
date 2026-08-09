-- supabase/migrations/coach_reviews_index.sql
-- Coach Profile, layar "Review" (See All), dan trainer/ratings semuanya menjalankan
-- `where trainer_id = ? order by created_at desc`. Satu-satunya index yang ada
-- (unik booking_id+session) tidak melayani query itu.
create index if not exists training_feedbacks_trainer_created_idx
  on public.training_feedbacks (trainer_id, created_at desc);
