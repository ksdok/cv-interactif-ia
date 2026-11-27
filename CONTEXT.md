# CONTEXT.md — Contexte pour LLM implémentant une spec

> Fichier d'entrée destiné à un agent/LLM qui s'apprête à travailler sur un ticket de
> `docs/backlog/`. Lis ce fichier AVANT la spec, puis la spec elle-même.
> Dernière mise à jour : 2026-10-05 - QUAL-001 (Prettier + hook `pre-commit` husky/lint-staged : standardisation du formatage + garde-fou local avant commit) **validé opérateur et livré le 2026-10-05** : devDeps npm `prettier@3.9.9` / `husky@9.1.7` / `lint-staged@17.6.0`, `.prettierrc` (4 clés — `singleQuote`, `semi: false`, `printWidth: 100`, `trailingComma: "all"`), `.prettierignore` (inclut `*.md` et `docs/`), `.editorconfig`, `lint-staged.config.mjs`, scripts `format`/`format:check`, `prepare: husky`, hook `pre-commit` → lint-staged (prettier --write + eslint --fix sur `*.{ts,tsx,js,mjs}`, prettier --write seul sur `*.{json,css,yml,yaml}`) ; `eslint-config-prettier` NON ajouté (aucun conflit) ; branche `qual-001-prettier-pre-commit-hooks` (créée depuis `main` @ `832530e` ; `6a2c0a9` `feat(QUAL-001)` config 7 fichiers +180/−1, `5f329b8` `style(QUAL-001)` passe de formatage 61 fichiers code/config +1294/−689), **fusionnée sur `main` et poussée sur `origin/main`** (merge commit `6d94f7b`, déploiement Vercel automatique au push), branche locale conservée ; hook testé (bloque sur format cassé + lint, auto-corrige sur format seul) ; `npm test` **108/108 (7 fichiers, 188 ms)** (baseline inchangée, 0 nouveau test), lint 0/0 + type-check exit 0 + build secret-free (16 pages) + `npm run format:check` verts ; revue glm-reviewer (contexte frais) **CORRECTIONS PROPOSÉES** — 0 bloquant / 0 majeur / 1 mineur / 2 suggestions, tous reportés NON appliqués (règle opérateur) ; escalade §5 (`.prettierignore` `*.md`+`docs/`) **ratifiée opérateur** ; validation opérateur : 2026-10-05 ; 2026-10-04 - UX-007 (tableau « Impact sélectionné » de la page CV : scroll horizontal sur petit écran) **validée opérateur et livrée le 2026-10-04** : wrapper des sections `chiffres`/`key-figures` passé de `overflow-hidden` à `overflow-x-auto` + `tabIndex={0}` **inconditionnel** (décision 4, axe-core `scrollable-region-focusable`, WCAG 2.1.1) ; branche `ux-007-cv-table-horizontal-scroll` (créée depuis `main` @ `b76b8ec` ; `9b94239` `feat(UX-007)` : 1 classe + 1 attribut par fichier), **fusionnée sur `main` et poussée sur `origin/main`** (merge commit `0b9e5d2`, déploiement Vercel automatique au push), branche locale conservée ; 2 fichiers (+2/−2, symétrie FR/EN) — `content/cv-fr.tsx:62` (section `chiffres`) et `content/cv-en.tsx:62` (section `key-figures`) ; `Figure`, grille `#expertises` (garde son `overflow-hidden` légitime), tests, scripts et wording intouchés ; `npm test` **108/108 (7 fichiers, 177 ms)** (baseline inchangée, 0 nouveau test), lint 0/0 + type-check exit 0 + build secret-free (16 pages) + check-locale 6 pages + measure-viewports (320/375/768/1280) verts ; CDP local à 320 px : débordement scrollable (FR `scrollWidth` 499 > `clientWidth` 254, EN 371 > 254), valeur longue intégralement atteignable, wrapper focusable ; à 1280 px `958 == 958` rendu inchangé ; revue glm-reviewer (contexte frais) **PROPRE** (0 finding) ; nuance critère 2 assumée (valeur longue lisible au pan, pas d'un coup d'œil) ; validation opérateur : 2026-10-04 ; 2026-10-04 - PRIV-001 (retrait du numéro de téléphone mobile du CV) **validé opérateur le 2026-10-04 — livraison partielle (reste opérateur critère 6)** : branche `priv-001-remove-phone-from-cv` (créée depuis `main` @ `35c15e9` ; `f6cc095` `feat(PRIV-001)` : ligne Contact de `data/cv.md` et du dérivé `public/llms-full.txt` sans le téléphone, email + site conservés — décision 1 ; `llms-full.txt` régénéré par `node scripts/generate-llms-full.mjs` — décision 4, GEO-06), **fusionnée sur `main` et poussée sur `origin/main`** (merge commit `4a7ca8f`, déploiement Vercel automatique au push), branche locale conservée ; 2 fichiers (+2/−2) — `data/cv.md` (ligne Contact sans le téléphone) et `public/llms-full.txt` (diff = ligne Contact) ; `npm test` **108/108 (7 fichiers, 185 ms)** (baseline inchangée, 0 nouveau test), lint 0/0 + type-check exit 0 (après purge du piège §9 `.next/`) + build secret-free (16 pages) verts ; critères 1/2 (greps : 0 occurrence sur les surfaces de contenu, self-référence = la spec, décision 3) et critère 5 (runtime local `next start` neuf, POST `/api/chat` 200 streaming NDJSON, réponse avec email + site, numéro absent) OK ; revue glm-reviewer (contexte frais) **PROPRE** (0 bloquant / 0 majeur / 0 mineur, aucune suggestion reportée) ; **reste opérateur** : critère 6 — purge du numéro dans le corpus Supabase + vérification SQL (non exécutable par un LLM) → le ticket ne se coche pas ; 2026-09-28 - RATE-001 (baisse du plafond du rate limit 200 → 50 requêtes/jour/IP, pool partagé chat + job-match cumulé) **validé opérateur et livré le 2026-09-28** : motivations tranchées au cadrage (coût API GPT-6 Luna, anti-abus/spam, usage légitime ≪ 50) ; branche `rate-001-rate-limit-ceiling` (commits `fafa5a7` `feat(rate-001)` + `3c2ac7b` `fix(review)`, créée depuis `main` @ `ff6a9fd`), **fusionnée sur `main` et poussée sur `origin/main`** (merge commit `cd77031`, 2026-09-28, déploiement Vercel effectif), branche locale conservée ; 7 fichiers (+90/−29) — `lib/rateLimit.ts` (plafond 200 → 50, export `RATE_LIMIT_MESSAGE` dérivé de la config, décision 2), `app/api/chat/route.ts` + `app/api/job-match/route.ts` (corps 429 sur le message dérivé, wording « requests » unifié ; contrat 429 §6.5 intact), `README.md` (5 mentions → 50), `lib/__tests__/rateLimit.test.ts` (2 assertions SEC-007 réalignées en canari `.toBe(50)` + 3 cas RATE-001 ; 17 cas), `lib/i18n/fr.ts`/`en.ts` (`apiErrors.RATE_LIMIT` sans chiffre, anti-dérive) ; `npm test` **108/108 (7 fichiers)** (105 baseline + 3 nouveaux ; voir §3), lint 0/0 + type-check exit 0 + build secret-free (16 pages) verts ; revue PROPRE (2 cycles, cycle 1 = 1 bloquant de spec sur l'i18n corrigé par arbitrage opérateur) ; smoke prod post-merge : GET `/fr` 200, POST `/api/chat` + `/api/job-match` 200 (limit 50, reset minuit UTC), 0 × 429 — **critère §6.4 ✅** ; validation opérateur : 2026-09-28 ; 2026-09-28 - SEC-007 (fiabilisation de l'identification du client IP dans le rate limit — constat #2 de l'audit sécurité 2026-09-27) **validé opérateur et livré le 2026-09-28** : sonde prod (gate §3.1, instrumentation temporaire `cf33169` déployée puis retirée) → **scénario B** (Vercel écrase le `x-forwarded-for`, l'audit = **faux positif partiel**), correctif defense-in-depth (`getClientIP()` retient le dernier maillon XFF non vide) sur branche `sec-007-client-ip-rate-limit` (commits `0918128` `feat(sec-007)` + `291a39a` `fix(review)`, créée depuis `main` @ `cf33169`), **fusionnée sur `main` et poussée sur `origin/main`** (merge commit `6599570`, 2026-09-28, déploiement Vercel effectif), branche locale conservée ; 3 fichiers (+140/−17) — `lib/rateLimit.ts` (+19/−4, `getClientIP()`), `lib/__tests__/rateLimit.test.ts` (nouveau, +123, 14 cas), `app/api/health/route.ts` (−15, retrait instrumentation) ; `npm test` **105/105 (7 fichiers)** (91 baseline + 14 nouveaux ; voir §3), lint 0/0 + type-check exit 0 + build secret-free (16 pages) verts ; revue PROPRE (2 cycles) ; smoke prod post-merge : POST `/api/chat` **200** streaming NDJSON, 0 × 429 — **critère §5.4 ✅** ; validation opérateur : 2026-09-28 ; 2026-09-28 - BUG-010 (500 « No CV data found » de `/api/job-match` en prod — cause racine masquée par la dégradation BUG-001 de `lib/rag.ts`) **livré et clos** : 503 `RAG_UNAVAILABLE` en prod, sonde → `OPENAI_API_KEY` de prod invalide (401 embeddings, chat prod sur fallback Gemini sans signalement), correctif opérateur + redeploy, **critère 5 atteint** (POST prod 200, chat TTFB ≈ 1,76 s ≈ retour Luna) sur branche `bug-010-job-match-rag-prod` (1 commit `3fcadca`, créée depuis `main` @ `dd54017`), **fusionné sur `main` et poussé sur `origin/main`** (merge commit `a082947`, 2026-09-28, déploiement Vercel effectif) : 5 fichiers (+110/−3) — `lib/rag.ts` (+19 : `captureException` sur l'erreur réelle + `captureMessage` info sur le cas « data vide sans erreur » ; ferme le finding 2 d'OBS-001), `app/api/job-match/route.ts` (bloc RAG vide : 500 sans errorCode → **503 `{error, errorCode: 'RAG_UNAVAILABLE'}`**, contrat §6.5), `lib/i18n/fr.ts` / `lib/i18n/en.ts` (message localisé `RAG_UNAVAILABLE`), `lib/__tests__/rag.test.ts` (nouveau, 6ᵉ fichier de tests — 4 cas) ; lint 0/0, type-check exit 0, `npm test` **91/91 (6 fichiers, 175 ms)**, build secret-free exit 0, check-locale 6 pages, runtime local (Supabase injoignable) → 503 `RAG_UNAVAILABLE` + cause loguée ; revue PROPRE (1 cycle, 0 bloquant / 0 majeur) ; smoke prod : `/api/job-match` **503 `RAG_UNAVAILABLE`** ✅, `/api/health` 200 ✅, `/api/chat` streaming ancré ✅ ; reste opérateur : sonde prod (gate) + critère 5 (POST prod 200 analyse complète) → ticket non coché ; SEC-006 (montée `next` 16.0.10 → 16.3.6 + `npm audit fix`, constats #1/#3 de l'audit sécurité 2026-09-27) **livré et validé opérateur** sur branche `sec-006-next-upgrade-audit-fix` (1 commit `9b98400`, créée depuis `main` @ `1c7e4d5`), **fusionné sur `main` et poussé sur `origin/main`** (merge commit `03ac14f`, 2026-09-28, déploiement Vercel effectif ; commit de suite `b418bbc` — bloc agent-rules auto-généré par `next dev` 16.3.6 committé dans `AGENTS.md`) : 2 fichiers (+456/−303) — `package.json` (1 ligne : pin exact `"next": "16.3.6"`, convention conservée), `package-lock.json` (`npm audit fix` sans `--force`, 71 bumps transitifs, 0 majeur) ; `npm audit` 13 vulns (1 crit, 8 hautes, 3 modérées, 1 basse) → **0 toutes sévérités** ; `next.config.ts`/`proxy.ts` intacts ; 87/87 tests (5 fichiers, 207 ms), lint + type-check + build secret-free (16 pages) verts ; revue PROPRE (1 cycle) ; smoke prod post-merge OK (`/api/health` 200, `/fr` 200 + CSP, POST `/api/chat` streaming NDJSON ; POST `/api/job-match` 500 « No CV data found » préexistant, non-régression prouvée) ; validation opérateur : 2026-09-28 ; 2026-09-26 - UX-005 (refonte visuelle de l'état replié du chat Nicky : header d'identité, bulle d'accueil, 4 puces de suggestions en envoi direct, micro-copie, d'après la maquette Stitch) **livré et validé opérateur** sur branche `ux-005-chat-nicky-redesign` (docs `ee2eaaa` puis implémentation `c0b39b3`→`9f890fd`), **fusionnée sur `main` et poussée sur `origin/main`** (`388cdf2`, merge commit, 2026-09-26, déploiement Vercel automatique déclenché) : 4 fichiers (+146/−24) — `components/ChatPreview.tsx`, `lib/i18n/fr.ts`, `lib/i18n/en.ts`, `app/globals.css` (token `--color-success` + commentaire) ; 87/87 tests (5 fichiers), lint + type-check + build (16 pages) + check-locale + measure-viewports + CDP headless verts ; revue PROPRE (2 cycles, cycle 1 corrigé) ; arbitrages §13 tranchés ; validation opérateur : 2026-09-26 ; 2026-09-26 - PROJ-001 (page Projets GitHub bilingue : hub `/fr|/en/projets` + une page détail par projet, sans lien repo visible) **livré et validé opérateur** sur branche `proj-001-projets-github` (9 commits `2185a06`→`4b9618d`, créée depuis `main` @ `e5a756a`), **NON fusionnée, NON poussée, NON déployée** : source éditoriale `content/projects.ts` (4 projets featured, ordre imposé), enrichissement GitHub server-only `lib/github.ts` (Data Cache 1 h + mémo négatif 5 min, résilience 401), JSON-LD noncé (`ItemList` / `SoftwareSourceCode`, `codeRepository` omis pour le repo privé), lien Projets header + footer, sitemap/llms.txt ; 87/87 tests (5 fichiers), lint + type-check + build verts ; revue PROPRE (7 passages, cycle 1 corrigé) ; action opérateur hors code : `GITHUB_TOKEN` optionnel ; 2026-09-25 - MODEL-003 (migration du SDK Gemini `@google/generative-ai` → `@google/genai@2.24.0`) **livré et validé opérateur** sur branche `model-003-google-genai-migration` (3 commits `69ad957`→`6bb1cf7`, créée depuis `main` @ `781cc36`), **fusionnée sur `main` et poussée sur `origin/main`** (`882e3f9`, merge commit, 2026-09-25, déploiement à suivre) : migration confinée au seam `lib/modelProviders.ts` (`callGemini` + `callGeminiStream`), chat session conservée, retry explicite `attempts: 2`, `systemInstruction` répété per-request en streaming, usage lu sur le dernier chunk ; findings de revue corrigés (`GEMINI_USAGE_RE` suffixe `(stream)` + `PROVIDER_RE` `Streaming with provider:` dans `scripts/measure-cache.mjs`, doc symétrique `docs/cag-limits.md`) ; 78/78 tests, lint + type-check + build verts ; revue PROPRE ; **cache Gemini toujours non confirmé** ; OBS-001 (monitoring d'erreurs & alerting via Sentry `@sentry/nextjs`) **livré, validé opérateur et déployé en prod** sur branche `obs-001-sentry` (8 commits), **fusionné sur `main` et poussé sur `origin/main`** (`4d056a7`, merge commit, 2026-09-25) - **déployé en prod sur Vercel** : SDK branché derrière un garde DSN, `@sentry/nextjs` épinglé 10.75.3, tunnel `tunnelRoute: '/monitoring'` (CSP `connect-src` inchangée), scrubbers vie privée, instrumentation `/api/chat`/`/api/job-match`/fallback provider, 78/78 tests, build secret-free prouvé ; revue PROPRE ; UX-004 (perte de focus de l'input chat sur envoi/Enter) **livré et validé opérateur** sur branche `ux-004-chat-input-focus` (1 commit `1b4040b`), **fusionné sur `main` et poussé sur `origin/main`** (`2a40e41`, merge commit, 2026-09-25, déploiement à suivre) : input actif pendant le streaming (garde anti-double-envoi conservée), re-focus desktop dans `doSend()`, garde IME, `aria-busy` sur le conteneur de messages ; A11Y-01 (correctifs accessibilité Lighthouse : landmark `<main>` unique + hiérarchie de titres descendante sur la home, prolongement de TECH-10) **fusionné sur `main` et poussé sur `origin/main`** (`146770c`, merge commit, 2026-09-25, déploiement à suivre) ; TECH-10 (dédoublonnage de la meta viewport) clôturé : critères 1/3 vérifiés en prod (Lighthouse Accessibility 96/100, audit `meta-viewport` PASS, 1 seule meta sans `maximum-scale`/`user-scalable`), critère 2 clos par décision opérateur ; MODEL-004 (bascule OpenAI vers `gpt-6-luna` + `reasoning_effort: none` épinglé + durcissement du garde-fou hors-sujet) livré sur branche `model-004-luna-guardrail` (8 commits, fusionnée sur main le 2026-09-25 après validation opérateur) ; PERF-002 (streaming NDJSON de `/api/chat`) livré sur branche `perf-002-ai-response-streaming` (fusionnée et poussée sur origin/main (`0ec7c08`)) ; CICD-001 livré ; 3 tickets ouverts créés depuis les signaux du run CI (CICD-002, QUAL-004, TEST-002) ; specs MODEL-003 (migration du SDK Gemini) et MODEL-004 créées ; banc A/B de modèles ajouté (`scripts/bench-models.mjs`) - **bascule vers `gpt-6-luna` livrée** (gate du refus hors-sujet passé à 18/18)

---

## 1. Le projet en 30 secondes

CV interactif bilingue (FR/EN) déployé sur [kimsandok.com](https://kimsandok.com) (Vercel).
Un recruteur peut discuter avec **Nicky**, un assistant IA dont les réponses sont ancrées
dans les données réelles du CV (CAG par défaut, RAG Supabase en fallback configurable).

- **Stack** : Next.js 16 (App Router, Turbopack) · TypeScript · Tailwind CSS 4 · Supabase (pgvector) · Vercel
- **IA** : OpenAI **GPT-6 Luna** (**actif**, `reasoning_effort: 'none'` épinglé — MODEL-004 livré le 2026-09-25) + Gemini 3.5 Flash (fallback) — commutateur dans `lib/modelConfig.ts`. Coût mesuré **×14,4** vs `gpt-5.4-mini` (tarifs officiels ≈ ×11,6 ; écart = tokens de sortie 63 vs 78) ; **rollback** : repasser `model` à `'gpt-5.4-mini'` dans `lib/modelConfig.ts` (une ligne)
- **Chat** : `/api/chat` — contexte CAG depuis `data/cv.md` (défaut) ou RAG Supabase
- **Job Matcher** : `/api/job-match` — suit `CV_CONTEXT_SOURCE` (`cag` par défaut : CV complet, aucun appel Supabase ; `rag` en option : extraits Supabase)
- **Package manager** : **npm** (pas pnpm/yarn)

## 2. Fichiers à lire dans cet ordre

1. Ce fichier (`CONTEXT.md`)
2. La spec du ticket dans `docs/backlog/` (naming : `TICKET-ID-nom-spec.md`, ex. `QUAL-002-structured-logging-spec.md`)
3. `project-state.md` — source de vérité des statuts : coche `[x]` le ticket quand terminé et mets à jour la date d'en-tête
4. `README.md` — si tu touches un point documenté (env vars, mode opératoire CAG, API)

Ne modifie jamais `project-state.md` en dehors de : cochage du ticket, ajout de la ligne
« Spec : … » si absente, entrée de livraison dans « Terminé ✅ » (ou dans la synthèse
corpus SEO/GEO), et date de mise à jour d'en-tête. Le statut **par ticket** du corpus
SEO/GEO vit dans `docs/features/seo-geo/INDEX.md` : `project-state.md` n'en porte qu'un
résumé.

**Où vit la trace de livraison — convention tranchée :**
- Specs du **backlog ingénierie** (`docs/backlog/*-spec.md`) : la spec est un brief
  d'implémentation et **ne reçoit pas** de section « Livraison » — elle reste stable après
  coup. La trace (statut, mesures, décisions) vit dans `project-state.md`.
- Tickets du corpus **SEO/GEO** (`docs/features/seo-geo/*.md`) : chaque ticket porte en plus
  sa propre section « Livraison » (mesures, commits), et son statut par ticket vit dans
  `docs/features/seo-geo/INDEX.md`.

## 3. Commandes

```bash
npm run dev        # http://localhost:3000 — / redirige (307) vers /fr ou /en
npm run lint       # eslint — doit passer avant tout commit
npm run type-check # tsc --noEmit (renommé depuis `typecheck` par TEST-001)
npm run test       # vitest run — non-watch, destiné à la CI
npm run test:watch # vitest — mode watch (développement uniquement)
npm run build      # next build (génère aussi public/llms-full.txt via prebuild)
npm run format     # prettier --write (code/config — `*.md` et `docs/` exclus via .prettierignore)
npm run format:check # prettier --check (vérifie sans écrire)
```

Un **hook `pre-commit`** (husky 9 + lint-staged 17, QUAL-001, livré 2026-10-05) formate et lint les fichiers
stagés avant chaque commit : `prettier --write` + `eslint --fix` sur `*.{ts,tsx,js,mjs}`, `prettier --write`
seul sur `*.{json,css,yml,yaml}` — le hook bloque (exit 1) un commit dont la config/lint reste cassée après
auto-fix.

Environnement : `.env.local` requis (voir README) — `OPENAI_API_KEY`, `GEMINI_API_KEY`,
clés Supabase ; `CSP_REPORT_ONLY` est **optionnelle** (déploie la CSP en report-only).
Secrets **server-only** : ne jamais exposer côté client.

**Tests automatisés : Vitest 5 est en place** (`TEST-001`) — `npm run test` (non-watch)
comme cible CI, `npm run test:watch` en dev ; la suite actuelle est
`lib/__tests__/validation.test.ts` (40 cas, dont 37 migrés de l'ancien runner mort
et 3 cas `assertValidChatMessages`),
`lib/__tests__/chatStreamProtocol.test.ts` (17 cas — protocole NDJSON et lissage
d'affichage, PERF-002), `lib/__tests__/guardrail.test.ts` (14 cas — détecteur
hors-sujet, MODEL-004), `lib/__tests__/sentryOptions.test.ts` (7 cas — garde DSN
et scrubbers vie privée, OBS-001) et `lib/__tests__/projects.test.ts` (9 cas —
invariant éditorial M3 des projets, PROJ-001), `lib/__tests__/rag.test.ts`
(4 cas — diagnostic des erreurs RAG et dégradation `RAG_UNAVAILABLE`, BUG-010) et
`lib/__tests__/rateLimit.test.ts` (17 cas — identification du client IP via
`x-forwarded-for` et contrat du plafond, SEC-007 / RATE-001),
soit **108 cas / 7 fichiers**.
`npm run lint` + `npm run type-check` ne prouvent **rien** sur le comportement runtime : il
faut vérifier à la main les points de la section « Verification » de la spec. Deux transitions
à connaître : le script `typecheck` est devenu `type-check` (`TEST-001`), et la cible Node est
passée à **≥ 22.12** (`engines` — ceux de Vitest 5 sont plus stricts que ceux de Next 16 : un
runner Node 20 échoue à `npm ci`).

## 4. Outils de recherche — à utiliser pendant l'implémentation

### Firecrawl local (PRÉFÉRÉ pour toute recherche web / scraping)

Instance auto-hébergée sur `http://localhost:3002` — passerelle par défaut pour :
- **scraping d'une URL** : `POST /v1/scrape` `{"url":"...","formats":["markdown"]}` (gère le JS rendu, contourne les blocages bots) — préférer à `fetch_content` par défaut
- **recherche web** : `POST /v1/search` `{"query":"...","limit":5}` — alternative par défaut à `web_search`
- **plan d'un site** : `POST /v1/map` · **crawl asynchrone** : `POST /v1/crawl` + polling `GET /v1/crawl/{id}`

Règles d'usage :
- Vérifier que l'instance tourne : `docker ps --filter name=firecrawl-api` doit montrer `firecrawl-api-1 Up` (sinon `docker start firecrawl-api-1` ou fallback `fetch_content`/`web_search`)
- **Toujours en curl silencieux vers un fichier** (jamais d'output inline — les JSON font des centaines de Ko) : `curl -s -o /tmp/fc.json -X POST http://localhost:3002/v1/... -H 'Content-Type: application/json' -d '<json>' --max-time 60 -w 'HTTP %{http_code}\n'`, puis parser le fichier
- Pas d'authentification sur cette instance : **ne pas envoyer** d'`Authorization` ni d'`api_key`
- `/v1/search` peut être lent (10-40s) ; si résultats vides, fallback `web_search`
- Citer les URLs de `data.metadata.sourceURL` / `data[].url` comme sources

### Banc de modèles (arbitrage « faut-il changer de modèle ? »)

Ne pas trancher sur un classement public. Le dépôt a son propre banc :

```bash
node scripts/bench-models.mjs --models gpt-5.4-mini,gpt-6-luna --effort none --lang both
node scripts/bench-models.mjs --models gpt-6-luna:default            # sonde le défaut provider
```

- Il réutilise `lib/systemPrompt.mjs` → prompt **byte-identique** à `/api/chat` (CAG), mesure le TTFT en streaming, les tokens cachés/sortie/raisonnement, le coût/appel et la fidélité (`fidelityTokens`), et écrit les réponses dans `scripts/results/` (gitignoré) pour revue.
- Le **pré-filtre hors-sujet est mécanique et donc faillible** : lors du banc du 2026-09-23 il a annoncé 0/4 suspects sur un bras qui racontait deux blagues. Toujours lire les réponses ; le verdict humain est la preuve.
- Le coût par requête se lit en absolu, pas en facteur : au plafond de 200 req/j/IP, un écart de ×11 reste sous les 20 c/jour.
- Décision et protocole : `docs/backlog/MODEL-004-chat-guardrail-hardening-spec.md`.

### Docs OpenAI en Markdown (faits modèles / tarifs)

`platform.openai.com/api/docs/...` renvoie un 403 (checkpoint Vercel) après quelques requêtes. Toute page de doc existe en Markdown propre en suffixant `.md`, et ne bloque pas :

```bash
curl -s -o /tmp/m.md -H 'User-Agent: Mozilla/5.0' --max-time 20 \
  https://developers.openai.com/api/docs/models/gpt-5.4-mini.md
```

Utile pour les fiches modèle (prix, contexte, `reasoning.effort`, endpoints supportés) — `gpt-5.4-mini.md` donne par exemple le tarif officiel $0.75/$0.075/$4.50. Les pages officielles **ne publient aucune évaluation** : pour les benchmarks, passer par un évaluateur indépendant (Artificial Analysis) et le dire comme tel.

### Context7 MCP (si nécessaire — docs de bibliothèques)

Pour les docs à jour des librairies du projet (Next.js 16, Tailwind 4, Sentry `@sentry/nextjs`, `@upstash/ratelimit`, etc.) :
1. `context7_resolve-library-id` avec le nom officiel de la lib (ex. « Next.js ») → obtient un ID `/org/project`
2. `context7_query-docs` avec l'ID + une question précise → docs + exemples de code

À utiliser **si nécessaire** : quand la spec touche une API d'une lib dont la version en `package.json` a pu évoluer (les SDK Sentry/OpenAI bougent vite) — ne pas deviner à partir de vieux souvenirs.

## 5. Architecture — points clés

| Zone | Fichiers | À savoir |
|---|---|---|
| Config IA/contexte | `lib/modelConfig.ts` | Point unique : `ACTIVE_PROVIDER`, `FALLBACK_ORDER`, `CV_CONTEXT_SOURCE` ('cag' \| 'rag') |
| Providers IA | `lib/modelProviders.ts` | `generateResponse()` avec fallback chain ; ne pas casser `/api/job-match` qui partage `PROVIDERS` · pour arbitrer un changement de modèle, le banc `scripts/bench-models.mjs` tranche sur des critères produit — pas un classement public (MODEL-004) |
| Contexte CAG | `data/cv.md` + `lib/cvContext.ts` | Cache en mémoire — redémarrer le serveur après édition du CV. Consigne de langue (`lang` du corps, fallback `fr`) ajoutée **en fin** de prompt (`lib/systemPrompt.mjs`) : le préfixe persona + CV doit rester commun fr/en, sinon le cache de prompt est divisé (GEO-08g) |
| Sécurité | `proxy.ts` | Ex-middleware (Next 16, runtime Node) : 301/308 vercel.app→canonique, négociation locale, **CSP nonce (`x-nonce`, `strict-dynamic`, sans `unsafe-inline`)**, cookie CSRF, headers sécurité |
| Sécurité API | `lib/csrf.ts`, `lib/rateLimit.ts`, `lib/validation.ts` | Pipeline obligatoire sur chaque POST : rate limit (50/j/IP, mémoire) → CSRF → validation |
| i18n | `app/[lang]/`, `lib/i18n/` | Dictionnaires FR/EN maison (`fr.ts`, `en.ts`, `types.ts`), locale validée côté serveur |
| Pages | `app/[lang]/Home.tsx` (client), `page.tsx` (server), `cv/page.tsx` | Tout le wording visible passe par le dictionnaire en props |
| Composants chat | `components/ChatPreview.tsx` | Consomme `/api/chat` ; erreurs mappées via `errorCode` → `dictionary.apiErrors` |

## 6. Conventions non négociables

1. **Aucune chaîne visible en dur dans le JSX** — règle ESLint `react/jsx-no-literals`
   active (`eslint.config.mjs`, contexte GEO-08b). Tout texte passe par le dictionnaire.
   Vérification complète : `scripts/check-locale.mjs`.
2. **Erreurs API** : corps `{ error, errorCode }` où `errorCode` est agnostique de la
   langue (`RATE_LIMIT`, `CSRF`, `VALIDATION`, `SERVER`) ; le client mappe vers le
   message localisé. Exception : `VALIDATION` renvoie le message serveur actionnable.
3. **CSP** : ne jamais affaiblir (`unsafe-inline`, `unsafe-eval` interdits). Tout script
   tiers doit passer la politique nonce de `proxy.ts` — vérifier `/api/csp-report` après
   tout ajout de script.
4. **Secrets** : `server-only` sur le client Supabase ; fail-fast en prod si
   `SUPABASE_SERVICE_ROLE_KEY` absente (SEC-005).
5. **Contrats d'API à préserver** : 429 (`Retry-After`, `X-RateLimit-*`), 403 CSRF,
   400 validation, 500 générique. Ne change pas ces formes sans mention explicite dans
   la spec.
6. **`proxy.ts`** : runtime **Node.js** en Next 16 — c'est le défaut et il n'est **pas
   configurable** (déclarer `runtime` dans ce fichier lève une erreur). Pas de dépendance
   lourde : ce fichier s'exécute à **chaque** requête. 301 (GET) / 308 (autres méthodes)
   pour la déduplication vercel.app, 307 pour la négociation de locale.

## 7. Workflow d'implémentation d'une spec

1. Lis la spec **en entier** — les sections « Design decisions » et « Handoff notes »
   sont contraignantes ; les décisions ouvertes doivent être tranchées **et documentées
   dans le corps du commit** (il n'y a pas de flux PR dans ce dépôt : commits directs sur
   `main`, déploiement Vercel automatique au push).
2. Respecte le périmètre (In scope / Out of scope) — ne saute pas sur les tickets voisins.
3. Les specs contiennent des **dépendances d'ordre** (ex. QUAL-002 avant QUAL-003,
   TEST-001 avant CICD-001). Vérifie dans `project-state.md` que les dépendances sont livrées.
4. Après implémentation : `npm run lint`, `npm run type-check`, `npm run test`, `npm run build` + les
   vérifications spécifiques de la section « Verification » de la spec.
5. Coche le ticket dans `project-state.md` uniquement si les critères d'acceptation
   (« Acceptance criteria ») sont tous remplis.
6. Commit à la manière du dépôt : sujet `docs:` / `feat(<TICKET>):` / `fix(review):`, en
   français, avec un corps qui explique le *pourquoi*. Un ticket = un commit cohérent,
   pas un commit fourre-tout.

## 8. État des tickets (résumé — vérifier `project-state.md` pour le détail)

**Corpus seo-geo** (`docs/features/seo-geo/INDEX.md`) : quasi terminé. Restes ouverts :
GEO-09 (off-page, continu), INFRA-11. Le statut par ticket
fait foi dans `INDEX.md` ; `project-state.md` n'en porte qu'une synthèse.

**Backlog ingénierie** — la plupart ont une spec dédiée dans `docs/backlog/`
(`TICKET-ID-…-spec.md`) ; les exceptions sont signalées ci-dessous :
- ✅ `TEST-001` (infrastructure Vitest + 37 cas de validation migrés) → débloque `CICD-001`
- ✅ `CICD-001` (workflow CI minimal : `type-check` + `lint` + `test` + `build` sur PR et push `main`)
- 🟠 `CICD-002` (durcissement CI : actions v4 → v7, `concurrency`, image de runner épinglée) — signaux du premier run réel
- ✅ `PERF-002` (streaming NDJSON de `/api/chat` — livré sur branche `perf-002-ai-response-streaming`, fusionnée et poussée sur origin/main (`0ec7c08`))
- ✅ `OBS-001` (monitoring d'erreurs & alerting via Sentry `@sentry/nextjs`) — livré le 2026-09-25 sur branche `obs-001-sentry` (8 commits, `fadbc9b`→`3e0a237`), `@sentry/nextjs` épinglé exact 10.75.3, garde DSN, `tunnelRoute: '/monitoring'` (CSP inchangée), scrubbers vie privée, instrumentation `/api/chat`/`/api/job-match`/fallback provider, 78/78 tests, build secret-free prouvé ; **fusionné sur `main` et poussé sur `origin/main`** (`4d056a7`, merge commit, 2026-09-25) et **déployé en prod sur Vercel** le 2026-09-25 ; revue PROPRE, validé opérateur 2026-09-25 ; reste : création de l'alerting dans l'UI Sentry (action manuelle opérateur)
- ✅ `MODEL-004` (**bascule livrée vers `gpt-6-luna`** + `reasoning_effort: 'none'` épinglé + durcissement du garde-fou hors-sujet : persona durcie, jeu élargi, détecteur auto-portant `lib/guardrail.mjs`) — livré sur branche `model-004-luna-guardrail`, fusionné sur main le 2026-09-25 ; gate du 2026-09-25 (verdicts humains) : 18/18 refus hors-sujet, 4/4 quasi-manques répondus ; rollback en une ligne (`lib/modelConfig.ts`)
- ✅ `MODEL-003` (migration du SDK Gemini `@google/generative-ai` → `@google/genai@2.24.0` derrière le seam `callGemini*` : `callGemini` + `callGeminiStream`, chat session conservée, retry explicite `attempts: 2`, `systemInstruction` répété per-request en streaming, usage lu sur le dernier chunk ; ancien SDK retiré) — livré le 2026-09-25 sur branche `model-003-google-genai-migration` (3 commits `69ad957`→`6bb1cf7`, créée depuis `main` @ `781cc36`), **fusionnée sur `main` et poussée sur `origin/main`** (`882e3f9`, merge commit, 2026-09-25, déploiement à suivre) ; 78/78 tests, lint + type-check + build verts ; revue PROPRE, validé opérateur 2026-09-25 ; findings de revue corrigés (`GEMINI_USAGE_RE` suffixe `(stream)` + `PROVIDER_RE` `Streaming with provider:` + doc symétrique `docs/cag-limits.md`) ; cache Gemini toujours non confirmé
- ✅ `A11Y-01` (correctifs accessibilité Lighthouse : landmark `<main>` unique sur la home + `h3`→`h2` dans `ExperienceGrid` — prolongement direct de TECH-10) — livré sur branche `a11y-01-lighthouse-fixes` (2 commits), **fusionnée sur `main` et poussée sur `origin/main`** (`146770c`, merge commit, 2026-09-25 — déploiement à suivre) ; revue PROPRE, 71 tests passés
- ✅ `UX-004` (perte de focus de l'input chat sur envoi/Enter : input actif pendant le streaming + re-focus desktop dans `doSend()` + garde IME + `aria-busy` sur le conteneur de messages ; blur mobile `< 768 px` inchangé) — livré sur branche `ux-004-chat-input-focus` (1 commit `1b4040b`), **fusionné sur `main` et poussé sur `origin/main`** (`2a40e41`, merge commit, 2026-09-25 — déploiement à suivre) ; revue PROPRE, 71/71 tests, validé opérateur 2026-09-25
- ✅ `UX-005` (**refonte visuelle de l'état replié du chat Nicky** : header d'identité avatar/nom/pastille/badge, bulle d'accueil en carte, 4 puces de suggestions en envoi direct zéro emoji, micro-copie, bloc replié `inert` non tabulable, expand/collapse et `/api/chat` intacts ; libellés + prompts de puces FR/EN ; token `--color-success` dans `globals.css`) — livré le 2026-09-26 sur branche `ux-005-chat-nicky-redesign` (docs `ee2eaaa` puis implémentation `c0b39b3`→`9f890fd`), **fusionné sur `main` et poussé sur `origin/main`** (`388cdf2`, merge commit, 2026-09-26, déploiement Vercel automatique déclenché) ; 87/87 tests (5 fichiers), lint + type-check + build (16 pages, secret-free) verts, check-locale + measure-viewports + CDP headless 375/1280 (8/8 prompts de puces live ancrés) ; revue PROPRE (2 cycles, cycle 1 corrigé) ; validé opérateur 2026-09-26
- ✅ `PROJ-001` (**page Projets GitHub bilingue** : hub SSR `/fr|/en/projets` + une page détail par projet, sans lien repo visible ; source éditoriale `content/projects.ts`, enrichissement GitHub server-only `lib/github.ts` (Data Cache 1 h + mémo négatif 5 min, résilience 401), JSON-LD noncé `ItemList`/`SoftwareSourceCode`, lien Projets header + footer, sitemap/llms.txt) - livré le 2026-09-26 sur branche `proj-001-projets-github` (9 commits `2185a06`→`4b9618d`, créée depuis `main` @ `e5a756a`), **NON fusionnée, NON poussée, NON déployée** ; 87/87 tests (5 fichiers), lint + type-check + build secret-free verts ; revue PROPRE (7 passages, cycle 1 corrigé) ; validé opérateur 2026-09-26 ; action opérateur hors code : `GITHUB_TOKEN` optionnel
- ✅ `BUG-010` (500 « No CV data found » de `/api/job-match` en prod — le catch-tout de `lib/rag.ts` (dégradation BUG-001) masquait la cause racine) — livré le 2026-09-28 sur branche `bug-010-job-match-rag-prod` (1 commit `3fcadca`, créée depuis `main` @ `dd54017`), **fusionné sur `main` et poussé sur `origin/main`** (merge commit `a082947`, 2026-09-28, déploiement Vercel effectif) ; 5 fichiers (+110/−3) : `lib/rag.ts` (+19 — `captureException` sur l'erreur réelle + `captureMessage` info sur le cas « data vide sans erreur » — ferme le finding 2 d'OBS-001), `app/api/job-match/route.ts` (bloc RAG vide 500 sans `errorCode` → **503 `RAG_UNAVAILABLE`**, contrat §6.5), `lib/i18n/fr.ts`/`en.ts` (message localisé), `lib/__tests__/rag.test.ts` (nouveau, 4 cas) ; lint 0/0 + type-check exit 0 + `npm test` **91/91 (6 fichiers, 175 ms)** + build secret-free exit 0 + check-locale 6 pages verts ; revue PROPRE (1 cycle, 0 bloquant / 0 majeur) ; smoke prod : job-match **503 `RAG_UNAVAILABLE`** ✅ ; **diagnostic (sonde opérateur)** : `OPENAI_API_KEY` de prod invalide (401 embeddings, masquée depuis BUG-001 ; chat prod sur fallback Gemini sans signalement) → clé remplacée + redeploy ; **critère 5 ✅** : POST prod **200** analyse complète, chat TTFB ≈ 1,76 s ≈ retour Luna — **ticket clos** (validation opérateur 2026-09-28)
- ✅ `SEC-006` (montée `next` 16.0.10 → 16.3.6 + `npm audit fix`) — livré le 2026-09-28 sur branche `sec-006-next-upgrade-audit-fix` (1 commit `9b98400`, créée depuis `main` @ `1c7e4d5`), **fusionné sur `main` et poussé sur `origin/main`** (merge commit `03ac14f`, 2026-09-28, déploiement Vercel effectif ; commit de suite `b418bbc`) ; 2 fichiers (+456/−303) — `package.json` (pin exact `"next": "16.3.6"`), `package-lock.json` (`npm audit fix` sans `--force`, 71 bumps transitifs, 0 majeur) ; `npm audit` 13 → **0** toutes sévérités ; `next.config.ts`/`proxy.ts` intacts ; 87/87 tests (5 fichiers, 207 ms), lint + type-check + build secret-free (16 pages) verts ; revue PROPRE (1 cycle) ; smoke prod OK (job-match 500 « No CV data found » préexistant, non-régression prouvée) ; validé opérateur 2026-09-28
- ✅ `SEC-007` (**fiabilisation de l'identification du client IP dans le rate limit** : `getClientIP()` retient désormais le **dernier** maillon non vide de `x-forwarded-for` — defense-in-depth, décision n° 3 de la spec) — sonde prod (gate §3.1, instrumentation temporaire `cf33169`) → **scénario B** : Vercel écrase le XFF, l'audit = **faux positif partiel** ; livré le 2026-09-28 sur branche `sec-007-client-ip-rate-limit` (commits `0918128` + `291a39a`, créée depuis `main` @ `cf33169`), **fusionné sur `main` et poussé sur `origin/main`** (merge commit `6599570`, 2026-09-28, déploiement Vercel effectif) ; 3 fichiers (+140/−17) — `lib/rateLimit.ts`, `lib/__tests__/rateLimit.test.ts` (nouveau, 14 cas), `app/api/health/route.ts` (retrait instrumentation) ; `npm test` **105/105 (7 fichiers)**, lint + type-check + build secret-free (16 pages) verts ; revue PROPRE (2 cycles) ; smoke prod : POST `/api/chat` 200 streaming NDJSON, 0 × 429 — **critère §5.4 ✅** ; validé opérateur 2026-09-28
- ✅ `RATE-001` (**baisse du plafond du rate limit 200 → 50 requêtes/jour/IP** : pool partagé `/api/chat` + `/api/job-match` cumulé, décision 1 ; motivations = coût API GPT-6 Luna, anti-abus/spam, usage légitime ≪ 50) — livré le 2026-09-28 sur branche `rate-001-rate-limit-ceiling` (commits `fafa5a7` `feat(rate-001)` + `3c2ac7b` `fix(review)`, créée depuis `main` @ `ff6a9fd`), **fusionné sur `main` et poussé sur `origin/main`** (merge commit `cd77031`, 2026-09-28, déploiement Vercel effectif) ; 7 fichiers (+90/−29) — `lib/rateLimit.ts` (`maxRequestsPerDay: 200 → 50`, export `RATE_LIMIT_MESSAGE` dérivé de la config, décision 2), `app/api/chat/route.ts` + `app/api/job-match/route.ts` (corps 429 sur le message dérivé, wording « requests » unifié ; contrat 429 §6.5 intact — `Retry-After`, `X-RateLimit-*`), `README.md` (5 mentions → 50), `lib/__tests__/rateLimit.test.ts` (2 assertions SEC-007 réalignées en canari `.toBe(50)` + 3 cas RATE-001 ; 17 cas), `lib/i18n/fr.ts`/`en.ts` (`apiErrors.RATE_LIMIT` sans chiffre, anti-dérive) ; `npm test` **108/108 (7 fichiers)** (105 baseline + 3 nouveaux), lint + type-check + build secret-free (16 pages) verts ; runtime local 51 POST sur `next start` → 429 `x-ratelimit-limit: 50` + `retry-after`, pool partagé confirmé ; revue PROPRE (2 cycles, cycle 1 = 1 bloquant de spec sur l'i18n corrigé par arbitrage opérateur) ; smoke prod post-merge : GET `/fr` 200, POST `/api/chat` + `/api/job-match` 200 (limit 50), 0 × 429 — **critère §6.4 ✅** ; validé opérateur 2026-09-28
- ✅ `UX-007` (**tableau « Impact sélectionné » de la page CV : scroll horizontal sur petit écran** : wrapper des sections `chiffres`/`key-figures` passé de `overflow-hidden` à `overflow-x-auto` + `tabIndex={0}` inconditionnel — décision 4, axe-core `scrollable-region-focusable`, WCAG 2.1.1) — livré le 2026-10-04 sur branche `ux-007-cv-table-horizontal-scroll` (1 commit `9b94239` `feat(UX-007)`, créée depuis `main` @ `b76b8ec`), **fusionné sur `main` et poussé sur `origin/main`** (`0b9e5d2`, merge commit, 2026-10-04, déploiement Vercel automatique au push), branche locale conservée ; 2 fichiers (+2/−2, symétrie FR/EN) — `content/cv-fr.tsx`, `content/cv-en.tsx` (figure, grille `#expertises`, tests, scripts, wording intouchés) ; `npm test` **108/108 (7 fichiers, 177 ms)** (baseline inchangée, 0 nouveau test), lint + type-check + build secret-free (16 pages) + check-locale + measure-viewports verts ; CDP local à 320 px : débordement scrollable (499 > 254 FR / 371 > 254 EN), valeur longue atteignable, wrapper focusable, pas de scrollbar verticale parasite ; à 1280 px rendu inchangé ; revue PROPRE (0 finding) ; nuance critère 2 assumée (valeur longue lisible au pan, pas d'un coup d'œil) ; validé opérateur 2026-10-04
- 🟡 `PRIV-001` (**retrait du numéro de téléphone mobile du CV** — **livraison partielle : code livré, clôture conditionnée au critère 6**, le ticket ne se coche pas) — numéro retiré de `data/cv.md` (source unique CAG) et de `public/llms-full.txt` (généré au prebuild, GEO-06), email + site conservés (décision 1), dérivé régénéré par le script officiel (décision 4) ; livré le 2026-10-04 sur branche `priv-001-remove-phone-from-cv` (1 commit `f6cc095` `feat(PRIV-001)`, créée depuis `main` @ `35c15e9`), **fusionné sur `main` et poussé sur `origin/main`** (merge commit `4a7ca8f`, 2026-10-04, déploiement Vercel automatique au push) ; 2 fichiers (+2/−2) — `data/cv.md`, `public/llms-full.txt` ; `npm test` **108/108 (7 fichiers, 185 ms)** (baseline inchangée), lint + type-check (après purge du piège §9 `.next/`) + build secret-free (16 pages) verts ; revue PROPRE (0 bloquant / 0 majeur / 0 mineur) ; **reste opérateur** : critère 6 — purge du corpus Supabase + vérification SQL ; validé opérateur 2026-10-04 ; questions ouvertes Q1 (canari CI anti-PII) / Q2 (script d'indexation RAG) hors périmètre (décision 6)
- ✅ `QUAL-001` (**Prettier + hooks pre-commit** : standardisation du formatage + hook `pre-commit` husky/lint-staged — devDeps `prettier@3.9.9` / `husky@9.1.7` / `lint-staged@17.6.0`, `.prettierrc` 4 clés, `.prettierignore` (`*.md`+`docs/`), scripts `format`/`format:check`, `prepare: husky`) — livré le 2026-10-05 sur branche `qual-001-prettier-pre-commit-hooks` (commits `6a2c0a9` `feat(QUAL-001)` config + hook + `5f329b8` `style(QUAL-001)` passe de formatage 61 fichiers code/config, créée depuis `main` @ `832530e`), **fusionné sur `main` et poussé sur `origin/main`** (merge commit `6d94f7b`, 2026-10-05, déploiement Vercel automatique au push) ; `npm test` **108/108 (7 fichiers, 188 ms)** (baseline inchangée), lint 0/0 + type-check exit 0 + build secret-free (16 pages) + `npm run format:check` verts ; revue glm-reviewer **CORRECTIONS PROPOSÉES** (0 bloquant / 0 majeur / 1 mineur / 2 suggestions, tous reportés NON appliqués) ; validé opérateur 2026-10-05 (écart §5 ratifié)
- 🟡 `QUAL-002` (logger) → puis `QUAL-003` (ESLint)
- ⚪ `QUAL-004` (gitlink orphelin `.claude/worktrees/*` + `.claude/**` suivis malgré `.gitignore` — cause du warning `git exit 128` en CI), `TEST-002` (`vite-tsconfig-paths` → `resolve.tsconfigPaths` natif, supprime `tsconfck` non maintenu), `PERF-003` (cache API, ancien plan sans spec dédiée), `UX-002` (dark mode, ancien plan),
  `SEC-003` (rate limit persistant — conditionné à un déclencheur, ne pas implémenter sans accord),
  `SEO-001` (probablement absorbé par SEO-03 ✅ — à confirmer avant de travailler dessus)

## 9. Pièges connus

- **`lib/rateLimit.ts` est en mémoire** : les compteurs réinitialisent à chaque déploiement — comportement connu, documenté (SEC-003 couvre la migration, reportée).
- **`next build` est secret-free, ne pas le casser** : `lib/supabase.ts` expose `getSupabase()` (client construit au premier usage) et `lib/rag.ts` utilise `apiKey: … || ''`. Le fail-fast de production SEC-005 est volontairement au **runtime**, pas au niveau module — Next évalue les modules des API routes pendant `Collecting page data`, donc un `throw` au chargement ferait échouer la CI (qui tourne sans aucun secret). Ne pas revenir à un client construit au niveau module.
- **Gemini cache non confirmé** : OpenAI prefix cache validé (5/5 hits en mono-langue, 6/6 en alternance fr/en — préfixe persona + CV partagé, 2 304 tokens), Gemini 0/5 — ne pas promettre d'économies Gemini sans re-mesurer (`scripts/measure-cache.mjs`).
- **`data/cv.md` ≈ 2 400 tokens estimés** (9 620 caractères ; préfixe stable persona + CV ≈ 2 640 tokens — `scripts/measure-cv-tokens.mjs`) : rester en CAG en dessous de ~10K tokens ; au-delà, voir `docs/cag-limits.md`.
- **Ne pas déplacer la consigne de langue du chat** : elle est ajoutée en **fin** de prompt, après le bloc CV. La placer avant le CV donnerait deux préfixes distincts fr/en et diviserait le taux de hit du cache (GEO-08g).
- **`npm run type-check` peut échouer sur `.next/`** : le `include` de `tsconfig.json` prend `**/*.ts` sans exclure `.next`, donc une copie parasite (ex. `.next/types/routes.d 2.ts`) déclenche un `TS2300 Duplicate identifier`. Ce sont des copies de conflit de synchro dossier (iCloud/Drive) qui touchent **tout** `.next`, pas seulement `types/` : `find .next -name '* [0-9].*' -delete` puis relancer. Ce n'est jamais le code en cours d'édition.
- **`reasoning_effort` est aujourd'hui hérité du défaut provider** (`lib/modelProviders.ts` ne l'envoie pas) : `none` pour `gpt-5.4-mini`, mais `medium` pour les familles GPT-5.6/6 — mesuré au banc du 2026-09-23 : **+74 % de TTFT** et +34 % de coût, et c'est ce bras qui racontait des blagues. C'est **le** piège de la bascule vers `gpt-6-luna` (MODEL-004) : le défaut passe de `none` à `medium` sans qu'aucune ligne de code ne change — l'épingler explicitement fait partie du ticket.
- **Rapports runtime** (`scripts/results/`) : gitignorés intentionnellement.
- **`public/llms-full.txt` est généré au build** (prebuild) — ne jamais l'éditer à la main.
- **Latences mesurées** : OpenAI ≈ 1,4s, Gemini ≈ 8,0s — toute feature qui augmente la latence perçue du chat doit passer par PERF-002 (streaming), pas par un contournement.