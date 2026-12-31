"use client";

import {Button} from "@/components/ui/button";

type GallerySendControlsProps = {
  selectMode: boolean;
  selectedCount: number;
  sending: boolean;
  message: string | null;
  onToggleSelect: () => void;
  onSelectReady: () => void;
  onClear: () => void;
  onSend: () => void;
};

export function GallerySendControls({
  selectMode,
  selectedCount,
  sending,
  message,
  onToggleSelect,
  onSelectReady,
  onClear,
  onSend,
}: GallerySendControlsProps) {
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant={selectMode ? "default" : "outline"} size="sm" onClick={onToggleSelect}>
          {selectMode ? "Done selecting" : "Select media to copy to Viewer"}
        </Button>
        {selectMode ? (
          <>
            <Button type="button" variant="outline" size="sm" onClick={onSelectReady}>
              Select all watermarked
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onClear} disabled={selectedCount === 0}>
              Clear
            </Button>
            <Button type="button" size="sm" onClick={onSend} disabled={selectedCount === 0 || sending}>
              {sending ? "Sending…" : `Send to my gallery${selectedCount ? ` (${selectedCount})` : ""}`}
            </Button>
          </>
        ) : null}
      </div>
      {message ? <p className="text-xs text-gray-600 dark:text-gray-300">{message}</p> : null}
    </div>
  );
}
