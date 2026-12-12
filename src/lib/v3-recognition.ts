/**
 * Fix B: recognise v3 when the U/V user-id block fails but the frame signature verifies
 * for userIdY. watermark-v3.ts is left unchanged; call sites use this helper.
 */

import {
  isV3Reading,
  verifyV3Signature,
  type V3FrameReading,
} from "@/lib/watermark-v3";

export type AcceptedV3 = V3FrameReading & {creatorId: number};

/**
 * A frame is v3 if userIdUv is valid, or if signature is non-null and verifies for
 * (frameCount, userIdY). Creator id is userIdUv ?? userIdY.
 */
export async function acceptV3Reading(
  reading: V3FrameReading | null,
  frameCount: number,
  importKeyForUser: (userId: number) => Promise<CryptoKey>,
): Promise<AcceptedV3 | null> {
  if (!reading) return null;

  if (isV3Reading(reading)) {
    return {...reading, creatorId: reading.userIdUv};
  }

  if (reading.signature === null || reading.userIdY === null) {
    return null;
  }

  try {
    const key = await importKeyForUser(reading.userIdY);
    const ok = await verifyV3Signature(
      key,
      reading.signature,
      frameCount,
      reading.userIdY,
    );
    if (!ok) return null;
    return {...reading, creatorId: reading.userIdY};
  } catch {
    return null;
  }
}

export function v3CreatorId(reading: V3FrameReading): number | null {
  return reading.userIdUv ?? reading.userIdY;
}
