# ARCH-001 — `/api/job-match` suit `CV_CONTEXT_SOURCE` : suppression du trajet Supabase nominal

> **Statut : VALIDÉE — livraison partielle** (validation opérateur le 2026-11-27 ; cycle `/dev` livré le 2026-11-27 — clôture conditionnée aux vérifications manuelles 2, 3 et 5 du §6, pattern PRIV-001 : le ticket ne se coche pas)
>
> **Livraison** : branche `arch-001-job-match-cag-context` (créée depuis `main` @ `d65bac6` ; `44d6cb6` `feat(arch-001)` 8 fichiers +117/−55, `14059a6` `fix(review)` 2 fichiers +3/−3, `fc9f914` `fix(review)` 1 fichier +3/−2), **fusionnée sur `main` et poussée sur `origin/main` le 2026-11-27** (cycle `/dev` : commit docs + merge + push automatiques ; pas de `--force`, aucun déploiement manuel — Vercel déploie automatiquement au push de `main`), branche locale conservée. `app/api/job-match/route.ts` dispatche sur `CV_CONTEXT_SOURCE` : `cag` (défaut) → `buildCvContextBlock(getCVContext())`, aucun appel réseau ; `rag` → chemin historique inchangé byte-à-byte (`503 RAG_UNAVAILABLE` préservé). Revue glm-reviewer (contexte frais) **3 cycles** : cycle 1 « CORRECTIONS PROPOSÉES » 0 bloquant / 0 majeur / 3 mineurs / 1 suggestion (mineurs 1-2 appliqués, suggestion reportée car préexistante à `d65bac6` et hors diff), cycle 2 1 mineur appliqué, **cycle 3 « PROPRE » (0 finding)**. Tests mesurés : lint 0/0, type-check exit 0, `npm test` **108/108 (7 fichiers, 177 ms)** (baseline inchangée, 0 nouveau test), build secret-free **16 pages** ; smoke route **2/2 conformes** (fr 200 4 631 ms / en 200 3 434 ms, overall 97 %/97 %) avec env Supabase morte — 0 ligne `Retrieving CV from RAG` côté serveur, 0 appel réseau Supabase ; smoke provider-direct **2/2 langues conformes** (fr 3 797 ms / en 3 629 ms, overall 97 %/97 %, reasoning 0 token) ; convergence prompt route ↔ smoke **byte-identique** (10 802/10 803 octets). **Reste opérateur** : vérifications manuelles 2, 3 et 5 du §6 — cycle livré sans validation d'exécution (PROC-007).
>
> **Ticket proposé** : ARCH-001 · **Date** : 2026-11-27 · **Backlog** : Architecture / tech · **Base de code** : `main` @ `a348a53`
> Taille S · Source : vérification du 2026-11-27 (smoke route `503 RAG_UNAVAILABLE` avec env Supabase obsolète ; précédent BUG-010) · Priorité : 🟠 Haute (le job matcher est mort dès que Supabase l'est, et son env locale l'est déjà)
>
> **Cadrage opérateur (2026-11-27)** : stratégie A (honorer `CV_CONTEXT_SOURCE`, RAG conservé comme option), ID `ARCH-001`, périmètre route + scripts de fumée + docs.

---

## 1. Problème

`/api/job-match` est aujourd'hui **le seul endpoint du projet inconditionnellement dépendant de Supabase** : la route appelle `searchDocuments(trimmedJob, 10)` (`app/api/job-match/route.ts:184`) sans jamais consulter `CV_CONTEXT_SOURCE`, contrairement à `/api/chat` qui bascule CAG/RAG depuis FEAT-CAG.

Conséquences observées ou déjà survenues :

1. **2026-11-27, local** : `scripts/smoke-job-match-route.mjs` échoue `503 RAG_UNAVAILABLE` sur les deux langues — l'URL Supabase du `.env.local` (`pazvldjhxogeerobsnlz.supabase.co`) rend `NXDOMAIN` sur tous les résolveurs publics : le projet Supabase référencé n'existe plus. Le chat, lui, fonctionne (CAG).
2. **2026-09-28, production (BUG-010)** : le job matcher a été hors service en prod (`500 No CV data found`) parce que le RAG y était indisponible. La restauration de la disponibilité du job matcher a reposé sur la remise en état de Supabase, pas sur une redondance applicative.
3. **Latence/coût** : chaque job-match paie un embedding OpenAI + un RPC Supabase pour sélectionner 10 fragments d'un CV qui **tient tout entier dans le contexte** (≈ 2 400 tokens, seuil CAG 10K — `docs/cag-limits.md`).

Le chat répond à « quelles sont tes compétences ? » avec le CV complet ; le job matcher analyse une offre avec 10 extraits. La dépendance à Supabase n'apporte rien au trajet nominal tant que le corpus tient en CAG — elle ne fait qu'ajouter un point de défaillance unique.

## 2. Analyse (vérifiée dans le code)

- `app/api/job-match/route.ts:184` — `const cvSnippets = await searchDocuments(trimmedJob, 10)` ; `route.ts:185-195` : tableau vide ou erreur → `503 { errorCode: 'RAG_UNAVAILABLE' }` (dégradation BUG-010).
- `lib/rag.ts:73-83` — toute erreur (embedding, RPC, env) est dégradée en `[]` (le `catch` s'ouvre à `:73`, `return []` à `:83` ; le range « 69-73 » cité dans BUG-010 §2 a dérivé avec l'instrumentation Sentry ajoutée par BUG-010) : côté route, échec env, échec RPC et base vide sont **indiscernables**.
- `lib/modelConfig.ts:17` — `CV_CONTEXT_SOURCE: CVContextSource = 'cag'`, switch unique documenté comme **le** point de routing provider/contexte (convention `architecture.md` §5-4 : « Routing provider/contexte uniquement dans `modelConfig.ts` »).
- `/api/chat` l'honore (`app/api/chat/route.ts:56,83`) : `'rag'` → `searchDocuments`, sinon `getCVContext()` de `lib/cvContext.ts`.
- `lib/cvContext.ts:25` — `getCVContext()` retourne le contenu de `data/cv.md` (cache en mémoire) et **lève** si le fichier est manquant/vide → capté par le `catch` global de la route (`route.ts:301`) → `500 { errorCode: 'SERVER' }` (contrat générique préservé).
- `lib/systemPrompt.mjs:81` — `buildCvContextBlock(cvContent)` produit le bloc `\n\nCANDIDATE CV:\n…` : réutilisable pour le job matcher, mais **différent du format actuel** `USER CV INFORMATION:
[1] …` construit inline dans la route (`route.ts:199-205`).
- **Prompt miroir** : `scripts/smoke-job-match.mjs:117` reproduit le prompt de la route avec la mention *« garder les deux en phase »* ; `:248` **hardcode** aujourd'hui le bloc CV (`USER CV INFORMATION:\n\n[1] …`) et ferait de même pour le nouveau — à remplacer par un import `buildCvContextBlock` (décision 3), qui supprime la désynchronisation à la source.
- `scripts/smoke-job-match-route.mjs` — smoke route-level (CSRF + rate limit + RAG + provider, fr/en) : exige Supabase en état. Ne passera en CAG que si la route ne contacte plus Supabase.
- Côté client : `components/JobMatcher.tsx:112-119` mappe `errorCode` → `dictionary.apiErrors`. `RAG_UNAVAILABLE` reste un code valide tant que le chemin `rag` existe. Aucun changement client nécessaire.

## 3. Décisions (tranchées §10 le 2026-11-27 — validation opérateur)

1. **La route `/api/job-match` honore `CV_CONTEXT_SOURCE`** (stratégie A, cadrée le 2026-11-27) :
   - `'cag'` (défaut) — contexte construit avec `buildCvContextBlock(getCVContext())` ; **aucun appel** `searchDocuments`, aucun embedding, aucune dépendance Supabase au trajet nominal. Le `503 RAG_UNAVAILABLE` devient inatteignable dans ce mode.
   - `'rag'` — comportement actuel inchangé : `searchDocuments(trimmedJob, 10)` + `503 RAG_UNAVAILABLE` si indisponible (dégradation BUG-010 préservée).
2. **Format du bloc CV en mode `cag`** : réutiliser `buildCvContextBlock()` de `lib/systemPrompt.mjs` plutôt que dupliquer une variante inline — le point de composition des blocs CV reste unique (le chat l'utilise déjà). Le texte « expert career guidance » et le format de sortie JSON de `route.ts` restent intacts (seul le bloc de contexte change). Composition : le bloc est interpolé tel quel dans le template existant ; les lignes vides multiples résultantes (`buildCvContextBlock` renvoie un bloc préfixé `\n\n` — `lib/systemPrompt.mjs:82`) sont identiques route ↔ smoke par construction (import commun). Ajuster le template pour les éviter **ou** les accepter tel quel : choix tranché à l'implémentation, le critère 2 (convergence miroir ↔ route) fait foi.
3. **Prompt miroir maintenu en phase par import**, pas par duplicata : `scripts/smoke-job-match.mjs` importe `buildCvContextBlock` de `lib/systemPrompt.mjs` (même pattern que `scripts/measure-cv-tokens.mjs`) au lieu de hardcoder le format du bloc (`:248`) — supprime à la source la désynchronisation du risque 2 ; les proses d'en-tête du script sont mises à jour.
4. **Aucun changement côté client** : `RAG_UNAVAILABLE` reste dans `dictionary.apiErrors` (le chemin `rag` subsiste) ; `JobMatcher.tsx` et le dictionnaire ne bougent pas.
5. **Pas de suppression de code RAG** : `lib/rag.ts`, `lib/supabase.ts` et les 3 env vars Supabase restent (option documentée tant que `CV_CONTEXT_SOURCE = 'rag'` existe — cf. FEAT-CAG « RAG conservé, pas supprimé »).

## 4. Scope

| Fichier | Change |
|---|---|
| `app/api/job-match/route.ts` | Branche sur `CV_CONTEXT_SOURCE` : `cag` → `buildCvContextBlock(getCVContext())` (getCVContext peut lever → `catch` global → 500 `SERVER`) ; `rag` → chemin actuel `searchDocuments` + 503 inchangé ; imports `CV_CONTEXT_SOURCE`, `buildCvContextBlock`, `getCVContext` |
| `scripts/smoke-job-match.mjs` | Prompt miroir : **importe** `buildCvContextBlock` de `lib/systemPrompt.mjs` (fin du hardcode de `:248`) ; proses d'en-tête mises à jour — « garder en phase », description du bloc **et** « Déviation assumée » (`:18-19`, devenue fausse au nominal `cag`) |
| `scripts/smoke-job-match-route.mjs` | Aucun changement de **logique** (pilote la vraie route) ; sans Supabase quand `CV_CONTEXT_SOURCE = 'cag'` ; aligner les 3 proses du pipeline (« RAG » présenté comme inconditionnel) sur le dispatch — `:8`, `:65` (help), `:199` |
| `README.md` | `:16` (Features) + `:116-120` (Config) : « only affects `/api/chat` » / « `/api/job-match` continues to use RAG/Supabase retrieval » → « `CV_CONTEXT_SOURCE` pilote **les deux** endpoints (`/api/chat` et `/api/job-match`) ; `cag` (défaut) = CV complet, `rag` = top snippets Supabase » ; `:216` (arbre des scripts) : « (CSRF + RAG) » → « (CSRF + contexte + provider) » |
| `architecture.md` | Les **deux** mentions « toujours en RAG » : §1 arbre des fichiers (`:40`) et §4 flux job matcher → « suit `CV_CONTEXT_SOURCE` (`cag` par défaut, `rag` en option) » |
| `docs/features/JOB_MATCHER.md` | `:115` (flow « Retrieve CV context via RAG system ») et `:144` (bullet « Uses Existing Systems — RAG System, top 10 relevant CV sections ») → dispatch `CV_CONTEXT_SOURCE` ; perf `:197` et coût `:244` (cibles RAG top-10) → rescopées au mode `rag` ou adaptées au défaut ; dépendances `:319-329` : Supabase requis **uniquement** si source `rag`. **Hors scope explicite du doc** : erreurs préexistantes non liées à ce ticket — « Claude/Anthropic » (`:116,146`), « 200 analyses/jour » (`:69,145,157`, la route plafonne à 50/j), « max 10 000 caractères » (`:36,71,81,97,152`, la route plafonne à 5 000) — ne pas les corriger ici, pas de réécriture du doc |
| `CONTEXT.md` | §1 bullet Job Matcher (« reste sur RAG/Supabase quel que soit `CV_CONTEXT_SOURCE` ») → « suit `CV_CONTEXT_SOURCE` (`cag` par défaut, `rag` en option) » — édition soumise à validation explicite utilisateur (convention `architecture.md` §5-5), ratifiée avec le ticket |
| `docs/cag-limits.md` | Note : le seuil >10K tokens conditionne désormais aussi le job matcher, pas seulement le chat |

Hors scope : `lib/i18n/` (fr.ts, en.ts, types.ts), `components/JobMatcher.tsx`, `lib/modelConfig.ts` (aucun nouveau switch), tests unitaires existants (aucun ne couvre la route `job-match` — la suite ne teste que `lib/` : `rag.ts` BUG-010, `validation`, `rateLimit`, etc. — aucune assertion à réaligner, la preuve reste le smoke route, critère 1), env de prod Vercel.

## 5. Critères d'acceptation (numérotés, vérifiables)

1. Avec `CV_CONTEXT_SOURCE = 'cag'` (défaut du repo), `POST /api/job-match` aboutit (`200`, JSON conforme aux 6 clés attendues, bornes 0-100) **sans aucun appel réseau à Supabase** — vérifié par `node scripts/smoke-job-match-route.mjs` (fr + en conformes) sur un serveur dev démarré avec les env vars Supabase **délibérément vides/invalides**.
2. En mode `cag` (défaut du repo), le prompt de `scripts/smoke-job-match.mjs` est identique (hors variables interpolées) à celui de `app/api/job-match/route.ts` ; en mode `rag` ce critère ne s'applique pas (la route utilise alors les extraits RAG). Le smoke provider-direct `node scripts/smoke-job-match.mjs` reste conforme en fr et en.
3. Avec `CV_CONTEXT_SOURCE = 'rag'` (bascule manuelle, serveur redémarré), la route conserve le comportement actuel : RAG disponible → analyse ; RAG indisponible → `503 { errorCode: 'RAG_UNAVAILABLE' }` (vérification manuelle, cf. §6).
4. `npm run lint`, `npm run type-check`, `npm test` (108/108 baseline) et `npm run build` (secret-free) passent — le build CI sans secrets ne doit pas être cassé par le nouvel import `lib/cvContext.ts` (module `server-only` évalué seulement à l'exécution de la route, pas au chargement — piège §9 de `CONTEXT.md`).
5. Côté client, le dictionnaire et `JobMatcher.tsx` sont inchangés (`git diff` vide sur `lib/i18n/` et `components/JobMatcher.tsx`) et `RAG_UNAVAILABLE` reste mappé.
6. Les docs listés au §4 reflètent le nouveau comportement (README, architecture.md, **CONTEXT.md §1 bullet Job Matcher**, JOB_MATCHER.md, cag-limits.md).

## 6. Verification (manuelles)

1. Serveur dev avec `.env.local` sans URL Supabase valide : smoke route fr + en → 2/2 conformes, **et** sortie du serveur sans les lignes `Retrieving CV from RAG database...` (`route.ts:183`) ni `Error in searchDocuments` (`lib/rag.ts:77`) ; joindre `scripts/results/smoke-job-match-route.json`.
2. Bascule manuelle `CV_CONTEXT_SOURCE = 'rag'` + serveur dépourvu de Supabase : POST valide → `503 { errorCode: 'RAG_UNAVAILABLE' }` (dégradation BUG-010 intacte).
3. `data/cv.md` temporairement renommé (mode `cag`, serveur redémarré) : POST → `500 { errorCode: 'SERVER' }` (pas de crash ni de fuite de détail) — restaurer ensuite.
4. Contrôles négatifs inchangés : sans CSRF → `403 { errorCode: 'CSRF' }` ; description < 100 caractères → `400 { errorCode: 'VALIDATION' }`.
5. Revue manuelle d'une analyse fr : le CV complet étant injecté au lieu de top-10 extraits, vérifier que strengths/improvements restent pertinents et ancrés dans des faits réels du CV (fidélité, pas de hallucination nouvelle).

## 7. Non-goals

- **Pas de suppression de Supabase du projet** : `lib/rag.ts`, `lib/supabase.ts`, env vars et l'option `CV_CONTEXT_SOURCE = 'rag'` restent (éventuelle remise à plat future = autre ticket).
- Pas de changement de provider, de modèle, de `maxTokens` ou de `reasoning_effort` (MODEL-004 intact).
- Pas de changement du contrat API 200/400/403/429/500 ni des headers de rate limit.
- Pas de mise à jour des env Vercel de production (aucune env nouvelle requise).
- Pas de tests de nouvelle base de données ni de migration Supabase.

## 8. Risques

1. **Qualité d'analyse** : le prompt passe de top-10 extraits pertinentes au CV complet ; l'analyse change de granularité (peut citer des éléments non pertinents pour l'offre). Mitigation : critère 2 (conformité) + verification 5 (fidélité manuelle) ; rollback = repasser `CV_CONTEXT_SOURCE = 'rag'` (une ligne, convention §5-4).
2. **Prompt miroir désynchronisé** : `smoke-job-match.mjs` dupliquait le prompt ; un désalignement rendrait le smoke non représentatif. Mitigé à la source par la décision 3 (import `buildCvContextBlock`) ; critère 2 vérifie la convergence.
3. **CI sans secrets** : le nouvel import de `lib/cvContext.ts` dans la route ne doit pas lever au chargement de module (le fichier lit le disque seulement à l'appel). Le piège est connu (`CONTEXT.md` §9 — même raison d'être du fail-fast runtime SEC-005) ; criterion 4 le couvre (`npm run build` en CI sans secrets).
4. **Cache de prompt** : le bloc CV devient le même préfixe fixe pour tous les job-match (au lieu d'extraits variant par offre) — favorable au prefix caching OpenAI, mais non mesuré dans ce ticket (cf. §9).

## 9. Mesures et limites de conception

Aucune mesure coût/latence n'est prise dans ce ticket (taille S, pas de banc). Limites assumées :

- La latence du job-match en mode `cag` dépend de la longueur du prompt (CV ≈ 2 400 tokens + offre) — supérieure à top-10 extraits en tokens d'entrée, mais sans embedding ni RPC ; l'ordre de grandeur n'est pas prédit ici.
- Le gain éventuel de prefix cache (bloc CV stable) n'est **pas** promis : mesurable plus tard avec `scripts/measure-cache.mjs` si arbitrage nécessaire, sans conditionner ce ticket.
- La qualité d'analyse CAG vs RAG (verification 5) est un jugement humain manuel — les scripts du repo ne l'automatisent pas (déjà le cas pour le chat — `docs/cag-limits.md`, section « Validation workflow », étape 5).

## 10. Questions ouvertes — tranchées le 2026-11-27 (validation opérateur)

1. **Bloc CV en mode `cag`** : décision 2 propose de réutiliser `buildCvContextBlock()` (bloc « CANDIDATE CV » du chat) plutôt que le format inline actuel « USER CV INFORMATION [n] ». Confirmer — cela unifie la composition mais rend le prompt job-match différent de sa forme actuelle (le smoke miroir s'aligne, criterion 2). **→ TRANCHÉ : bloc du chat réutilisé (décision 2 confirmée).**
2. **Message d'erreur en cas d'échec de lecture du CV (`cag`)** : aujourd'hui le `catch` global répond `500 { errorCode: 'SERVER' }` générique. Faut-il un message dédié (ex. `CV_UNAVAILABLE`) ou le générique suffit ? La proposition reste le générique (pas de nouveau code côté client, taille S), mais c'est arbitrable. **→ TRANCHÉ : `500 { errorCode: 'SERVER' }` générique (catch global), aucun code client nouveau.**
3. **Env locale Supabase obsolète** : le `.env.local` pointe vers un projet supprimé (`NXDOMAIN` confirmé le 2026-11-27). Ce ticket rend la correction non bloquante pour le développement nominal (`cag`) ; faut-il aussi ouvrir un ticket séparé pour restaurer/provisionner un projet Supabase (utile seulement pour l'option `rag` et le RAG comparatif de `docs/cag-limits.md`) ? **→ TRANCHÉ : ticket séparé ouvert au backlog — `INFRA-12` (provisionner un projet Supabase neuf pour l'option `rag`), non bloquant pour ARCH-001.**

## Traçabilité de revue

**Cycle 1 — spec-reviewer (`ollama-cloud/glm-5.3`, thinking high, contexte frais), 2026-11-27, verdict « AMENDEMENTS PROPOSÉS »** — 4 findings, 4 intégrés :

1. [majeur] citations de lignes `route.ts:206-213` (bloc « USER CV INFORMATION ») et `route.ts:186-199` (bloc 503) fautives → `route.ts:199-205` et `route.ts:186-195`, en §2 et Sources. Appliqué et re-vérifié dans le code avant application.
2. [mineur] `lib/rag.ts:69-73` → `:73-83` (range hérité de BUG-010 déplacé par l'instrumentation Sentry). Appliqué + note de dérive.
3. [mineur] `docs/features/JOB_MATCHER.md` : perf `:197` et coût `:244` ajoutés au périmètre doc. Appliqué (cellule §4 réécrite).
4. [suggestion] prompt miroir par **import** de `buildCvContextBlock` plutôt que re-hardcode : appliqué (décision 3, critère 2, risque 2).

Un second reviewer (`deepseek-v4.1-flash`, cycle intermédiaire, run non retenu comme verdict) a relevé 9 constats, tous recoupés par le parent **et re-vérifiés ligne à ligne** avant application : `CONTEXT.md` §1 (bullet Job Matcher) hors périmètre docs — ajouté au tableau §4 et au critère 6 ; 2ᵉ mention « toujours en RAG » dans `architecture.md:40` ; cellule README interne contradictoire (réécrite, cibles `:16,116-120,216`) ; bordure « hors scope » explicite des erreurs préexistantes de JOB_MATCHER.md (Claude/Anthropic, 200/j, 10 000 car.) ; proses du `smoke-job-match-route.mjs` (`:8,65,199`) ; renvoi mort « voir §10 » ; référence de section `cag-limits.md` (§ « Validation workflow », étape 5) ; durcissement de la Verification 1 (absence de logs RAG dans la sortie serveur + rapport joint) ; séquence `\n\n\n\n` du prompt (décision 2 — *correction : cet amendement avait été perdu à l'édition ; réellement appliqué au re-cycle 2*) Une référence log du reviewer (`lib/rag.ts:79`) a été corrigée en `lib/rag.ts:77` après vérification. Aucun finding refusé.

**Re-cycle 1 (contexte frais), 2026-11-27 — verdict « AMENDEMENTS PROPOSÉS » (0 bloquant, 0 majeur, 2 mineurs, 1 suggestion)** — toutes les citations de code re-vérifiées ligne à ligne et déclarées exactes. 3 findings intégrés :
1. [mineur] `project-state.md:452` : ligne Périmètre du backlog complétée avec `CONTEXT.md` (synchro avec le §4 de la spec).
2. [mineur] décision 2 : phrase de composition byte-par-byte ajoutée ; la mention « appliqué » du cycle 1 corrigée (l'amendement avait été perdu à l'édition).
3. [suggestion] proses « Déviation assumée » (`scripts/smoke-job-match.mjs:18-19`) ajoutées au périmètre `smoke-job-match.mjs`.
Aucun bloquant, aucun majeur. Findings re-vérifiés par le parent avant application.

**Re-cycle 2 (contexte frais, dernier du budget), 2026-11-27 — verdict « AMENDEMENTS PROPOSÉS » (0 bloquant, 0 majeur, 2 mineurs, 1 suggestion)** — ~40 citations re-vérifiées par le reviewer (2 dérives d'une ligne/étiquette sur l'ensemble) ; amendements des cycles précédents constatés réellement appliqués. 3 findings intégrés : [mineur] bloc 503 réel `route.ts:185-195` (garde `if` à `:185`, pas `:186` — corrige aussi l'assertion « toutes les citations exactes » du re-cycle 1) ; [mineur] `JOB_MATCHER.md:144` est le bullet « Uses Existing Systems », pas un step du flow (étiquette corrigée) ; [suggestion] critère 2 borné au mode `cag`. Aucun finding refusé. **Budget des re-cycles épuisé (2/2) — reste 0 bloquant, 0 majeur, 0 mineur non appliqué : la suite (doc-writer, commit) attend l'arbitrage de l'opérateur.**

## 13. Livraison

**Statut** : **livraison partielle** — code livré et fusionné, clôture conditionnée aux vérifications manuelles 2, 3 et 5 du §6 (pattern PRIV-001). Validation de la spec par l'opérateur : 2026-11-27 (§10 tranché à cette date).

**Branche et commits** : `arch-001-job-match-cag-context`, créée depuis `main` @ `d65bac6`.

| Commit | Message | Empreinte |
| --- | --- | --- |
| `44d6cb6` | `feat(arch-001)` — dispatch `CV_CONTEXT_SOURCE` + scripts + docs | 8 fichiers, +117/−55 |
| `14059a6` | `fix(review)` — `\n` du prompt `rag` rétabli + prose du `smoke-job-match-route.mjs` | 2 fichiers, +3/−3 |
| `fc9f914` | `fix(review)` — prose liant appels provider et mode `rag` (n° 2) | 1 fichier, +3/−2 |

**Contenu livré** : `app/api/job-match/route.ts` (dispatch `cag` → `buildCvContextBlock(getCVContext())` sans appel réseau ; `rag` → chemin historique inchangé byte-à-byte, `503 RAG_UNAVAILABLE` préservé), `scripts/smoke-job-match.mjs` (prompt miroir par **import** de `buildCvContextBlock`, fin du hardcode), `scripts/smoke-job-match-route.mjs` (proses alignées, zéro logique), `README.md` (:16, :116-123, :219), `architecture.md` (:21, :40, :88-91), `docs/features/JOB_MATCHER.md` (rescopa `rag`/`cag`, erreurs préexistantes volontairement préservées), `CONTEXT.md` (§1 bullet Job Matcher), `docs/cag-limits.md` (le seuil > 10K conditionne les deux endpoints). Hors-scope inviolé : `lib/i18n/`, `components/JobMatcher.tsx`, `lib/modelConfig.ts`, `lib/rag.ts`, `lib/supabase.ts` ; aucun test unitaire touché ni créé.

**Résumé de revue** — glm-reviewer, contexte frais, 3 cycles :

1. Cycle 1, « CORRECTIONS PROPOSÉES » : 0 bloquant / 0 majeur / 3 mineurs / 1 suggestion. Mineur 1 (`route.ts:213`, `\n` du prompt `rag` rétabli pour la byte-identité, décision 1) et mineur 2 (prose inversée du `smoke-job-match-route.mjs`) **appliqués** (reco « APPLIQUER » du coder + arbitrage parent).
2. Cycle 2, « CORRECTIONS PROPOSÉES » : 1 mineur — qualificatif de la prose `smoke-route` se greffant sur le provider au lieu de Supabase — **appliqué** (arbitrage parent : patch fourni, risque nul, sujet même du ticket).
3. Cycle 3 : **« PROPRE » — 0 finding, rien à reporter**.

**Suggestion reportée** : commentaire dupliqué, **préexistant à `d65bac6`** — reportée car **caduque (hors du diff du ticket)**.

**Verdicts de tests mesurés** (session du 2026-11-27, post-corrections) :

- lint **0/0**, type-check **exit 0**, `npm test` **108/108 (7 fichiers, 177 ms)** — baseline inchangée, build secret-free **16 pages**.
- Critère 1 — `scripts/smoke-job-match-route.mjs` : **2/2 conformes** (fr `200` 4 631 ms / en `200` 3 434 ms, overall 97 %/97 %) contre un serveur dev à env Supabase morte : 0 ligne `Retrieving CV from RAG` dans les logs serveur, **0 appel réseau Supabase**.
- Critère 2 — `scripts/smoke-job-match.mjs` (provider-direct) : **2/2 langues conformes** (fr 3 797 ms / en 3 629 ms, overall 97 %/97 %, reasoning 0 token) ; convergence prompt route ↔ smoke **byte-identique** (10 802/10 803 octets).

**Escalades coder et résolutions** : les vérifications 2 (bascule `rag` → 503) et 3 (`data/cv.md` renommé → 500 `SERVER`) ne sont pas exécutables par l'agent (elles éditeraient `lib/modelConfig.ts`, hors scope, et exigent le cache mémoire + le serveur dev de l'opérateur) → **restent opérateur** ; le smoke route a été exécuté contre le serveur dev préexistant (env du repo, Supabase morte `NXDOMAIN` — la condition « sans Supabase » est satisfaite) ; la vérification 5 (fidélité de l'analyse) est un **jugement humain** → **opérateur**.

**État git** : branche de code à 3 commits, **fusionnée sur `main` et poussée sur `origin/main` le 2026-11-27** (cycle `/dev`, commit docs + merge + push automatiques ; **pas de `--force`**) ; branche locale conservée. Aucun déploiement manuel — Vercel déploie automatiquement au push de `main` (comportement du repo).

**Clôture** : le ticket **ne se coche pas** — « cycle livré sans validation d'exécution (PROC-007) » : les vérifications manuelles 2, 3 et 5 du §6 restent à faire par l'opérateur. Le provisionnement Supabase (option `rag`) est reporté à **INFRA-12**, non bloquant (trajet nominal `cag` sans Supabase).

## Sources

- `app/api/job-match/route.ts:184-199` (appel `searchDocuments` + 503 `RAG_UNAVAILABLE`, bloc s'arrêtant à `:195`), `:199-205` (bloc « USER CV INFORMATION »), `:301` (catch global → 500 SERVER) — relus le 2026-11-27.
- `app/api/chat/route.ts:56,83` (honoration de `CV_CONTEXT_SOURCE`).
- `lib/modelConfig.ts:17` (`CV_CONTEXT_SOURCE = 'cag'`), `lib/cvContext.ts:25` (`getCVContext`, levée si fichier absent), `lib/rag.ts:73-83` (catch dégradant toute erreur en `[]`).
- `lib/systemPrompt.mjs:81` (`buildCvContextBlock`).
- `components/JobMatcher.tsx:112-119` (mapping `errorCode` → dictionnaire).
- `scripts/smoke-job-match.mjs:117` (prompt miroir, « garder les deux en phase »), `scripts/smoke-job-match-route.mjs` (smoke route-level).
- `docs/backlog/FEAT-CAG-cag-chat-spec.md` §Périmètre V1 (« /api/job-match reste en RAG ») — décision à supplanter.
- `docs/backlog/BUG-010-job-match-rag-prod-spec.md` (dégradation 503, §2 masquage des causes RAG).
- `docs/cag-limits.md` (seuils CAG/RAG, décision formula).
- `architecture.md` §4 (flux job-match « toujours en RAG ») et §5-4 (convention switch unique).
- Faits réseau vérifiés le 2026-11-27 : `pazvldjhxogeerobsnlz.supabase.co` → NXDOMAIN sur 1.1.1.1, 8.8.8.8, 9.9.9.9 ; `supabase.co` et d'autres domaines du projet résolvent normalement (aucun fait externe cité — sources 100 % internes).
