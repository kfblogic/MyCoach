-- Home quick actions: Block Time / Vacation Mode / Pause New Bookings.
-- One table, `kind` discriminates. start_at/end_at always timestamptz so all
-- three read the same way; UI computes the right range per kind.
create table if not exists public.trainer_schedule_blocks (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer(id) on delete cascade,
  kind text not null check (kind in ('block_time', 'vacation', 'pause_bookings')),
  start_at timestamptz not null,
  end_at timestamptz not null,
  reason text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists trainer_schedule_blocks_trainer_idx
  on public.trainer_schedule_blocks (trainer_id, start_at, end_at);

alter table public.trainer_schedule_blocks enable row level security;

create policy "trainer manages own schedule blocks"
  on public.trainer_schedule_blocks
  for all
  using (auth.uid() = trainer_id)
  with check (auth.uid() = trainer_id);
