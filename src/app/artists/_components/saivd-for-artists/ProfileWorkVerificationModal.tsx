"use client";

/**
 * Inline verification player for profile Work tiles.
 * Images: shared PublicImageView + public processed bytes (no auth).
 * Videos: same-origin /embed/{id} (public play + VideoPlayer verification).
 * Keeps the visitor on the profile; Escape and Close dismiss.
 */

import { useEffect, useId, useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { XIcon } from "lucide-react";
import { PublicImageView } from "@/components/public/PublicImageView";
import { publicImageProcessedVerificationUrl } from "@/lib/image-verification-url";
import styles from "./pilot.module.css";
import type { ProfilePublicWorkItem } from "./ProfilePublicWorkGrid";

type ProfileWorkVerificationModalProps = {
  item: ProfilePublicWorkItem | null;
  onClose: () => void;
};

export function ProfileWorkVerificationModal({
  item,
  onClose,
}: ProfileWorkVerificationModalProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const open = item !== null;

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      previouslyFocused?.focus?.();
    };
  }, [open, item?.id]);

  const dialogTitle =
    item?.kind === "image" ? "Verified image" : item?.kind === "video" ? "Verified video" : "Verified media";

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={styles.profileWorkPlayerOverlay} />
        <Dialog.Content
          className={styles.profileWorkPlayerContent}
          aria-labelledby={titleId}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            closeRef.current?.focus();
          }}
        >
          <Dialog.Title id={titleId} className={styles.visuallyHidden}>
            {dialogTitle}
          </Dialog.Title>
          <button
            ref={closeRef}
            type="button"
            className={styles.profileWorkPlayerClose}
            onClick={onClose}
            aria-label="Close"
          >
            <XIcon className="h-5 w-5" aria-hidden="true" />
            <span>Close</span>
          </button>

          {item?.kind === "video" ? (
            <div className={styles.profileWorkPlayerFrame}>
              <iframe
                key={item.id}
                className={styles.profileWorkPlayerIframe}
                src={`/embed/${encodeURIComponent(item.id)}`}
                title={dialogTitle}
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          ) : null}

          {item?.kind === "image" ? (
            <div className={styles.profileWorkPlayerImage}>
              <PublicImageView
                key={item.id}
                imageId={item.id}
                embed
                result={{
                  ok: true,
                  viewUrl: publicImageProcessedVerificationUrl(item.id),
                }}
              />
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
