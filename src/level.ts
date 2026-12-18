// The air quality level, as the device's air quality light shows it (spec 2.2, 3.3).
//
// Four levels: 1 blue (good), 2 blue-purple (fair), 3 purple-red (poor),
// 4 red (very poor). The device's light shows the worst level among PM2.5,
// IAI and gas; the preferred index only decides which number it displays.
import type { IndexKey, Pm25Scale, RingSource } from "./types";

export type Level = 1 | 2 | 3 | 4;

/** Upper limits of levels 1, 2 and 3. Above the last: level 4. */
export type Thresholds = readonly [number, number, number];

/** PM2.5 in µg/m³, from the Philips user manuals. */
export const PM25_SCALES: Record<Exclude<Pm25Scale, "custom">, Thresholds> = {
  standard: [12, 35, 55],
  china: [35, 75, 115],
  india: [60, 120, 250],
};

/** IAI 1 to 12, the same on every model. */
const IAI: Thresholds = [3, 6, 9];
/** Gas L1 to L4, the same on every model. */
const GAS: Thresholds = [1, 2, 3];

/** The PM2.5 thresholds for a scale; custom thresholds must rise. */
export function pm25Thresholds(scale: Pm25Scale = "standard", custom?: Thresholds): Thresholds {
  if (scale === "custom") {
    if (!custom || !(custom[0] < custom[1] && custom[1] < custom[2])) {
      return PM25_SCALES.standard;
    }
    return custom;
  }
  return PM25_SCALES[scale];
}

export function levelOf(value: number, thresholds: Thresholds): Level {
  if (value <= thresholds[0]) return 1;
  if (value <= thresholds[1]) return 2;
  if (value <= thresholds[2]) return 3;
  return 4;
}

export function indexLevel(index: IndexKey, value: number, pm25: Thresholds): Level {
  if (index === "iai") return levelOf(value, IAI);
  if (index === "gas") return levelOf(value, GAS);
  return levelOf(value, pm25);
}

/** A sensor state as a number, or undefined when it is not one. */
export function numeric(state: string | undefined): number | undefined {
  if (state === undefined || state.trim() === "") return undefined;
  const value = Number(state);
  return Number.isFinite(value) ? value : undefined;
}

export interface RingLevel {
  level: Level;
  /** The index that decided the level. */
  index: IndexKey;
}

/**
 * The ring's level. "auto" is the worst level, as the device shows it. A
 * fixed index or the preferred one count alone; when that index has no value
 * the ring falls back to "auto", so a ring never goes neutral while the
 * device still measures something.
 */
export function ringLevel(
  values: Partial<Record<IndexKey, number>>,
  source: RingSource,
  preferred: IndexKey | undefined,
  pm25: Thresholds,
): RingLevel | undefined {
  const chosen = source === "auto" ? undefined : source === "preferred" ? preferred : source;
  if (chosen !== undefined) {
    const value = values[chosen];
    if (value !== undefined) return { level: indexLevel(chosen, value, pm25), index: chosen };
  }
  let worst: RingLevel | undefined;
  for (const index of ["iai", "pm25", "gas"] as const) {
    const value = values[index];
    if (value === undefined) continue;
    const level = indexLevel(index, value, pm25);
    if (!worst || level > worst.level) worst = { level, index };
  }
  return worst;
}
