import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Truck, MapPin, CalendarDays, AlertTriangle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { db } from "@/lib/db";
import { matchLoads } from "@/lib/loadMatcher.functions";
import type { CarrierMatchProfile } from "@/lib/loadMatchFilter";
import type { Load } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadDetailSheet } from "@/components/loads/LoadDetailSheet";
import { getSaved, toggleSaved } from "@/components/loads/LoadTable";
import { AuthModal } from "@/components/auth/AuthModal";
import { PricingModal } from "@/components/paywall/PricingModal";

export const Route = createFileRoute("/match")({
  head: () => ({ meta: [{ title: "Find my loads · ZimFreight AI matcher" }, { name: "description", content: "Describe your truck and routes and let AI find the best loads on the board." }, { property: "og:title", content: "Find my loads · ZimFreight" }, { property: "og:description", content: "Find loads for your truck or share availability with brokers." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: MatchPage,
});

const EMPTY: CarrierMatchProfile = {
  equipment: "", capacity_tonnes: 30, zimra_registered: false, home_base: "", preferred_routes: [],
  cross_border: false, available_from: null, flex_days: 2, min_rate_per_km: null, notes: "",
};

function MatchPage() {
  const { user } = useAuth();
  const [p, setP] = useState<CarrierMatchProfile>(EMPTY);
  const [routesText, setRoutesText] = useState("");
  const [selected, setSelected] = useState<Load | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const run = useServerFn(matchLoads);
  const mutation = useMutation({ mutationFn: run });

  useEffect(() => { setSavedIds(getSaved()); }, []);
  useEffect(() => {
    if (!user?.id) return;
    db.from("carrier_match_profiles").select("*").eq("user_id", user.id).maybeSingle().then(({ data }: { data: any }) => {
      if (!data) return;
      setP({ ...EMPTY, ...data, capacity_tonnes: Number(data.capacity_tonnes), min_rate_per_km: data.min_rate_per_km == null ? null : Number(data.min_rate_per_km) });
      setRoutesText((data.preferred_routes ?? []).join(", "));
    });
  }, [user?.id]);

  const set = <K extends keyof CarrierMatchProfile>(k: K, v: CarrierMatchProfile[K]) => setP((s) => ({ ...s, [k]: v }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { setAuthOpen(true); return; }
    const preferred_routes = routesText.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5);
    mutation.mutate({ data: { ...p, preferred_routes } });
  };
  const res = mutation.data;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">AI load matcher</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Find my loads</h1>
        <p className="mt-1 text-muted-foreground">Tell us about your truck, routes and availability. AI picks the best loads on the board and explains why.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button asChild variant="outline"><Link to="/carrier-match">Broker? Find carriers</Link></Button>
          <Button asChild variant="outline"><Link to="/carrier-availability">Share my availability with brokers</Link></Button>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
        <form onSubmit={submit} className="space-y-5 rounded-xl border bg-card p-5">
          <Section icon={Truck} title="Truck">
            <Field label="Equipment type"><Input placeholder="e.g. Flatbed, Tautliner, Tanker" value={p.equipment} onChange={(e) => set("equipment", e.target.value)} /></Field>
            <Field label="Capacity (tonnes)"><Input type="number" min={1} max={80} value={p.capacity_tonnes} onChange={(e) => set("capacity_tonnes", Number(e.target.value) || 1)} /></Field>
            <Toggle label="ZIMRA registered" checked={p.zimra_registered} onChange={(v) => set("zimra_registered", v)} />
          </Section>
          <Section icon={MapPin} title="Preferred routes">
            <Field label="Home base"><Input placeholder="e.g. Harare" value={p.home_base} onChange={(e) => set("home_base", e.target.value)} /></Field>
            <Field label="Preferred destinations (comma separated)"><Input placeholder="Bulawayo, Mutare, Beitbridge" value={routesText} onChange={(e) => setRoutesText(e.target.value)} /></Field>
            <Toggle label="Willing to go cross-border" checked={p.cross_border} onChange={(v) => set("cross_border", v)} />
          </Section>
          <Section icon={CalendarDays} title="Availability">
            <Field label="Available from"><Input type="date" value={p.available_from ?? ""} onChange={(e) => set("available_from", e.target.value || null)} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Flexible ± days"><Input type="number" min={0} max={30} value={p.flex_days} onChange={(e) => set("flex_days", Math.max(0, Math.min(30, Number(e.target.value) || 0)))} /></Field>
              <Field label="Min $/km"><Input type="number" step="0.1" min={0} value={p.min_rate_per_km ?? ""} onChange={(e) => set("min_rate_per_km", e.target.value === "" ? null : Number(e.target.value))} /></Field>
            </div>
          </Section>
          <Field label="Notes"><Textarea maxLength={500} placeholder="e.g. prefer backloads to Harare, no livestock" value={p.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            <Sparkles className="mr-2 h-4 w-4" />{mutation.isPending ? "Finding matches…" : "Find matches"}
          </Button>
        </form>

        <div className="space-y-3">
          {mutation.isPending && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}
          {mutation.isError && <Notice text="Couldn't reach the matcher. Please try again." />}
          {res?.error && <Notice text={res.error} />}
          {res?.noCandidates && <Notice text="No loads on the board fit your truck and limits right now. Try a lower minimum rate, allow cross-border, or check back later." />}
          {res && !res.error && !res.noCandidates && res.matches.length === 0 && <Notice text="The AI didn't find a strong match. Try widening your routes." />}
          {!mutation.isPending && res?.matches.map((m, i) => {
            const load = res.loads[i];
            if (!load) return null;
            return (
              <button key={m.load_id} type="button" onClick={() => setSelected(load)} className="w-full rounded-xl border bg-card p-4 text-left transition-colors hover:border-primary/60">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{load.origin} → {load.destination}</p>
                    <p className="text-sm text-muted-foreground">{load.load_type}{load.weight_tonnes ? ` · ${load.weight_tonnes}T` : ""}{load.distance_km ? ` · ${load.distance_km} km` : ""} · ${load.rate_usd.toLocaleString()}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-primary/15 px-2 py-1 font-mono text-sm font-semibold text-primary">{Math.round(m.score)}</span>
                </div>
                <p className="mt-2 text-sm">{m.reason}</p>
                {m.caveats && <p className="mt-1 flex items-start gap-1 text-xs text-amber-500"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />{m.caveats}</p>}
              </button>
            );
          })}
          {!res && !mutation.isPending && (
            <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">Fill in your details and press <span className="font-medium text-foreground">Find matches</span>.</div>
          )}
        </div>
      </div>

      <LoadDetailSheet load={selected} onClose={() => setSelected(null)} onRequestAuth={() => setAuthOpen(true)} onUpgrade={() => setPricingOpen(true)}
        saved={!!selected && savedIds.includes(selected.id)} onToggleSave={(id) => setSavedIds(toggleSaved(id))} />
      <AuthModal open={authOpen} onOpenChange={setAuthOpen} />
      <PricingModal open={pricingOpen} onOpenChange={setPricingOpen} />
    </div>
  );
}

function Section({ icon: Icon, title, children }: { icon: typeof Truck; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground"><Icon className="h-3.5 w-3.5" />{title}</legend>
      {children}
    </fieldset>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs">{label}</Label>{children}</div>;
}
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex items-center justify-between text-sm">{label}<Switch checked={checked} onCheckedChange={onChange} /></label>;
}
function Notice({ text }: { text: string }) {
  return <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">{text}</div>;
}
