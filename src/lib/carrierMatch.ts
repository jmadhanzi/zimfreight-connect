import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s, "Choose a valid date");
export const requirementsSchema = z.object({
  origin: z.string().trim().min(1).max(80), destination: z.string().trim().min(1).max(80),
  equipment: z.string().trim().min(1).max(60), weight_tonnes: z.number().positive().max(80),
  pickup_date: date, flex_days: z.number().int().min(0).max(30),
  max_rate_per_km: z.number().min(0).max(20).nullable(),
  cross_border: z.boolean(), zimra_required: z.boolean(), notes: z.string().max(500),
});
export type LoadRequirements = z.infer<typeof requirementsSchema>;
export const listingInputSchema = z.object({
  carrier_name: z.string().trim().min(1).max(80), equipment: z.string().trim().min(1).max(60),
  capacity_tonnes: z.number().positive().max(80), home_base: z.string().trim().min(1).max(80),
  preferred_routes: z.array(z.string().trim().min(1).max(80)).min(1).max(5), available_from: date,
  flex_days: z.number().int().min(0).max(30), min_rate_per_km: z.number().min(0).max(20).nullable(),
  cross_border: z.boolean(), zimra_registered: z.boolean(), notes: z.string().max(500),
});
export const listingSchema = listingInputSchema.extend({ user_id: z.string().uuid(), updated_at: z.string() });
export type CarrierListing = z.infer<typeof listingSchema>;
export const sharedContactSchema = z.string().regex(/^\+[1-9]\d{6,14}$/, "Use an international WhatsApp number, e.g. +263771234567").nullable();
export const shareListingSchema = listingInputSchema.extend({ contact_whatsapp: sharedContactSchema, consent: z.literal(true) });
export const contactRequestSchema = z.object({ carrier_id: z.string().uuid(), requirements: requirementsSchema, confirmed: z.literal(true) });
export function canContactCarrier(carrier: CarrierListing | null, requirements: LoadRequirements, confirmed: boolean, today = new Date().toISOString().slice(0, 10)) {
  return confirmed && requirements.pickup_date >= today && carrier !== null && carrierFits(carrier, requirements, today);
}
const day = (s: string) => Date.parse(s + "T00:00:00Z") / 86400000;
const equipmentName = (s: string) => s.trim().toLowerCase().replace(/\b\d+(?:\.\d+)?\s*t(?:onnes?)?\b/g, "").replace(/[^a-z]/g, "");

/** Reject confirmed incompatibilities; routes are preferences ranked by the model. */
export function carrierFits(c: CarrierListing, r: LoadRequirements, today = new Date().toISOString().slice(0, 10)) {
  if (c.capacity_tonnes < r.weight_tonnes) return false;
  if (r.cross_border && !c.cross_border) return false;
  if (r.zimra_required && !c.zimra_registered) return false;
  if (equipmentName(c.equipment) !== equipmentName(r.equipment)) return false;
  if (r.max_rate_per_km !== null && c.min_rate_per_km !== null && c.min_rate_per_km > r.max_rate_per_km) return false;
  const available = day(c.available_from), pickup = day(r.pickup_date);
  if (!Number.isFinite(available) || !Number.isFinite(pickup)) return false;
  if (available + c.flex_days < day(today)) return false;
  return available - c.flex_days <= pickup + r.flex_days && available + c.flex_days >= pickup - r.flex_days;
}
export const matchesSchema = z.object({ matches: z.array(z.object({
  carrier_id: z.string(), score: z.number().min(0).max(100), reason: z.string().min(1).max(240), caveats: z.string().max(600),
})).max(80) });
export type CarrierMatch = z.infer<typeof matchesSchema>["matches"][number];
export function validateCarrierMatches(value: unknown, candidates: CarrierListing[]): CarrierMatch[] {
  const parsed = matchesSchema.parse(value);
  const ids = new Set(candidates.map((c) => c.user_id)), seen = new Set<string>();
  return parsed.matches.filter((m) => {
    if (!ids.has(m.carrier_id) || seen.has(m.carrier_id)) return false;
    seen.add(m.carrier_id); return true;
  }).sort((a, b) => b.score - a.score).slice(0, 8);
}
