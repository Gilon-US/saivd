"use client";

import {useState} from "react";
import {useToast} from "@/hooks/useToast";
import {formatBytes} from "@/lib/billing/format";

export function usePurgeOriginals(onPurged?: () => void) {
  const {toast} = useToast();
  const [isPurging, setIsPurging] = useState(false);

  const purgeOriginals = async () => {
    const confirmed = window.confirm(
      "Delete unused original uploads and unreferenced leftover files? Normalized and watermarked copies stay. This cannot be undone.",
    );
    if (!confirmed) return;

    setIsPurging(true);
    try {
      const response = await fetch("/api/videos/purge-originals", {
        method: "POST",
        credentials: "include",
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.success) {
        throw new Error(body?.error?.message || "Could not purge unused files");
      }
      const purged = Number(body.data?.purged ?? 0);
      const leftoversDeleted = Number(body.data?.leftoversDeleted ?? 0);
      const bytesReleased = Number(body.data?.bytesReleased ?? 0);
      const skipped = Array.isArray(body.data?.skipped) ? body.data.skipped.length : 0;
      const released = purged + leftoversDeleted;
      toast({
        title: released > 0 ? "Unused files purged" : "No unused files purged",
        description:
          released > 0
            ? `${released} file${released === 1 ? "" : "s"} deleted, ${formatBytes(bytesReleased)} released.${skipped ? ` ${skipped} skipped.` : ""}`
            : skipped
              ? `${skipped} item${skipped === 1 ? "" : "s"} could not be purged yet.`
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
      setIsPurging(false);
    }
  };

  return {isPurging, purgeOriginals};
}
