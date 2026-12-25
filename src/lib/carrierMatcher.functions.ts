import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requirementsSchema, shareListingSchema, contactRequestSchema } from "./carrierMatch";

export const matchCarriers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => requirementsSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { findCarriers } = await import("./carrierMatcher.server");
    return findCarriers(context.supabase, data);
  });

export const shareCarrierListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => shareListingSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { saveListing } = await import("./carrierListings.server");
    const { consent: _consent, ...listing } = data;
    return saveListing(context.supabase, context.userId, listing);
  });
export const removeCarrierListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { removeListing } = await import("./carrierListings.server");
    return removeListing(context.supabase, context.userId);
  });

export const confirmCarrierContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => contactRequestSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { getConfirmedContact } = await import("./carrierListings.server");
    return getConfirmedContact(context.supabase, data);
  });
