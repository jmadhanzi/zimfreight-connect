CREATE TABLE public.carrier_match_profiles (
  user_id uuid PRIMARY KEY,
  equipment text NOT NULL DEFAULT '',
  capacity_tonnes numeric NOT NULL DEFAULT 30,
  zimra_registered boolean NOT NULL DEFAULT false,
  home_base text NOT NULL DEFAULT '',
  preferred_routes text[] NOT NULL DEFAULT '{}',
  cross_border boolean NOT NULL DEFAULT false,
  available_from date,
  flex_days integer NOT NULL DEFAULT 2,
  min_rate_per_km numeric,
  notes text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.carrier_match_profiles TO authenticated;
GRANT ALL ON public.carrier_match_profiles TO service_role;
ALTER TABLE public.carrier_match_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own select" ON public.carrier_match_profiles FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "own insert" ON public.carrier_match_profiles FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own update" ON public.carrier_match_profiles FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own delete" ON public.carrier_match_profiles FOR DELETE TO authenticated USING (user_id = (select auth.uid()));