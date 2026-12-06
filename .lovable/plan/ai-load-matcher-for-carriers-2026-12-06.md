# AI Load Matcher for carriers

## What carriers get
A new **"Find my loads"** page (linked from the header, the dashboard quick actions and the load board) where a carrier fills in:
- **Truck**: equipment type, capacity in tonnes, ZIMRA-registered yes/no
- **Preferred routes**: home base, up to 5 preferred destinations or corridors, willing to go cross-border yes/no
- **Availability**: available from date, flexible ±days, minimum $/km they'll accept
- **Free-text notes** (e.g. "prefer backloads to Harare, no livestock")

They press **Find matches**. The app shows a ranked list of up to 8 loads from the live board, each with a match score (0–100), a short plain-language reason ("Same corridor, fits your 30T flatbed, rate 12% above your minimum"), and any caveats ("pickup is 1 day before you're free"). Each card opens the existing load detail sheet so they can book or bid as usual.

The form pre-fills from the carrier's profile and their last search, and the search is remembered for next time. Signed-out visitors are asked to sign in first.

## How matching works
```text
Carrier form ──> server
                  1. Load up to 200 available loads from the board
                  2. Pre-filter by hard rules (equipment fits, weight ≤ capacity,
                     not expired, cross-border only if allowed)
                  3. Send the carrier profile + up to 40 candidates to the AI model
                  4. Model returns ranked IDs, scores, reasons, caveats (structured JSON)
                  5. Drop any ID not in the candidate list, attach full load data
             <── ranked matches
```
If no loads pass the hard rules, the page says so and suggests loosening filters, without calling the AI. If the AI call fails or runs out of credits, the carrier sees a clear message and their form is kept.

## Technical details
- Install `@lovable.dev/ai-gateway`, confirm models with `listModels()`, generate types for the workspace default chat model (`openai/gpt-6.1-sol`, Responses surface), and add the generated folder to the tsconfig `include`. Ensure `LOVABLE_API_KEY` exists via `lovable_api_key--create`.
- New server function `matchLoads` (`src/lib/loadMatcher.functions.ts`) using `createServerFn` + `requireSupabaseAuth`; registers `attachSupabaseAuth` in `src/start.ts` if missing. Validates input with zod. Uses `streamResponse` read to completion with `text.format` json_schema (strict) for `{ matches: [{ load_id, score, reason, caveats }] }`. Handles `GatewayError` (payment, rate limit, unknown outcome) with friendly messages; no timeouts or auto-retries.
- Hard-rule pre-filter as a pure function in `src/lib/loadMatchFilter.ts` with a small vitest test (equipment, weight capacity, cross-border, min rate).
- New table `carrier_match_profiles` (one row per user: truck, routes, availability, notes as columns/jsonb) with GRANTs, RLS so each user reads/writes only their own row, index on user_id.
- New route `src/routes/match.tsx` with the form, results list (score badge, reason, caveats), loading skeletons, empty and error states, reusing `LoadDetailSheet`. Uses existing design tokens.
- Links added in Header, QuickActions and the board.
- AGENTS.md: record that AI calls go through server functions with the AI Gateway SDK and that matching pre-filters before the model.

## Optional ideas
- Notify the carrier when a new load matches their saved profile.
- Gate unlimited matching behind paid plans using the existing paywall.
