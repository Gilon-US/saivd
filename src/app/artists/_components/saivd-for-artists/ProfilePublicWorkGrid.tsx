"use client";

/**
 * Public-style profile Work gallery: large 16:9 hero tiles (1 col mobile, 2 desktop).
 * Media only — no title text. Click opens the inline Saivd verification player modal.
 */

import type { ReactNode } from "react";
import type { Video } from "@/components/video/VideoGrid";
import type { ImageRecord } from "@/hooks/useImages";
import { publicImageProcessedVerificationUrl } from "@/lib/image-verification-url";
import styles from "./pilot.module.css";
import { hasWatermarkedCopy } from "./dashLibraryUtils";
import { cx } from "./ui";

export type ProfilePublicWorkItem = {
  id: string;
  kind: "video" | "image";
  thumbSrc: string | null;
};

export function videoToPublicWorkItem(video: Video): ProfilePublicWorkItem {
  return {
    id: video.id,
    kind: "video",
    thumbSrc: hasWatermarkedCopy(video)
      ? video.processed_thumbnail_url || video.preview_thumbnail_data || null
      : null,
  };
}

export function imageToPublicWorkItem(image: ImageRecord): ProfilePublicWorkItem {
  return {
    id: image.id,
    kind: "image",
    thumbSrc: hasWatermarkedCopy(image)
      ? publicImageProcessedVerificationUrl(image.id)
      : null,
  };
}

type ProfilePublicWorkGridProps = {
  items: ProfilePublicWorkItem[];
  isLoading: boolean;
  error: string | null;
  emptyMessage: ReactNode;
  onOpenItem?: (item: ProfilePublicWorkItem) => void;
};

export function ProfilePublicWorkGrid({
  items,
  isLoading,
  error,
  emptyMessage,
  onOpenItem,
}: ProfilePublicWorkGridProps) {
  if (error) {
    return <p className={styles.p}>{error}</p>;
  }
  if (isLoading) {
    return <p className={styles.p}>Loading work…</p>;
  }
  if (items.length === 0) {
    return <div className={styles.profileWorkEmpty}>{emptyMessage}</div>;
  }

  return (
    <ul className={cx(styles.profileHeroGrid)}>
      {items.map((item, index) => {
        const openLabel =
          item.kind === "video"
            ? `Open verified video ${index + 1}`
            : `Open verified image ${index + 1}`;
        return (
          <li key={`${item.kind}-${item.id}`} className={styles.profileHeroTile}>
            <button
              type="button"
              className={styles.profileHeroTileButton}
              onClick={() => onOpenItem?.(item)}
              aria-label={openLabel}
            >
              <span className={styles.profileHeroMedia}>
                {item.thumbSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.thumbSrc} alt="" className={styles.profileHeroMediaImg} />
                ) : (
                  <span className={styles.profileHeroMediaEmpty}>No preview</span>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
