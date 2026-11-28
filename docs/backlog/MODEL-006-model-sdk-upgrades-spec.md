# MODEL-006 — Montée des SDK IA : `openai` 6.7.0 → 7.65.0 et `@google/genai` 2.24.0 → 3.6.1

> **Statut : VALIDÉE — opérateur 2026-11-28**
> Ticket : **MODEL-006** · Date : 2026-11-28 · Backlog : `project-state.md` (entrée VALIDÉE, section « Configuration modèles ») · Base de code : `cv-interactif-ia@main` (commit `097b21a`) · Revue : spec-reviewer 3 cycles, 0 bloquant / 0 majeur, amendements finaux appliqués verbatim sur accord explicite du reviewer

## 1. Problème

Les deux SDK IA du projet sont en retard de version(s) majeure(s), vérifié le 2026-11-28 :

| Paquet | Version repo (`package.json:22,28`) | Dernière stable (npm) | Retard |
|---|---|---|---|
| `openai` (chat + job-match + embeddings) | `^6.7.0` | **7.65.0** (2026-11-26) | 1 majeure (écart 6.7 → 7.65, minor versions non décomptées) |
| `@google/genai` (fallback Gemini) | `^2.24.0` (MODEL-003, 2026-09-25) | **3.6.1** (2026-11-18) | 1 majeure (2.24 → 3.6.1) |

Risques (même philosophie que MODEL-003 : le fallback est le chemin de secours unique en cas d'indisponibilité OpenAI) : correctifs futurs d'API, de transport/auth et de support Node n'arriveront que dans les versions maintenues ; un écart qui s'accumule rend la migration de plus en plus coûteuse. Aucune vulnérabilité connue à ce jour sur les deux paquets (Snyk, consulté 2026-11-28) — ce ticket est de santé du build, pas d'urgence sécurité.

## 2. Décisions (tranchées au cadrage, à documenter dans le corps du commit)

1. **Deux tickets séparés** : MODEL-006 (cette spec, dépendances) et MODEL-005 (chaîne de modèles Gemini, spec dédiée). Non-couplage des sujets.
2. **Pin exact figé : `"openai": "7.65.0"` et `"@google/genai": "3.6.1"`** (convention SEC-006 pour `next`). **Toute version supérieure sortie d'ici l'implémentation = amendement de spec explicite** (pas un choix du coder à l'instant T) — le critère 1 est déterministe.
3. **Ordre recommandé : MODEL-005 puis MODEL-006** (MODEL-005 change modèle + thinking ; MODEL-006 re-valide tout sur les nouveaux SDK). NB (revue nᵒ 7) : les **deux tickets touchent `lib/modelProviders.ts`** (MODEL-005 : `thinkingConfig` ; MODEL-006 : adaptation au plus) — livraison séquentielle et re-vérification du diff cumulé. Si MODEL-006 passe en premier, la contingence §4.2/Q2 s'applique.

## 3. Objectif

Monter les deux SDK IA sur leur dernière stable **pin exactement figée** (décision 2), derrière le seam existant (`lib/modelProviders.ts`), sans changement de modèle, de prompt, de contrat d'API ni de format de logs. Fichiers autorisés : `package.json`, `package-lock.json`, `lib/modelProviders.ts` et `lib/rag.ts` (**au plus** — adaptation si le SDK 7 l'exige pour les embeddings), `tsconfig.json` (au plus) et les docs listés §5.

## 4. Analyse — breaking changes vs usage réel du repo

### 4.1 `openai` 6.7.0 → 7.0.0 (puis 7.65.0)

Source : `MIGRATION.md` officiel (github.com/openai/openai-node/blob/master/MIGRATION.md) et release `v7.0.0` (2026-07-27).

- **Exigences environnement** : Node.js ≥ 22 LTS (repo : `engines.node >=22.12.0`, CI Node 22 — compatible) ; TypeScript ≥ 4.9 (repo : `^5`) ; la doc recommande `tsconfig.target` **ES2018+** pour Node — le repo est à `ES2017` (`tsconfig.json:3`, vérifié) → **à monter en ES2018 si le type-check l'exige** (défaut proposé = strict minimum, à confirmer en Q1 ; jamais de `@ts-ignore`).
- **Inventaire des consommateurs `openai`** (revue cycle 1, nᵒ 3) : `lib/modelProviders.ts` (chat + streaming, `new OpenAI` :22, `chat.completions.create` :70 non-streaming / :131-145 streaming), `lib/rag.ts:2,25` (embeddings `openai.embeddings.create`), `scripts/bench-models.mjs:40` (`chat.completions.create` :334, `new OpenAI` :380), `scripts/smoke-job-match.mjs:37` (`chat.completions.create` :276, `new OpenAI` :257), mock `lib/__tests__/rag.test.ts:19-23` (factory `vi.mock` — indépendant de la forme du default export réel, seule la résolution du module est à constater). Les `.mjs` de `scripts/` ne sont **ni type-checkés ni exercés par les smokes HTTP §8.2** — seul un smoke dédié (critère 6) peut constater leur compatibilité avec le SDK 7 [revue cycle 2, nᵒ 1].
- **Usage du repo non affecté** (cœur du seam) : `new OpenAI({apiKey})` (constante module), `chat.completions.create` (chemin + `stream`), `max_completion_tokens`, `reasoning_effort` (cast `ChatReasoningEffort` :63-64), `stream_options.include_usage`, lecture `usage.prompt_tokens_details.cached_tokens`. Tous les breaking changes listés (paramètres de chemin nommés, suppression `httpAgent`, renommages `.del()`→`.delete()`, namespace `beta.chat`, pagination, Zod parse, refs de modules `openai/*`) concernent des méthodes ou imports **non utilisés** dans ce repo (vérifié : 0 occurrence de `asResponse`, `withResponse`, `runTools`, `beta.`, `list(` dans `lib/modelProviders.ts`).
- **À revérifier à l'implémentation** (ne pas présumer) : (a) `Parameters<typeof openai.chat.completions.create>[0]['reasoning_effort']` reste **indexable** après résolution de surcharge sur le SDK 7 (le réordonnancement des surcharges en v7 peut invalider l'index — le double cast ne protège pas l'expression de type) ; (b) `'none'` reste accepté par l'API au smoke (commentaire `:59-62` : la valeur est absente de l'union du SDK 6.7.0, d'où le cast — question de « position dans l'union » non pertinente telle quelle) ; (c) signature des chunks streaming (`usage` du dernier chunk) conservée.

### 4.2 `@google/genai` 2.24.0 → 3.0.0 → 3.6.1

Source : release `v3.0.0` (github.com/googleapis/js-genai/releases/tag/v3.0.0, 2026-11-06) et `CHANGELOG.md` 3.6.1.

- **Breaking 1 — version d'API par défaut `v1` (was `v1beta`)** pour le Gemini Developer API. Impact déclaré : le module `caches` (cache **explicite**) et la Live API ne sont pas servis sur `v1` ; certains alias (`-latest`) et modèles `-preview` n'existent que sur `v1beta`. Le repo n'utilise ni `caches`, ni Live API, ni alias — **mais le modèle actuel `gemini-3.5-flash` (déprécié, auto-routé vers 3.6 par Google, cf. MODEL-005 §1) n'est pas prouvé servi/routé sur `v1`** : si MODEL-006 part avant MODEL-005, **smoke préalable obligatoire de `gemini-3.5-flash` sur `v1`** (200 + ligne `Gemini usage`), avec rollback documenté en cas d'échec : `GoogleGenAI({ apiVersion: 'v1beta' })` (ou env `GOOGLE_GENAI_API_VERSION=v1beta`) ou MODEL-005 rendu prérequis (voir Q2).
- **Le **cache implicite côté provider** (lecture de `usageMetadata.cachedContentTokenCount`) n'est pas la fonctionnalité `caches` — c'est **à re-mesurer, pas à présumer** (critère 5).
- **Breaking 2 — Node ≥ 22** (`engines.node >=22.0.0`) : compatible.
- **Breaking 3 — type `interactions`** (`CodeExecutionResultStep.result`) : non utilisé.
- **Seam conservé** : `chats.create` / `sendMessage` / `sendMessageStream` existent toujours en 3.6.1 (exemples dans le dist téléchargé `unpkg.com/@google/genai@3.6.1/dist/index.mjs:9367+`, vérifié le 2026-11-28). `thinkingConfig` (dont `thinkingLevel`) passe à l'API via `generateContentConfigTo*` (vérifié en 2.24.0 **et** 3.6.1 ; la seule validation bloquante de `thinkingLevel` dans le dist est le convertisseur de **tuning jobs** — hors périmètre). `httpOptions.retryOptions.attempts: 2` (`:42`, constante `:35`) à revérifier inchangé.

## 5. Scope

**In scope :**
- `package.json` : pins exacts `"openai": "7.65.0"` + `"@google/genai": "3.6.1"` (figés — décision 2) ; `npm install` (regénère le lockfile) puis `npm audit fix` **sans `--force`** si besoin (revue nᵒ 11)
- `npm audit` post-montée : attendu **0 vulnérabilité** toutes sévérités (baseline actuelle : 0, SEC-006) — toute vulnérabilité introduite est un bloquant
- Adaptation minimale de `lib/modelProviders.ts` **et/ou `lib/rag.ts`** uniquement si le type-check ou le smoke l'exige (aucun changement comportemental volontaire)
- `tsconfig.json` : montée `target` ES2017 → ES2018+ si le type-check sur SDK 7 l'exige (strict minimum, décision à tracer sinon — Q1)
- Docs : `README.md`/`architecture.md` si une version de SDK y est citée (grep `openai@|genai@` à l'implémentation)

**Out of scope :**
- Tout changement de modèle ou de provider (`lib/modelConfig.ts` intouché) — c'est MODEL-005
- Migration vers l'API Responses d'OpenAI (le repo reste sur Chat Completions) ou vers Vertex AI
- Migration du corpus/embeddings (`text-embedding-3-small` inchangé)
- Live API, `caches` explicites, alias `-latest`
- `@sentry/nextjs`, `next`, toute autre dépendance
- `lib/i18n/`, CSP `connect-src`, aucun message utilisateur ni contrat d'erreur modifié (vérifié par grep — revue nᵒ 10)

## 6. Critères d'acceptation (numérotés, vérifiables)

1. `package.json` pinne exactement `openai@7.65.0` et `@google/genai@3.6.1` (versions figées — décision 2 ; tout écart = amendement de spec tracé) ; `npm ls` cohérent, aucune occurrence résiduelle des anciennes versions.
2. `npm audit` : 0 vulnérabilité toutes sévérités.
3. `npm run type-check` exit 0 ; si `tsconfig.target` a été monté, le diff est limité à cette clé avec motivation dans le corps du commit.
4. Smoke fallback forcé (pattern MODEL-003) : runtime local avec `OPENAI_API_KEY=sk-invalide` et `GEMINI_API_KEY` **réelle** (depuis `.env.local`) → POST `/api/chat` 200 en streaming NDJSON répondu par Gemini, ligne `[modelProviders] Gemini usage` (ou `(stream)`) présente, `captureMessage('Provider fallback used')` observable. POST `/api/job-match` en fallback aussi exercé (le chemin streaming est le seul à différer, mais les deux dispatchers partagent `callGemini*`). Si MODEL-006 passe **avant** MODEL-005 : smoke préalable de `gemini-3.5-flash` sur l'API `v1` du SDK 3.x (contingence §4.2).
5. `scripts/measure-cache.mjs` rejoué : le format des lignes de log parsing (`GEMINI_USAGE_RE`, `OPENAI_CACHE_RE`) reste consommable — rapport conservé dans `scripts/results/` (gitignoré) et verdict copié dans le corps du commit (« cache confirmé/non confirmé » constaté, jamais optimisé ni promis — piège §9 de `CONTEXT.md`).
6. `npm run lint`, `npm test` (baseline 108/108 inchangée — **y compris** `lib/__tests__/rag.test.ts` : le mock factory reste valide sur le SDK 7), `npm run build` secret-free (16 pages) verts ; `scripts/bench-models.mjs` et `scripts/smoke-job-match.mjs` **exécutés chacun au moins une fois** (1 run / 1 langue, sans comparaison de sortie — aucun benchmark requis) → absence d'erreur d'import ou de signature constatée dans le corps du commit ; à défaut de clé provider, `node -e "Promise.all([import('openai'), import('@google/genai')]).then(([o, g]) => console.log(typeof o.default, typeof g.GoogleGenAI))"` sur les deux SDK montés [revue cycle 3, nᵒ 4].

## 7. Non-goals

- Garantir les économies de cache Gemini (déjà non confirmé avant ce ticket — piège §9).
- Modifier `reasoning_effort` (le cast reste, quel que soit l'union du SDK 7).
- Renommer/écrire les modèles : tout reste à MODEL-005.

## 8. Validation

1. Critères 1–3 et 5 (format de log) et 6 : exécutables par l'agent (commit + logs).
2. Critère 4 : exécutable par l'agent en local — smoke via **les scripts existants qui gèrent la session CSRF** : `scripts/validate-cag.mjs` (POST `/api/chat`), `scripts/smoke-job-match-route.mjs` (POST `/api/job-match`, token CSRF géré `:87-94`, serveur de dev préalablement démarré) et `scripts/measure-cache.mjs` en mode par défaut (il spawn son propre `npm run dev` — `scripts/measure-cache.mjs:200`, avec `env: process.env` à `:202` ; `BASE_URL` par défaut `http://localhost:3000` à `:11`). **Séquence recommandée** : (a) aucun serveur sur :3000 → `measure-cache.mjs` (le spawn hérite l'env) ; (b) démarrer `npm run dev`, puis `validate-cag.mjs` + `smoke-job-match-route.mjs`. Env : `OPENAI_API_KEY=sk-invalide` + `GEMINI_API_KEY` réelle depuis `.env.local`. Lignes de log à copier dans le corps du commit.
3. Smoke prod post-merge (opérateur) : `/api/health` 200 + POST `/api/chat` streaming ; Sentry : absence de nouveau `Provider fallback used` non intenté.

## 9. Risques

| Risque | Mitigation |
|---|---|
| Le SDK OpenAI 7 introduit des exigences de `target` TS au-delà d'ES2018 | Monter progressivement ES2018 → ES2020 (Node 22 ≥ ES2022 disponible) ; jamais de `@ts-ignore` |
| Résolution de surcharge : l'index `Parameters<…>[0]['reasoning_effort']` invalide en v7 | À revérifier (§4.1a) ; si invalide, remplacer le type dérivé par l'union explicite du SDK 7 en gardant le cast documenté |
| Le défaut d'API `v1` de `@google/genai` 3.x modifie silencieusement le comportement de cache implicite ou d'usage metadata | Critère 4 (usage ligne présente) + critère 5 (re-mesure) ; rollback `apiVersion: 'v1beta'` documenté si dérive constatée. Si MODEL-006 passe avant MODEL-005 : smoke préalable de `gemini-3.5-flash` sur `v1` (§4.2) |
| Dépendances transitives du lockfile (71 bumps transitifs lors de SEC-006) | `npm audit fix` sans `--force` (in scope §5) ; tout bump majeur transitif est revu manuellement |
| Mock Vite `openai` désynchronisé du nouveau SDK | Résolution du module `openai` par Vitest après bump (le mock factory n'a pas à être adapté — `rag.test.ts:19-23` définit son propre `default`) ; critère 6 : `rag.test.ts` vert sans édition |
| Piège §9 connu : type-check faussement rouge sur `.next/` (copie iCloud `* [0-9].*`) | Purge `find .next -name '* [0-9].*' -delete` avant diagnostic |

## 10. Mesures et limites de conception

- Ce ticket n'invente **aucun** chiffre de perf/coût : les seuls chiffres vérifiés à l'écriture sont les versions (npm, 2026-11-26/2026-11-18) et les exigences Node/TS (MIGRATION.md openai, release notes genai 3.0.0).
- Aucune campagne de benchmark ni comparaison de sortie n'est requise (pas de changement de modèle : les versions SDK ne changent ni les prompts ni le routing) ; `scripts/bench-models.mjs` et `scripts/smoke-job-match.mjs` restent **exécutés une fois chacun** comme smoke d'import/signature (critère 6). La re-mesure du cache (critère 5) est constatative.

## 11. Sources

- `lib/modelProviders.ts` (`new OpenAI` :22, `chat.completions.create` :70 / :131-145 (bloc stream), `chats.create` :102/:173, `retryOptions` :42 (constante :35, commentaire :26-29), cast `reasoning_effort` :63-64 (commentaire :50-62)) — lignes re-vérifiées sur `main@097b21a` [revue cycle 1, nᵒ 1]
- Consommateurs `openai` annexes : `lib/rag.ts:2,25` (embeddings), `scripts/bench-models.mjs:40,334,380`, `scripts/smoke-job-match.mjs:37,257,276`, mock `lib/__tests__/rag.test.ts:19` [revue cycle 1, nᵒ 3]
- `package.json:22,28` ; `tsconfig.json:3` ; `.github/workflows/ci.yml:35` (Node 22)
- npm : `openai@7.65.0` (rel. 2026-11-26) — npmjs.com/package/openai ; `@google/genai@3.6.1` (2026-11-18) — npmjs.com/package/@google/genai
- openai-node `MIGRATION.md` : github.com/openai/openai-node/blob/master/MIGRATION.md ; release `v7.0.0` (2026-07-27) : github.com/openai/openai-node/releases/tag/v7.0.0
- `@google/genai` release `v3.0.0` (2026-11-06) : github.com/googleapis/js-genai/releases/tag/v3.0.0 ; `CHANGELOG.md` 3.6.1 : github.com/googleapis/js-genai/blob/main/CHANGELOG.md
- Context7 MCP `/googleapis/js-genai` : `thinkingConfig.thinkingLevel` passthrough (codegen_instructions.md + src/types.ts)
- Dist vérifié localement : `node_modules/@google/genai/dist/index.mjs` (v2.24.0 confirmée `node_modules/@google/genai/package.json:3` — `generateContentConfigToMldev` :19007, passthrough `thinkingConfig` :19154) [revue cycle 1, nᵒ 2] ; `unpkg.com/@google/genai@3.6.1/dist/index.mjs` (exemples `chats.create` :9367+ ; throw `thinkingLevel` confiné à `createTuningJobConfigTo*` :29494)
- Snyk : security.snyk.io/package/npm/@google/genai (0 vulnérabilité, consulté 2026-11-28)

## 12. Traçabilité de revue

Revue `spec-reviewer` (ollama-cloud/hy4, contexte frais, read-only) — **cycle 1**, verdict AMENDEMENTS PROPOSÉS : 0 bloquant, 4 majeurs + 7 mineurs — **tous appliqués** : nᵒ 1 (renvois de lignes §11 replacés), nᵒ 2 (chemin dist réel), nᵒ 3 (inventaire consommateurs `openai` + `lib/rag.ts` autorisé + `rag.test.ts` critère 6), nᵒ 4 (contingence `v1` × `gemini-3.5-flash` §4.2/§9/Q2), nᵒ 5–10 (décompte versions, `MODEL-003` daté 2026, entrée backlog existante, fichier partagé `modelProviders.ts`, cast/surcharge, i18n/CSP + `GEMINI_API_KEY`), nᵒ 11 (pins figés déterministes, `npm audit fix` in scope, Q1 requalifiée).

Détail cycle 1 :
- **nᵒ 1 majeur** — 5/6 renvois de lignes §11 périmés → replacés sur les vraies lignes (`:22`, `:70`, `:131-145`, `:42`, `:63-64`).
- **nᵒ 2 majeur** — chemin dist invalide (`node_modules/@google/genai@2.24.0/…` inexistant) → `node_modules/@google/genai/dist/index.mjs` (v2.24.0 confirmée par le package.json).
- **nᵒ 3 majeur** — 4 consommateurs `openai` omis → inventaire §4.1 ajouté ; `lib/rag.ts` autorisé au §3 ; `rag.test.ts` cité critère 6.
- **nᵒ 4 majeur** — interaction non prouvée entre le défaut `v1` du SDK 3.x et le modèle courant `gemini-3.5-flash` (déprécié, si MODEL-006 part en premier) → contingence smoke + rollback ajoutées (§4.2, §9, Q2).
- **nᵒ 5–10 mineurs** — « majormoitié »/décompte corrigé (§1), « 2 majors » total corrigé, MODEL-003 daté 2026, « chiffmes » → « chiffres » ; « entrée à créer » → entrée existante ; §2.3 requalifié (fichier partagé `lib/modelProviders.ts` avec MODEL-005) ; renvoi « docs §5 » ; cast `reasoning_effort` = vérification de surcharge plutôt que « s'adapte tout seul » + `'none'` absent de l'union 6.7.0 (§4.1a/b) ; Out of scope i18n/CSP + `GEMINI_API_KEY` réelle au §8.2.
- **nᵒ 11 mineur** — pins figés (décision 2 : toute version supérieure = amendement de spec) pour un critère 1 déterministe ; `npm audit fix` ajouté au §5 In scope ; Q1 requalifiée « défaut proposé, à confirmer ».


— **cycle 2**, verdict AMENDEMENTS PROPOSÉS : 0 bloquant, 1 majeur + 3 mineurs + 1 suggestion — **tous appliqués** (aucun refusé) :
- **nᵒ 1 majeur** — couverture des `.mjs` purement conditionnelle (ni type-checkés ni exercés par les smokes HTTP §8.2) → critère 6 réécrit : `bench-models.mjs` + `smoke-job-match.mjs` **exécutés chacun au moins une fois** (1 run/1 langue, sans benchmark), fallback `node -e "import('openai')…"` sans clé ; §4.1 corrigé.
- **nᵒ 2 mineur** — `scripts/smoke-job-match-route.mjs` (CSRF-aware) nommé au §8.2 pour le volet `/api/job-match` du critère 4 + séquence measure-cache (spawn propre) → serveur de dev.
- **nᵒ 3 mineur** — `project-state.md:194` « sans impact » absolue réaligné sur la contingence `v1` de la spec (corrigé dans l'entrée backlog, suivi doc-writer à la livraison).
- **nᵒ 4 mineur** — renvois internes « §2.3 » → « §2, décision 3 » ; Q3 réécrite (fenêtre tarifaire sans impact technique, ordre cadré décision 3).
- **nᵒ 5 suggestion** — faux risque mock retiré : la factory `vi.mock` (`rag.test.ts:19-23`) définit son propre `default`, indépendant du SDK réel ; seule la résolution du module est à constater (§4.1, §9).

— **cycle 3**, verdict AMENDEMENTS PROPOSÉS — **0 bloquant / 0 majeur**, 2 mineurs + 2 suggestions **appliqués verbatim** (le reviewer a explicitement indiqué qu'aucun 4ᵉ cycle n'était nécessaire après application des amendements 1 et 2 verbatim ; max 2 re-cycles consommés, points 3-4 qualifiés « précisions optionnelles, non bloquantes ») :
- **nᵒ 1 mineur** — renvoi résiduel « §2.3 » en Q2 → « §2, décision 3 ».
- **nᵒ 2 mineur** — §10 2ᵉ puce réalignée sur le critère 6 (benchmark non requis ≠ exécution smoke dispense) pour ne pas rouvrir le trou de couverture des `.mjs`.
- **nᵒ 3 suggestion** — refs `measure-cache.mjs` précisées (`spawn` :200, `env: process.env` :202, `BASE_URL` :11).
- **nᵒ 4 suggestion** — fallback sans clé du critère 6 étendu à la résolution des **deux** SDK (`openai` + `@google/genai`).
## 13. Questions ouvertes à trancher (par l'opérateur)

1. **Montée `tsconfig.target`** (défaut **proposé**, à confirmer) : strict minimum — ne toucher que si le type-check échoue, motivation tracée sinon. Alternative proactive : ES2018 aligné sur la doc du SDK.
2. **Ordre de livraison** : MODEL-005 d'abord (recommandé §2, décision 3), ou MODEL-006 d'abord ? Si MODEL-006 part en premier : smoke préalable de `gemini-3.5-flash` sur l'API `v1` du SDK 3.x (§4.2) et rollback `apiVersion: 'v1beta'` documenté, ou MODEL-005 rendu prérequis.
3. **Fenêtre** : livrer MODEL-006 avant le 1ᵉʳ janvier 2027 (bascule tarifaire du modèle traité par MODEL-005) ou est-il acceptable de séparer davantage ? (La fenêtre tarifaire est sans impact technique ; l'ordre de livraison et le fichier partagé restent cadrés en §2, décision 3 et §4.2.)

## 14. Livraison

**Statut** : **livraison partielle** — code livré, clôture conditionnée au smoke prod post-merge du §8.3 (pattern PRIV-001 / MODEL-005). Validation de la spec par l'opérateur : 2026-11-28.
*(Section numérotée 14 : le §13 du document est déjà occupé par les questions ouvertes ; placement et contenu calqués sur `MODEL-005-gemini-fallback-model-spec.md` §14.)*

**Branche et commits** : `model-006-model-sdk-upgrades`, créée depuis `main` @ `f68c2c2`.

| Commit | Message | Empreinte |
| --- | --- | --- |
| `5f28818` | `feat(MODEL-006)` — montée SDK IA `openai` 7.65.0 + `@google/genai` 3.6.1 | 2 fichiers, +412/−413 (`package.json` +2/−2, `package-lock.json` +410/−411) |

**Contenu livré** : `package.json` (pins exacts `"openai": "7.65.0"` `:28` et `"@google/genai": "3.6.1"` `:22`, convention SEC-006 — décision 2) ; `package-lock.json` régénéré (`npm install` puis `npm audit fix` **sans `--force`**, §5). **Aucune adaptation de code** : `lib/modelProviders.ts`, `lib/rag.ts` et `tsconfig.json` (target **ES2017 conservé**) sont byte-identiques à `main`, comme `README.md` et `architecture.md` (aucune version de SDK citée). Diff cumulé `main...branche` vérifié (drift nᵒ 7 de revue) : le `thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }` épinglé par MODEL-005 survit **intact** dans les 2 chemins Gemini (vérifié en runtime). §4.1a re-vérifié sur le SDK 7 : l'index `Parameters<typeof openai.chat.completions.create>[0]['reasoning_effort']` reste **valide** (surcharges non invalidantes) et l'union `ReasoningEffort` inclut désormais `'none' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max' | null` → **cast conservé tel quel** (§7 non-goal respecté). **Aucun test ajouté** (baseline inchangée, attendu).

**Résumé de revue** — glm-reviewer, contexte frais, read-only, **1 cycle** : **PROPRE** — 0 bloquant / 0 majeur / 1 mineur / 2 suggestions, **tous reportés, aucun appliqué** (règle opérateur : n'appliquer que bloquant/majeur) :

1. **nᵒ 1 mineur** — commentaires résiduels dans `lib/modelProviders.ts:25` et `:60` citant `@google/genai@2.24.0` / `openai@6.7.0`, et le commentaire sur `'none'` « absent de l'union » devenu **faux** sur le SDK 7 (§4.1b). **Non appliqué dans MODEL-006** par arbitrage : éditer ces lignes violerait le §6.3 (diff limité aux 2 fichiers) et le diff cumulé MODEL-005 → **ticket de nettoyage séparé à ouvrir**.
2. **nᵒ 2 suggestion** — downgrade intra-major transitif `@sentry/webpack-plugin` 5.4.0 → 5.3.0 non tracé dans le corps du commit (parent `@sentry/nextjs` inchangé, **0 vuln**) → reporté au ticket Sentry dédié.
3. **nᵒ 3 suggestion** — la spec porte encore « baseline actuelle : 0, SEC-006 » (§5) et « 0 vulnérabilité » (§6.2), **périmée** par le drift d'advisories (voir escalade 1) → toute édition d'une spec **VALIDÉE** = décision opérateur, **non traitée** dans ce cycle.

Réserve de périmètre déclarée par le reviewer : pas de shell chez lui, diff fourni par l'orchestrateur ; les verdicts runtime sont tracés au commit, **non re-exécutés** par le reviewer.

**Verdicts de tests mesurés** (session du 2026-11-28) :

- lint **0/0**, type-check **exit 0** (**sans toucher `tsconfig.json`** — `target` ES2017 conservé, Q1 tranchée par le strict minimum), `npm test` **108/108 (7 fichiers, 188 ms)** — baseline inchangée, **0 test ajouté**, `lib/__tests__/rag.test.ts` vert **sans édition du mock** (critère 6), build secret-free **exit 0 (16 pages)**.
- Critère 1 — `package.json` pinne exactement `openai@7.65.0` + `@google/genai@3.6.1`, `npm ls` cohérent, aucune occurrence résiduelle des anciennes versions.
- Critère 4 — smoke fallback forcé (`OPENAI_API_KEY=sk-invalide` + `GEMINI_API_KEY` réelle) : `node scripts/validate-cag.mjs --mode cag` **9/9** POST `200` NDJSON streaming via `gemini-3.8-flash`, **9 lignes `Gemini usage (stream)`** et **9 `Provider fallback used`** ; `node scripts/smoke-job-match-route.mjs` **2/2** `200` via `callGemini` **non-stream** — couverture que MODEL-005 n'avait pas (le chemin non-stream de `callGemini` est désormais exercé).
- Critère 5 — `node scripts/measure-cache.mjs` **5/5 runs `200`**, cache implicite **constaté** sur **4/5** (`cachedContentTokenCount` 780 sur 2 809 tokens de prompt) — **constat brut, jamais optimisé ni promis** (§7 / piège §9 `CONTEXT.md`).
- Critère 6 — `scripts/bench-models.mjs` **1 run fr OK** (TTFT 793 ms, coût $0,000064) et `scripts/smoke-job-match.mjs` **1 run fr OK** (96 % de match, reasoning 0) : aucun défaut d'import ni de signature sur les `.mjs`.
- Critère 3 — `tsconfig.target` **non monté** → le diff reste limité aux 2 fichiers (critère §6.3 OK par défaut).

**Escalades coder et résolutions** :

1. **Drift de baseline `npm audit`** — le « baseline actuelle : 0, SEC-006 » du §5 était **périmé** : baseline ré-auditée à froid sur `main@f68c2c2` = **19 vulnérabilités** (15 modérées / 3 hautes / 1 critique), advisories publiées depuis le snapshot du 2026-09-28. Après pins + `npm install` + `npm audit fix` sans `--force` : **6 vulnérabilités** (5 modérées / 1 critique) → net **−13**, **0 vulnérabilité introduite par le ticket**. Restent 6 hors scope §5 : `next` 16.3.6 → 16.4.6 (1 critique) et la chaîne `@sentry/nextjs` 10.75.3 (5 modérées). **Arbitrage parent (2026-11-28) : « écart tracé, pas de correctif »** — le critère §6.2 n'est pas atteint par **drift de baseline**, pas par régression ; correctif = tickets dédiés (`next` 16.4.6, `@sentry/nextjs` 10.78.0) **hors MODEL-006**.
2. **Bumps majeurs transitifs** — 4 bumps majeurs transitifs **dev-only** (`minimatch` 9 → 11, `brace-expansion` 2 → 5, `obug` 2 → 3, `why-is-node-running` 2 → 3), tous vérifiés `"dev": true` → revus manuellement (§9). **Runtime inchangé** : `next` 16.3.6, `@sentry/nextjs` 10.75.3, `react` 19.2.0.

**Risques résiduels reportés** (aucun blocage) : les findings de revue restent **ouverts** (commentaires périmés `lib/modelProviders.ts:25,60`, traçage du downgrade `@sentry/webpack-plugin`, « baseline 0 » de la spec §5/§6.2) — nettoyage documentaire et correctifs de sécurité applicative = tickets séparés, volontairement hors périmètre ; smoke **mono-turn** (conformité multi-turn non re-prouvée, héritée de MODEL-005 Q3) ; aucun test automatique ajouté pour couvrir les SDK montés (la non-régression repose sur les smokes du critère 4-6).

**État git** : à l'heure du doc-writer, branche `model-006-model-sdk-upgrades` locale @ `5f28818`, `main` local @ `f68c2c2` — **rien poussé, rien déployé**. État attendu en fin de cycle (orchestrateur) : commit docs séparé sur la branche, merge `--no-ff` sur `main`, push `origin/main`, déploiement Vercel automatique au push (hors action manuelle), branche locale conservée si non poussée / supprimée si poussée ; l'état final réellement constaté est celui du parent.

**Clôture** : le ticket **ne se coche pas** — « cycle livré sans validation d'exécution (PROC-007) » : le smoke prod post-merge du §8.3 (`/api/health` 200, POST `/api/chat` 200 streaming, absence de `Provider fallback used` non intenté dans Sentry) reste à l'opérateur.
