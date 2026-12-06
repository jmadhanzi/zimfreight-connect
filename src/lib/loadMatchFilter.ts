import type { Load } from "@/types";

export interface CarrierMatchProfile {
  equipment: string;
  capacity_tonnes: number;
  zimra_registered: boolean;
  home_base: string;
  preferred_routes: string[];
  cross_border: boolean;
  available_from: string | null;
  flex_days: number;
  min_rate_per_km: number | null;
  notes: string;
}

/** Hard rules a load must pass before the AI ranks it. */
export function passesHardRules(load: Load, p: CarrierMatchProfile, today = new Date()): boolean {
  if (load.status !== "available") return false;
  if (load.weight_tonnes != null && load.weight_tonnes > p.capacity_tonnes) return false;
  if (load.is_border_crossing && !p.cross_border) return false;
  if (load.zimra_required && !p.zimra_registered) return false;
  if (p.equipment && load.equipment_required) {
    const need = load.equipment_required.toLowerCase();
    if (need !== "any" && !need.includes(p.equipment.toLowerCase()) && !p.equipment.toLowerCase().includes(need)) return false;
  }
  if (p.min_rate_per_km != null) {
    const perKm = load.rate_per_km ?? (load.distance_km ? load.rate_usd / load.distance_km : null);
    if (perKm != null && perKm < p.min_rate_per_km) return false;
  }
  if (load.delivery_deadline && new Date(load.delivery_deadline) < today) return false;
  return true;
}

export function filterCandidates(loads: Load[], p: CarrierMatchProfile, limit = 40): Load[] {
  return loads.filter((l) => passesHardRules(l, p)).slice(0, limit);
}
