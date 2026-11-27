/*
  API route: POST /api/job-match

  Purpose:
  - Analyzes how well a user's CV matches a job description
  - Builds the CV context according to `CV_CONTEXT_SOURCE` (ARCH-001) : CAG
    (full CV from `data/cv.md`) by default, RAG snippets from Supabase when
    the switch is set to `'rag'`
  - Uses the configured AI provider to perform semantic matching and analysis

  High-level flow:
  1. Validate input (job description length, format, `language` — GEO-08g)
  2. Check rate limit (50 requests per day per IP — pool partagé chat + job-match)
  3. Build the CV context per `CV_CONTEXT_SOURCE` : CAG (no network) or RAG
     (Supabase pgvector search, 503 `RAG_UNAVAILABLE` when unavailable)
  4. Call AI provider API to analyze match between CV and job
  5. Parse response and return structured results

  ARCH-001 : le trajet nominal (`cag`, défaut du repo) n'appelle plus Supabase
  ni le moindre embedding — le job matcher cesse d'être le seul endpoint
  inconditionnellement dépendant de Supabase (BUG-010, env locale NXDOMAIN).

  GEO-08g (F9) : le client (JobMatcher.tsx) envoie déjà `language` depuis
  GEO-08b, mais la route l'ignorait — `/fr` affichait donc une UI FR avec une
  analyse IA EN. La valeur est résolue par resolveResponseLanguage() (whitelist
  fr|en, fallback fr, pas de 400) et ne pilote que les **valeurs** lisibles du
  JSON : les clés restent en anglais (contrat de type MatchAnalysis).
*/

import { NextResponse } from 'next/server'
import { searchDocuments } from '@/lib/rag'
import {
  getClientIP,
  checkRateLimit,
  getRateLimitHeaders,
  getRetryAfterSeconds,
  RATE_LIMIT_MESSAGE,
} from '@/lib/rateLimit'
import { verifyCSRFToken, getCSRFTokenFromRequest, CSRF_COOKIE_CONFIG } from '@/lib/csrf'
import { cookies } from 'next/headers'
import { generateJobMatchResponse } from '@/lib/modelProviders'
import { resolveResponseLanguage } from '@/lib/validation'
import { CV_CONTEXT_SOURCE } from '@/lib/modelConfig'
import { getCVContext } from '@/lib/cvContext'
import { buildCvContextBlock } from '@/lib/systemPrompt.mjs'
import { captureException } from '@sentry/nextjs'

// Input validation constraints
const VALIDATION = {
  MIN_LENGTH: 100,
  MAX_LENGTH: 5000,
} as const

interface MatchAnalysis {
  overallMatch: number
  skillsMatch: number
  experienceMatch: number
  analysis: string
  strengths: string[]
  improvements: string[]
}

/**
 * Validate job description content for common injection patterns
 * Returns true if content is valid, false if potentially malicious
 */
function validateJobDescriptionContent(text: string): boolean {
  // Check for HTML/XML tags
  if (/<[^>]+>/g.test(text)) {
    console.warn('Job description contains HTML/XML tags')
    return false
  }

  // Check for SQL injection patterns
  const sqlPatterns =
    /(\bunion\b|\bselect\b|\binsert\b|\bupdate\b|\bdelete\b|\bdrop\b|\bexec\b|\bscript\b)/gi
  if (sqlPatterns.test(text)) {
    console.warn('Job description contains potential SQL injection patterns')
    return false
  }

  // Check for command injection patterns
  if (/[;&|`$(){}[\]<>]/g.test(text)) {
    // These characters are common in job descriptions, so we only warn if there's a pattern
    // This is a simple heuristic - in production, use a proper parser
    const suspiciousPattern = /([;&|`$].*?){3,}/g
    if (suspiciousPattern.test(text)) {
      console.warn('Job description contains suspicious command patterns')
      return false
    }
  }

  return true
}

export async function POST(req: Request) {
  console.log('POST /api/job-match - handler start')
  try {
    // SECURITY: Check rate limit to prevent API abuse
    // Limits: 50 requests per day per IP address (pool partagé avec /api/chat)
    console.log('Checking rate limit...')
    const clientIP = getClientIP(req)
    const rateLimit = checkRateLimit(clientIP)

    if (!rateLimit.allowed) {
      console.warn('Rate limit exceeded:', { clientIP, resetTime: rateLimit.resetTime })
      const retryAfterSeconds = getRetryAfterSeconds()
      return NextResponse.json(
        {
          error: RATE_LIMIT_MESSAGE,
          // GEO-08b (review M4) : code agnostique de la langue, mappé côté client.
          errorCode: 'RATE_LIMIT',
          retryAfter: retryAfterSeconds,
          resetTime: rateLimit.resetTime,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(retryAfterSeconds),
            ...getRateLimitHeaders(rateLimit),
          },
        },
      )
    }
    console.log(`Rate limit OK: ${rateLimit.remaining} requests remaining today`)

    // SECURITY: Verify CSRF token
    console.log('Verifying CSRF token...')
    const csrfTokenFromHeader = getCSRFTokenFromRequest(req)
    const cookieStore = await cookies()
    const csrfTokenFromCookie = cookieStore.get(CSRF_COOKIE_CONFIG.name)?.value

    if (!verifyCSRFToken(csrfTokenFromHeader, csrfTokenFromCookie)) {
      console.warn('CSRF token verification failed')
      return NextResponse.json(
        { error: 'CSRF token validation failed', errorCode: 'CSRF' },
        { status: 403 },
      )
    }
    console.log('CSRF token verified successfully')

    // Parse request body
    console.log('Reading request body...')
    const { jobDescription, language } = await req.json()
    // GEO-08g : `language` est déjà envoyé par JobMatcher.tsx depuis GEO-08b.
    // Valeur absente/invalide → fr (même contrat que /api/chat), jamais un 400.
    // Résolu tôt pour que la langue effective soit traçable même si la
    // recherche RAG échoue ensuite (dégradation gracieuse de lib/rag.ts).
    const analysisLanguage = resolveResponseLanguage(language)
    const analysisLanguageName = analysisLanguage === 'en' ? 'English' : 'French'
    console.log(`Analysis language: ${analysisLanguage} (requested: ${JSON.stringify(language)})`)

    // Validate input
    if (!jobDescription || typeof jobDescription !== 'string') {
      console.warn('Invalid input: jobDescription is missing or not a string')
      return NextResponse.json(
        { error: 'Job description is required', errorCode: 'VALIDATION' },
        { status: 400 },
      )
    }

    const trimmedJob = jobDescription.trim()
    if (trimmedJob.length < VALIDATION.MIN_LENGTH) {
      console.warn(`Job description too short: ${trimmedJob.length}/${VALIDATION.MIN_LENGTH}`)
      return NextResponse.json(
        {
          error: `Job description must be at least ${VALIDATION.MIN_LENGTH} characters`,
          errorCode: 'VALIDATION',
        },
        { status: 400 },
      )
    }

    if (trimmedJob.length > VALIDATION.MAX_LENGTH) {
      console.warn(`Job description too long: ${trimmedJob.length}/${VALIDATION.MAX_LENGTH}`)
      return NextResponse.json(
        {
          error: `Job description must be less than ${VALIDATION.MAX_LENGTH} characters`,
          errorCode: 'VALIDATION',
        },
        { status: 400 },
      )
    }

    // SECURITY: Validate content for injection patterns
    console.log('Validating job description content...')
    if (!validateJobDescriptionContent(trimmedJob)) {
      console.warn('Job description failed content validation')
      return NextResponse.json({ error: 'Invalid input', errorCode: 'VALIDATION' }, { status: 400 })
    }

    // Build the CV context per `CV_CONTEXT_SOURCE` (ARCH-001).
    // Same switch as /api/chat (app/api/chat/route.ts:55-84) — routing lives
    // only in lib/modelConfig.ts (architecture.md §5-4).
    let cvContext: string
    if (CV_CONTEXT_SOURCE === 'rag') {
      // Option RAG : comportement historique inchangé (BUG-010 préservé).
      console.log('Retrieving CV from RAG database...')
      const cvSnippets = await searchDocuments(trimmedJob, 10) // top relevant snippets

      if (!cvSnippets || cvSnippets.length === 0) {
        // BUG-010 — un RAG vide/indisponible n'est pas un « bug serveur » (500) :
        // c'est un état dégradé récupérable. 503 + errorCode dédié, mappé côté
        // client par `dictionary.apiErrors` (contrat §6.5 : même forme {error, errorCode}).
        console.warn('No CV data found in database — RAG unavailable')
        return NextResponse.json(
          { error: 'RAG temporarily unavailable', errorCode: 'RAG_UNAVAILABLE' },
          { status: 503 },
        )
      }

      console.log(`Retrieved ${cvSnippets.length} CV snippets`)
      cvContext = 'USER CV INFORMATION:\n'
      interface CVDocument {
        content?: string
      }
      cvSnippets.forEach((doc: CVDocument, index: number) => {
        cvContext += `\n[${index + 1}] ${doc.content || ''}`
      })
    } else {
      // CAG (défaut) : CV complet, aucun appel réseau (ARCH-001).
      // `getCVContext()` lève si `data/cv.md` est absent/vide → catch global
      // plus bas → 500 `{ errorCode: 'SERVER' }` (question §10-2 tranchée).
      // `buildCvContextBlock()` est le point de composition unique partagé avec
      // /api/chat et scripts/smoke-job-match.mjs (décisions 2 et 3).
      console.log('Loading full CV context from data/cv.md (CAG mode).')
      cvContext = buildCvContextBlock(getCVContext())
    }

    // Call the configured AI provider (with automatic fallback).
    // To change provider or model: edit lib/modelConfig.ts → ACTIVE_PROVIDER_JOB_MATCH
    console.log('Calling AI provider to analyze job match...')

    const analysisPrompt = `You are a professional career guidance expert. Analyze the match between the candidate's CV and the job description.

${cvContext}

---

JOB DESCRIPTION TO ANALYZE:
${trimmedJob}

---

Provide a detailed analysis in the following JSON format (respond ONLY with valid JSON, no markdown):
{
  "overallMatch": <number 0-100>,
  "skillsMatch": <number 0-100>,
  "experienceMatch": <number 0-100>,
  "analysis": "<summary of 2-3 sentences about the match>",
  "strengths": [
    "<strength: what the candidate does well for this role>",
    "<another strength>"
  ],
  "improvements": [
    "<area for development>",
    "<another area>"
  ]
}

Be honest and specific. Consider:
- Alignment of technical skills
- Match of experience level
- Industry experience
- Required certifications or tools
- Soft skills adequacy

RESPONSE LANGUAGE:
- Write every human-readable string value ("analysis", "strengths", "improvements") in ${analysisLanguageName}
- Keep the JSON keys exactly as specified above, in English
- Never translate, round or invent the candidate's figures, company names, tool names or job titles`

    // Call the configured AI provider (with automatic fallback).
    // To change provider or model: edit lib/modelConfig.ts → ACTIVE_PROVIDER_JOB_MATCH
    console.log('Calling generateJobMatchResponse...')
    const textContent = await generateJobMatchResponse(analysisPrompt)
    if (!textContent) {
      throw new Error('Empty response from AI provider')
    }

    console.log('Parsing AI provider response...')
    // Extract JSON from response (handle potential markdown code blocks)
    const jsonMatch = textContent.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error('Could not parse JSON from AI provider response')
    }

    const analysisData = JSON.parse(jsonMatch[0]) as MatchAnalysis

    // Validate response structure
    if (
      typeof analysisData.overallMatch !== 'number' ||
      typeof analysisData.skillsMatch !== 'number' ||
      typeof analysisData.experienceMatch !== 'number' ||
      typeof analysisData.analysis !== 'string' ||
      !Array.isArray(analysisData.strengths) ||
      !Array.isArray(analysisData.improvements)
    ) {
      throw new Error('Invalid response structure from AI provider')
    }

    // Clamp percentages to 0-100
    const result: MatchAnalysis = {
      overallMatch: Math.max(0, Math.min(100, analysisData.overallMatch)),
      skillsMatch: Math.max(0, Math.min(100, analysisData.skillsMatch)),
      experienceMatch: Math.max(0, Math.min(100, analysisData.experienceMatch)),
      analysis: analysisData.analysis,
      strengths: Array.isArray(analysisData.strengths) ? analysisData.strengths.slice(0, 5) : [],
      improvements: Array.isArray(analysisData.improvements)
        ? analysisData.improvements.slice(0, 5)
        : [],
    }

    console.log('Match analysis completed:', {
      overallMatch: result.overallMatch,
      skillsMatch: result.skillsMatch,
      experienceMatch: result.experienceMatch,
    })

    return NextResponse.json(result, {
      status: 200,
      headers: getRateLimitHeaders(rateLimit),
    })
  } catch (error) {
    console.error('API error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'

    // SECURITY: Return generic error messages to prevent information leakage
    // Log full error server-side for debugging
    console.error('Full error details:', {
      message: errorMessage,
      stack: error instanceof Error ? error.stack : undefined,
    })

    // OBS-001 §3 — report real 500s (rate limit / CSRF / validation paths
    // return early above and are deliberately not instrumented, §4).
    captureException(error, {
      tags: { errorCode: 'SERVER', phase: 'request', endpoint: 'job-match' },
    })

    // Return generic error message to client
    return NextResponse.json(
      {
        error: 'Failed to analyze job match. Please try again.',
        errorCode: 'SERVER',
      },
      { status: 500 },
    )
  }
}
