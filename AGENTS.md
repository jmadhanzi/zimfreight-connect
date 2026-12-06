
## AI features
- Model calls go through `createServerFn` + `*.server.ts` helpers using `@lovable.dev/ai-gateway` (streamed, structured JSON). Why: keeps the key server-side and typed.
- The AI load matcher applies hard rules (`src/lib/loadMatchFilter.ts`, tested in `src/test/`) before the model and drops any load id the model invents. Why: cheaper calls and no hallucinated loads.
