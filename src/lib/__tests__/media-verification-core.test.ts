import {createHash} from "crypto";
import {readFileSync} from "fs";
import {join} from "path";
import {decide, v2Running, type Context} from "../media-verification-core";

function existsSet(ids: number[]): Context["existingCreatorIds"] {
  const set = new Set(ids);
  return (id) => set.has(id);
}

describe("v2Running", () => {
  const exists = existsSet([8, 9, 23]);

  it("ignores null and non-account ids", () => {
    const r = v2Running([8, null, 10008, 8], exists);
    expect(r.validReads).toBe(2);
    expect(r.leader).toBe(8);
    expect(r.share).toBe(1);
    expect(r.block).toBe(false);
  });

  it("does not block before 10 valid reads even at 50/50", () => {
    const ids = [8, 9, 8, 9, 8, 9, 8, 9, 8, 9].slice(0, 9);
    const r = v2Running(ids, exists);
    expect(r.validReads).toBe(9);
    expect(r.block).toBe(false);
  });

  it("blocks after 10 valid reads when leader share < 60%", () => {
    const ids = [8, 9, 8, 9, 8, 9, 8, 9, 8, 9];
    const r = v2Running(ids, exists);
    expect(r.validReads).toBe(10);
    expect(r.share).toBe(0.5);
    expect(r.block).toBe(true);
  });

  it("does not block when leader share stays >= 60% after 10 valid reads", () => {
    const ids = [8, 8, 8, 8, 8, 8, 8, 8, 8, 9];
    const r = v2Running(ids, exists);
    expect(r.validReads).toBe(10);
    expect(r.leader).toBe(8);
    expect(r.share).toBe(0.9);
    expect(r.block).toBe(false);
  });
});

describe("decide v2 / legacy", () => {
  const exists = existsSet([8, 9, 23, 7]);

  it("verifies [8,8,8,8,8,null,10008,8] (2126549f) as creator 8", () => {
    const v = decide(
      {version: "v2", ids: [8, 8, 8, 8, 8, null, 10008, 8]},
      {existingCreatorIds: exists, keyAvailable: true},
    );
    expect(v).toEqual({verified: true, reason: "verified", creatorNumericId: 8});
  });

  it("verifies [23,1000023,23,23,23,23,23,23] (8cfc3e19) as creator 23", () => {
    const v = decide(
      {version: "v2", ids: [23, 1000023, 23, 23, 23, 23, 23, 23]},
      {existingCreatorIds: exists, keyAvailable: true},
    );
    expect(v).toEqual({verified: true, reason: "verified", creatorNumericId: 23});
  });

  it("26ea8682 first 43 reads never block and verify as 8", () => {
    const seq = JSON.parse(
      readFileSync(join(__dirname, "../../../docs/verification/v2_sequences.json"), "utf-8"),
    ) as {sequences: Record<string, (number | null)[]>};
    const ids = seq.sequences["26ea8682-4634-461c-b6b2-711f4e92c705"];
    expect(ids).toHaveLength(43);

    for (let i = 1; i <= ids.length; i++) {
      const running = v2Running(ids.slice(0, i), exists);
      expect(running.block).toBe(false);
    }

    const v = decide(
      {version: "v2", ids},
      {existingCreatorIds: exists, keyAvailable: false},
    );
    expect(v).toEqual({verified: true, reason: "verified", creatorNumericId: 8});
  });

  it("10 valid reads 5×8 and 5×9 → modified_copy via running block / end rule", () => {
    const ids = [8, 9, 8, 9, 8, 9, 8, 9, 8, 9];
    expect(v2Running(ids, exists).block).toBe(true);
    const v = decide(
      {version: "v2", ids},
      {existingCreatorIds: exists, keyAvailable: true},
    );
    expect(v.verified).toBe(false);
    expect(v.reason).toBe("modified_copy");
  });

  it("[null,null,null,null] → not_authentic", () => {
    const v = decide(
      {version: "v2", ids: [null, null, null, null]},
      {existingCreatorIds: exists, keyAvailable: true},
    );
    expect(v).toEqual({verified: false, reason: "not_authentic", creatorNumericId: null});
  });

  it("[3300,3300,3300] with 3300 not an account → not_authentic", () => {
    const v = decide(
      {version: "v2", ids: [3300, 3300, 3300]},
      {existingCreatorIds: exists, keyAvailable: true},
    );
    expect(v).toEqual({verified: false, reason: "not_authentic", creatorNumericId: null});
  });

  it("legacy uses the same majority rule", () => {
    const v = decide(
      {version: "legacy", ids: [3, 3, 3, 3]},
      {existingCreatorIds: existsSet([3]), keyAvailable: false},
    );
    expect(v).toEqual({verified: true, reason: "verified", creatorNumericId: 3});
  });
});

describe("decide v3", () => {
  const exists = existsSet([25]);

  it("service_unavailable when key missing", () => {
    const v = decide(
      {version: "v3", creatorId: 25, signatureOk: [true]},
      {existingCreatorIds: exists, keyAvailable: false},
    );
    expect(v.reason).toBe("service_unavailable");
    expect(v.verified).toBe(false);
  });

  it("verified when all signatures ok and creator exists", () => {
    const v = decide(
      {version: "v3", creatorId: 25, signatureOk: [true, true]},
      {existingCreatorIds: exists, keyAvailable: true},
    );
    expect(v).toEqual({verified: true, reason: "verified", creatorNumericId: 25});
  });

  it("modified_copy when an existing creator signature fails", () => {
    const v = decide(
      {version: "v3", creatorId: 25, signatureOk: [true, false]},
      {existingCreatorIds: exists, keyAvailable: true},
    );
    expect(v).toEqual({verified: false, reason: "modified_copy", creatorNumericId: 25});
  });

  it("not_authentic when creator id is not an account", () => {
    const v = decide(
      {version: "v3", creatorId: 99, signatureOk: [true]},
      {existingCreatorIds: exists, keyAvailable: true},
    );
    expect(v.reason).toBe("not_authentic");
  });
});

describe("decide image", () => {
  const exists = existsSet([25]);

  it("service_unavailable when key missing", () => {
    const v = decide(
      {version: "image", creatorId: 25, signatureOk: true},
      {existingCreatorIds: exists, keyAvailable: false},
    );
    expect(v.reason).toBe("service_unavailable");
  });

  it("verified when signature ok", () => {
    const v = decide(
      {version: "image", creatorId: 25, signatureOk: true},
      {existingCreatorIds: exists, keyAvailable: true},
    );
    expect(v).toEqual({verified: true, reason: "verified", creatorNumericId: 25});
  });

  it("modified_copy when signature fails for existing creator", () => {
    const v = decide(
      {version: "image", creatorId: 25, signatureOk: false},
      {existingCreatorIds: exists, keyAvailable: true},
    );
    expect(v).toEqual({verified: false, reason: "modified_copy", creatorNumericId: 25});
  });
});

describe("decide none", () => {
  it("not_authentic", () => {
    const v = decide(
      {version: "none"},
      {existingCreatorIds: () => false, keyAvailable: true},
    );
    expect(v).toEqual({verified: false, reason: "not_authentic", creatorNumericId: null});
  });
});

describe("parity.json", () => {
  it("media-verification-core.ts and watermark-v3.ts match docs/verification/parity.json", () => {
    const root = join(__dirname, "../../..");
    const parity = JSON.parse(
      readFileSync(join(root, "docs/verification/parity.json"), "utf-8"),
    ) as Record<string, string>;
    for (const [name, expected] of Object.entries(parity)) {
      const got = createHash("sha256")
        .update(readFileSync(join(root, "src/lib", name)))
        .digest("hex");
      expect(got).toBe(expected);
    }
  });
});
