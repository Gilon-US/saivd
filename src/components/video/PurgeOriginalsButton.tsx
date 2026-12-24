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
  const {isPurging, purgeOriginals} = usePurgeOriginals(onPurged);
  return (
    <Button type="button" variant="outline" size="sm" className={className} onClick={() => void purgeOriginals()} disabled={isPurging}>
      {isPurging ? "Purging…" : "Purge unused originals"}
    </Button>
  );
}
