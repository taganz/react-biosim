import { random } from "../helpers/random";

/** BIRTH_VARIATION of files saved without it */
export const BIRTH_VARIATION_MISSING = 0.2;
/** the largest BIRTH_VARIATION used, so that no creature is born with no mass or no life */
export const BIRTH_VARIATION_MAX = 0.9;

/**
 * Share by which each creature's own maximum age and birth mass can differ from the settings:
 * BIRTH_VARIATION, from 0 to BIRTH_VARIATION_MAX. Missing or not a number: BIRTH_VARIATION_MISSING
 */
export function birthVariation(data: { BIRTH_VARIATION?: number }): number {
  const value = data.BIRTH_VARIATION;
  if (typeof value !== "number" || !Number.isFinite(value)) return BIRTH_VARIATION_MISSING;
  return Math.min(BIRTH_VARIATION_MAX, Math.max(0, value));
}

/** a factor drawn between 1 - variation and 1 + variation, all equally likely */
export function birthVariationFactor(variation: number): number {
  return 1 + (random() * 2 - 1) * variation;
}
