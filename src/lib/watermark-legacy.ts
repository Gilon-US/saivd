/**
 * Legacy Y-plane user-id decode for videos watermarked before the V2 cut-over
 * (saivd-backend dbbe718, 2026-03-20): no calibration marker; 9-digit zero-padded
 * id with digit repetition (and older unpadded + rstrip zeros before 2026-03-03).
 *
 * Byte-identical copy required in creator and viewer (parity.json).
 */

import {
  REPS,
  USER_ID_DIGITS,
  buildPatchMatrix,
  cropLumaToMultipleOf16,
  getRightEndIndex,
  getRightSideRowSums,
} from "@/lib/watermark-verification";

const PATCH_SIZE = 16;

function modeOf(arr: number[]): number | null {
  if (arr.length === 0) return null;
  const counts = new Map<number, number>();
  let best: number | null = null;
  let bestCount = 0;
  for (const v of arr) {
    const n = (counts.get(v) ?? 0) + 1;
    counts.set(v, n);
    if (n > bestCount) {
      best = v;
      bestCount = n;
    }
  }
  return best;
}

/**
 * Decode a legacy (pre-2026-03-20) user id from a Y plane.
 * Returns null when the payload cannot be read as digits.
 */
export function decodeLegacyUserIdFromLuma(
  luma: Uint8Array,
  width: number,
  height: number,
): number | null {
  if (width <= 0 || height <= 0 || luma.length < width * height) return null;

  const {luma: cropped, width: w, height: h} = cropLumaToMultipleOf16(luma, width, height);
  if (w < PATCH_SIZE || h < PATCH_SIZE) return null;

  const givenFrame = buildPatchMatrix(cropped, w, h);
  const patchCols = givenFrame[0]?.length ?? 0;
  const rightEndIndex = getRightEndIndex(h, patchCols);
  if (rightEndIndex <= 0) return null;

  const rightSide = getRightSideRowSums(givenFrame, rightEndIndex);
  return decodeLegacyUserIdFromRightSide(rightSide);
}

/**
 * No-marker decode: repsUsed = min(7, floor(len/9)); nine digit groups; parseInt.
 * Also tries unpadded interpretation (rstrip trailing zeros) for pre-2026-03-03 embeds.
 */
export function decodeLegacyUserIdFromRightSide(rightSide: number[]): number | null {
  const repsUsed = Math.min(REPS, Math.floor(rightSide.length / USER_ID_DIGITS));
  if (repsUsed < 1) return null;

  const nVals = USER_ID_DIGITS * repsUsed;
  const prefix = rightSide.slice(0, nVals);
  const digits: number[] = [];
  for (let d = 0; d < USER_ID_DIGITS; d++) {
    const group = prefix.slice(d * repsUsed, (d + 1) * repsUsed);
    const mode = modeOf(group);
    if (mode === null || mode < 0 || mode > 9) return null;
    digits.push(mode);
  }

  const digitStr = digits.join("");
  const padded = parseInt(digitStr, 10);
  if (!Number.isFinite(padded)) return null;

  const strippedStr = digitStr.replace(/0+$/, "");
  if (strippedStr.length > 0 && strippedStr.length < USER_ID_DIGITS) {
    const stripped = parseInt(strippedStr, 10);
    if (Number.isFinite(stripped) && stripped > 0 && padded !== stripped) {
      return stripped;
    }
  }

  return padded > 0 ? padded : null;
}
