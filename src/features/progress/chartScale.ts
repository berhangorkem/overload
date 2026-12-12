/** Pure scale helpers for LineChart (no React, no locale). */

export interface YDomain {
  min: number;
  max: number;
  ticks: number[];
}

/** Rounds a raw step up to 1, 2, 2.5, 5 or 10 × 10^n. */
export function niceStep(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const exp = Math.floor(Math.log10(raw));
  const base = Math.pow(10, exp);
  const f = raw / base;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * base;
}

function cleanFloat(n: number): number {
  return Math.round(n * 1e9) / 1e9;
}

/** Nice-rounded ticks covering [lo, hi], roughly `count` of them. */
export function niceTicks(lo: number, hi: number, count = 4): YDomain {
  if (!(hi > lo)) {
    const c = Number.isFinite(lo) ? lo : 0;
    lo = c - 1;
    hi = c + 1;
  }
  const step = niceStep((hi - lo) / Math.max(1, count - 1));
  const min = cleanFloat(Math.floor(lo / step) * step);
  const max = cleanFloat(Math.ceil(hi / step) * step);
  const ticks: number[] = [];
  for (let v = min, i = 0; v <= max + step / 2 && i < 100; v += step, i++) ticks.push(cleanFloat(v));
  return { min, max, ticks };
}

/** Y domain for data values: 10% pad, never below 0 unless the data is negative, nice ticks. */
export function yDomain(values: number[], tickCount = 4): YDomain {
  if (values.length === 0) return niceTicks(0, 1, tickCount);
  const dMin = Math.min(...values);
  const dMax = Math.max(...values);
  const span = dMax - dMin;
  const pad = span > 0 ? span * 0.1 : Math.abs(dMax) * 0.1 || 1;
  let lo = dMin - pad;
  const hi = dMax + pad;
  if (dMin >= 0 && lo < 0) lo = 0;
  return niceTicks(lo, hi, tickCount);
}

/** Linear map from [d0, d1] to [r0, r1]. A degenerate domain maps to the range midpoint. */
export function linearScale(d0: number, d1: number, r0: number, r1: number): (v: number) => number {
  if (d1 === d0) return () => (r0 + r1) / 2;
  const k = (r1 - r0) / (d1 - d0);
  return (v) => r0 + (v - d0) * k;
}

/** Index of the value in sorted-ascending `xs` nearest to `x`; -1 when empty. */
export function nearestIndex(xs: number[], x: number): number {
  if (xs.length === 0) return -1;
  let lo = 0;
  let hi = xs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x) lo = mid;
    else hi = mid;
  }
  return Math.abs(xs[lo] - x) <= Math.abs(xs[hi] - x) ? lo : hi;
}

/** Evenly spread at most `max` indices of 0..n-1 (always includes first and last when n>1). */
export function labelIndices(n: number, max = 4): number[] {
  if (n <= 0) return [];
  if (n === 1) return [0];
  const k = Math.min(max, n);
  const out: number[] = [];
  for (let i = 0; i < k; i++) {
    const idx = Math.round((i * (n - 1)) / (k - 1));
    if (out[out.length - 1] !== idx) out.push(idx);
  }
  return out;
}

/**
 * Filters candidate label indices so no two kept labels repeat the same text or sit closer than
 * `minGap` px. Candidates are visited in order; the first of each colliding run wins.
 */
export function dedupeLabels(indices: number[], labels: string[], px: number[], minGap: number): number[] {
  const out: number[] = [];
  for (const i of indices) {
    const prev = out[out.length - 1];
    if (prev !== undefined && (labels[i] === labels[prev] || Math.abs(px[i] - px[prev]) < minGap)) continue;
    out.push(i);
  }
  return out;
}

/** Index of the point with the smallest 2D distance to (x, y); -1 when empty. Ties pick the first. */
export function nearestPoint2D(px: number[], py: number[], x: number, y: number): number {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < px.length; i++) {
    const d = (px[i] - x) ** 2 + (py[i] - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}
