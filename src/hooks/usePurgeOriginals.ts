"use client";

import {useState} from "react";
import {useToast} from "@/hooks/useToast";

export function usePurgeOriginals(onPurged?: () => void) {
  const {toast} = useToast();
  const [isPurging, setIsPurging] = useState(false);

  const purgeOriginals = async () => {
    const confirmed = window.confirm(
      "Delete original uploads that are no longer needed? Normalized and watermarked copies stay. This cannot be undone.",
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
        throw new Error(body?.error?.message || "Could not purge originals");
      }
      const purged = Number(body.data?.purged ?? 0);
      const skipped = Array.isArray(body.data?.skipped) ? body.data.skipped.length : 0;
      toast({
        title: purged > 0 ? "Originals purged" : "No originals purged",
        description:
          purged > 0
            ? `${purged} original file${purged === 1 ? "" : "s"} deleted.${skipped ? ` ${skipped} skipped.` : ""}`
            : skipped
              ? `${skipped} video${skipped === 1 ? "" : "s"} could not be purged yet.`
              : "No finished videos had an original left to delete.",
        variant: purged > 0 ? "success" : "default",
      });
      onPurged?.();
    } catch (error) {
      toast({
        title: "Purge failed",
        description: error instanceof Error ? error.message : "Could not purge originals",
        variant: "error",
      });
    } finally {
      setIsPurging(false);
    }
  };

  return {isPurging, purgeOriginals};
}
