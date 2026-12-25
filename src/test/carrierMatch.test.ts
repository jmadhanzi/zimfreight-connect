// @ts-ignore bun provides this module at test time
import { describe, expect, test } from "bun:test";
import { carrierFits, requirementsSchema, validateCarrierMatches, canContactCarrier, contactRequestSchema, shareListingSchema } from "../lib/carrierMatch";
import type { CarrierListing, LoadRequirements } from "../lib/carrierMatch";
import { getConfirmedContact } from "../lib/carrierListings.server";
import type { SupabaseClient } from "@supabase/supabase-js";
const requirements: LoadRequirements = { origin: "Harare", destination: "Bulawayo", equipment: "Flatbed", weight_tonnes: 20,
  pickup_date: "2027-01-10", flex_days: 0, max_rate_per_km: 2, cross_border: false, zimra_required: false, notes: "" };
const carrier: CarrierListing = { user_id: "11111111-1111-4111-8111-111111111111", carrier_name: "Test carrier", equipment: "Flatbed 30T", capacity_tonnes: 30,
  home_base: "Harare", preferred_routes: ["Bulawayo"], available_from: "2027-01-10", flex_days: 0, min_rate_per_km: 1,
  cross_border: false, zimra_registered: false, notes: "", updated_at: "2027-01-01" };
const fits = (c: Partial<CarrierListing>, r: Partial<LoadRequirements> = {}) => carrierFits({ ...carrier, ...c }, { ...requirements, ...r }, "2027-01-01");
describe("broker carrier matching", () => {
  test("compatible truck with capacity suffix passes", () => expect(fits({})).toBe(true));
  test("insufficient capacity is excluded", () => expect(fits({ capacity_tonnes: 19 })).toBe(false));
  test("incompatible equipment is excluded", () => expect(fits({ equipment: "Tanker" })).toBe(false));
  test("cross border capability is required", () => { expect(fits({}, { cross_border: true })).toBe(false); expect(fits({ cross_border: true }, { cross_border: true })).toBe(true); });
  test("ZIMRA requirement is enforced", () => { expect(fits({}, { zimra_required: true })).toBe(false); expect(fits({ zimra_registered: true }, { zimra_required: true })).toBe(true); });
  test("known asking rate above budget is excluded", () => expect(fits({ min_rate_per_km: 2.1 })).toBe(false));
  test("unknown rate is left for confirmation", () => expect(fits({ min_rate_per_km: null })).toBe(true));
  test("nonoverlapping dates are excluded", () => expect(fits({ available_from: "2027-01-12" })).toBe(false));
  test("flexible dates can overlap", () => expect(fits({ available_from: "2027-01-12", flex_days: 1 }, { flex_days: 1 })).toBe(true));
  test("expired availability is excluded", () => expect(fits({ available_from: "2026-12-31" }, { pickup_date: "2026-12-31" })).toBe(false));
  test("model cannot introduce or duplicate carriers", () => {
    const match = { carrier_id: carrier.user_id, score: 90, reason: "Capacity and route fit", caveats: "Confirm availability" };
    expect(validateCarrierMatches({ matches: [match, match, { ...match, carrier_id: "invented" }] }, [carrier])).toEqual([match]);
  });
  test("invalid model scores are rejected", () => expect(() => validateCarrierMatches({ matches: [{ carrier_id: carrier.user_id, score: 101, reason: "Fit", caveats: "" }] }, [carrier])).toThrow());
  test("impossible pickup dates are rejected", () => expect(requirementsSchema.safeParse({ ...requirements, pickup_date: "2027-02-30" }).success).toBe(false));
  test("contact requires broker confirmation", () => {
    expect(canContactCarrier(carrier, requirements, false, "2027-01-01")).toBe(false);
    expect(canContactCarrier(carrier, requirements, true, "2027-01-01")).toBe(true);
    expect(contactRequestSchema.safeParse({ carrier_id: carrier.user_id, requirements, confirmed: false }).success).toBe(false);
  });
  test("withdrawn and incompatible carriers cannot be contacted", () => {
    expect(canContactCarrier(null, requirements, true, "2027-01-01")).toBe(false);
    expect(canContactCarrier({ ...carrier, capacity_tonnes: 19 }, requirements, true, "2027-01-01")).toBe(false);
    expect(canContactCarrier(carrier, requirements, true, "2027-01-11")).toBe(false);
  });
  test("sharing a contact requires explicit opt-in", () => {
    expect(shareListingSchema.safeParse({ ...carrier, contact_whatsapp: "+12025550123", consent: false }).success).toBe(false);
    expect(shareListingSchema.safeParse({ ...carrier, contact_whatsapp: "+12025550123", consent: true }).success).toBe(true);
  });
  test("match reasons must be concise", () => expect(() => validateCarrierMatches({ matches: [{ carrier_id: carrier.user_id, score: 90, reason: "x".repeat(241), caveats: "" }] }, [carrier])).toThrow());
  test("recommendations are ranked best first", () => {
    const second = { ...carrier, user_id: "22222222-2222-4222-8222-222222222222" };
    const matches = [{ carrier_id: carrier.user_id, score: 60, reason: "Fit", caveats: "" }, { carrier_id: second.user_id, score: 95, reason: "Better route fit", caveats: "" }];
    expect(validateCarrierMatches({ matches }, [carrier, second]).map((m) => m.score)).toEqual([95, 60]);
  });
  test("contact lookup only returns explicitly shared numbers after confirmation", async () => {
    const lookup = (data: unknown) => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data, error: null }) }) }) }) }) as unknown as SupabaseClient;
    const current = new Date().toISOString().slice(0, 10);
    const activeCarrier = { ...carrier, available_from: current, contact_whatsapp: "+12025550123" };
    const request = { carrier_id: carrier.user_id, requirements: { ...requirements, pickup_date: current }, confirmed: true as const };
    expect((await getConfirmedContact(lookup(activeCarrier), request)).url).toContain("https://wa.me/12025550123?text=");
    expect((await getConfirmedContact(lookup({ ...activeCarrier, contact_whatsapp: null }), request)).url).toBeNull();
    expect((await getConfirmedContact(lookup(null), request)).url).toBeNull();
    expect((await getConfirmedContact(lookup({ ...activeCarrier, capacity_tonnes: 19 }), request)).url).toBeNull();
  });
});
