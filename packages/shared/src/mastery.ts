/**
 * Knowledge DNA — transparent, evidence-based topic mastery.
 *
 * Formula (documented in docs/DECISIONS.md):
 *   weight_i = sourceWeight * difficultyFactor * hintFactor * 0.5^(ageDays / HALF_LIFE_DAYS)
 *   credit_i = 1 if correct (0.5 if a hint was used), else 0
 *   mastery  = (Σ weight_i * credit_i + PRIOR_WEIGHT * PRIOR) / (Σ weight_i + PRIOR_WEIGHT)
 *
 * Mastery is only reported when there are >= MIN_ATTEMPTS events and the decayed
 * effective weight is >= MIN_EFFECTIVE_WEIGHT; otherwise the status is
 * "insufficient" (which is NOT the same as low mastery). Chats never count.
 */

export type EvidenceSource = 'quiz' | 'flashcard' | 'practice' | 'self';

export interface EvidenceEvent {
  id: string;
  topicKey: string;
  correct: boolean;
  source: EvidenceSource;
  /** 1 = easy, 2 = medium, 3 = hard */
  difficulty?: 1 | 2 | 3;
  hinted?: boolean;
  /** UTC ISO timestamp */
  at: string;
}

export type MasteryLevel = 'insufficient' | 'learning' | 'developing' | 'proficient' | 'mastered';

export interface MasteryResult {
  topicKey: string;
  status: 'insufficient' | 'measured';
  /** 0..1, null when insufficient */
  mastery: number | null;
  level: MasteryLevel;
  attempts: number;
  effectiveWeight: number;
  lastAt: string | null;
}

export const HALF_LIFE_DAYS = 21;
export const MIN_ATTEMPTS = 3;
export const MIN_EFFECTIVE_WEIGHT = 1.5;
const PRIOR = 0.5;
const PRIOR_WEIGHT = 1;

const SOURCE_WEIGHT: Record<EvidenceSource, number> = {
  quiz: 1,
  practice: 1,
  flashcard: 0.6,
  self: 0.3,
};

const DIFFICULTY_FACTOR = { 1: 0.8, 2: 1, 3: 1.2 } as const;

export function topicKeyOf(subject: string, topic?: string): string {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  return topic ? `${norm(subject)}/${norm(topic)}` : norm(subject);
}

export function eventWeight(e: EvidenceEvent, now: Date): number {
  const ageDays = Math.max(0, (now.getTime() - new Date(e.at).getTime()) / 86_400_000);
  const decay = Math.pow(0.5, ageDays / HALF_LIFE_DAYS);
  const diff = DIFFICULTY_FACTOR[e.difficulty ?? 2];
  const hint = e.hinted ? 0.7 : 1;
  return SOURCE_WEIGHT[e.source] * diff * hint * decay;
}

export function computeMastery(topicKey: string, events: EvidenceEvent[], now: Date): MasteryResult {
  const relevant = events.filter((e) => e.topicKey === topicKey);
  let wSum = 0;
  let cSum = 0;
  let lastAt: string | null = null;
  for (const e of relevant) {
    const w = eventWeight(e, now);
    wSum += w;
    cSum += w * (e.correct ? (e.hinted ? 0.5 : 1) : 0);
    if (!lastAt || e.at > lastAt) lastAt = e.at;
  }
  const attempts = relevant.length;
  if (attempts < MIN_ATTEMPTS || wSum < MIN_EFFECTIVE_WEIGHT) {
    return { topicKey, status: 'insufficient', mastery: null, level: 'insufficient', attempts, effectiveWeight: round3(wSum), lastAt };
  }
  const mastery = clamp01((cSum + PRIOR_WEIGHT * PRIOR) / (wSum + PRIOR_WEIGHT));
  return { topicKey, status: 'measured', mastery: round3(mastery), level: levelFor(mastery), attempts, effectiveWeight: round3(wSum), lastAt };
}

export function levelFor(m: number): MasteryLevel {
  if (m >= 0.85) return 'mastered';
  if (m >= 0.7) return 'proficient';
  if (m >= 0.5) return 'developing';
  return 'learning';
}

export function computeAllMastery(events: EvidenceEvent[], now: Date): MasteryResult[] {
  const keys = [...new Set(events.map((e) => e.topicKey))];
  return keys.map((k) => computeMastery(k, events, now));
}

export interface PrereqEdge {
  topicKey: string;
  requires: string;
}

/**
 * Recommend what to study next: weakest measured topics first, but if a weak
 * topic has a prerequisite that is also weak or unmeasured, recommend the
 * prerequisite instead (fix foundations first).
 */
export function recommendNext(results: MasteryResult[], prereqs: PrereqEdge[] = [], limit = 3): { topicKey: string; reason: string }[] {
  const byKey = new Map(results.map((r) => [r.topicKey, r]));
  const weak = results
    .filter((r) => r.status === 'measured' && (r.mastery ?? 1) < 0.7)
    .sort((a, b) => (a.mastery ?? 0) - (b.mastery ?? 0));
  const out: { topicKey: string; reason: string }[] = [];
  const seen = new Set<string>();
  for (const r of weak) {
    const pre = prereqs.find((p) => p.topicKey === r.topicKey && isWeakOrUnknown(byKey.get(p.requires)));
    const pick = pre ? { topicKey: pre.requires, reason: `Foundation for ${r.topicKey}` } : { topicKey: r.topicKey, reason: `Mastery ${Math.round((r.mastery ?? 0) * 100)}% — practise to strengthen` };
    if (!seen.has(pick.topicKey)) {
      seen.add(pick.topicKey);
      out.push(pick);
    }
    if (out.length >= limit) break;
  }
  if (out.length < limit) {
    for (const r of results.filter((x) => x.status === 'insufficient')) {
      if (seen.has(r.topicKey)) continue;
      out.push({ topicKey: r.topicKey, reason: 'Not enough evidence yet — take a short quiz' });
      seen.add(r.topicKey);
      if (out.length >= limit) break;
    }
  }
  return out;
}

function isWeakOrUnknown(r: MasteryResult | undefined): boolean {
  return !r || r.status === 'insufficient' || (r.mastery ?? 0) < 0.6;
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}
function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
