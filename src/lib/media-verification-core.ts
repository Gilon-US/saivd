/**
 * Pure media verification decisions (no I/O).
 * Byte-identical copy required in creator and viewer (see docs/verification/parity.json).
 */

export type Reading =
  | {version: "v3"; creatorId: number | null; signatureOk: boolean[]}
  | {version: "v2" | "legacy"; ids: (number | null)[]}
  | {version: "image"; creatorId: number | null; signatureOk: boolean}
  | {version: "none"};

export type Context = {
  existingCreatorIds: (id: number) => boolean;
  keyAvailable: boolean;
};

export type Verdict = {
  verified: boolean;
  reason: "verified" | "modified_copy" | "not_authentic" | "service_unavailable";
  creatorNumericId: number | null;
};

export type V2Running = {
  leader: number | null;
  share: number;
  validReads: number;
  block: boolean;
};

function tallyValid(
  ids: (number | null)[],
  exists: (id: number) => boolean,
): {counts: Map<number, number>; validReads: number; leader: number | null; share: number} {
  const counts = new Map<number, number>();
  let validReads = 0;
  for (const id of ids) {
    if (id === null || !exists(id)) continue;
    validReads += 1;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  let leader: number | null = null;
  let leaderCount = 0;
  for (const [id, n] of counts) {
    if (n > leaderCount || (n === leaderCount && leader !== null && id < leader)) {
      leader = id;
      leaderCount = n;
    }
  }
  const share = validReads === 0 ? 0 : leaderCount / validReads;
  return {counts, validReads, leader, share};
}

/**
 * v2 / legacy running-majority rule. Call after every keyframe with the ids read so far.
 * Blocks only after ≥10 valid reads when the leading existing creator has share &lt; 60%.
 */
export function v2Running(
  ids: (number | null)[],
  exists: (id: number) => boolean,
): V2Running {
  const {validReads, leader, share} = tallyValid(ids, exists);
  const block = validReads >= 10 && (leader === null || share < 0.6);
  return {leader, share, validReads, block};
}

function decideV2OrLegacy(
  ids: (number | null)[],
  exists: (id: number) => boolean,
): Verdict {
  const {validReads, leader, share} = tallyValid(ids, exists);
  if (validReads === 0 || leader === null) {
    return {verified: false, reason: "not_authentic", creatorNumericId: null};
  }
  // End-of-check: ≥3 valid reads for the leader and ≥60% of valid reads.
  if (validReads >= 3 && share >= 0.6) {
    return {verified: true, reason: "verified", creatorNumericId: leader};
  }
  // Valid existing creator IDs present but majority check fails → modified_copy.
  return {verified: false, reason: "modified_copy", creatorNumericId: leader};
}

export function decide(reading: Reading, ctx: Context): Verdict {
  switch (reading.version) {
    case "none":
      return {verified: false, reason: "not_authentic", creatorNumericId: null};

    case "v3": {
      if (!ctx.keyAvailable) {
        return {verified: false, reason: "service_unavailable", creatorNumericId: reading.creatorId};
      }
      const id = reading.creatorId;
      const idOk = id !== null && ctx.existingCreatorIds(id);
      const allSigOk =
        reading.signatureOk.length > 0 && reading.signatureOk.every(Boolean);
      if (!idOk) {
        return {verified: false, reason: "not_authentic", creatorNumericId: id};
      }
      if (!allSigOk) {
        return {verified: false, reason: "modified_copy", creatorNumericId: id};
      }
      return {verified: true, reason: "verified", creatorNumericId: id};
    }

    case "image": {
      if (!ctx.keyAvailable) {
        return {verified: false, reason: "service_unavailable", creatorNumericId: reading.creatorId};
      }
      const id = reading.creatorId;
      const idOk = id !== null && ctx.existingCreatorIds(id);
      if (!idOk) {
        return {verified: false, reason: "not_authentic", creatorNumericId: id};
      }
      if (!reading.signatureOk) {
        return {verified: false, reason: "modified_copy", creatorNumericId: id};
      }
      return {verified: true, reason: "verified", creatorNumericId: id};
    }

    case "v2":
    case "legacy":
      return decideV2OrLegacy(reading.ids, ctx.existingCreatorIds);

    default: {
      const _exhaustive: never = reading;
      return _exhaustive;
    }
  }
}
