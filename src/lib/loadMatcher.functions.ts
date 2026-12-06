import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Load } from "@/types";
import { filterCandidates } from "./loadMatchFilter";

const profileSchema = z.object({
  equipment: z.string().max(60),
  capacity_tonnes: z.number().min(1).max(80),
  zimra_registered: z.boolean(),
  home_base: z.string().max(80),
  preferred_routes: z.array(z.string().max(80)).max(5),
  cross_border: z.boolean(),
  available_from: z.string().nullable(),
  flex_days: z.number().int().min(0).max(30),
  min_rate_per_km: z.number().min(0).max(20).nullable(),
  notes: z.string().max(500),
});

export const matchLoads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => profileSchema.parse(d))
  .handler(async ({ data, context }) => {
    const sb = (context as { supabase: any }).supabase;
    const userId = (context as { userId: string }).userId;
    await sb.from("carrier_match_profiles").upsert({ ...data, user_id: userId, updated_at: new Date().toISOString() });
    const { data: rows } = await sb.from("loads").select("*").eq("status", "available").order("created_at", { ascending: false }).limit(200);
    const candidates = filterCandidates((rows ?? []) as Load[], data);
    if (!candidates.length) return { matches: [], loads: [] as Load[], noCandidates: true, error: null as string | null };
    const { rankWithAI } = await import("./loadMatcher.server");
    const res = await rankWithAI(data, candidates);
    const byId = new Map(candidates.map((c) => [c.id, c]));
    return { matches: res.matches, loads: res.matches.map((m) => byId.get(m.load_id)!), noCandidates: false, error: res.error ?? null };
  });
