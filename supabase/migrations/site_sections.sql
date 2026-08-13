-- =============================================================================
-- BLOK ISI SITUS PUBLIK YANG BISA DIATUR ADMIN
-- =============================================================================
-- Halaman /members dan /trainers seluruh teksnya konstanta di
-- Web-MyCoach/src/content/site.ts — judul hero, daftar fitur, poin aplikasi,
-- dan CTA. Mengubah satu kalimat berarti mengubah kode dan merilis ulang.
--
-- Satu tabel generik, bukan satu kolom per teks: bentuk isinya berbeda-beda
-- (judul hero itu daftar potongan berwarna, fitur itu daftar objek), dan
-- menambah halaman baru nanti tidak boleh berarti menambah kolom lagi.
--
-- `content` sengaja jsonb tanpa constraint bentuk. Yang menjaga bentuknya
-- adalah editor di panel dan fallback di situs: setiap pembacaan jatuh ke
-- konstanta yang sudah ter-bundle, jadi baris yang rusak atau belum ada tetap
-- merender halaman hari ini, bukan halaman kosong.
--
-- Seed di bawah adalah SALINAN PERSIS dari content/site.ts yang berlaku saat
-- berkas ini ditulis — tidak ada satu kata pun yang diubah. Menyalakan fitur
-- ini tidak boleh mengubah tampilan situs sama sekali; perubahan datang
-- belakangan lewat panel, oleh manusia yang memang bermaksud mengubahnya.
--
-- Aman diulang: `on conflict do nothing` supaya suntingan admin tidak pernah
-- tertimpa kalau berkas ini dijalankan lagi.
-- =============================================================================

create table if not exists public.site_sections (
  page       text not null,
  key        text not null,
  content    jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  primary key (page, key)
);

comment on table public.site_sections is
  'Blok isi situs publik per halaman. Situs selalu punya fallback ter-bundle, jadi baris yang hilang tidak mengosongkan halaman.';

alter table public.site_sections enable row level security;

-- Isi situs publik memang untuk dibaca siapa pun, termasuk pengunjung anonim.
drop policy if exists site_sections_public_read on public.site_sections;
create policy site_sections_public_read on public.site_sections
  for select to anon, authenticated using (true);

drop policy if exists site_sections_admin_write on public.site_sections;
create policy site_sections_admin_write on public.site_sections
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create or replace function public.touch_site_section()
returns trigger language plpgsql as $fn$
begin
  new.updated_at := now();
  return new;
end;
$fn$;

drop trigger if exists tg_touch_site_section on public.site_sections;
create trigger tg_touch_site_section
  before update on public.site_sections
  for each row execute function public.touch_site_section();


insert into public.site_sections (page, key, content) values

('members', 'hero', $j${
  "badge": "For Members",
  "title": [
    { "text": "Find the Right Coach. " },
    { "text": "Achieve Your Goals. " },
    { "text": "Every Step of the Way.", "gold": true }
  ],
  "description": "Discover trusted coaches across a variety of sports, book sessions with confidence, and stay motivated throughout your fitness journey."
}$j$::jsonb),

('members', 'features', $j${
  "badge": "Built for Members",
  "title": [{ "text": "Everything You Need to Reach Your Goals" }],
  "items": [
    { "icon": "profile-check", "title": "Find Trusted Coaches", "description": "Browse verified coaches across multiple sports and choose the one that matches your goals" },
    { "icon": "bookings-complete", "title": "Easy Booking", "description": "Book coaching sessions in just a few taps with flexible scheduling" },
    { "icon": "more-sports", "title": "Explore Multiple Sports", "description": "Discover coaches for fitness, running, swimming, football, yoga, pilates, and more" },
    { "icon": "todo", "title": "Manage Your Sessions", "description": "Keep track of upcoming sessions and stay organized throughout your coaching journey" },
    { "icon": "session-members", "title": "Learn From Trusted Coaches", "description": "View coach profiles, ratings, and reviews before booking with confidence" }
  ]
}$j$::jsonb),

('members', 'app', $j${
  "title": [{ "text": "One App. ", "gold": true }, { "text": "All Your Training." }],
  "description": "Everything you need to train smarter with trusted coaches.",
  "points": [
    { "title": "Trusted coaches", "description": "Train with verified and trusted coaches" },
    { "title": "Multiple sports", "description": "Explore coaches across multiple sports categories" },
    { "title": "Easy bookings", "description": "Book coaching sessions in just minutes" },
    { "title": "Organized sessions", "description": "Keep every training session well organized" }
  ]
}$j$::jsonb),

('members', 'cta', $j${
  "title": "Find Your Perfect Coach Today",
  "description": "Explore a wide range of sports and connect with coaches who match your goals and training style"
}$j$::jsonb),

('trainers', 'hero', $j${
  "badge": "For Trainers",
  "title": [
    { "text": "More Members. " },
    { "text": "Better Coaching. " },
    { "text": "Bigger Impact.", "gold": true }
  ],
  "description": "Thousands of coaches are growing their businesses and making a bigger impact every day with My Coach ID"
}$j$::jsonb),

('trainers', 'features', $j${
  "badge": "Built for Coaches",
  "title": [{ "text": "Powering Every Coaching Journey" }],
  "items": [
    { "icon": "bookings", "title": "Manage Bookings", "description": "Easily accept, organize, and manage your coaching bookings in one place" },
    { "icon": "calendar-2", "title": "Manage Your Schedule", "description": "Set your availability, organize your coaching sessions, and avoid scheduling conflicts" },
    { "icon": "treadmill", "title": "Multi-Sport Expertise", "description": "Showcase your expertise across multiple sports and help more members find the right coach" },
    { "icon": "session-members", "title": "Manage Members", "description": "Keep track of your members, view coaching history, and stay connected throughout every training journey" },
    { "icon": "verified-outline", "title": "Build Your Reputation", "description": "Earn reviews from members and grow a trusted coaching profile with every completed session" }
  ]
}$j$::jsonb),

('trainers', 'app', $j${
  "title": [{ "text": "Everything Coaches Need " }, { "text": "in One App", "gold": true }],
  "description": "Manage your coaching journey more efficiently with tools designed for modern coaches.",
  "points": [
    { "title": "Real-time Booking Notifications", "description": "Stay informed with real-time booking alerts" },
    { "title": "In-app Chat with Members", "description": "Communicate directly with your members anytime" },
    { "title": "Session History & Notes", "description": "Review past sessions and coaching notes" },
    { "title": "Secure Payments", "description": "Enjoy safe and secure payment transactions" }
  ]
}$j$::jsonb),

('trainers', 'cta', $j${
  "title": "Take Your Coaching to the Next Level",
  "description": "From managing sessions to earning member trust, My Coach ID helps you coach with confidence."
}$j$::jsonb),

('home', 'cta', $j${
  "title": "Start Your Journey Today!",
  "description": "Download My Coach ID and experience a smarter way to connect through sports"
}$j$::jsonb)

on conflict (page, key) do nothing;

do $mig$
declare
  v_n integer;
begin
  select count(*) into v_n from public.site_sections;
  raise notice 'site_sections: % blok', v_n;
end $mig$;
