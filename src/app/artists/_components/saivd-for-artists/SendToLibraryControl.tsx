"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ShareTransferDialog } from "@/components/video/ShareTransferDialog";
import { content } from "./content";
import styles from "./pilot.module.css";
import { cx } from "./ui";
import { displayFileName } from "@/lib/display-file-name";

const VIEWER_CLAIM_TAB_URL = "https://viewer.saivd.io/artists/upload";

type SendToLibraryControlProps = {
  mediaKind: "video" | "image";
  mediaId: string;
  filename: string;
  buttonClassName: string;
  hintClassName?: string;
  compact?: boolean;
  hideHint?: boolean;
  hintAfterClick?: boolean;
  icon?: ReactNode;
};

/** Opens the shared claim-link dialog. Done sends the artist to the viewer Claim tab. */
export function SendToLibraryControl({
  mediaKind,
  mediaId,
  filename,
  buttonClassName,
  hintClassName,
  compact = false,
  hideHint = false,
  hintAfterClick = false,
  icon,
}: SendToLibraryControlProps) {
  const [open, setOpen] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);
  const doneRef = useRef(false);
  const showHint = !hideHint && (!hintAfterClick || hintVisible);
  const label = content.nav.sendToLibrary;
  const hint = content.nav.sendToLibraryHint;

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest("button");
      if (button?.textContent?.trim() === "Done") doneRef.current = true;
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [open]);

  return (
    <div className={cx(styles.sendToLibrary, compact && styles.sendToLibraryCompact)}>
      <button
        type="button"
        className={buttonClassName}
        aria-label={`${label} for ${displayFileName(filename)}`}
        title={compact ? `${label}. ${hint}` : label}
        onClick={(event) => {
          event.stopPropagation();
          doneRef.current = false;
          setHintVisible(true);
          setOpen(true);
        }}
      >
        {icon ?? label}
      </button>
      {showHint ? (
        <p className={cx(styles.sendToLibraryHint, compact && styles.sendToLibraryHintCompact, hintClassName)}>
          {hint}
        </p>
      ) : null}
      {typeof document !== "undefined"
        ? createPortal(
            <ShareTransferDialog
              isOpen={open}
              onClose={() => {
                setOpen(false);
                if (doneRef.current) {
                  window.open(VIEWER_CLAIM_TAB_URL, "_blank", "noopener,noreferrer");
                }
              }}
              assetKind={mediaKind}
              assetId={mediaId}
              assetFilename={filename}
            />,
            document.body,
          )
        : null}
    </div>
  );
}
