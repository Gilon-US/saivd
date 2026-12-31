"use client";

import {useState, useCallback} from "react";
import {Card, CardContent} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {LoadingSpinner} from "@/components/ui/loading-spinner";
import {Alert, AlertDescription} from "@/components/ui/alert";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {Download, ImageIcon, QrCode, TrashIcon, UploadIcon} from "lucide-react";
import {MediaShareDropdown} from "@/components/media/MediaShareDropdown";
import type {ImageRecord} from "@/hooks/useImages";
import {useImageWatermarkVerification} from "@/hooks/useImageWatermarkVerification";
import {PresentationQrFlipButton} from "@/components/presentation/PresentationQrFlipButton";
import {useProfile} from "@/contexts/ProfileContext";
import {parseQrOverlayPosition} from "@/lib/presentation-qr/position";
import {DescriptionEditor} from "@/components/media/DescriptionEditor";
import {imageProcessedVerificationUrl} from "@/lib/image-verification-url";
import {displayFileName} from "@/lib/display-file-name";
import {OriginalPreviewImage} from "@/components/image/OriginalPreviewImage";
import {useImageCardActions, useImageWatermarkDelete} from "@/hooks/useImageActions";
import {ShareTransferDialog} from "@/components/video/ShareTransferDialog";
import {DeleteWatermarkedConfirmDialog} from "@/components/video/DeleteWatermarkedConfirmDialog";
import {useImageDisplayPreferences} from "@/hooks/useImageDisplayPreferences";
import {verificationBlockMessage} from "@/lib/verification-messages";

type ImageGridProps = {
  images: ImageRecord[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSilentRefresh?: () => void;
  onOpenUploadModal: () => void;
  onDelete: (id: string) => Promise<void>;
  selectMode?: boolean;
  selectedIds?: ReadonlySet<string>;
  onSelectedChange?: (id: string, selected: boolean) => void;
};

type LightboxVariant = "original" | "watermarked";

function formatFileSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

function ImageLightbox({
  image,
  variant,
  onClose,
  displayFilter,
  conversionRevision,
}: {
  image: ImageRecord;
  variant: LightboxVariant;
  onClose: () => void;
  displayFilter?: string;
  conversionRevision?: string;
}) {
  const {profile} = useProfile();
  const qrOverlayPosition = parseQrOverlayPosition(profile?.qr_overlay_position);
  const watermarkedReady = variant === "watermarked" && image.status === "processed" && Boolean(image.processed_url);

  const imgStyle = displayFilter ? {filter: displayFilter} : undefined;

  const verification = useImageWatermarkVerification(image.id, {
    enabled: watermarkedReady,
  });

  if (variant === "watermarked" && !watermarkedReady) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}>
      <div
        className="relative inline-block max-w-full max-h-full"
        onClick={(e) => e.stopPropagation()}>
        {variant === "original" ? (
          <OriginalPreviewImage
            imageId={image.id}
            filename={image.filename}
            contentType={image.content_type}
            conversionRevision={conversionRevision}
            alt={`${displayFileName(image.filename)} — original`}
            className="block max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
            style={imgStyle}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageProcessedVerificationUrl(image.id)}
            alt={`${displayFileName(image.filename)} — ${variant}`}
            className="block max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
            style={imgStyle}
          />
        )}

        {variant === "watermarked" && verification.verifiedUserId !== null && !verification.isVerificationFailed && (
          <PresentationQrFlipButton
            numericUserId={verification.verifiedUserId}
            mediaKind="image"
            mediaId={image.id}
            enabled
            position={qrOverlayPosition}
            logoUrl={profile?.logo}
          />
        )}

        {variant === "watermarked" && verification.verificationStatus === "verifying" && (
          <div className="absolute top-2 left-2 sm:top-4 sm:left-4 z-20 flex items-center gap-2 rounded-md bg-black/60 px-2 py-1 text-xs text-white">
            <LoadingSpinner size="sm" /> Verifying…
          </div>
        )}

        {variant === "watermarked" && verification.isVerificationFailed && (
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
        onClick={onClose}
        className="absolute top-4 right-4 text-white text-2xl font-bold bg-black/40 rounded-full w-10 h-10 flex items-center justify-center hover:bg-black/60"
        aria-label="Close">
        ×
      </button>
    </div>
  );
}

function ImagePairCard({
  image,
  onDelete,
  onRefresh,
  onSilentRefresh,
  onShare,
  onDeleteWatermarked,
  displayFilter,
  conversionRevision,
  selectMode = false,
  selected = false,
  onSelectedChange,
}: {
  image: ImageRecord;
  onDelete: (id: string) => Promise<void>;
  onRefresh: () => void;
  onSilentRefresh: () => void;
  onShare: (image: ImageRecord) => void;
  onDeleteWatermarked: (image: ImageRecord) => void;
  displayFilter?: string;
  conversionRevision?: string;
  selectMode?: boolean;
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
}) {
  const [lightbox, setLightbox] = useState<LightboxVariant | null>(null);
  const {
    deleting,
    deleteError,
    isWatermarking,
    isProcessing,
    handleCreateWatermark,
    handleDownloadOriginal,
    handleDownloadEnvelope,
    handleDelete,
  } = useImageCardActions(image, onDelete, onRefresh);

  const panelClass =
    "w-44 sm:w-52 max-w-[208px] aspect-square relative bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden";

  const imgStyle = displayFilter ? {filter: displayFilter} : undefined;

  return (
    <>
      <Card className="overflow-hidden flex-shrink-0 w-fit min-w-0">
        <CardContent className="p-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                {selectMode ? (
                  <input
                    type="checkbox"
                    checked={selected ?? false}
                    disabled={!(image.status === "processed" && image.processed_url)}
                    onChange={(e) => onSelectedChange?.(e.target.checked)}
                    aria-label={`Select ${displayFileName(image.filename)}`}
                  />
                ) : null}
                <h3 className="font-medium text-lg truncate max-w-[360px]" title={displayFileName(image.filename)}>
                  {displayFileName(image.filename)}
                </h3>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Uploaded {new Date(image.created_at).toLocaleDateString()}
                {image.file_size ? ` · ${formatFileSize(image.file_size)}` : ""}
              </p>
              <DescriptionEditor kind="image" id={image.id} value={image.description} onSaved={() => onSilentRefresh()} />
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <MediaShareDropdown
                mediaKind="image"
                mediaId={image.id}
                mediaFilename={displayFileName(image.filename)}
                publicLinksEnabled={image.status === "processed" && Boolean(image.processed_url)}
                onShareToViewer={() => onShare(image)}
              />
              <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 shrink-0"
                  disabled={deleting}
                  aria-label={`Delete ${displayFileName(image.filename)}`}>
                  {deleting ? <LoadingSpinner size="sm" /> : <TrashIcon className="h-4 w-4" />}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete image?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete <span className="font-medium">{displayFileName(image.filename)}</span> (original and
                    watermarked versions). This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={handleDelete}>
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            </div>
          </div>
          {deleteError && <p className="text-xs text-destructive mb-2">{deleteError}</p>}

          <div className="flex gap-4 justify-start items-start">
            {/* Original (sRGB preview — same standardization as watermark, minus embed) */}
            <div className="space-y-2 flex-shrink-0">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Original (sRGB)</h4>
                {image.original_url && (
                  <span className="text-xs text-gray-500 dark:text-gray-400">Ready</span>
                )}
              </div>
              <div
                className={`${panelClass} block cursor-zoom-in hover:opacity-90 transition-opacity`}
                onClick={() => image.original_url && setLightbox("original")}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && image.original_url) {
                    e.preventDefault();
                    setLightbox("original");
                  }
                }}
                role="button"
                tabIndex={image.original_url ? 0 : -1}
                aria-label={`View original ${displayFileName(image.filename)}`}>
                {image.original_url && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute top-1 left-1 h-7 w-7 rounded-full bg-white/80 hover:bg-white shadow-sm z-10"
                    title="Download original upload"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDownloadOriginal();
                    }}>
                    <Download className="h-3 w-3" />
                  </Button>
                )}
                {image.original_url ? (
                  <OriginalPreviewImage
                    imageId={image.id}
                    filename={image.filename}
                    contentType={image.content_type}
                    conversionRevision={conversionRevision}
                    alt={`${displayFileName(image.filename)} — Original (sRGB preview)`}
                    className="w-full h-full object-cover"
                    style={imgStyle}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gray-200 dark:bg-gray-700">
                    <ImageIcon className="w-8 h-8 text-gray-400" />
                  </div>
                )}
              </div>
            </div>

            {/* Watermarked */}
            <div className="space-y-2 flex-shrink-0">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Watermarked</h4>
                {image.status === "processed" && image.processed_url && (
                  <span className="text-xs text-gray-500 dark:text-gray-400">Ready</span>
                )}
                {image.status === "processing" && !isWatermarking && (
                  <span className="text-xs text-amber-600 dark:text-amber-400">Processing…</span>
                )}
                {image.status === "failed" && (
                  <span
                    className="text-xs text-red-500 dark:text-red-400 truncate max-w-[120px]"
                    title={image.watermark_error ?? undefined}>
                    Failed
                  </span>
                )}
              </div>
              <div className={panelClass}>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute top-1 right-1 h-7 w-7 rounded-full bg-white/80 hover:bg-white shadow-sm z-10 disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed"
                  title={
                    isProcessing
                      ? "Image is being watermarked. Please wait."
                      : "Create or refresh watermarked version"
                  }
                  disabled={isProcessing || !image.original_url}
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleCreateWatermark();
                  }}>
                  {isWatermarking ? <LoadingSpinner size="sm" /> : <QrCode className="h-3 w-3" />}
                </Button>

                {image.status === "processed" && image.processed_url && !isWatermarking ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute top-1 left-1 h-7 w-7 rounded-full bg-white/80 hover:bg-white shadow-sm z-10"
                      title="Download watermarked image"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDownloadEnvelope("watermarked");
                      }}>
                      <Download className="h-3 w-3" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute bottom-1 right-1 h-7 w-7 rounded-full bg-white/80 hover:bg-white shadow-sm z-10 text-gray-600 hover:text-red-500"
                      title="Delete watermarked image"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteWatermarked(image);
                      }}>
                      <TrashIcon className="h-3 w-3" />
                    </Button>
                    <button
                      type="button"
                      className="w-full h-full cursor-zoom-in hover:opacity-90 transition-opacity"
                      onClick={() => setLightbox("watermarked")}
                      aria-label={`View watermarked ${displayFileName(image.filename)}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imageProcessedVerificationUrl(image.id)}
                        alt={`${displayFileName(image.filename)} — Watermarked`}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        style={imgStyle}
                      />
                    </button>
                  </>
                ) : isProcessing ? (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gray-200 dark:bg-gray-700 animate-pulse">
                    <LoadingSpinner size="sm" />
                    <span className="text-xs mt-2 text-gray-600 dark:text-gray-300 px-2 text-center">
                      Watermarking…
                    </span>
                  </div>
                ) : image.status === "failed" && !isWatermarking ? (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-red-50 dark:bg-red-900/20 px-2">
                    <span className="text-red-500 text-xs text-center font-medium">Processing failed</span>
                    {image.watermark_error && (
                      <span className="text-red-600 dark:text-red-400 text-xs mt-1 text-center line-clamp-3">
                        {image.watermark_error.length > 80
                          ? `${image.watermark_error.slice(0, 80)}…`
                          : image.watermark_error}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gray-200 dark:bg-gray-700 px-2">
                    <span className="text-gray-400 text-xs text-center">No watermarked version</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {lightbox && (
        <ImageLightbox
          image={image}
          variant={lightbox}
          onClose={() => setLightbox(null)}
          displayFilter={displayFilter}
          conversionRevision={conversionRevision}
        />
      )}

    </>
  );
}

export function ImageGrid({
  images,
  isLoading,
  error,
  onRefresh,
  onSilentRefresh,
  onOpenUploadModal,
  onDelete,
  selectMode = false,
  selectedIds,
  onSelectedChange,
}: ImageGridProps) {
  const {displayFilter, conversionRevision, reload: reloadDisplayPreferences} = useImageDisplayPreferences();
  const [shareDialog, setShareDialog] = useState<{isOpen: boolean; image: ImageRecord | null}>({
    isOpen: false,
    image: null,
  });
  const handleRefresh = useCallback(() => {
    void reloadDisplayPreferences();
    onRefresh();
  }, [onRefresh, reloadDisplayPreferences]);

  const {
    deleteWatermarkedDialog,
    handleDeleteWatermarkedClick,
    handleDeleteWatermarkedCancel,
    handleDeleteWatermarkedConfirm,
  } = useImageWatermarkDelete(handleRefresh);


  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh]">
        <LoadingSpinner size="lg" />
        <p className="mt-4 text-gray-500 dark:text-gray-400">Loading images…</p>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {error}{" "}
          <button onClick={handleRefresh} className="underline ml-1">Try again</button>
        </AlertDescription>
      </Alert>
    );
  }

  if (images.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] text-center space-y-4 py-12">
        <div className="w-20 h-20 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center">
          <ImageIcon className="w-10 h-10 text-gray-400" />
        </div>
        <div>
          <p className="text-xl font-semibold">No images yet</p>
          <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">Upload your first image to get started.</p>
        </div>
        <Button onClick={onOpenUploadModal}>
          <UploadIcon className="mr-2 h-4 w-4" />
          Upload an Image
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap gap-6 justify-start">
        {images.map((img) => (
          <ImagePairCard
            key={img.id}
            image={img}
            onDelete={onDelete}
            onRefresh={handleRefresh}
            onSilentRefresh={onSilentRefresh ?? handleRefresh}
            onShare={(image) => setShareDialog({isOpen: true, image})}
            onDeleteWatermarked={handleDeleteWatermarkedClick}
            displayFilter={displayFilter}
            conversionRevision={conversionRevision}
            selectMode={selectMode}
            selected={selectedIds?.has(img.id) ?? false}
            onSelectedChange={(next) => onSelectedChange?.(img.id, next)}
          />
        ))}
      </div>

      <DeleteWatermarkedConfirmDialog
        isOpen={deleteWatermarkedDialog.isOpen}
        onClose={handleDeleteWatermarkedCancel}
        onConfirm={handleDeleteWatermarkedConfirm}
        assetKind="image"
        assetFilename={deleteWatermarkedDialog.image?.filename ?? ""}
        isDeleting={deleteWatermarkedDialog.isDeleting}
      />

      <ShareTransferDialog
        isOpen={shareDialog.isOpen}
        onClose={() => setShareDialog({isOpen: false, image: null})}
        assetKind="image"
        assetId={shareDialog.image?.id ?? null}
        assetFilename={shareDialog.image?.filename ?? ""}
      />
    </>
  );
}
