// @ts-ignore bun provides this module at test time
import { describe, expect, test } from "bun:test";
import { passesHardRules, type CarrierMatchProfile } from "../lib/loadMatchFilter";
import type { Load } from "../types";

const profile: CarrierMatchProfile = {
  equipment: "flatbed", capacity_tonnes: 30, zimra_registered: false, home_base: "Harare",
  preferred_routes: [], cross_border: false, available_from: null, flex_days: 2, min_rate_per_km: 1.5, notes: "",
};
const load = (o: Partial<Load>): Load => ({
  id: "1", poster_id: "p", origin: "Harare", destination: "Bulawayo", highway: null, distance_km: 440,
  load_type: "general", equipment_required: "Flatbed", weight_tonnes: 20, num_loads: 1, rate_usd: 880,
  rate_per_km: 2, payment_terms: null, pickup_date: null, delivery_deadline: null, notes: null,
  status: "available", is_border_crossing: false, zimra_required: false, commodity_value: null,
  is_urgent: false, views: 0, created_at: "", ...o,
});

describe("hard rules", () => {
  test("fitting load passes", () => expect(passesHardRules(load({}), profile)).toBe(true));
  test("too heavy is rejected", () => expect(passesHardRules(load({ weight_tonnes: 34 }), profile)).toBe(false));
  test("wrong equipment is rejected", () => expect(passesHardRules(load({ equipment_required: "Tanker" }), profile)).toBe(false));
  test("cross-border rejected unless allowed", () => {
    expect(passesHardRules(load({ is_border_crossing: true }), profile)).toBe(false);
    expect(passesHardRules(load({ is_border_crossing: true }), { ...profile, cross_border: true })).toBe(true);
  });
  test("rate below minimum is rejected", () => expect(passesHardRules(load({ rate_per_km: 1.2 }), profile)).toBe(false));
});
