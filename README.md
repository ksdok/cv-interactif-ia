# CV Interactif IA

An interactive resume website with a "High-End Editorial Minimalism" design. Recruiters can chat with **Nicky**, an AI assistant, to ask questions about the candidate's background. Answers are grounded in actual CV data through a configurable CAG/RAG context system.

Live: [kimsandok.com](https://kimsandok.com) (canonical) · [cv-interactif-ia.vercel.app](https://cv-interactif-ia.vercel.app) (redirected in production, SEO-04)

---

> **Working on a ticket with an AI agent/LLM?** Read [`CONTEXT.md`](CONTEXT.md) first — it carries the
> commands, the non-negotiable conventions, the known traps and the research tooling for implementing a
> spec from `docs/backlog/`. [`AGENTS.md`](AGENTS.md) points there too.

## Features

- **AI Chat (Nicky)** — Collapsible chat section powered by CAG by default, with RAG fallback available. Expands inline on first message.
- **Configurable CV Context** — Switch **both** `/api/chat` and `/api/job-match` between local CV file CAG and Supabase RAG via `CV_CONTEXT_SOURCE` in `lib/modelConfig.ts`.
- **Multi-Provider AI** — Supports OpenAI and Gemini with automatic fallback. Switch providers by editing one line in `lib/modelConfig.ts`.
- **Job Matcher** — Paste any job description to get an AI-powered CV match analysis (overall %, skills %, experience %, strengths, improvements).
- **Projects page (PROJ-001)** — Bilingual `/fr/projets` + `/en/projets` hub with a detail page per featured project (`/[lang]/projets/[slug]`); editorial source in `content/projects.ts`, enriched with live GitHub metadata (stars, language, topics, last activity) via `lib/github.ts` (Data Cache + in-process negative memo). No images (CSP-safe), JSON-LD `ItemList`/`SoftwareSourceCode` with nonce.
- **Bilingual FR/EN** — Locale routing under `/fr` and `/en` (`app/[lang]/`), in-house dictionaries (`lib/i18n/`), locale negotiation in `proxy.ts` (307 redirect of `/`), hreflang + per-locale canonical + bilingual JSON-LD entity.
- **Editorial Design** — Monochromatic palette, Bento-style experience grid, generous whitespace.
- **Security** — CSRF protection, rate limiting (50 req/day/IP), input validation, server-only secrets.
- **Mobile-First** — Fully responsive, no iOS Safari input zoom.

---

## Tech Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack) |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| AI Providers | OpenAI GPT-6 Luna (fallback: Google Gemini 3.5 Flash) |
| Model routing | `lib/modelConfig.ts` — `MODEL_CONFIG.openai.model`, `reasoning_effort` pinned to `none` in `lib/modelProviders.ts` (MODEL-004) |
| Chat context | CAG from `data/cv.md` by default; RAG fallback via Supabase |
| Embeddings | OpenAI `text-embedding-3-small` for RAG/job-match |
| Vector DB | Supabase (pgvector) |
| i18n | `app/[lang]/` routing + in-house dictionaries `lib/i18n/` (no next-intl), locale negotiation in `proxy.ts` |
| Testing | Vitest 5 (+ `vite-tsconfig-paths`, Node environment) |
| CI | GitHub Actions — `type-check` · `lint` · `test` · `build` on PR + push `main` (`.github/workflows/ci.yml`) |
| Deployment | Vercel |

---

## Getting Started

### Prerequisites
- Node.js 22.12+
- Supabase project with pgvector extension enabled
- At least one AI provider API key (OpenAI required for default chat + embeddings; Gemini recommended for fallback)

### Environment Variables

Create `.env.local`:
```bash
# AI Providers (both recommended for fallback)
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=...

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Security (optional)
# Set to true to deploy CSP in report-only mode before enforcing.
CSP_REPORT_ONLY=false

# GitHub (optional — PROJ-001)
# Server-only. Present: raises the unauthenticated repo-metadata limit from
# 60 req/h/IP to 5,000. Absent: the Data Cache (revalidate 3600) + the
# in-process negative memo (5 min) keep the Projects pages within budget.
# GITHUB_TOKEN=ghp_...

# Observability (optional — OBS-001)
# Without NEXT_PUBLIC_SENTRY_DSN the Sentry SDK stays completely inert.
# NEXT_PUBLIC_SENTRY_DSN=https://<key>@o<org>.ingest.sentry.io/<project>
# SENTRY_ORG=<org-slug>          # build-time only (source maps)
# SENTRY_PROJECT=<project-slug>  # build-time only (source maps)
# SENTRY_AUTH_TOKEN=sntrys_...   # build-time only — never a NEXT_PUBLIC_* var
# NEXT_PUBLIC_SENTRY_ENVIRONMENT=production  # optional; VERCEL_ENV covers the server
```

### Install & Run

```bash
npm install
npm run dev         # http://localhost:3000 — / redirects (307) to /fr or /en (Accept-Language)
npm run build       # production build
npm run lint        # lint check
npm run type-check  # tsc --noEmit
npm run test        # Vitest (single run, non-watch)
npm run test:watch  # Vitest watch mode (development)
```

---

## Switching AI Provider and Context Source

Edit `lib/modelConfig.ts` — this is the only file you need to touch for provider/context routing:

```ts
export const CV_CONTEXT_SOURCE: CVContextSource = 'cag'  // 'cag' | 'rag'
export const ACTIVE_PROVIDER: Provider = 'openai'         // 'openai' | 'gemini'
export const FALLBACK_ORDER: Provider[] = ['gemini']

export const MODEL_CONFIG = {
  openai: { model: 'gpt-6-luna', maxTokens: 1024 },   // chat **and** job-match
  gemini: { model: 'gemini-3.5-flash', maxTokens: 1024 },
}
```

The fallback chain is applied automatically — if the active provider fails, the next in the list is tried.

`CV_CONTEXT_SOURCE` drives **both** endpoints (`/api/chat` and `/api/job-match`):
- `cag` (default): loads the full CV from `data/cv.md` and injects it into the prompt — no Supabase call, no embedding.
- `rag`: retrieves the top CV snippets from Supabase using embeddings.

In `rag` mode `/api/job-match` keeps its historical degradation: an unavailable or
empty RAG answers `503 { errorCode: 'RAG_UNAVAILABLE' }`. In `cag` mode that code is
unreachable, and a missing/unreadable `data/cv.md` answers the generic
`500 { errorCode: 'SERVER' }`.

### Model and reasoning effort (MODEL-004)

`MODEL_CONFIG` is indexed **by provider, not by endpoint**: changing
`MODEL_CONFIG.openai.model` switches `/api/chat` **and** `/api/job-match` at once.
`reasoning_effort` is **pinned to `'none'`** in `lib/modelProviders.ts` for both
endpoints: it must never be inherited from the provider default, which is `none`
for `gpt-5.4-mini` but `medium` for the GPT-6 family (+74% TTFT, +34% cost, and the
default-effort arm was the one that leaked off-topic jokes).

The current model was picked with the in-repo A/B bench, not a public ranking:

```bash
node scripts/bench-models.mjs --models gpt-5.4-mini,gpt-6-luna --effort none --lang both
node scripts/smoke-job-match.mjs          # job-match JSON conformance, fr + en (provider-direct)
node scripts/smoke-job-match-route.mjs    # same check through POST /api/job-match (dev server up)
```

The switch is gated by the off-topic guardrail (`lib/guardrail.mjs` + a
broadened FR/EN off-topic suite in the bench). **Rollback = one line**: set
`MODEL_CONFIG.openai.model` back to `'gpt-5.4-mini'` and redeploy; the bench
numbers in `docs/backlog/MODEL-004-chat-guardrail-hardening-spec.md` are the
comparison baseline either way.

---

## Project Structure

```
cv-interactif-ia/
├── app/
│   ├── [lang]/
│   │   ├── layout.tsx             # Per-locale metadata, hreflang, JSON-LD (GEO-08d)
│   │   ├── page.tsx               # Server wrapper (locale validation, dictionary)
│   │   ├── Home.tsx               # Homepage client content (dictionary via props)
│   │   ├── cv/page.tsx            # Bilingual indexable CV (SEO-03 + GEO-08h)
│   │   └── projets/
│   │       ├── page.tsx           # Bilingual Projects hub (PROJ-001)
│   │       └── [slug]/page.tsx    # Project detail (featured + full FR/EN detail, M3)
│   ├── layout.tsx                 # Root layout: CSRF token, fallback FR metadata
│   ├── not-found.tsx              # 404 boundary (root — also covers invalid [lang] params, GEO-08a/B1)
│   ├── globals.css                # Design tokens + animations
│   ├── api/
│   │   ├── chat/route.ts          # Chat endpoint (CAG/RAG + AI)
│   │   ├── job-match/route.ts     # Job matching endpoint
│   │   ├── csp-report/route.ts    # CSP violation report collector
│   │   └── health/route.ts        # Health check
│   ├── sitemap.ts                 # Bilingual sitemap + hreflang alternates (GEO-08e)
│   ├── robots.ts                  # robots.txt incl. AI crawlers rules (GEO-07)
│   ├── opengraph-image.png        # OG card image + opengraph-image.alt.txt (alt per-locale since Lot 1)
│   └── favicon.ico
├── components/                    # All wording injected via dictionary props (GEO-08b)
│   ├── Header.tsx                 # Sticky header, logo cliquable, lien CV + language switcher (GEO-08f)
│   ├── Hero.tsx                   # Editorial hero — H1 = name + role (SEO-02)
│   ├── ChatPreview.tsx            # Collapsible AI chat interface (consumes the NDJSON stream, PERF-002)
│   ├── ExperienceGrid.tsx         # Bento-style experience cards
│   ├── Footer.tsx                 # Copyright + social links
│   ├── JobMatcher.tsx             # Job match modal
│   └── LinkifiedText.tsx          # URL → clickable link renderer
├── content/
│   ├── cv-en.tsx                  # EN editorial CV content served at /en/cv
│   ├── cv-fr.tsx                  # FR editorial CV content served at /fr/cv (from data/cv.md)
│   └── projects.ts                # PROJ-001 editorial project source (M3 invariant)
├── lib/
│   ├── i18n/                      # config.ts (locales), dictionaries.ts, fr.ts, en.ts, types.ts
│   ├── modelConfig.ts             # ← Edit here to switch AI provider/context
│   ├── modelProviders.ts          # OpenAI / Gemini abstraction (streaming + fallback)
│   ├── chatStreamProtocol.ts      # /api/chat NDJSON protocol: encode/decode + errorCode mapping (PERF-002)
│   ├── cvContext.ts               # Server-only CAG loader for data/cv.md
│   ├── rag.ts                     # Embedding + Supabase vector search
│   ├── supabase.ts                # Server-only Supabase client
│   ├── jsonLd.ts                  # Shared JSON-LD builder (Person + ProfessionalService)
│   ├── github.ts                  # Server-only GitHub REST metadata (PROJ-001, negative memo)
│   ├── site.ts                    # SITE_URL + fallback FR metadata (derived from dictionary)
│   ├── csrf.ts                    # CSRF token generation + verification
│   ├── rateLimit.ts               # IP-based rate limiting
│   ├── validation.ts              # Chat message input validation
│   ├── linkify.ts                 # URL parser utility
│   ├── types.ts                   # Shared type definitions (cross-modules)
│   ├── systemPrompt.mjs           # Shared Nicky system prompt (server + validation scripts)
│   ├── guardrail.mjs              # Off-topic pre-screen (refusal markers, MODEL-004 §5)
│   └── __tests__/validation.test.ts # Validation tests (Vitest, 37 cases)
├── data/
│   └── cv.md                      # Source CV used by CAG mode (FR — chatbot source)
├── docs/
│   ├── cag-limits.md              # CAG/RAG size thresholds and decision rules
│   └── features/seo-geo/          # Ticketed SEO/GEO corpus (INDEX.md + per-ticket specs)
├── vitest.config.mts              # Vitest config (Node env, @/* alias via vite-tsconfig-paths)
├── .github/workflows/ci.yml       # CI: npm ci → type-check → lint → test → build (CICD-001)
├── proxy.ts                       # Proxy (runtime Node.js — ex-middleware, Next 16):
│                                  # 301 (GET) / 308 (other methods) vercel.app→canonical,
│                                  # locale negotiation (x-locale), nonce (x-nonce), CSP, CSRF cookie
├── scripts/
│   ├── bench-models.mjs           # Model A/B bench — TTFT, cost, fidelity, off-topic gate (MODEL-004)
│   ├── smoke-job-match.mjs        # /api/job-match JSON smoke test, fr + en (MODEL-004, provider-direct)
│   ├── smoke-job-match-route.mjs  # /api/job-match smoke **through the route** (CSRF + context + provider), fr + en
│   ├── chat-response.mjs          # Decodes the /api/chat NDJSON body (shared by the scripts below)
│   ├── validate-cag.mjs           # CAG validation questionnaire
│   ├── measure-cache.mjs          # Provider cache hit measurement
│   ├── measure-cv-tokens.mjs      # CV token estimate report
│   ├── compare-results.mjs        # CAG vs RAG comparison helper
│   ├── generate-llms-full.mjs     # Generates public/llms-full.txt from data/cv.md at build (GEO-06)
│   ├── measure-viewports.mjs      # Repro CDP responsive check (PROJ-001, N7)
│   └── check-locale.mjs           # i18n dictionaries coverage check
└── public/
    ├── llms.txt                   # Bilingual llms.txt for AI agents (GEO-06)
    └── llms-full.txt              # Full CV in Markdown, generated at build from data/cv.md (GEO-06)
```

---

## How Chat Works

```
User sends message
    ↓
Rate limit check (50 req/day/IP)
    ↓
CSRF token verification
    ↓
Input validation
    ↓
Context source dispatch (`CV_CONTEXT_SOURCE`)
    ↓
CAG: full `data/cv.md` loaded in memory
or RAG: top 10 CV snippets from Supabase
    ↓
System prompt built with CV context + Nicky persona + response-language
directive (from the body's `lang`, GEO-08g)
    ↓
streamResponse() → active provider (with fallback, committed at first byte)
    ↓
NDJSON stream (application/x-ndjson)
{"type":"delta","text":"..."} … {"type":"done"}
```

The handler runs in two phases (PERF-002): everything that can fail **before**
the stream opens (rate limit, CSRF, input validation, context build) still
returns today's JSON error shape (`{ error, errorCode }` with 429/403/400/500).
Once the stream is open, provider failures are reported as an
`{"type":"error","errorCode":"..."}` event inside the already-`200` stream. The
provider choice is committed at the first byte written: a failure before that
falls back silently to the next provider, a failure after it never switches
provider (it would stitch two models together).

The Nicky persona and the prompt assembly live in `lib/systemPrompt.mjs`
(`buildChatSystemPrompt`). Edit this to change the assistant's name, tone, or
instructions. The response-language directive is appended **after** the CV block
on purpose: persona + CV must stay a byte-identical prefix across locales, or the
provider prompt cache is split in two (see GEO-08g).

---

## Bilingual SEO & GEO

The site is served in two locales — `/fr` (target market) and `/en` — driven by the
SEO/GEO ticket corpus in [`docs/features/seo-geo/INDEX.md`](docs/features/seo-geo/INDEX.md):

- **Routing** — `/` negotiates the locale (307 + `Vary: Accept-Language`) via `proxy.ts`;
  `/fr` and `/en` serve the same page with translated dictionaries. Mixed-case prefixes
  (`/FR`) are 308-normalized.
- **Metadata per locale** — title/description/keywords/OpenGraph/Twitter from the
  dictionaries (GEO-08d); hreflang `fr` / `en` / `x-default → /fr`; per-locale canonical.
- **JSON-LD** — one bilingual entity (`Person` + `ProfessionalService`, same `@id` on all
  locales) built by `lib/jsonLd.ts`, wording translated per page.
- **Sitemap & robots** — bilingual sitemap with hreflang alternates (GEO-08e); robots.txt
  allows AI crawlers (GEO-07).
- **Switcher de langue** — both locales displayed as native crawlable links
  (`FR / EN`) in the sticky header, active locale highlighted (`aria-current="page"`),
  current page preserved (GEO-08f, itération 2 — préférence utilisateur).
- **Header navigable** — le logo et un lien « CV » (vers la page CV de la
  locale courante) complètent le header ; lien interne site-wide vers `/cv`
  (GEO-08f, itération 3 — responsive vérifié CDP, tagline masquée sous `sm`).
- **llms.txt** — bilingual `/llms.txt` for AI agents + `/llms-full.txt` generated
  at build from `data/cv.md` (GEO-06).
- **CV pages** — `/fr/cv` (from `data/cv.md`) + `/en/cv`, linked by hreflang;
  the legacy `/cv` URL issues a permanent 301 to `/fr/cv` (GEO-08h).
- Ticket statuses live in `docs/features/seo-geo/INDEX.md`.

---

## Updating CV Context

### CAG mode (`CV_CONTEXT_SOURCE = 'cag'`)

1. Edit `data/cv.md`.
2. Restart the dev/server process so the in-memory cache reloads the file.
3. Run:
   ```bash
   node scripts/measure-cv-tokens.mjs
   npm run lint
   ```
4. Optionally validate live responses with real provider keys:
   ```bash
   node scripts/validate-cag.mjs --mode cag
   node scripts/measure-cache.mjs
   ```

Runtime JSON reports are written to `scripts/results/` and are intentionally gitignored.

### When to use CAG vs RAG

| Mode | Use when | Trade-off |
|---|---|---|
| CAG | CV remains compact and stable | Best completeness; prompt caching can reduce repeated prompt cost/latency |
| RAG | Corpus grows with portfolio, projects, publications, or long case studies | Lower prompt size; retrieval can miss relevant context |

Current rule of thumb: stay in CAG below ~10K CV tokens, benchmark above 10K, and prefer RAG/sectioned retrieval above ~50K tokens. See `docs/cag-limits.md`.

### Prompt caching

- OpenAI: automatic prefix caching when the stable system prompt is at least ~1,024 tokens.
- Gemini: provider-side cache/usage metadata should be monitored; current stable prefix is estimated just above the ~2,048 token threshold.
- Cache metrics are logged server-side by `lib/modelProviders.ts` and can be collected with `scripts/measure-cache.mjs`.

---

## API Reference

### `POST /api/chat`

```json
// Request (unchanged)
{
  "messages": [
    { "role": "user", "content": "What is your experience with fintech?" }
  ],
  // Optional — response language, whitelist "fr" | "en".
  // Missing or invalid value falls back to "fr" (never a 400).
  "lang": "en"
}

// Response 200 — NDJSON event stream (application/x-ndjson, no Content-Length)
{"type":"delta","text":"Your experience with "}
{"type":"delta","text":"fintech spans..."}
{"type":"done"}
// or, on a provider failure after the stream started:
{"type":"error","errorCode":"SERVER"}

// Response 429 — pre-stream failures keep the JSON error shape (PERF-002)
{ "error": "Rate limit exceeded: 50 requests per day maximum", "errorCode": "RATE_LIMIT", "retryAfter": 28800 }
```

Headers required: `X-CSRF-Token`, `Content-Type: application/json`

Success responses stream `application/x-ndjson` (`Cache-Control: no-cache, no-transform`);
the client reads them with `fetch` + `ReadableStream` and maps each `errorCode` to a
localized message (`lib/chatStreamProtocol.ts`). `X-RateLimit-*` headers ride on the
initial response. Errors that can occur **before** the stream opens (429, 403, 400,
500) are still JSON, so the non-streaming error path is unchanged.

`lang` only appends a language directive at the end of the system prompt — the
persona + CV prefix stays identical between locales so the provider prompt cache
remains shared (GEO-08g). Measure with `node scripts/measure-cache.mjs --lang both`.

### `POST /api/job-match`

```json
// Request
{ "jobDescription": "Senior Product Designer, 5+ years...", "language": "fr" }
```

`language` is optional (whitelist `fr` | `en`, fallback `fr`): it localizes the
human-readable values of the analysis (`analysis`, `strengths`, `improvements`).
JSON keys stay in English. Response 200:

```json
{
  "overallMatch": 85,
  "skillsMatch": 90,
  "experienceMatch": 80,
  "analysis": "...",
  "strengths": ["..."],
  "improvements": ["..."]
}
```

Input: 100–5,000 characters. Rate limit: 50/day/IP.

---

## Security

| Layer | Implementation |
|---|---|
| CSRF | 64-char crypto token, httpOnly cookie, verified on every API request |
| CSP | Nonce-based Content Security Policy in `proxy.ts`; `CSP_REPORT_ONLY=true` enables report-only mode |
| Rate Limiting | In-memory, 50 req/day/IP, daily reset |
| Input Validation | Message structure, length, count limits (`lib/validation.ts`) |
| Injection Protection | HTML/XML/SQL pattern detection on job descriptions |
| Server Secrets | `server-only` marker on Supabase client |

---

## Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| 403 Forbidden | Missing/invalid CSRF token | Refresh page to get a new token |
| 429 Too Many Requests | Rate limit hit | Wait until midnight UTC |
| 500 from chat | AI provider down or CV context file missing | Check fallback order in `modelConfig.ts` and verify `data/cv.md` exists |
| Empty responses | Invalid API key | Check `.env.local` and Vercel env vars |
| DB errors | Supabase misconfigured | Verify `SUPABASE_SERVICE_ROLE_KEY` |

---

## Deployment (Vercel)

1. Push to GitHub
2. Import project in Vercel
3. Add all environment variables in project settings:
   - `OPENAI_API_KEY`
   - `GEMINI_API_KEY`
   - `CSP_REPORT_ONLY` (optional; set to `true` only for CSP report-only rollout)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` (optional; observability, see below)
4. Deploy — automatic on every push to `main`

`npm run build` (and therefore the CI build step) requires **no** environment variable:
the Supabase client is created on first use (`getSupabase()` in `lib/supabase.ts`, see
[CICD-001](docs/backlog/CICD-001-minimal-ci-pipeline-spec.md)) and the OpenAI client
tolerates a missing key until it is actually called. Runtime still fails fast in
production when `SUPABASE_SERVICE_ROLE_KEY` is missing (SEC-005).

The same holds for Sentry (OBS-001): with no `SENTRY_AUTH_TOKEN` the source-map upload
is simply skipped — it is not a build failure — and `withSentryConfig` runs with a
non-fatal `errorHandler` (the `SENTRY_ALLOW_FAILURE=true` env var can be set as an extra
safety net). CI therefore builds with zero Sentry env vars.

### Error monitoring (Sentry, OBS-001)

- Client, server and route-handler errors are reported through `@sentry/nextjs`
  (`instrumentation-client.ts`, `instrumentation.ts`, `sentry.server.config.ts`).
- Events are sent through a **same-origin tunnel** (`tunnelRoute: '/monitoring'`): the
  strict CSP (`connect-src 'self'`, no `unsafe-*`) needs no widening.
- There is **no edge runtime** in this repo (`proxy.ts` runs on the Node runtime), so no
  `sentry.edge.config.ts` is created.
- Privacy: `sendDefaultPii: false` plus scrubbers drop request bodies, cookies and
  console-breadcrumb arguments (the chat/job-match paths log short user-content slices).
- Performance sampling is explicit: `tracesSampleRate: 0.1` in production, `0` otherwise.
- Alerts: Sentry's default “new issue” notification is the V1 policy.

### Continuous Integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull request and on
every push to `main`: `npm ci` → `type-check` → `lint` → `test` → `build`, on Node 22,
with a 15-minute job timeout. Vercel still handles deployment — GitHub Actions does not
deploy.

---

**Last updated:** September 2026
