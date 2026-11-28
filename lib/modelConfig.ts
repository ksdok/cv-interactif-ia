/**
 * MODEL CONFIGURATION
 *
 * This is the only file you need to edit to switch AI providers.
 *
 * 1. Change ACTIVE_PROVIDER to switch the primary model.
 * 2. FALLBACK_ORDER defines which providers to try if the active one fails.
 * 3. Adjust model names or maxTokens per provider below.
 *
 * Available providers: 'openai' | 'gemini'
 */

export type Provider = 'openai' | 'gemini'
export type CVContextSource = 'rag' | 'cag'

// ─── Chat context source (interactive CV assistant) ────────────────────────
export const CV_CONTEXT_SOURCE: CVContextSource = 'cag'

// ─── Chat provider (interactive CV assistant) ──────────────────────────────
export const ACTIVE_PROVIDER: Provider = 'openai'
export const FALLBACK_ORDER: Provider[] = ['gemini']

// ─── Job match provider (CV analysis) ─────────────────────────────────────
export const ACTIVE_PROVIDER_JOB_MATCH: Provider = 'openai'
export const FALLBACK_ORDER_JOB_MATCH: Provider[] = ['gemini']

// ─── Per-provider model settings ───────────────────────────────────────────
// MODEL-004 : `gpt-6-luna` remplace `gpt-5.4-mini` (tarifs officiels ≈ ×11,6
// moins cher par appel ; banc du 2026-09-25 mesuré : $0,0000593 contre $0,000852,
// soit ×14,4 — 36 questions, fr + en, cache chaud). La bascule est **conditionnée**
// au garde-fou hors-sujet : 17/17 au gate 3 bras + sonde fr dédiée : 18/18 refus
// (verdicts humains), 4/4 quasi-manques répondus, 0 token de fidélité manquant — cf.
// `docs/backlog/MODEL-004-chat-guardrail-hardening-spec.md`.
//
// ROLLBACK (une ligne, décision 5) : repasser `model` à `'gpt-5.4-mini'` ci-dessous,
// redéployer. Référence de comparaison au banc du 2026-09-25 : TTFT moy 641 ms /
// latence totale 1216 ms / $0,000871 par appel, 36/36 hits de cache.
//
// `maxTokens` reste à 1024 : avec `reasoning_effort: 'none'` épinglé (décision 2,
// `lib/modelProviders.ts`), aucun token de raisonnement ne consomme le budget —
// vérifié au banc (0 réponse vide sur 36 questions, `reasoning_tokens` à 0).
//
// MODEL-005 (2026-11-28) — `gemini-3.8-flash` remplace `gemini-3.5-flash`, déprécié :
// la page modèle officielle (aistudio.google.com/docs/models/gemini-3.5-flash, consultée
// le 2026-11-28) documente l'auto-routage de 3.5 vers 3.6 et un shutdown annoncé sur
// certaines routes vers mai 2027. Le fallback est la SEULE voie de secours du site
// (`FALLBACK_ORDER = ['gemini']`, précédent BUG-010 : exercé réellement en prod le
// 2026-09-28) — il ne doit pas reposer sur un nom de modèle mort. Cible 3.8 = stable,
// 1M tokens d'entrée / 65 536 de sortie (mêmes limites que 3.5) ; tarifs introductifs
// $0,75/$3,75 par 1M jusqu'au 2026-12-31, puis $1,50/$7,50 (négligeable en absolu, le
// fallback n'est exercé qu'en échec OpenAI). Le niveau de thinking est épinglé à `LOW`
// côté Gemini dans `lib/modelProviders.ts` (symétrique de MODEL-004).
//
// ROLLBACK (une ligne) : repasser `model` à `'gemini-3.5-flash'` ci-dessous. La valeur
// n'est plus sélectionnable dans AI Studio et est auto-routée vers `gemini-3.6-flash` ;
// ce rollback ne sert qu'à revenir à l'état antérieur exact si 3.8 se révélait inutilisable.
export const MODEL_CONFIG: Record<Provider, { model: string; maxTokens: number }> = {
  openai: {
    model: 'gpt-6-luna',
    maxTokens: 1024,
  },
  gemini: {
    model: 'gemini-3.8-flash',
    maxTokens: 1024,
  },
}
