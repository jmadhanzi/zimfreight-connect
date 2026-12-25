import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import type { listingInputSchema } from "./carrierMatch";
export async function saveListing(sb: SupabaseClient, userId: string, data: z.infer<typeof listingInputSchema>) {
  if (data.available_from < new Date().toISOString().slice(0, 10)) return { error: "Choose today or a future availability date." };
  const { error } = await sb.from("carrier_match_listings").upsert({ ...data, user_id: userId, updated_at: new Date().toISOString() });
  return { error: error ? "Carrier sharing is not connected yet. Your details have not been published." : null };
}
export async function removeListing(sb: SupabaseClient, userId: string) {
  const { error } = await sb.from("carrier_match_listings").delete().eq("user_id", userId);
  return { error: error ? "Could not remove your listing. Please try again when Lovable Cloud is available." : null };
}
