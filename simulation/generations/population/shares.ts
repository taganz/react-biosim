/**
 * How many of `total` go to each weight, in proportion to it. The rounding goes to the largest
 * remainders, ties to the lowest index. If every weight is 0, they count as equal. No random numbers are drawn.
 */
export function countsByWeight(weights: readonly number[], total: number): number[] {
  if (weights.length === 0) return [];
  let used = weights;
  let weightSum = weights.reduce((a, b) => a + b, 0);
  if (weightSum <= 0) {
    used = weights.map(() => 1);
    weightSum = weights.length;
  }
  const exact = used.map((w) => total * w / weightSum);
  const counts = exact.map(Math.floor);
  let remaining = total - counts.reduce((a, b) => a + b, 0);
  const byRemainder = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let i = 0; remaining > 0; i = (i + 1) % byRemainder.length, remaining--) {
    counts[byRemainder[i].index]++;
  }
  return counts;
}

/**
 * The index of each item in a list with counts[i] copies of item i, spread out evenly (smooth
 * weighted round robin, ties to the lowest index). With equal counts, or counts that differ by one
 * with the larger ones first, it is 0, 1, …, n-1, 0, 1, …
 */
export function interleave(counts: readonly number[]): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  const current = counts.map(() => 0);
  const order: number[] = [];
  for (let step = 0; step < total; step++) {
    let best = -1;
    for (let i = 0; i < counts.length; i++) {
      current[i] += counts[i];
      if (counts[i] > 0 && (best === -1 || current[i] > current[best])) best = i;
    }
    current[best] -= total;
    order.push(best);
  }
  return order;
}
