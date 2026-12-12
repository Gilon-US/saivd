"use client";

/**
 * Artists-dashboard watermarked image viewer.
 *
 * Mirrors the watermarked path of ImageGrid's private ImageLightbox
 * (src/components/image/ImageGrid.tsx) using the same shared hooks/components.
 * ImageLightbox is not exported; this file stays under src/app/artists only.
 */

import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { PresentationQrFlipButton } from "@/components/presentation/PresentationQrFlipButton";
import { useProfile } from "@/contexts/ProfileContext";
import type { ImageRecord } from "@/hooks/useImages";
import { useImageWatermarkVerification } from "@/hooks/useImageWatermarkVerification";
import { imageProcessedVerificationUrl } from "@/lib/image-verification-url";
import { parseQrOverlayPosition } from "@/lib/presentation-qr/position";
import { hasWatermarkedCopy } from "./dashLibraryUtils";
import { verificationBlockMessage } from "@/lib/verification-messages";

type DashboardImageViewerProps = {
  image: ImageRecord;
  onClose: () => void;
  displayFilter?: string;
};

export function DashboardImageViewer({
  image,
  onClose,
  displayFilter,
}: DashboardImageViewerProps) {
  const { profile } = useProfile();
  const qrOverlayPosition = parseQrOverlayPosition(profile?.qr_overlay_position);
  const watermarkedReady = hasWatermarkedCopy(image);
  const url = watermarkedReady ? imageProcessedVerificationUrl(image.id) : null;
  const imgStyle = displayFilter ? { filter: displayFilter } : undefined;

  const verification = useImageWatermarkVerification(image.id, {
    enabled: watermarkedReady,
  });

  if (!url) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="relative inline-block max-w-full max-h-full"
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={`${image.filename} — watermarked`}
          className="block max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
          style={imgStyle}
        />

        {verification.verifiedUserId !== null && !verification.isVerificationFailed && (
          <PresentationQrFlipButton
            numericUserId={verification.verifiedUserId}
            mediaKind="image"
            mediaId={image.id}
            enabled
            position={qrOverlayPosition}
            logoUrl={profile?.logo}
          />
        )}

        {verification.verificationStatus === "verifying" && (
          <div className="absolute top-2 left-2 sm:top-4 sm:left-4 z-20 flex items-center gap-2 rounded-md bg-black/60 px-2 py-1 text-xs text-white">
            <LoadingSpinner size="sm" /> Verifying…
          </div>
        )}

        {verification.isVerificationFailed && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-lg bg-black/80 p-6">
            <p className="max-w-md text-center text-lg font-medium text-white">
              {verificationBlockMessage(
                verification.verdict?.reason,
                verification.verdict?.creatorNumericId != null
                  ? String(verification.verdict.creatorNumericId)
                  : null,
              )}
            </p>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 text-white text-2xl font-bold bg-black/40 rounded-full w-10 h-10 flex items-center justify-center hover:bg-black/60"
        aria-label="Close"
      >
        ×
      </button>
    </div>
  );
}
