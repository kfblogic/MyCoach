-- Profile folder: "My Videos" (upload/manage/edit) + "My Ratings" (read-only display).
create table if not exists public.trainer_videos (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer(id) on delete cascade,
  category_id uuid references public.service_categories(id) on delete set null,
  title text not null,
  video_path text not null,
  thumbnail_path text,
  views int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists trainer_videos_trainer_idx on public.trainer_videos (trainer_id, created_at desc);

alter table public.trainer_videos enable row level security;

create policy "trainer manages own videos"
  on public.trainer_videos for all
  using (auth.uid() = trainer_id)
  with check (auth.uid() = trainer_id);

create policy "anyone can view videos"
  on public.trainer_videos for select
  using (true);

-- Reviews: submitted by customers (not built in this pass — trainer-only rebuild),
-- this table + trainer-facing read-only display is the infra for that later feature.
create table if not exists public.trainer_reviews (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer(id) on delete cascade,
  customer_id uuid not null references public.customer(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  category_id uuid references public.service_categories(id) on delete set null,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create index if not exists trainer_reviews_trainer_idx on public.trainer_reviews (trainer_id, created_at desc);

alter table public.trainer_reviews enable row level security;

create policy "trainer views own reviews"
  on public.trainer_reviews for select
  using (auth.uid() = trainer_id or auth.uid() = customer_id);

create policy "customer inserts own review"
  on public.trainer_reviews for insert
  with check (auth.uid() = customer_id);
