import {normalizeStartFailureMessage} from "../normalize-message";

describe("normalizeStartFailureMessage", () => {
  it("replaces HTTP 503 status text with a retry message", () => {
    expect(normalizeStartFailureMessage(503, null, "Service Temporarily Unavailable")).toBe(
      "Preparation service is temporarily unavailable. Try again.",
    );
  });

  it("keeps a specific service detail", () => {
    expect(normalizeStartFailureMessage(400, {detail: "input_location is required"}, "Bad Request")).toBe(
      "input_location is required",
    );
  });
});
