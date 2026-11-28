# MODEL-005 — Bascule du fallback Gemini : `gemini-3.5-flash` (déprécié) → `gemini-3.8-flash` + épinglage du niveau de thinking

> **Statut : VALIDÉE — opérateur 2026-11-28**
> Ticket : **MODEL-005** · Date : 2026-11-28 · Backlog : `project-state.md` (entrée VALIDÉE, section « Configuration modèles ») · Base de code : `cv-interactif-ia@main` (commit `097b21a`) · Revue : spec-reviewer (ollama-cloud/hy4, contexte frais) 3 cycles → **VALIDÉE**

## 1. Problème

Le modèle de fallback Gemini du projet (`lib/modelConfig.ts:48` — `gemini-3.5-flash`) est **déprécié**. Vérifié le 2026-11-28 sur la page officielle du modèle (aistudio.google.com/docs/models/gemini-3.5-flash) :

> « Deprecated: Gemini 3.5 Flash (`gemini-3.5-flash`) is deprecated and has been replaced by Gemini 3.6 Flash (`gemini-3.6-flash`). It is no longer available to select in Google AI Studio, and API requests to `gemini-3.5-flash` are automatically routed to `gemini-3.6-flash`. Update your model string to `gemini-3.6-flash` (or Gemini 3.8 Flash). »

L'auto-routage masque le problème à court terme, mais la chaîne de secours unique du site (en cas d'indisponibilité OpenAI — cf. BUG-010 : exactement le scénario qui s'est produit en prod le 2026-09-28) repose sur un **nom de modèle mort**, avec un shutdown effectif annoncé sur certaines routes vers mai 2027 (ModelClock, consulté 2026-11-28). Par ailleurs, aucune épinglage de niveau de thinking n'existe côté Gemini — contrairement à `reasoning_effort: 'none'` côté OpenAI (MODEL-004) : le comportement de raisonnement du fallback hérite silencieusement du défaut du modèle, ce qui a déjà coûté cher à MODEL-004 (piège §9 de `CONTEXT.md`).

## 2. Décisions (tranchées au cadrage, à documenter dans le corps du commit)

1. **Cible : `gemini-3.8-flash`** (arbitrage opérateur du 2026-11-28, contre `gemini-3.6-flash`, l'autre remplacement cité par Google). Facteurs vérifiés à l'écriture :
   - **Stable** (page modèle Gemini API, pas une preview) ; 1M de tokens d'entrée / 65 536 de sortie — mêmes limites que 3.5.
   - **Thinking par défaut `medium`** — « What's new in Gemini 3.8 Flash » (aistudio.google.com/docs/whats-new-gemini-3.8). Niveaux supportés : `low`, `medium`, `high` ; **`minimal` non supporté et renvoie une erreur**.
   - **Prix (Paid tier)** : input **$0.75/1M** et output (thinking inclus) **$3.75/1M** jusqu'au **31 décembre 2026** ; **$1.50 / $7.50 à partir du 1ᵉʳ janvier 2027** (même source). Le fallback étant rarement exercé (échec OpenAI uniquement), le coût reste négligeable en absolu — mais la dynamique tarifaire est documentée pour l'arbitrage (question ouverte Q2).
   - Le modèle ne consomme ni `temperature`/`top_p`/`top_k`, ni `candidate_count`, ni prefilled model turns dans ce repo (vérifié : `lib/modelProviders.ts` ne passe que `model`, `history`, `systemInstruction` — conformité immédiate avec la checklist de migration Gemini 3). Nuance : `history` **peut** se terminer par un tour `model` en multi-turn (`lib/modelProviders.ts:93-96`, `lib/validation.ts:82-98` n'impose pas de dernier message `user`) — la conformité « prefilled model turns » n'est prouvée qu'en mono-turn ; Q3 tranche l'étendue du smoke.
   - **Typage** : l'enum local `ThinkingLevel` expose `THINKING_LEVEL_UNSPECIFIED/MINIMAL/LOW/MEDIUM/HIGH` en **majuscules** (`node_modules/@google/genai/dist/genai.d.ts:15809-15830` ; `XHIGH` est absent du 2.24.0 — la mention Context7 portait sur la branche main 3.x) ; la casse `low/medium/high` de la page What's new est celle de la prose — la valeur réellement envoyée est `"LOW"`, à confirmer au smoke (critère 3).
2. **Épinglage du thinking au niveau `LOW`** via `thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }` (enum, voir §5), dans **exactement 2 occurrences** (voir §5) — symétrique de l'esprit MODEL-004 côté OpenAI : le fallback est un chemin de **latence et de dépannage** (chat temps réel + job-match), pas de raisonnement profond — et le défaut `medium` consommerait des tokens de thinking facturés au prix de sortie. Vérification locale préalable faite à l'écriture : le dist `@google/genai@2.24.0` passe `thinkingConfig` dans `generateContentConfigToMldev` (`node_modules/@google/genai/dist/index.mjs:19007`, passthrough :≈19154) ; l'enum `ThinkingLevel` expose `'LOW'` ; la seule validation bloquante de `thinkingLevel` dans le dist est le convertisseur de **tuning jobs** (`createTuningJobConfigTo*` :25284 — hors périmètre). Le paramètre ne touche pas le préfixe de cache (persona + CV inchangé).
3. **Ordre de livraison recommandé : MODEL-005 puis MODEL-006** (montée SDK). MODEL-005 est indépendant (le paramètre passe aussi sur 2.24.0) ; MODEL-006 rejouera le même smoke sur SDK 3.6.1. NB : les deux tickets touchent le fichier `lib/modelProviders.ts` — livraison séquentielle et re-vérification du diff cumulé (finding MODEL-006 nᵒ 7).

## 3. Objectif

Remplacer la chaîne de fallback Gemini par `gemini-3.8-flash` explicitement stable + épingler `thinkingLevel: 'LOW'`, sans toucher au provider actif (OpenAI GPT-6 Luna), aux prompts, aux contrats d'API (NDJSON streaming, erreurs `RAG_UNAVAILABLE`, 429) ni aux formats de logs.

## 4. Analyse

- **Chemin affecté** : `fallback` uniquement. `ACTIVE_PROVIDER` et `ACTIVE_PROVIDER_JOB_MATCH` restent `'openai'` ; `MODEL_CONFIG.gemini` est partagé par le chat et le job-match (indexé par provider — MODEL-004), donc **une seule ligne** de config couvre les deux endpoints.
- **Cohérence avec Google** : la checklist de migration officielle (« Update Model ID », « Configure thinking level : replace `thinking_budget` with the string enum `thinking_level` ») est intégralement satisfaite ; le repo ne passe aucun paramètre supprimé en Gemini 3.
- **Surfaces documentaires à synchroniser** (vérifiées par grep le 2026-11-28) : `README.md:34` (« fallback: Google Gemini 3.5 Flash »), `README.md:110` (exemple `MODEL_CONFIG`), `architecture.md:20` (« Gemini 3.5 Flash »), `docs/cag-limits.md:35` (tableau des fenêtres de contexte — convention du repo mise à jour à MODEL-004), `project-state.md:44` et `CONTEXT.md:16` (doc-writer à la livraison, pas pendant l'implémentation). **Hors périmètre volontaire** : `docs/backlog/*-spec.md` (specs historiques **suivies au git**, non gitignorées — `MODEL-003` :58, `FEAT-CAG` :22, traces historiques à ne pas éditer), `scripts/results/` (gitignoré, `.gitignore:15`) et `project-state.md:194` (trace d'audit MODEL-006, possédée par MODEL-006, à ne pas éditer depuis MODEL-005) [revue cycle 3, nᵒ 2].
- **Surfaces vérifiées sans impact** (revue cycle 1, F11) : `lib/i18n/fr.ts`/`en.ts`, `content/cv-fr.tsx`/`cv-en.tsx`, `public/llms*.txt` ne portent **aucune occurrence du nom de modèle concerné** (0 occurrence de `gemini-3.5` ; la mention « Gemini 2.5 Flash-Lite Vision » de `content/cv-fr.tsx:255`/`cv-en.tsx:253` et `public/llms-full.txt:101` concerne un autre projet — et `llms-full.txt` est **généré au prebuild, à ne jamais éditer à la main**, `CONTEXT.md` §9) ; CSP `connect-src` et secrets inchangés — même endpoint Gemini (`lib/modelProviders.ts:40-43`), aucune clé ajoutée.
- **Cache implicite Gemini** : toujours non confirmé historiquement (piège §9 `CONTEXT.md`) — ce ticket ne promet rien ; la ligne de log `usageMetadata` reste le seul verdict (gemini-3.8-flash listé « Context caching : Supported » sur la page modèle). `cachedContentTokenCount` est relevé **si présent**, sans conditionner la réussite (`scripts/measure-cache.mjs` le traite en `?? null`).

## 5. Scope

**In scope :**
- `lib/modelConfig.ts` : `model: 'gemini-3.5-flash'` → `'gemini-3.8-flash'` (une ligne) + commentaire de traçage MODEL-005 (cf. gabarit MODEL-004 : date, source, rollback)
- `lib/modelProviders.ts` :
  - `:9` — étendre l'import de valeurs : `import { GoogleGenAI, ThinkingLevel, type GenerateContentResponse } from '@google/genai'`
  - **Exactement 2 occurrences** de `thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }` : (1) config chat-level de `chats.create` dans `callGemini` (`:102-106` — seul config effectif, `sendMessage` :107 n'en a pas) ; (2) config **per-request** de `sendMessageStream` dans `callGeminiStream` (`:184-187` — seul config effectif car il écrase le chat-level `:173-177`, piège MODEL-003 de la non-fusion). Le `chats.create` de `callGeminiStream` reste **inchangé** (y ajouter `thinkingConfig` serait du code mort).
- Docs : `README.md` :34 et :110, `architecture.md` :20, `docs/cag-limits.md` :35 (mention « Gemini 3.5 Flash » → « 3.8 Flash »)

**Out of scope :**
- Tout changement côté OpenAI (`gpt-6-luna`, `reasoning_effort: 'none'`, rollbacks MODEL-004 intacts)
- Le SDK `@google/genai` (c'est MODEL-006)
- Embeddings, RAG, Supabase
- `lib/i18n/`, CSP, contrats d'erreur, tout message utilisateur (vérifiés sans impact — §4)
- Un banc A/B : le fallback n'est pas le chemin nominal ; le seul critère de mesure est la conformité du smoke (§8.2), pas un classement de modèles. Aucun chiffre de perf n'est inventé dans cette spec.

## 6. Critères d'acceptation (numérotés, vérifiables)

1. Grep : `gemini-3.5-flash` et `Gemini 3.5 Flash` → **0 occurrence** dans `lib/`, `README.md`, `architecture.md`, `docs/cag-limits.md` (hors *backlog* de `project-state.md` (`:188-192`, `:194`) et `scripts/results/` — traces historiques volontairement préservées) ; `gemini-3.8-flash` / « Gemini 3.8 Flash » présent aux mêmes endroits. **1bis (livraison, doc-writer — hors périmètre coder)** : `project-state.md:44`, `CONTEXT.md:16` et le libellé `project-state.md:188` (`épinglage `thinkingLevel: 'LOW'`` → `épinglage `thinkingLevel: ThinkingLevel.LOW``) mis à jour à la livraison ; seules les lignes `project-state.md:189-192` (motif, tarifs, lien spec) restent traces historiques préservées [revue cycle 3, nᵒ 1].
2. `lib/modelProviders.ts` : `grep -c 'thinkingLevel'` = **2** (une occurrence par fonction — config chat-level `callGemini`, config per-request `callGeminiStream`), écrites `thinkingLevel: ThinkingLevel.LOW` avec l'enum importé côté valeurs ; `npm run type-check` vert (l'enum de chaîne TS refuse le littéral `'LOW'` nu — TS2322).
3. Smoke fallback forcé (pattern MODEL-003) : runtime local avec `OPENAI_API_KEY=sk-invalide` et `GEMINI_API_KEY` **réelle** — POST `/api/chat` 200 en streaming NDJSON **répondu par Gemini**, logs attendus `[modelProviders] Streaming with provider: gemini (model: gemini-3.8-flash)` puis `[modelProviders] Gemini usage (stream): {…}` avec `promptTokenCount`/`totalTokenCount` présents (`cachedContentTokenCount` relevé **si présent**, sans conditionner la réussite — cache Gemini non confirmé, piège §9). Réponse ancrée dans le CV ; **1 prompt hors-sujet → refus à observer** (porté par le persona durci MODEL-004, `lib/systemPrompt.mjs:19-46` : comportement **modèle**, non garanti par le code — `lib/guardrail.mjs` est un analyseur post-réponse du banc, jamais appelé par la route ; inchangé par ce ticket).
4. POST `/api/job-match` en fallback : 200 avec `overallMatch` conforme + log `[modelProviders:jobMatch] Trying provider: gemini (model: gemini-3.8-flash)` — le chemin job-match partage `MODEL_CONFIG.gemini`.
5. `node scripts/measure-cache.mjs` rejoué : `GEMINI_USAGE_RE` (:37) et `PROVIDER_RE` (:38) consomment toujours les logs (incluant la forme `Streaming with provider:`) ; rapport conservé dans `scripts/results/` (gitignoré) et verdict copié dans le corps du commit. **Le verdict s'appuie sur `rawGeminiUsage`/`GEMINI_USAGE_RE`, pas sur le champ `provider` du rapport** (en fallback, `parseMetrics` retient la **première** occurrence `PROVIDER_RE` = `openai`, `:222`) ; recopier la dernière ligne `Streaming with provider:` des logs. « Cache confirmé/non confirmé » constaté, jamais optimisé ni promis.
6. `npm run lint`, `npm run type-check`, `npm test` (baseline **108/108** inchangée), `npm run build` secret-free (16 pages) verts.

## 7. Non-goals

- Changer le provider actif, le modèle OpenAI ou `reasoning_effort`
- Garantir des économies de cache Gemini (toujours non confirmé — piège §9)
- Migrer vers l'API `interactions` de Gemini ou changer de seam (`chats`/`sendMessageStream` conservés)
- Bench A/B `scripts/bench-models.mjs` (ne couvre que les modèles OpenAI)

## 8. Validation

1. Critères 1–2 et 6 : exécutables par l'agent (grep, diff, commandes).
2. Critères 3–5 : exécutables par l'agent en local — smoke à passer **via les scripts existants qui gèrent la session CSRF** (`app/api/chat/route.ts:34,118-136` pour le CSRF ; validation `:150`) : `node scripts/validate-cag.mjs --mode cag` (POST chat — critère 3) et `node scripts/smoke-job-match-route.mjs` (POST `/api/job-match` en fallback — critère 4), serveur de dev préalablement démarré. **Pour le critère 5 uniquement** : `node scripts/measure-cache.mjs` en **mode par défaut, sans `--use-existing-server`** (son mode pre-existant pose `logs: []` — `scripts/measure-cache.mjs:309` — et les regex `:37-38` n'auraient rien à consommer ; séquence recommandée : (a) aucun serveur sur :3000 → `measure-cache.mjs` (le spawn hérite `OPENAI_API_KEY=sk-invalide`), (b) démarrer `npm run dev`, puis `validate-cag.mjs` + `smoke-job-match-route.mjs`). Env : `OPENAI_API_KEY=sk-invalide` + `GEMINI_API_KEY` réelle depuis `.env.local` (`README.md:58-59`). Lignes de log à copier dans le corps du commit.
3. Post-merge (opérateur) : smoke prod standard — `/api/health` 200, POST `/api/chat` 200 streaming nominal (Luna) ; Sentry : **absence** de nouveau `Provider fallback used` (le fallback ne doit pas s'exercer en nominal).

## 9. Risques

| Risque | Mitigation |
|---|---|
| `ThinkingLevel.LOW` rejeté par l'API au runtime (valeur `"LOW"` vs prose `low`, version d'API, modèle) | Typage et passthrough vérifiés en dist (§2 et §11) ; le smoke critère 3 l'exerce réellement avant merge — **contingence si rejet** : retirer l'épinglage (défaut `medium`) ou trancher la Q1 a contrario ; en aucun cas substituer `minimal` (erreur garantie sur 3.8) |
| `gemini-3.8-flash` refuse l'historique multi-tour (règle « prefilled model turns » interdites en Gemini 3) | `history` peut se terminer par un tour `model` (`lib/modelProviders.ts:93-96`) ; `lib/validation.ts:82-98` n'impose pas de dernier message `user` — le smoke critère 3 est mono-turn et le critique Q3 tranche l'ajout d'une preuve multi-turn ; la conformité n'est **pas** établie a priori |
| Comportement hors-sujet dégradé sur 3.8 (refus = prompt, pas code) | Refus porté par le system prompt MODEL-004 (`lib/systemPrompt.mjs:19-46`), donc dépendant du modèle ; `lib/guardrail.mjs` est un analyseur post-réponse du banc, jamais appelé par la route. Le smoke critère 3 relève le refus **sans le garantir** ; en cas de régression, arbitrer un durcissement de prompt dans un ticket dédié |
| Coût 3.8 : tarifs doublés au 1ᵉʳ janvier 2027 | Impact absolument négligeable sur un fallback rarement exercé ; documenté (Q2) pour re-décision éventuelle |
| Piège §9 connu : type-check faussement rouge sur `.next/` (copie iCloud) | Purge `find .next -name '* [0-9].*' -delete` avant diagnostic |

## 10. Mesures et limites de conception

- Aucun chiffre de latence ou de coût **mesuré** dans cette spec : les seuls chiffres sont les **tarifs publics** ci-dessus (page What's new Gemini 3.8 Flash, consultée le 2026-11-28 — jamais mesurés sur nos appels). Le banc n'est pas requis (§5 Out of scope) : le fallback n'est pas un chemin de performance nominale.
- Limite : le smoke du critère 3 est mono-turn ; le comportement multi-turn sur 3.8 (règles de tour) n'est pas prouvé par les critères, seulement argumenté (§9). Si l'opérateur veut une preuve : ajouter 1 POST `/api/chat` en 2 turns au smoke avant merge (Q3).

## 11. Sources

- `lib/modelConfig.ts:28-51` (commentaire MODEL-004 + `MODEL_CONFIG`), `lib/modelProviders.ts` (`callGemini :86-118`, `callGeminiStream :159-203`, cast `reasoning_effort :58-64`) — lignes re-vérifiées sur `main@097b21a` (revue cycle 1, F8)
- Page modèle `gemini-3.5-flash` (dépréciation + auto-routage 3.6, 2026-11-28) : https://aistudio.google.com/docs/models/gemini-3.5-flash
- Page modèle `gemini-3.8-flash` (token limits, caps, pricing) : https://aistudio.google.com/docs/models/gemini-3.8-flash
- « What's new in Gemini 3.8 Flash » (thinking par défaut `medium`, niveaux `low`/`medium`/`high`, `minimal` = erreur, checklist de migration, tarifs introductifs) : https://aistudio.google.com/docs/whats-new-gemini-3.8
- ModelClock (shutdown gemini-3.5-flash sur certaines routes) : https://model-clock.com/m/gemini-3.5-flash
- Context7 MCP `/googleapis/js-genai` : `ThinkingConfig.thinkingLevel` (src/types.ts ; enum `LOW/MEDIUM/HIGH`)
- Dist vérifiés localement (2026-11-28) : `node_modules/@google/genai/dist/index.mjs` (v2.24.0 — `generateContentConfigToMldev` :19007, passthrough `thinkingConfig` :≈19154, enum `ThinkingLevel` :855+, throw `thinkingLevel` confiné à `createTuningJobConfigTo*` :25284) ; `unpkg.com/@google/genai@3.6.1/dist/index.mjs` — `chats.create` documenté (:9367+) ; déclarations de types `node_modules/@google/genai/dist/genai.d.ts:15803-15830` (`thinkingLevel?: ThinkingLevel`, enum majuscules, sans `XHIGH`) [revue cycle 1 F1, cycle 2 nᵒ 1]
- Contexte projet : `CONTEXT.md` §9 (`:215` — pièges : cache Gemini non confirmé `:219`, reasoning_effort hérité du défaut), spec MODEL-004 (précédent d'épinglage), BUG-010 (précédent de fallback en prod), `scripts/measure-cache.mjs:37-38` (contrat de parsing des logs)

## 12. Traçabilité de revue

Revue `spec-reviewer` (ollama-cloud/hy4, contexte frais, read-only) — **cycle 1**, verdict AMENDEMENTS PROPOSÉS : 1 bloquant + 7 majeurs + 3 mineurs/suggestion — **tous appliqués** : F1 (enum `ThinkingLevel`, pas de littéral `'LOW'`), F2 (exactement 2 occurrences aux seuls configs effectifs), F3 (surfaces `docs/cag-limits.md:35`/`project-state.md:44`, `docs/backlog/` non gitignoré), F4 (logs streaming réels `:290`), F5 (`cachedContentTokenCount` relevé si présent + `measure-cache.mjs` en critère), F6 (garde-fou = analyseur post-réponse du banc), F7 (Q1 requalifiée contingence, Q2 « décision 1 »), F8/F9/F10 (plages de lignes, entrée backlog existante, « testé par mocks » faux retiré), F11 (surfaces sans impact écrites + nuance multi-turn) :
- **F1 bloquant** — littéral `'LOW'` non assignable à l'enum (TS2322) → §2/§5/§6 amendés (`ThinkingLevel.LOW`, import étendu, grep = 2) ; note de casse ajoutée au §2.1.
- **F2 majeur** — 3 objets `config` Gemini (pas 2) ; `sendMessage` sans config ; config per-request écrase le chat-level → « exactement 2 occurrences » précisées au §5 (occurrence par fonction, `chats.create` streaming inchangé).
- **F3 majeur** — surfaces omises (`docs/cag-limits.md:35`, `project-state.md:44`) + `docs/backlog/` non gitignoré → §4/§5/§6 amendés, exception « specs historiques suivies » explicite.
- **F4 majeur** — la ligne `Trying provider:` n'existe pas sur le chemin streaming `/api/chat` (c'est `Streaming with provider:`, `:290`) → critères 3–4 reécrits sur les logs réels.
- **F5 majeur** — `cachedContentTokenCount` exigé contredit « cache non confirmé » ; CSRF des POST à la main ; `measure-cache.mjs` omis → critère 3 reécrit (« relevé si présent »), mesure ajoutée en critère 5, validation §8.2 branchée sur `validate-cag.mjs`.
- **F6 majeur** — le garde-fou n'est pas un pré-filtre runtime (analyseur post-réponse du banc) → §6/§9 reécrits (refus = prompt, observé sans garantie).
- **F7 majeur** — Q1 rouvrait une décision « tranchée » et Q2 référençait la mauvaise décision → Q1 requalifiée en **contingence** (décision 2 = épinglage LOW conservée), Q2 corrigée (« décision 1 »).
- **F8/F9/F10 mineurs** — plages de lignes corrigées (§11) ; en-tête « entrée existante » ; « déjà testé par mocks » **faux retiré** (aucun test ne couvre `modelProviders`/`MODEL_CONFIG` — la non-régression repose sur le smoke).
- **F11 suggestion** — surfaces sans impact écrites (§4) ; nuance multi-turn `history`/`validation` ajoutée (§2.1, §9, Q3).

— **cycle 2**, verdict AMENDEMENTS PROPOSÉS : 0 bloquant, 3 majeurs + 4 mineurs + 1 suggestion — **tous appliqués** (aucun refusé) :
- **nᵒ 1 majeur** — `XHIGH` absent de l'enum 2.24.0 (mention Context7 = branche main 3.x) → §2.1 et §11 corrigés (`THINKING_LEVEL_UNSPECIFIED/MINIMAL/LOW/MEDIUM/HIGH`, `:15809-15830`).
- **nᵒ 2 majeur** — aucun chemin d'exécution pour le critère 4 (`/api/job-match`) : `scripts/smoke-job-match-route.mjs` (CSRF-aware, `overallMatch` via `EXPECTED_KEYS`) ajouté au §8.2.
- **nᵒ 3 majeur** — conflit de mode serveur : `--use-existing-server` pose `devServer.logs = []` (`measure-cache.mjs:309`) → séquence explicite au §8.2 (mode par défaut sans pre-existing server pour le critère 5, puis serveur de dev pour les 2 smokes HTTP).
- **nᵒ 4–7 mineurs** — critère 1bis doc-writer ajouté (`project-state.md:44`, `CONTEXT.md:16`, libellé `:188`) ; CSRF `app/api/chat/route.ts:34,118-136` (validation `:150`) ; `llms-full.txt:101` (autre projet, généré au prebuild) ; `CONTEXT.md` `:215`/`:219` corrigés.
- **nᵒ 8 suggestion** — en fallback, le champ `provider` du rapport capture la première occurrence `PROVIDER_RE` = `openai` → critère 5 reécrit sur `rawGeminiUsage`/`GEMINI_USAGE_RE`.

— **cycle 3**, verdict **VALIDÉE** (0 bloquant / 0 majeur ; 1 mineur + 1 suggestion — tous appliqués, aucun refusé) :
- **nᵒ 1 mineur** — critère 1bis ambigu sur le libellé réel de `project-state.md:188` (« épinglage `thinkingLevel: 'LOW'` », forme rejetée au cycle 1) et tension avec les « traces historiques » → reformulation : valeur actuelle (`'LOW'`) → cible (`ThinkingLevel.LOW`) ; seules `:189-192` restent traces préservées.
- **nᵒ 2 suggestion** — périmètre doc-writer complété : `project-state.md:194` (trace d'audit MODEL-006) explicitement hors périmètre depuis MODEL-005 ; critère 1 élargi à `:188-192` + `:194`.

## 13. Questions ouvertes à trancher (par l'opérateur)

1. **Contingence épinglage — au cas où le smoke rejette `ThinkingLevel.LOW`** (la décision 2 = épingler `LOW` reste fermée) : faut-il retirer l'épinglage (fallback sur défaut `medium`) ou tenter une autre valeur ? Le `medium` (défaut 3.8) est la seule chute en douceur documentée.
2. **Confirmation de la cible 3.8 avec les tarifs** : l'arbitrage initial (2026-11-28) a précédé la vérification des tarifs. Confirmer `gemini-3.8-flash` sachant que son prix double au 1ᵉʳ janvier 2027 ($1.50/$7.50 au lieu de $0.75/$3.75) — alternative `gemini-3.6-flash` (remplacement direct cité par Google) dont les tarifs n'ont pas été relevés dans cette passe. Sans arbitrage contraire, la **décision 1** (3.8) tient.
3. **Étendue du smoke** : mono-turn suffisant (critères 3-4) ou ajouter la preuve multi-turn (§10) ?

## 14. Livraison

**Statut** : **livraison partielle** — code livré, clôture conditionnée au smoke prod post-merge du §8.3 (pattern PRIV-001). Validation de la spec par l'opérateur : 2026-11-28.
*(Section numérotée 14 : le §13 du document est déjà occupé par les questions ouvertes ; placement et contenu calqués sur `ARCH-001-…-spec.md` §13.)*

**Branche et commits** : `model-005-gemini-fallback-38`, créée depuis `main` @ `f0fda51`.

| Commit | Message | Empreinte |
| --- | --- | --- |
| `b5a3fff` | `feat(MODEL-005)` — fallback Gemini 3.8 Flash + thinking épinglé LOW | 5 fichiers, +38/−8 |

**Contenu livré** : `lib/modelConfig.ts` (+17/−1 — `MODEL_CONFIG.gemini.model` → `'gemini-3.8-flash'` + commentaire de traçage date/source/rollback au gabarit MODEL-004) ; `lib/modelProviders.ts` (+21/−3 — import de valeurs `ThinkingLevel` (`:9`) et **exactement 2** `thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }` : config chat-level `callGemini` (`:111`) et config per-request `callGeminiStream` (`:200`) ; `chats.create` du streaming (`:180-183`) inchangé) ; `README.md` (`:34`, `:110`) ; `architecture.md` (`:20`) ; `docs/cag-limits.md` (`:35`). Aucun test ajouté : aucun test ne couvre `modelProviders`/`MODEL_CONFIG` (assumé, §12/F10) — la non-régression repose sur le smoke.

**Résumé de revue** — glm-reviewer, contexte frais, read-only, **1 cycle** : **PROPRE** — 0 bloquant / 0 majeur / 0 mineur / 0 suggestion, **aucun finding reporté** (rien à reporter). Réserve de périmètre déclarée par le reviewer : il a travaillé sur le diff littéral `main...branche` fourni par l'orchestrateur (pas de shell git chez lui), donc revue partielle sur l'« avant ». Risques résiduels **mentionnés, non findings** : (a) smoke mono-turn — conformité multi-turn de `history` sur 3.8 non prouvée (Q3, §10) ; (b) absence de tests automatisés couvrant le code modifié (assumée par la spec).

**Verdicts de tests mesurés** (session du 2026-11-28) :

- lint **0/0**, type-check **exit 0**, `npm test` **108/108 (7 fichiers, 193 ms)** — baseline inchangée, **0 test ajouté**, build secret-free **exit 0 (16 pages)**.
- Critère 3 — smoke fallback forcé (`OPENAI_API_KEY=sk-invalide` + `GEMINI_API_KEY` réelle), `node scripts/validate-cag.mjs --mode cag` : **9/9** POST `200` NDJSON (fidélité 4/4, **2/2 hors-sujet refusés**), logs `Streaming with provider: gemini (model: gemini-3.8-flash)` ×9 et `Gemini usage (stream)` ×9 (`promptTokenCount: 2809`).
- Critère 4 — `node scripts/smoke-job-match-route.mjs` : **2/2** (`200`, `overallMatch` 96 %/96 %), log `Trying provider: gemini (model: gemini-3.8-flash)` ×2.
- Critère 5 — `node scripts/measure-cache.mjs` (mode par défaut, sans `--use-existing-server`) : **5/5 runs `200`** en fallback 3.8, **`cachedContentTokenCount: 780` sur 4/5 runs** (prompt 2 809 tokens), latence 3 305 → 2 271 ms (**−31 %**). Rapports dans `scripts/results/` (gitignoré). **Constat brut, jamais optimisé ni promis** (§4/§6.5).
- **Contingence §9/Q1 non déclenchée** : `ThinkingLevel.LOW` **accepté par l'API** au runtime — aucun retrait d'épinglage, `medium` non utilisé.

**Escalades coder et résolutions** :

1. **Contradiction interne de la spec** — critère 1 (`grep = 0`) vs §5 exigeant un commentaire de traçage/rollback au gabarit MODEL-004, qui nomme forcément l'ancien modèle. Arbitrage parent **option A** : les 3 occurrences restent dans les commentaires `lib/modelConfig.ts:43/:44/:54`, exception documentée dans le corps du commit (« 0 occurrence hors commentaires de traçage/rollback ») ; reversion des lignes doc « History » non demandées.
2. **Conflit de port dev** — smoke exécuté en **worktree jetable** `/tmp/m005-smoke` sur le port **:3100** (`:3000` tenu par un `next dev` préexistant et Next 16 refusant un 2ᵉ serveur de dev) ; les 5 fichiers du worktree sont `cmp` byte-identiques à la branche ; port libéré et worktree supprimé. Un premier lancer de `smoke-job-match-route.mjs` sans `--base` a touché le serveur :3000 (2 requêtes du pool rate-limit, aucun effet sur le code).
3. **Constat cache Gemini** — `cachedContentTokenCount` renseigné sur `gemini-3.8-flash` : le cache implicite **s'exerce** sur ce modèle, ce qui **infirme** la trace « cache Gemini toujours non confirmé » (MODEL-003). Constat documenté, jamais transformé en promesse d'optimisation (§4/§6.5) ; reformulé dans `CONTEXT.md` §9 et `docs/cag-limits.md` à la livraison.

**Risques résiduels reportés** (aucun blocage) : preuve multi-turn absente (Q3 ouverte) ; aucun test automatisé sur le code modifié (§12/F10) ; tarifs 3.8 doublés au 1ᵉʳ janvier 2027 (Q2, sans impact technique).

**État git** : à l'heure du doc-writer, branche `model-005-gemini-fallback-38` locale @ `b5a3fff`, `main` local @ `f0fda51` — **rien poussé, rien déployé**. État attendu en fin de cycle (orchestrateur) : commit docs séparé sur la branche, merge `--no-ff` sur `main`, push `origin/main`, déploiement Vercel automatique au push (hors action manuelle), branche locale conservée si non poussée / supprimée si poussée ; l'état final réellement constaté est celui du parent.

**Clôture** : le ticket **ne se coche pas** — « cycle livré sans validation d'exécution (PROC-007) » : le smoke prod post-merge du §8.3 (`/api/health` 200, POST `/api/chat` 200 streaming nominal, **absence** de `Provider fallback used` dans Sentry) reste à l'opérateur.
