import type {Verdict} from "@/lib/media-verification-core";

/**
 * Shared blocked-screen copy for video and image (all layouts).
 */
export function verificationBlockMessage(
  reason: Verdict["reason"] | null | undefined,
  creatorLabel?: string | null,
): string {
  switch (reason) {
    case "modified_copy":
      return creatorLabel
        ? `Modified copy – changed since it was published by ${creatorLabel}`
        : "Modified copy – changed since it was published";
    case "service_unavailable":
      return "Verification temporarily unavailable";
    case "not_authentic":
    case "verified":
    default:
      return "This media is not authentic";
  }
}
