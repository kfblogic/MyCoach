-- Exercise Library (trainer Home > Exercise Library) — shared read-only library.
-- Tidak ada policy insert/update/delete: dikelola manual lewat SQL (admin), bukan CRUD dari app.
create table if not exists exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  muscle_groups text[] not null default '{}',
  steps jsonb not null default '[]', -- [{title, description}] — tanpa photo_url, UI pakai placeholder ikon
  created_at timestamptz not null default now()
);

alter table exercises enable row level security;

create policy exercises_select_all on exercises
  for select
  to authenticated
  using (true);

-- Seed 4 contoh sesuai Figma_Trainer/Home/Exercise Library.png & Exercise Detail.png.
-- Push Up: 5 langkah teks asli dari mockup. 3 lainnya: langkah generik standar.
insert into exercises (name, muscle_groups, steps) values
(
  'Push Up',
  array['Chest', 'Triceps'],
  '[
    {"title": "Starting Position", "description": "Place your hands slightly wider than shoulder-width apart. Extend your legs behind you and keep your body in a straight line from head to heels."},
    {"title": "Brace Your Core", "description": "Engage your core and glutes to stabilize your body. Keep your neck neutral and look slightly ahead to maintain proper alignment."},
    {"title": "Lower Your Body", "description": "Bend your elbows at approximately a 45-degree angle and lower your chest toward the floor in a controlled motion until your elbows reach about 90 degrees."},
    {"title": "Push Up", "description": "Press through your palms to extend your arms and return to the starting position while keeping your body straight."},
    {"title": "Repeat with Control", "description": "Perform each repetition with a smooth, controlled movement while maintaining proper posture and breathing throughout the exercise."}
  ]'::jsonb
),
(
  'High Knees',
  array['Hip Flexors', 'Core'],
  '[
    {"title": "Starting Position", "description": "Stand tall with your feet hip-width apart and arms bent at 90 degrees, ready to move."},
    {"title": "Drive Your Knee Up", "description": "Lift one knee toward your chest as high as comfortably possible while staying on the ball of your other foot."},
    {"title": "Alternate Legs Quickly", "description": "Switch legs in a running motion, driving the opposite knee up as the first foot returns to the ground."},
    {"title": "Maintain Pace and Posture", "description": "Keep your chest up and core engaged, pumping your arms in rhythm with your legs for a steady, quick pace."}
  ]'::jsonb
),
(
  'Plank',
  array['Core'],
  '[
    {"title": "Starting Position", "description": "Rest on your forearms and toes with elbows aligned under your shoulders and body in a straight line."},
    {"title": "Engage Your Core", "description": "Tighten your abdominal muscles and glutes to prevent your hips from sagging or rising."},
    {"title": "Hold the Position", "description": "Keep your neck neutral and hold the position for the target duration without letting your form break down."},
    {"title": "Breathe Steadily", "description": "Breathe normally throughout the hold instead of holding your breath, keeping the body stable and controlled."}
  ]'::jsonb
),
(
  'Sprint & Finish',
  array['Speed', 'Finishing'],
  '[
    {"title": "Starting Position", "description": "Get into a staggered stance with your weight forward, ready to explode into the sprint."},
    {"title": "Explosive Start", "description": "Drive hard off your front foot and pump your arms to accelerate quickly over the first few steps."},
    {"title": "Maintain Top Speed", "description": "Keep your posture tall and strides quick and powerful as you reach maximum speed."},
    {"title": "Finish Strong", "description": "Push through the finish line at full effort instead of slowing down before you cross it."}
  ]'::jsonb
);
