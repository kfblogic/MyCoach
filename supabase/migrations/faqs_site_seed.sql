-- =============================================================================
-- FAQ SITUS PUBLIK — dipindahkan dari kode ke database
-- =============================================================================
-- Salinan persis FAQS_HOME, FAQS_MEMBERS, dan FAQS_TRAINERS dari
-- Web-MyCoach/src/content/site.ts. Tidak ada satu kata pun yang diubah, supaya
-- menyalakan fitur ini tidak mengubah tampilan situs sama sekali.
--
-- Konstantanya tetap dipertahankan di kode sebagai fallback: kalau tabelnya
-- kosong untuk sebuah halaman, situs merender daftar bawaannya, bukan bagian
-- FAQ yang kosong.
--
-- Aman diulang: baris dikenali dari (audience, question), jadi menjalankan
-- ulang tidak menggandakan dan tidak menimpa suntingan admin.
-- =============================================================================

-- `category` NOT NULL dan dipakai layar Help & Support untuk mengelompokkan.
-- FAQ situs tidak ikut pengelompokan itu, jadi diberi satu kategori netral.
insert into public.faqs (audience, category, question, answer, sort_order, is_active)
select v.audience, 'General', v.question, v.answer, v.sort_order, true
from (values

('home', 'What is My Coach ID?',
 'My Coach ID is a platform that connects members with trusted coaches across various sports. Whether you''re looking to improve your fitness, learn a new sport, or grow your coaching business, everything can be managed in one place.', 1),
('home', 'Who can use My Coach ID?',
 'Anyone can. Members use it to find coaches and book sessions, while coaches use it to manage bookings, schedules, and their coaching profile.', 2),
('home', 'How do I book a coaching session?',
 'Pick a coach, choose the service and session type, set the location and schedule, then confirm. Your coach reviews the request and confirms the session.', 3),
('home', 'Is My Coach ID available on iOS and Android?',
 'Yes. My Coach ID is available on both the App Store and Google Play, and your account works across every device.', 4),

('members', 'How do I find the right coach?',
 'Browse coach profiles, explore their sports specialties, experience, ratings, and reviews to find the best match for your goals.', 1),
('members', 'Can I book more than one coach?',
 'Yes. You can train with as many coaches as you like across different sports, all managed from the same account.', 2),
('members', 'Can I manage my upcoming sessions?',
 'All of your upcoming and past sessions live in one place, with reminders so nothing gets missed.', 3),
('members', 'Is My Coach ID free to download?',
 'Yes, downloading and creating an account is free. You only pay for the coaching sessions you book.', 4),

('trainers', 'How do I start coaching on My Coach ID?',
 'Create a coach profile, add your sports specialties and certifications, and set your availability. Once verified you can start receiving booking requests.', 1),
('trainers', 'Can I set my own schedule and rates?',
 'Yes. You control your availability, session types, and pricing, and you can update them at any time.', 2),
('trainers', 'How do I get paid?',
 'Payments are handled securely in the app and released to your account after each completed session.', 3),
('trainers', 'Can I coach more than one sport?',
 'You can list every sport you are qualified for, which helps more members discover your profile.', 4)

) as v(audience, question, answer, sort_order)
where not exists (
  select 1 from public.faqs f
  where f.audience = v.audience and f.question = v.question
);

do $mig$
declare
  r record;
begin
  for r in
    select audience, count(*) as n from public.faqs group by audience order by audience
  loop
    raise notice 'faqs %: % baris', r.audience, r.n;
  end loop;
end $mig$;
