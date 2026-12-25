"use client";

import {Button} from "@/components/ui/button";
import {usePurgeOriginals} from "@/hooks/usePurgeOriginals";

export function PurgeOriginalsButton({
  onPurged,
  className,
}: {
  onPurged?: () => void;
  className?: string;
}) {
  const {isChecking, isPurging, purgeOriginals} = usePurgeOriginals(onPurged);
  const busy = isChecking || isPurging;
  return (
    <Button type="button" variant="outline" size="sm" className={className} onClick={() => void purgeOriginals()} disabled={busy}>
      {isPurging ? "Purging…" : isChecking ? "Checking…" : "Purge unused files"}
    </Button>
  );
}
