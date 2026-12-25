import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { shareListingSchema } from "@/lib/carrierMatch";
import { shareCarrierListing, removeCarrierListing } from "@/lib/carrierMatcher.functions";
import { useAuth } from "@/hooks/useAuth";
import { AuthModal } from "@/components/auth/AuthModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/carrier-availability")({
  head: () => ({ meta: [ { title: "Share carrier availability · ZimFreight" },
    { name: "description", content: "Share your truck availability with signed-in brokers for AI carrier matching." },
    { property: "og:title", content: "Share carrier availability · ZimFreight" },
    { property: "og:description", content: "Let brokers find your available truck." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, ] }), component: AvailabilityPage,
});
function AvailabilityPage() {
  const { user } = useAuth();
  const [auth, setAuth] = useState(false), [message, setMessage] = useState("");
  const save = useServerFn(shareCarrierListing), remove = useServerFn(removeCarrierListing), qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["carrier-listings"] });
  const publishing = useMutation({ mutationFn: save, retry: false, onSuccess: (result) => { setMessage(result.error ?? "Your availability is now shared with signed-in brokers."); if (!result.error) void invalidate(); } });
  const withdrawing = useMutation({ mutationFn: remove, retry: false, onSuccess: (result) => { setMessage(result.error ?? "Your listing has been removed from broker matching."); if (!result.error) void invalidate(); } });
  const pending = publishing.isPending || withdrawing.isPending;
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (pending) return; if (!user) { setAuth(true); return; }
    const form = new FormData(event.currentTarget), str = (key: string) => String(form.get(key) ?? "");
    const parsed = shareListingSchema.safeParse({ carrier_name: str("name"), equipment: str("equipment"), capacity_tonnes: Number(str("capacity")),
      home_base: str("base"), preferred_routes: str("destinations").split(",").map((s) => s.trim()).filter(Boolean),
      available_from: str("available"), flex_days: Number(str("flex")), min_rate_per_km: str("rate") === "" ? null : Number(str("rate")),
      cross_border: form.get("border") === "on", zimra_registered: form.get("zimra") === "on", notes: str("notes"), contact_whatsapp: str("contact").trim() || null, consent: form.get("consent") === "on" });
    if (!parsed.success) { setMessage(parsed.error.issues[0]?.message ?? "Check your availability details."); return; }
    if (form.get("consent") !== "on") { setMessage("Please agree to share your availability before publishing."); return; }
    setMessage(""); publishing.mutate({ data: { ...parsed.data, consent: true } });
  };
  return <div className="mx-auto max-w-2xl px-4 py-8">
    <Link to="/match" className="text-sm text-muted-foreground">← Back to AI Match</Link>
    <p className="section-kicker mt-6">Carrier availability</p><h1 className="mt-3 text-3xl font-bold">Let brokers find your truck</h1>
    <p className="mt-3 text-muted-foreground">This is separate from your private load-matching preferences. Share only the details you want signed-in brokers to see.</p>
    <form onSubmit={submit} className="mt-6 space-y-5 rounded-xl border bg-card p-5">
      <fieldset disabled={pending} className="space-y-4">
        <Field label="Carrier or company name" name="name" required maxLength={80} />
        <Field label="Truck equipment" name="equipment" required maxLength={60} placeholder="e.g. Flatbed" />
        <Field label="Capacity (tonnes)" name="capacity" type="number" required min={0.1} max={80} step="0.1" />
        <Field label="Current city" name="base" required maxLength={80} />
        <Field label="Preferred destinations" name="destinations" required placeholder="Bulawayo, Mutare (up to 5)" />
        <Field label="Available date" name="available" type="date" required />
        <Field label="Flexible ± days" name="flex" type="number" required min={0} max={30} defaultValue={0} />
        <Field label="Minimum $/km (optional)" name="rate" type="number" min={0} max={20} step="0.05" />
        <Field label="Shared WhatsApp number (optional)" name="contact" type="tel" placeholder="+263771234567" maxLength={16} />
        <p className="text-xs text-muted-foreground">Only provide a number you agree to share with signed-in users. Brokers review and confirm the load before opening WhatsApp; no message is sent automatically.</p>
        <label className="flex items-center justify-between gap-3 text-sm">Available for cross-border<Switch name="border" aria-label="Available for cross-border" /></label>
        <label className="flex items-center justify-between gap-3 text-sm">ZIMRA registered<Switch name="zimra" aria-label="ZIMRA registered" /></label>
        <div className="space-y-1.5"><Label htmlFor="listing-notes">Availability notes</Label><Textarea id="listing-notes" name="notes" maxLength={500} /></div>
        <label className="flex items-start gap-3 rounded-lg border p-3 text-sm"><input className="mt-1" type="checkbox" required name="consent" />I agree to share these details, including any WhatsApp number I provide, with signed-in users and use my truck details for AI carrier recommendations. Do not include private contact details in notes.</label>
      </fieldset>
      <Button type="submit" className="w-full" disabled={pending}>{publishing.isPending ? "Sharing…" : "Share with brokers"}</Button>
      <Button variant="outline" type="button" className="w-full" disabled={pending} onClick={() => { if (!user) { setAuth(true); return; } setMessage(""); withdrawing.mutate({}); }}>{withdrawing.isPending ? "Removing…" : "Remove my shared listing"}</Button>
      {message && <p role="status" className="text-sm">{message}</p>}
      {(publishing.isError || withdrawing.isError) && <p role="alert" className="text-sm text-destructive">Could not reach carrier sharing. Check your sign-in and Lovable Cloud connection. Your change was not confirmed.</p>}
    </form><AuthModal open={auth} onOpenChange={setAuth} />
  </div>;
}
function Field({ label, name, ...props }: React.ComponentProps<typeof Input> & { label: string; name: string }) { return <div className="space-y-1.5"><Label htmlFor={`listing-${name}`} className="font-mono text-[10px] uppercase tracking-widest">{label}</Label><Input id={`listing-${name}`} name={name} {...props} /></div>; }
