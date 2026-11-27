import type { Card } from "@/types/card";

export interface SameVibeMatch {
  card: Card;
  score: number;
  reasons: string[];
}

const STOPWORDS = new Set([
  "para", "com", "sem", "uma", "uns", "das", "dos", "que", "por", "sobre",
  "como", "mais", "entre", "seus", "suas", "pelo", "pela", "este", "esta",
  "isso", "aqui", "onde", "quando", "the", "and", "for", "with", "from",
  "that", "this", "your", "into", "using", "how", "are", "you", "via",
]);

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = String(hex || "").replace(/^#/, "");
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return [r, g, b];
  }
  return null;
}

function colorPaletteSimilarity(a: Card, b: Card): number {
  const bucketsA = new Set(a.color_buckets ?? []);
  const bucketsB = new Set(b.color_buckets ?? []);
  let bucketOverlap = 0;
  if (bucketsA.size > 0 && bucketsB.size > 0) {
    let inter = 0;
    for (const k of bucketsA) {
      if (bucketsB.has(k)) inter += 1;
    }
    bucketOverlap = inter / Math.max(bucketsA.size, bucketsB.size);
  }

  const rgbA = (a.colors ?? [])
    .map(parseHexRgb)
    .filter((v): v is [number, number, number] => Boolean(v));
  const rgbB = (b.colors ?? [])
    .map(parseHexRgb)
    .filter((v): v is [number, number, number] => Boolean(v));

  let hexSim = 0;
  if (rgbA.length > 0 && rgbB.length > 0) {
    let totalBest = 0;
    for (const ca of rgbA) {
      let best = 0;
      for (const cb of rgbB) {
        const dist = Math.hypot(ca[0] - cb[0], ca[1] - cb[1], ca[2] - cb[2]);
        const sim = Math.max(0, 1 - dist / 441.67);
        if (sim > best) best = sim;
      }
      totalBest += best;
    }
    hexSim = totalBest / rgbA.length;
  }

  return Math.min(1, bucketOverlap * 0.55 + hexSim * 0.45);
}

function jaccardSimilarity(listA: string[], listB: string[]): number {
  const a = new Set(listA.map((s) => s.trim().toLowerCase()).filter(Boolean));
  const b = new Set(listB.map((s) => s.trim().toLowerCase()).filter(Boolean));
  if (a.size === 0 || b.size === 0) return 0;

  let inter = 0;
  for (const item of a) {
    if (b.has(item)) inter += 1;
  }
  const union = a.size + b.size - inter;
  return union > 0 ? inter / union : 0;
}

function tokenize(card: Card): Set<string> {
  const raw = [card.title, card.summary, card.author]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const tokens = raw.split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !STOPWORDS.has(t));
  return new Set(tokens);
}

export function findSameVibeCards(
  source: Card,
  allCards: Card[],
  limit = 24
): SameVibeMatch[] {
  const sourceTokens = tokenize(source);
  const sourceLabels = [...(source.tags ?? []), ...(source.stack ?? [])];
  const results: SameVibeMatch[] = [];

  for (const candidate of allCards) {
    if (candidate.id === source.id) continue;

    const colorScore = colorPaletteSimilarity(source, candidate);
    const candidateLabels = [
      ...(candidate.tags ?? []),
      ...(candidate.stack ?? []),
    ];
    const tagScore = jaccardSimilarity(sourceLabels, candidateLabels);

    const candTokens = tokenize(candidate);
    let tokenInter = 0;
    for (const tk of sourceTokens) {
      if (candTokens.has(tk)) tokenInter += 1;
    }
    const textScore =
      sourceTokens.size > 0 && candTokens.size > 0
        ? tokenInter / Math.min(sourceTokens.size, candTokens.size)
        : 0;

    let formatScore = candidate.block_type === source.block_type ? 0.7 : 0;
    if (
      Math.abs((candidate.aspect_ratio || 1.4) - (source.aspect_ratio || 1.4)) <
      0.22
    ) {
      formatScore += 0.3;
    }

    const total = Math.round(
      (colorScore * 0.45 +
        tagScore * 0.3 +
        textScore * 0.15 +
        formatScore * 0.1) *
        100
    );

    if (total < 14) continue;

    const reasons: string[] = [];
    if (colorScore >= 0.48) reasons.push("Paleta parecida");
    if (tagScore >= 0.2) reasons.push("Tags em comum");
    if (textScore >= 0.18) reasons.push("Tema próximo");
    if (candidate.block_type === source.block_type && reasons.length === 0) {
      reasons.push("Mesmo formato");
    }

    results.push({
      card: candidate,
      score: total,
      reasons,
    });
  }

  return results
    .sort((a, b) => b.score - a.score || b.card.created_at.localeCompare(a.card.created_at))
    .slice(0, limit);
}
