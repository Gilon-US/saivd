"use client";

/**
 * Public-style profile Work gallery: large 16:9 hero tiles (1 col mobile, 2 desktop).
 * Thumb + title only — no share panel, More menu, or counts.
 */

import type { ReactNode } from "react";
import type { Video } from "@/components/video/VideoGrid";
import type { ImageRecord } from "@/hooks/useImages";
import { imageProcessedVerificationUrl } from "@/lib/image-verification-url";
import styles from "./pilot.module.css";
import { hasWatermarkedCopy } from "./dashLibraryUtils";
import { cx } from "./ui";

export type ProfilePublicWorkItem = {
  id: string;
  kind: "video" | "image";
  filename: string;
  thumbSrc: string | null;
};

export function videoToPublicWorkItem(video: Video): ProfilePublicWorkItem {
  return {
    id: video.id,
    kind: "video",
    filename: video.filename,
    thumbSrc: hasWatermarkedCopy(video)
      ? video.processed_thumbnail_url || video.preview_thumbnail_data || null
      : null,
  };
}

export function imageToPublicWorkItem(image: ImageRecord): ProfilePublicWorkItem {
  return {
    id: image.id,
    kind: "image",
    filename: image.filename,
    thumbSrc: hasWatermarkedCopy(image) ? imageProcessedVerificationUrl(image.id) : null,
  };
}

type ProfilePublicWorkGridProps = {
  items: ProfilePublicWorkItem[];
  isLoading: boolean;
  error: string | null;
  emptyMessage: ReactNode;
};

export function ProfilePublicWorkGrid({
  items,
  isLoading,
  error,
  emptyMessage,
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
      {items.map((item) => (
        <li key={`${item.kind}-${item.id}`} className={styles.profileHeroTile}>
          <div className={styles.profileHeroMedia}>
            {item.thumbSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.thumbSrc} alt="" className={styles.profileHeroMediaImg} />
            ) : (
              <span className={styles.profileHeroMediaEmpty}>No preview</span>
            )}
            <div className={styles.profileHeroCaption}>
              <p className={styles.profileHeroTitle} title={item.filename}>
                {item.filename}
              </p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
