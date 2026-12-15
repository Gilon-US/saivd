import {decodeLegacyUserIdFromRightSide} from "../watermark-legacy";

/** Build a rightSide of repeated digits (no calibration marker), reps=7. */
function encodeLegacyDigits(digitStr: string, reps = 7, padRows = 0): number[] {
  const values: number[] = [];
  for (const ch of digitStr) {
    const d = Number(ch);
    for (let i = 0; i < reps; i++) values.push(d);
  }
  for (let i = 0; i < padRows; i++) values.push(0);
  return values;
}

describe("decodeLegacyUserIdFromRightSide", () => {
  it("reads zfill(9) owner 6 as 6 (not 6000000)", () => {
    const rightSide = encodeLegacyDigits("000000006");
    expect(decodeLegacyUserIdFromRightSide(rightSide)).toBe(6);
  });

  it("reads zfill(9) owner 3 as 3", () => {
    const rightSide = encodeLegacyDigits("000000003");
    expect(decodeLegacyUserIdFromRightSide(rightSide)).toBe(3);
  });

  it("reads pre-zfill unpadded owner 9 as 9 from 9XXXXXXX trailing zeros", () => {
    // Unpadded "9" with reps then zeros filling to 9 digit slots → "900000000" groups
    const rightSide = encodeLegacyDigits("900000000");
    expect(decodeLegacyUserIdFromRightSide(rightSide)).toBe(9);
  });

  it("returns null on invalid digit mode", () => {
    const rightSide = encodeLegacyDigits("000000003");
    for (let i = 0; i < 7; i++) rightSide[i] = 15; // first digit group all out of 0–9
    expect(decodeLegacyUserIdFromRightSide(rightSide)).toBeNull();
  });
});
