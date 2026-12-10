"use client";

import { useState, type ReactNode } from "react";
import styles from "./pilot.module.css";
import { useToast } from "@/hooks/useToast";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import {
  getPublicEmbedSnippet,
  getPublicWatchUrl,
  type PublicMediaKind,
} from "@/lib/public-media-urls";

type MediaSharePanelProps = {
  mediaKind: PublicMediaKind;
  mediaId: string;
  filename: string;
  /** Same gate as the card's Copy public link menu item. */
  publicLinksEnabled: boolean;
  /** Library downloads / More — rendered under share buttons, above embed. */
  libraryActions?: ReactNode;
};

function socialShareUrl(
  network: "x" | "linkedin" | "facebook",
  link: string,
): string {
  const encoded = encodeURIComponent(link);
  switch (network) {
    case "x":
      return `https://twitter.com/intent/tweet?url=${encoded}`;
    case "linkedin":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encoded}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${encoded}`;
  }
}

function filenameWithoutExtension(filename: string): string {
  const trimmed = filename.trim();
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot <= 0) return trimmed;
  return trimmed.slice(0, lastDot);
}

function buildCaption(filename: string, watchUrl: string): string {
  return `${filenameWithoutExtension(filename)}. Watch the Saivd-registered copy: ${watchUrl}`;
}

/**
 * Dashboard-only share controls for the watermarked public link.
 * Does not touch the shared MediaShareDropdown / Share to viewer flow.
 */
export function MediaSharePanel({
  mediaKind,
  mediaId,
  filename,
  publicLinksEnabled,
  libraryActions,
}: MediaSharePanelProps) {
  const { toast } = useToast();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [embedOpen, setEmbedOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const watchUrl = getPublicWatchUrl(mediaKind, mediaId);
  const embedSample = getPublicEmbedSnippet(mediaKind, mediaId);
  const caption = buildCaption(filename, watchUrl);

  async function handleCopyLink() {
    if (!publicLinksEnabled) return;
    try {
      await copyTextToClipboard(watchUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
      toast({ title: "Link copied", description: watchUrl, variant: "success" });
    } catch (err) {
      toast({
        title: "Couldn't copy link",
        description:
          err instanceof Error
            ? err.message
            : "Your browser blocked copying. Long-press to share manually.",
        variant: "error",
      });
    }
  }

  async function handleCopyCaption() {
    if (!publicLinksEnabled) return;
    try {
      await copyTextToClipboard(caption);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2000);
      toast({ title: "Caption copied", description: caption, variant: "success" });
    } catch (err) {
      toast({
        title: "Couldn't copy caption",
        description:
          err instanceof Error
            ? err.message
            : "Your browser blocked copying. Long-press to share manually.",
        variant: "error",
      });
    }
  }

  function openSocial(network: "x" | "linkedin" | "facebook") {
    if (!publicLinksEnabled) return;
    window.open(socialShareUrl(network, watchUrl), "_blank", "noopener,noreferrer");
  }

  return (
    <aside className={styles.dashSharePanel} aria-label="Share">
      <div className={styles.dashSharePanelInner}>
        {/* Heading lives in the card label row so it can align with "Watermarked". */}
        <p className={styles.dashShareLead}>Shares the watermarked copy.</p>

        <div className={styles.dashShareActions}>
          <button
            type="button"
            className={styles.dashShareCopyBtn}
            disabled={!publicLinksEnabled}
            onClick={() => void handleCopyLink()}
          >
            {copiedLink ? "Copied" : "Copy link"}
          </button>

          <div className={styles.dashShareSocial} role="group" aria-label="Post to">
            <button
              type="button"
              className={styles.dashShareSocialBtn}
              disabled={!publicLinksEnabled}
              onClick={() => openSocial("x")}
            >
              Post to X
            </button>
            <button
              type="button"
              className={styles.dashShareSocialBtn}
              disabled={!publicLinksEnabled}
              onClick={() => openSocial("linkedin")}
            >
              Post to LinkedIn
            </button>
            <button
              type="button"
              className={styles.dashShareSocialBtn}
              disabled={!publicLinksEnabled}
              onClick={() => openSocial("facebook")}
            >
              Post to Facebook
            </button>
          </div>
          {!publicLinksEnabled ? (
            <p className={styles.dashShareNote}>Watermark this first to share it.</p>
          ) : null}

          <div className={styles.dashShareSocial} role="group" aria-label="Coming soon">
            <button type="button" className={styles.dashShareSocialBtnSoon} disabled>
              Instagram
            </button>
            <button type="button" className={styles.dashShareSocialBtnSoon} disabled>
              TikTok
            </button>
            <button type="button" className={styles.dashShareSocialBtnSoon} disabled>
              YouTube
            </button>
          </div>
          <p className={styles.dashShareNote}>Not live yet.</p>

          <button
            type="button"
            className={styles.dashShareSocialBtn}
            disabled={!publicLinksEnabled}
            onClick={() => void handleCopyCaption()}
          >
            {copiedCaption ? "Copied" : "Copy caption with link"}
          </button>

          {libraryActions ? (
            <div className={styles.dashShareLibraryActions}>{libraryActions}</div>
          ) : null}

          <div className={styles.dashShareEmbed}>
            <div className={styles.dashShareToggleRow}>
              <button
                type="button"
                className={styles.dashShareEmbedToggle}
                aria-expanded={embedOpen}
                onClick={() => setEmbedOpen((open) => !open)}
              >
                {embedOpen ? "Hide embed code" : "Show embed code"}
              </button>
              <button
                type="button"
                className={styles.dashShareEmbedToggle}
                aria-expanded={howOpen}
                onClick={() => setHowOpen((open) => !open)}
              >
                {howOpen ? "Hide how sharing works" : "How sharing works"}
              </button>
            </div>
            {embedOpen ? (
              <>
                <label className={styles.visuallyHidden} htmlFor={`embed-${mediaId}`}>
                  Embed code
                </label>
                <textarea
                  id={`embed-${mediaId}`}
                  className={styles.dashShareEmbedBox}
                  readOnly
                  rows={4}
                  value={embedSample}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button type="button" className={styles.dashShareSocialBtn} disabled>
                  Copy
                </button>
                <p className={styles.dashShareNote}>Embedding is not live yet.</p>
              </>
            ) : null}
            {howOpen ? (
              <div className={styles.dashShareHow}>
                <p className={styles.dashShareHowP}>
                  Copy link and the X, LinkedIn and Facebook buttons share a link to your Saivd page.
                  People who open it watch the Saivd-registered copy. For now, posts show the link
                  without a picture.
                </p>
                <p className={styles.dashShareHowP}>
                  Instagram, TikTok and YouTube only accept the video file, not a link. A file posted
                  there leaves Saivd and can&apos;t be checked against your registration. Direct
                  posting isn&apos;t live yet.
                </p>
                <p className={styles.dashShareHowP}>
                  Until then, use Copy caption with link and paste it into your bio or video
                  description, so people can find the registered copy.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <p className={styles.dashShareFoot}>
        A copy posted elsewhere isn&apos;t a Saivd-registered copy. Share your link so people can
        check it.
      </p>
    </aside>
  );
}
