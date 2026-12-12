"""Answer synthesis engine — fuses multiple provider responses into one answer."""

from dataclasses import dataclass
from typing import List, Dict, Any, Optional


@dataclass
class ProviderResponse:
    provider: str
    model: str
    content: str
    prompt_tokens: int = 0
    completion_tokens: int = 0
    success: bool = True
    error: Optional[str] = None


def _split_sentences(text: str) -> List[str]:
    """Crude sentence splitter for overlap heuristics."""
    import re
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return [p for p in parts if p]


def _tokenize(text: str) -> set:
    import re
    stop = {"the", "a", "an", "is", "are", "was", "were", "and", "or", "of", "in", "to"}
    words = re.findall(r"[a-z0-9']+", text.lower())
    return {w for w in words if w not in stop and len(w) > 2}


def _jaccard(a: set, b: set) -> float:
    if not a and not b:
        return 0.0
    union = a | b
    return len(a & b) / len(union) if union else 0.0


def _confidence_score(
    succeeded: List[ProviderResponse],
    avg_similarity: float,
    shared_terms: set,
) -> int:
    """Compute a 0-100 confidence score for the fused answer.

    Factors:
      - Base score for having at least one successful provider.
      - Bonus for two providers agreeing (high similarity).
      - Bonus for shared terminology.
      - Penalty for degraded (single-provider) mode.
    """
    if not succeeded:
        return 0

    score = 50  # base for a successful response

    if len(succeeded) >= 2:
        score += 25  # multi-provider consensus boost
        if avg_similarity >= 0.5:
            score += 15  # strong agreement
        elif avg_similarity >= 0.3:
            score += 8  # moderate agreement
        if shared_terms:
            score += min(10, len(shared_terms))  # shared vocabulary bonus
    else:
        score -= 10  # single-provider = lower confidence

    # Clamp to 0-100
    return max(0, min(100, score))


def synthesize(responses: List[ProviderResponse]) -> Dict[str, Any]:
    """Fuses provider responses into a single unified, structured answer.

    Pure/deterministic (no extra LLM call) — cheap and fast. Produces:
      - `consensus`: points where providers largely agree
      - `differences`: where they diverge
      - `per_provider`: the normalized individual answers
      - `summary`: a short unified read
      - `confidence_score`: 0-100 confidence estimate

    Degraded mode: if only one provider succeeded, it passes through cleanly
    with a single-source notice rather than fabricating consensus.
    """
    succeeded = [r for r in responses if r.success]
    failed = [r for r in responses if not r.success]

    per_provider = [
        {
            "provider": r.provider,
            "model": r.model,
            "content": r.content,
            "prompt_tokens": r.prompt_tokens,
            "completion_tokens": r.completion_tokens,
        }
        for r in succeeded
    ]

    if not succeeded:
        return {
            "unified": "",
            "consensus": [],
            "differences": [],
            "per_provider": [],
            "degraded": True,
            "degraded_reason": "All providers failed.",
            "failed_providers": [
                {"provider": r.provider, "error": r.error} for r in failed
            ],
            "confidence_score": 0,
        }

    if len(succeeded) == 1:
        only = succeeded[0]
        return {
            "unified": only.content,
            "consensus": [only.content],
            "differences": [],
            "per_provider": per_provider,
            "degraded": True,
            "degraded_reason": f"Only {only.provider} responded; showing single-source answer.",
            "failed_providers": [
                {"provider": r.provider, "error": r.error} for r in failed
            ],
            "confidence_score": _confidence_score(succeeded, 0.0, set()),
        }

    # Multi-provider path: measure pairwise overlap.
    token_sets = [_tokenize(r.content) for r in succeeded]
    similarities = [
        _jaccard(token_sets[i], token_sets[j])
        for i in range(len(succeeded))
        for j in range(i + 1, len(succeeded))
    ]
    avg_similarity = sum(similarities) / len(similarities) if similarities else 0.0

    # Shared concept extraction: terms present in every provider's token set.
    shared = set.intersection(*token_sets) if token_sets else set()
    shared_terms = sorted(shared, key=len, reverse=True)[:15]

    confidence_score = _confidence_score(succeeded, avg_similarity, shared)

    consensus_notes = []
    if shared_terms:
        consensus_notes.append(
            f"Both providers reference the same core concepts: {', '.join(shared_terms[:8])}."
        )
    if avg_similarity >= 0.35:
        consensus_notes.append("The two answers are substantively aligned.")
    else:
        consensus_notes.append("The two answers cover overlapping ground but differ in emphasis.")

    difference_notes = []
    if avg_similarity < 0.6:
        difference_notes.append(
            "Where the providers diverge, both perspectives are retained below under each label."
        )

    labels = [f"{r.provider} ({r.model})" for r in succeeded]
    unified = (
        "## Fused Answer\n\n"
        + "\n\n".join(
            f"**Perspective from {lbl}**\n{text}"
            for lbl, r in zip(labels, succeeded)
            for text in [r.content]
        )
        + f"\n\n---\n_Synthesized by GeminiGPT's dual-model fusion engine. Confidence: {confidence_score}/100. Where the models diverge, both views are preserved so you can weigh them._"
    )

    return {
        "unified": unified,
        "consensus": consensus_notes,
        "differences": difference_notes,
        "per_provider": per_provider,
        "degraded": False,
        "degraded_reason": None,
        "failed_providers": [
            {"provider": r.provider, "error": r.error} for r in failed
        ],
        "avg_pairwise_similarity": round(avg_similarity, 3),
        "confidence_score": confidence_score,
    }