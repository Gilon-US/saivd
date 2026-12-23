import {formatBytes, formatUsd} from "../format";
import {DEFAULT_PLAN_BYTES} from "../constants";

describe("billing format", () => {
  it("formats storage caps", () => {
    expect(formatBytes(DEFAULT_PLAN_BYTES.free)).toBe("500.0 MB");
    expect(formatBytes(DEFAULT_PLAN_BYTES.base)).toBe("5.0 GB");
    expect(formatUsd(9.99)).toBe("$9.99");
  });
});
