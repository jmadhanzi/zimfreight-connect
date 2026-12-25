import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { canContactCarrier, listingSchema, sharedContactSchema } from "./carrierMatch";
import type { shareListingSchema, contactRequestSchema } from "./carrierMatch";
export async function saveListing(sb: SupabaseClient, userId: string, data: Omit<z.infer<typeof shareListingSchema>, "consent">) {
  if (data.available_from < new Date().toISOString().slice(0, 10)) return { error: "Choose today or a future availability date." };
  const { error } = await sb.from("carrier_match_listings").upsert({ ...data, user_id: userId, updated_at: new Date().toISOString() });
  return { error: error ? "Carrier sharing is not connected yet. Your details have not been published." : null };
}

export async function getConfirmedContact(sb: SupabaseClient, request: z.infer<typeof contactRequestSchema>) {
  const { data, error } = await sb.from("carrier_match_listings").select("*").eq("user_id", request.carrier_id).maybeSingle();
  const parsed = listingSchema.safeParse(data);
  if (error || !parsed.success || !canContactCarrier(parsed.data, request.requirements, request.confirmed)) {
    return { url: null, error: "This carrier is no longer an eligible shared match. Find carriers again before contacting them." };
  }
  const contact = sharedContactSchema.safeParse(data.contact_whatsapp);
  if (!contact.success || !contact.data) return { url: null, error: "This carrier has not shared a WhatsApp number. No contact was made." };
  const r = request.requirements;
  const message = `Hello, I found your shared truck on ZimFreight. Can you confirm availability for ${r.origin} to ${r.destination}, ${r.weight_tonnes}t ${r.equipment}, pickup ${r.pickup_date} ±${r.flex_days} days? Please confirm capacity, documents and rate before we agree on dispatch.`;
  return { url: `https://wa.me/${contact.data.slice(1)}?text=${encodeURIComponent(message)}`, error: null };
}
export async function removeListing(sb: SupabaseClient, userId: string) {
  const { error } = await sb.from("carrier_match_listings").delete().eq("user_id", userId);
  return { error: error ? "Could not remove your listing. Please try again when Lovable Cloud is available." : null };
}
