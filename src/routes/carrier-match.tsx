import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Truck, ArrowRight, AlertTriangle } from "lucide-react";
import { matchCarriers, confirmCarrierContact } from "@/lib/carrierMatcher.functions";
import { requirementsSchema } from "@/lib/carrierMatch";
import type { LoadRequirements, CarrierListing } from "@/lib/carrierMatch";
import { useAuth } from "@/hooks/useAuth";
import { AuthModal } from "@/components/auth/AuthModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export const Route = createFileRoute("/carrier-match")({
  head: () => ({ meta: [
    { title: "Find carriers · ZimFreight AI" },
    { name: "description", content: "Describe your load and get explained carrier recommendations based on shared truck availability." },
    { property: "og:title", content: "Find carriers · ZimFreight AI" },
    { property: "og:description", content: "Find the right truck for your load with AI-explained carrier matches." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: CarrierMatchPage,
});
function CarrierMatchPage() {
  const { user } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [validation, setValidation] = useState("");
  const [selected, setSelected] = useState<CarrierListing | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const contact = useServerFn(confirmCarrierContact);
  const contacting = useMutation({ mutationFn: contact, retry: false });
  const [requirements, setRequirements] = useState<LoadRequirements>({ origin: "", destination: "", equipment: "", weight_tonnes: 20,
    pickup_date: "", flex_days: 0, max_rate_per_km: null, cross_border: false, zimra_required: false, notes: "" });
  const run = useServerFn(matchCarriers);
  const mutation = useMutation({ mutationFn: run, retry: false });
  const set = <K extends keyof LoadRequirements>(key: K, value: LoadRequirements[K]) => {
    setRequirements((prev) => ({ ...prev, [key]: value }));
    mutation.reset(); setValidation(""); setSelected(null); setConfirmed(false); contacting.reset();
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (mutation.isPending) return;
    const parsed = requirementsSchema.safeParse(requirements);
    if (!parsed.success) { setValidation(parsed.error.issues[0]?.message ?? "Check your requirements."); return; }
    if (!user) { setAuthOpen(true); return; }
    mutation.mutate({ data: parsed.data });
  };
  const result = mutation.data;
  return <div className="mx-auto max-w-6xl px-4 py-8 md:px-6">
    <div className="mb-7 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <div><p className="section-kicker"><Sparkles className="h-3 w-3" /> Broker AI matching</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">Find the right carrier</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">Describe your load. Get ranked, opted-in carriers with a concise reason for each fit. Review and confirm before contacting anyone.</p></div>
      <Button asChild variant="outline"><Link to="/match">Find loads instead <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
    </div>
    <div className="grid items-start gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      <form onSubmit={submit} className="space-y-5 rounded-xl border border-border bg-card p-5">
        <fieldset disabled={mutation.isPending} className="space-y-4">
          <legend className="mb-3 font-mono text-xs uppercase tracking-widest text-muted-foreground">Load requirements</legend>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Pickup city" id="carrier-origin"><Input id="carrier-origin" required maxLength={80} placeholder="Harare" value={requirements.origin} onChange={(e) => set("origin", e.target.value)} /></Field>
            <Field label="Delivery city" id="carrier-destination"><Input id="carrier-destination" required maxLength={80} placeholder="Bulawayo" value={requirements.destination} onChange={(e) => set("destination", e.target.value)} /></Field>
          </div>
          <Field label="Equipment required" id="carrier-equipment"><Input id="carrier-equipment" required maxLength={60} placeholder="e.g. Flatbed, Tanker" value={requirements.equipment} onChange={(e) => set("equipment", e.target.value)} /></Field>
          <Field label="Load weight (tonnes)" id="carrier-weight"><Input id="carrier-weight" type="number" required min={0.1} max={80} step="0.1" value={requirements.weight_tonnes} onChange={(e) => set("weight_tonnes", Number(e.target.value))} /></Field>
          <Field label="Pickup date" id="carrier-pickup"><Input id="carrier-pickup" required type="date" value={requirements.pickup_date} onChange={(e) => set("pickup_date", e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Flexible ± days" id="carrier-flex"><Input id="carrier-flex" type="number" required min={0} max={30} value={requirements.flex_days} onChange={(e) => set("flex_days", Number(e.target.value))} /></Field>
            <Field label="Maximum $/km" id="carrier-rate"><Input id="carrier-rate" type="number" min={0} max={20} step="0.05" placeholder="Optional" value={requirements.max_rate_per_km ?? ""} onChange={(e) => set("max_rate_per_km", e.target.value === "" ? null : Number(e.target.value))} /></Field>
          </div>
          <Toggle label="Cross-border load" checked={requirements.cross_border} onChange={(v) => set("cross_border", v)} />
          <Toggle label="ZIMRA registration required" checked={requirements.zimra_required} onChange={(v) => set("zimra_required", v)} />
          <Field label="Additional requirements" id="carrier-notes"><Textarea id="carrier-notes" maxLength={500} placeholder="Cargo type, delivery needs, handling instructions…" value={requirements.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        </fieldset>
        {validation && <p role="alert" className="text-sm text-destructive">{validation}</p>}
        <Button className="w-full" type="submit" disabled={mutation.isPending}><Sparkles className="mr-2 h-4 w-4" />{mutation.isPending ? "Matching carriers…" : "Find carriers"}</Button>
        <p className="text-xs text-muted-foreground">Uses shared availability, not sample truck listings. You’ll need to sign in to search.</p>
      </form>
      <section aria-label="Carrier recommendations" aria-live="polite" aria-busy={mutation.isPending} className="space-y-4">
        {mutation.isPending ? <div role="status" className="rounded-xl border bg-card p-8"><Sparkles className="mb-3 h-5 w-5 animate-pulse text-primary" /><p className="font-medium">Checking truck fit and explaining the best matches…</p><p className="mt-2 text-sm text-muted-foreground">This can take a little while. Please keep this page open.</p></div> : <>
          {mutation.isError && <Notice text="Could not reach live matching. Please check that you’re signed in and Lovable Cloud is available. Your requirements have been kept." />}
          {result?.error && <Notice text={result.error} />}
          {result && !result.error && <div><h2 className="font-mono text-xs uppercase tracking-widest">{result.matches.length} carrier recommendations</h2><p className="mt-1 text-xs text-muted-foreground">Checked {result.checked} shared listings (up to 80) for capacity, equipment, dates, price and border requirements. Scores are AI estimates, not guarantees.</p></div>}
          {result && !result.error && result.matches.length === 0 && <Notice text="No shared carriers fit these requirements right now. Try widening your date window or adjusting equipment and budget. Carriers can share availability from AI Match." />}
          {!result && !mutation.isError && <div className="rounded-xl border border-dashed p-10 text-center"><Truck className="mx-auto h-7 w-7 text-muted-foreground" /><h2 className="mt-4 text-lg font-semibold">Your next carrier starts here</h2><p className="mt-2 text-sm text-muted-foreground">Add your load requirements to see the strongest fits, reasons and anything you should confirm.</p><Link to="/carrier-availability" className="mt-5 inline-flex text-sm font-medium text-primary">Carrier? Share your availability →</Link></div>}
          {result?.matches.map((match, index) => {
            const carrier = result.carriers.find((c) => c.user_id === match.carrier_id);
            if (!carrier) return null;
            return <article key={match.carrier_id} className="rounded-xl border bg-card p-5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><div className="min-w-0"><p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Match {index + 1}</p><h3 className="mt-1 break-words text-lg font-semibold">{carrier.carrier_name}</h3><p className="mt-1 text-sm text-muted-foreground">{carrier.equipment} · {carrier.capacity_tonnes}t · {carrier.home_base}</p></div><span className="self-start rounded-md bg-primary/10 px-3 py-2 font-mono text-primary">{Math.round(match.score)}/100</span></div>
              <p className="mt-3 text-sm">{match.reason}</p>
              {match.caveats && <p className="mt-2 flex gap-2 text-sm text-muted-foreground"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{match.caveats}</p>}
              <div className="mt-4 border-t pt-3 text-xs text-muted-foreground">Preferred: {carrier.preferred_routes.join(", ")} · Available {carrier.available_from} ±{carrier.flex_days}d · {carrier.min_rate_per_km === null ? "Rate to confirm" : `$${carrier.min_rate_per_km.toFixed(2)}/km`}</div>
              <Button className="mt-4" variant="outline" onClick={() => { setSelected(carrier); setConfirmed(false); contacting.reset(); }}>Review before contacting</Button>
            </article>;
          })}
          {!!result?.matches.length && <p className="text-xs text-muted-foreground">AI recommendations are not bookings. Confirm capacity, availability, documents and rates directly before dispatch.</p>}
        </>}
      </section>
    </div><AuthModal open={authOpen} onOpenChange={setAuthOpen} />
    <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) { setSelected(null); setConfirmed(false); contacting.reset(); } }}>
      <DialogContent className="max-w-lg rounded-xl bg-card">
        <DialogTitle>Confirm before contacting</DialogTitle>
        <DialogDescription>Review this load for {selected?.carrier_name}. No message or booking is created automatically.</DialogDescription>
        <div className="rounded-lg border p-4 text-sm"><p className="font-medium">{requirements.origin} → {requirements.destination}</p><p className="mt-2 text-muted-foreground">{requirements.weight_tonnes}t · {requirements.equipment} · Pickup {requirements.pickup_date} ±{requirements.flex_days} days</p><p className="mt-2 text-muted-foreground">{requirements.max_rate_per_km === null ? "Budget to agree" : `Maximum $${requirements.max_rate_per_km.toFixed(2)}/km`} · {requirements.cross_border ? "Cross-border" : "Domestic"}{requirements.zimra_required ? " · ZIMRA required" : ""}</p></div>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={confirmed} disabled={contacting.isPending || !!contacting.data?.url} onChange={(e) => { setConfirmed(e.target.checked); contacting.reset(); }} className="mt-1" />I have reviewed this match and will confirm availability, capacity, documents and rates with the carrier before dispatch.</label>
        {!contacting.data?.url && <Button disabled={!confirmed || contacting.isPending} onClick={() => { if (selected && confirmed && !contacting.isPending) contacting.mutate({ data: { carrier_id: selected.user_id, requirements, confirmed: true } }); }}>{contacting.isPending ? "Checking shared contact…" : "Confirm and get contact"}</Button>}
        {contacting.data?.error && <p role="alert" className="text-sm text-destructive">{contacting.data.error}</p>}
        {contacting.isError && <p role="alert" className="text-sm text-destructive">Could not verify this shared contact. No contact was made. Please try again.</p>}
        {contacting.data?.url && <><p role="status" className="text-sm text-muted-foreground">Contact confirmed. WhatsApp opens a draft; you choose whether to send it.</p><Button asChild><a href={contacting.data.url} target="_blank" rel="noopener noreferrer">Open WhatsApp draft</a></Button></>}
      </DialogContent>
    </Dialog>
  </div>;
}
function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) { return <div className="space-y-1.5"><Label htmlFor={id} className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</Label>{children}</div>; }
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) { return <label className="flex items-center justify-between gap-3 text-sm">{label}<Switch aria-label={label} checked={checked} onCheckedChange={onChange} /></label>; }
function Notice({ text }: { text: string }) { return <p role="status" className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">{text}</p>; }
