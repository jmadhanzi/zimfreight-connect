// @ts-ignore bun provides this module at test time
import { describe, expect, test } from "bun:test";
import { carrierFits, requirementsSchema, validateCarrierMatches } from "../lib/carrierMatch";
import type { CarrierListing, LoadRequirements } from "../lib/carrierMatch";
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
});
