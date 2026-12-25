CREATE TABLE public.carrier_match_listings (
 user_id uuid PRIMARY KEY,
 carrier_name text NOT NULL CHECK (char_length(carrier_name) BETWEEN 1 AND 80),
 equipment text NOT NULL CHECK (char_length(equipment) BETWEEN 1 AND 60),
 capacity_tonnes numeric NOT NULL CHECK (capacity_tonnes > 0 AND capacity_tonnes <= 80),
 home_base text NOT NULL,
 preferred_routes text[] NOT NULL DEFAULT '{}',
 available_from date NOT NULL,
 flex_days integer NOT NULL DEFAULT 0 CHECK (flex_days BETWEEN 0 AND 30),
 min_rate_per_km numeric CHECK (min_rate_per_km BETWEEN 0 AND 20),
 cross_border boolean NOT NULL DEFAULT false,
 zimra_registered boolean NOT NULL DEFAULT false,
 notes text NOT NULL DEFAULT '',
 contact_whatsapp text CHECK (contact_whatsapp IS NULL OR contact_whatsapp ~ '^\+[1-9][0-9]{6,14}$'),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.carrier_match_listings TO authenticated;
GRANT ALL ON public.carrier_match_listings TO service_role;
ALTER TABLE public.carrier_match_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed in users view opted-in listings" ON public.carrier_match_listings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Carriers create own listing" ON public.carrier_match_listings FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Carriers update own listing" ON public.carrier_match_listings FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Carriers remove own listing" ON public.carrier_match_listings FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX carrier_match_listings_availability_idx ON public.carrier_match_listings (available_from,user_id);