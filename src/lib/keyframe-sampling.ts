/**
 * Keyframe sampling for watermark format v3 ongoing verification (shared TODO, open question 11).
 *
 * With every-frame watermarking (WATERMARK_EVERY_N_FRAMES=1) every frame is a keyframe, so checking every
 * keyframe means ~30 checks/s and the queue cannot keep up. Instead, v3 checks ONE keyframe per time window
 * (~0.5 s), picked at random inside the window so which frames get checked is unpredictable. Default-N videos
 * already have one keyframe per ~0.5 s, so they keep (almost) the same checks.
 *
 * This file is identical in saivd-viewer and saivd (creator); keep them in sync.
 */

export const KEYFRAME_SAMPLE_WINDOW_S = 0.5;

export type TimedKeyframe = {index: number; time: number};

/** Uniform random number in [0, 1), from the browser's CSPRNG when available. */
export function secureRandom(): number {
  const c = globalThis.crypto;
  if (c && typeof c.getRandomValues === "function") {
    return c.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  }
  return Math.random();
}

/**
 * Pick one keyframe per window of `windowS` seconds (window w = [w*windowS, (w+1)*windowS)), at random within
 * the window. Windows without keyframes are skipped. Returns the picks in time order.
 */
export function sampleKeyframesPerWindow<T extends TimedKeyframe>(
  keyframes: readonly T[],
  windowS: number = KEYFRAME_SAMPLE_WINDOW_S,
  random: () => number = secureRandom
): T[] {
  if (!(windowS > 0)) return [...keyframes].sort((a, b) => a.time - b.time);
  const byWindow = new Map<number, T[]>();
  for (const kf of keyframes) {
    // The small epsilon keeps a keyframe at exactly k*windowS (e.g. 15/30 s) in window k despite float error.
    const w = Math.floor(kf.time / windowS + 1e-9);
    const group = byWindow.get(w);
    if (group) group.push(kf);
    else byWindow.set(w, [kf]);
  }
  const picks: T[] = [];
  for (const group of byWindow.values()) {
    const i = Math.min(group.length - 1, Math.floor(random() * group.length));
    picks.push(group[i]);
  }
  return picks.sort((a, b) => a.time - b.time);
}
