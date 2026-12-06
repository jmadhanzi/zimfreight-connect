import { streamResponse, GatewayError, PaymentRequiredError, RateLimitError } from "@lovable.dev/ai-gateway";
import type { Load } from "@/types";
import type { CarrierMatchProfile } from "./loadMatchFilter";

export interface MatchResult { load_id: string; score: number; reason: string; caveats: string }

export async function rankWithAI(profile: CarrierMatchProfile, candidates: Load[]): Promise<{ matches: MatchResult[]; error?: string }> {
  const compact = candidates.map((l) => ({
    id: l.id, origin: l.origin, destination: l.destination, km: l.distance_km, type: l.load_type,
    equipment: l.equipment_required, tonnes: l.weight_tonnes, rate_usd: l.rate_usd, rate_per_km: l.rate_per_km,
    pickup: l.pickup_date, deadline: l.delivery_deadline, border: l.is_border_crossing, urgent: l.is_urgent, notes: l.notes,
  }));
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6.1-sol",
      instructions: "You are a freight dispatcher in Zimbabwe. Rank loads for the carrier. Return at most 8 best matches, best first. Score 0-100. 'reason' is one short plain sentence on why it fits (route, truck, rate vs their minimum). 'caveats' is a short note on any downside or empty string. Only use load ids given.",
      input: [{ role: "user", content: JSON.stringify({ carrier: profile, today: new Date().toISOString().slice(0, 10), loads: compact }) }],
      text: {
        format: {
          type: "json_schema", name: "load_matches", strict: true,
          schema: {
            type: "object", additionalProperties: false, required: ["matches"],
            properties: { matches: { type: "array", items: {
              type: "object", additionalProperties: false, required: ["load_id", "score", "reason", "caveats"],
              properties: { load_id: { type: "string" }, score: { type: "number" }, reason: { type: "string" }, caveats: { type: "string" } },
            } } },
          },
        },
      },
    });
    let text = "";
    for await (const ev of stream) {
      if (ev.type === "response.output_text.delta") text += ev.delta;
    }
    const ids = new Set(candidates.map((c) => c.id));
    const parsed = JSON.parse(text) as { matches: MatchResult[] };
    return { matches: parsed.matches.filter((m) => ids.has(m.load_id)).slice(0, 8) };
  } catch (e) {
    console.error("load matcher AI error", e);
    if (e instanceof PaymentRequiredError) return { matches: [], error: "AI credits have run out. Please try again later." };
    if (e instanceof RateLimitError) return { matches: [], error: "Too many requests right now. Please wait a minute and try again." };
    if (e instanceof GatewayError) return { matches: [], error: "The AI matcher couldn't finish. Please try again." };
    return { matches: [], error: "Something went wrong while matching loads." };
  }
}
