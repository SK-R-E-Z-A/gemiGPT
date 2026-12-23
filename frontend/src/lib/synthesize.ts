// Deterministic client-side fusion of provider answers (port of the old backend
// synthesizer). No extra model call — cheap and offline-safe.
import type { ProviderResult } from './providers'

export interface Synthesis {
  unified: string
  degraded: boolean
  degraded_reason: string | null
  per_provider: Array<ProviderResult>
  failed_providers: Array<{ provider: string; error: string }>
  confidence_score: number
}

const STOP = new Set(['the', 'a', 'an', 'is', 'are', 'was', 'were', 'and', 'or', 'of', 'in', 'to'])

function tokenize(text: string): Set<string> {
  const words = text.toLowerCase().match(/[a-z0-9']+/g) ?? []
  return new Set(words.filter((w) => w.length > 2 && !STOP.has(w)))
}

function jaccard(a: Set<string>, b: Set<string>): number {
  const union = new Set([...a, ...b])
  if (union.size === 0) return 0
  let inter = 0
  for (const w of a) if (b.has(w)) inter++
  return inter / union.size
}

function confidence(succeeded: ProviderResult[], avgSimilarity: number, sharedCount: number): number {
  if (succeeded.length === 0) return 0
  let score = 50
  if (succeeded.length >= 2) {
    score += 25
    if (avgSimilarity >= 0.5) score += 15
    else if (avgSimilarity >= 0.3) score += 8
    if (sharedCount > 0) score += Math.min(10, sharedCount)
  } else {
    score -= 10
  }
  return Math.max(0, Math.min(100, score))
}

export function synthesize(results: ProviderResult[]): Synthesis {
  const succeeded = results.filter((r) => r.success)
  const failed = results.filter((r) => !r.success)
  const failed_providers = failed.map((r) => ({ provider: r.provider, error: r.error ?? 'failed' }))

  if (succeeded.length === 0) {
    return {
      unified: '', degraded: true,
      degraded_reason: 'All providers failed. Check your API keys in Settings.',
      per_provider: results, failed_providers, confidence_score: 0,
    }
  }

  if (succeeded.length === 1) {
    const only = succeeded[0]
    return {
      unified: only.content, degraded: true,
      degraded_reason: `Only ${only.provider} responded; showing single-source answer.`,
      per_provider: results,
      failed_providers,
      confidence_score: confidence(succeeded, 0, 0),
    }
  }

  const tokenSets = succeeded.map((r) => tokenize(r.content))
  const sims: number[] = []
  for (let i = 0; i < tokenSets.length; i++)
    for (let j = i + 1; j < tokenSets.length; j++) sims.push(jaccard(tokenSets[i], tokenSets[j]))
  const avgSimilarity = sims.length ? sims.reduce((a, b) => a + b, 0) / sims.length : 0

  let shared = new Set(tokenSets[0])
  for (const s of tokenSets.slice(1)) shared = new Set([...shared].filter((w) => s.has(w)))

  const score = confidence(succeeded, avgSimilarity, shared.size)
  const unified =
    '## Fused Answer\n\n' +
    succeeded.map((r) => `**Perspective from ${r.provider} (${r.model})**\n${r.content}`).join('\n\n') +
    `\n\n---\n_Synthesized by GeminiGPT. Confidence: ${score}/100. Where the models diverge, both views are preserved so you can weigh them._`

  return {
    unified, degraded: false, degraded_reason: null,
    per_provider: results, failed_providers, confidence_score: score,
  }
}
