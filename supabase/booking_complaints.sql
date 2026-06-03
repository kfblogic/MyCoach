-- Migration: booking_complaints table for "Ajukan Kendala" feature
-- Jalankan manual di Supabase SQL editor.

CREATE TABLE IF NOT EXISTS public.booking_complaints (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  trainer_id uuid NOT NULL,
  customer_name text NOT NULL,
  trainer_name text NOT NULL,
  session_date date,
  session_time time without time zone,
  description text NOT NULL,
  photo_paths jsonb DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'open'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT booking_complaints_pkey PRIMARY KEY (id),
  CONSTRAINT booking_complaints_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES public.bookings(id),
  CONSTRAINT booking_complaints_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES auth.users(id),
  CONSTRAINT booking_complaints_trainer_id_fkey FOREIGN KEY (trainer_id) REFERENCES auth.users(id)
);

-- RLS
ALTER TABLE public.booking_complaints ENABLE ROW LEVEL SECURITY;

-- Customer bisa insert + baca kendala miliknya
CREATE POLICY "customer_insert_own_complaints" ON public.booking_complaints
  FOR INSERT WITH CHECK (auth.uid() = customer_id);

CREATE POLICY "customer_read_own_complaints" ON public.booking_complaints
  FOR SELECT USING (auth.uid() = customer_id);

-- Trainer bisa baca kendala yang ditujukan padanya
CREATE POLICY "trainer_read_complaints" ON public.booking_complaints
  FOR SELECT USING (auth.uid() = trainer_id);
