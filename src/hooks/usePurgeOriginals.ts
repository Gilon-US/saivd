"use client";

import {useState} from "react";
import {useToast} from "@/hooks/useToast";
import {formatBytes} from "@/lib/billing/format";

async function readJson(response: Response): Promise<Record<string, unknown>> {
  return (await response.json().catch(() => ({}))) as Record<string, unknown>;
}

function errorMessage(body: Record<string, unknown>, fallback: string): string {
  const error = body.error;
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string" && error.message) {
    return error.message;
  }
  return fallback;
}

export function usePurgeOriginals(onPurged?: () => void) {
  const {toast} = useToast();
  const [isChecking, setIsChecking] = useState(false);
  const [isPurging, setIsPurging] = useState(false);

  const purgeOriginals = async () => {
    setIsChecking(true);
    try {
      const measureResponse = await fetch("/api/videos/purge-originals", {
        method: "GET",
        credentials: "include",
      });
      const measureBody = await readJson(measureResponse);
      if (!measureResponse.ok || measureBody.success !== true) {
        throw new Error(errorMessage(measureBody, "Could not measure unused files"));
      }

      const data = (measureBody.data ?? {}) as Record<string, unknown>;
      const releasableBytes = Number(data.releasableBytes ?? 0);
      const originalCount = Number(data.eligible ?? 0);
      const leftoverCount = Number(data.leftovers ?? 0);
      if (!Number.isFinite(releasableBytes) || releasableBytes <= 0) {
        toast({
          title: "No unused files to purge",
          description: "No unused originals or leftover files were left to delete.",
        });
        return;
      }

      const confirmed = window.confirm(
        `Delete unused original uploads and leftover files and free ${formatBytes(releasableBytes)}? Normalized and watermarked copies stay. This cannot be undone.`,
      );
      if (!confirmed) return;

      setIsChecking(false);
      setIsPurging(true);
      const response = await fetch("/api/videos/purge-originals", {
        method: "POST",
        credentials: "include",
      });
      const body = await readJson(response);
      if (!response.ok || body.success !== true) {
        throw new Error(errorMessage(body, "Could not purge unused files"));
      }
      const result = (body.data ?? {}) as Record<string, unknown>;
      const purged = Number(result.purged ?? 0);
      const leftoversDeleted = Number(result.leftoversDeleted ?? 0);
      const bytesReleased = Number(result.bytesReleased ?? 0);
      const skipped = Array.isArray(result.skipped) ? result.skipped.length : 0;
      const released = purged + leftoversDeleted;
      toast({
        title: released > 0 ? "Unused files purged" : "No unused files purged",
        description:
          released > 0
            ? `${released} file${released === 1 ? "" : "s"} deleted, ${formatBytes(bytesReleased)} released.${skipped ? ` ${skipped} skipped.` : ""}`
            : skipped
              ? `${skipped} item${skipped === 1 ? "" : "s"} could not be purged yet.`
              : originalCount + leftoverCount > 0
                ? "The unused files measured a moment ago were already gone."
                : "No unused originals or leftover files were left to delete.",
        variant: released > 0 ? "success" : "default",
      });
      onPurged?.();
    } catch (error) {
      toast({
        title: "Purge failed",
        description: error instanceof Error ? error.message : "Could not purge unused files",
        variant: "error",
      });
    } finally {
      setIsChecking(false);
      setIsPurging(false);
    }
  };

  return {isChecking, isPurging, purgeOriginals};
}
