"use client";
import {Card, CardContent} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {UploadIcon, RefreshCwIcon, TrashIcon, Download, QrCode} from "lucide-react";
import {MediaShareDropdown} from "@/components/media/MediaShareDropdown";
import Image from "next/image";
import {LoadingSpinner} from "@/components/ui/loading-spinner";
import {DeleteConfirmDialog} from "./DeleteConfirmDialog";
import {DeleteWatermarkedConfirmDialog} from "./DeleteWatermarkedConfirmDialog";
import {ShareTransferDialog} from "./ShareTransferDialog";
import {WatermarkStartNotification} from "./WatermarkStartNotification";
import {VideoPlayer} from "./VideoPlayer";
import {resolveWatermarkProgress} from "@/lib/watermark-progress";
import {VideoProcessingStatus} from "./VideoProcessingStatus";
import {useVideoActions} from "@/hooks/useVideoActions";
import {DisplayAspectThumbnail} from "@/components/video/DisplayAspectThumbnail";
import {DescriptionEditor} from "@/components/media/DescriptionEditor";
import {displayFileName} from "@/lib/display-file-name";

export type Video = {
  id: string;
  filename: string;
  /** Optional display title from bind details; UI falls back to filename. */
  title?: string | null;
  /** Optional caption from bind details. */
  caption?: string | null;
  description?: string | null;
  location_lat?: number | null;
  location_lng?: number | null;
  location_label?: string | null;
  location_visibility?: string | null;
  location_source?: string | null;
  c2pa_status?: string | null;
  c2pa_issuer?: string | null;
  original_url: string;
  original_purged_at?: string | null;
  original_thumbnail_url: string;
  preview_thumbnail_data: string | null;
  processed_url: string | null;
  processed_thumbnail_url: string | null;
  status: "uploaded" | "processing" | "processed" | "failed";
  upload_date: string;
  /** When set, the watermark completion callback was received and processed. */
  callback_received_at?: string | null;
  /** S3 key of the normalized (-clean) file for streaming and Y-channel decoding. */
  normalized_url?: string | null;
  /** Status of normalize job: pending, normalizing, completed, or failed. */
  normalization_status?: string | null;
  /** Progress or error message from normalize callback (e.g. "Downloading", "Normalizing", "Uploading"). */
  normalization_message?: string | null;
  /** Display aspect ratio (width/height) captured from the upload, including SAR. */
  source_display_aspect?: number | null;
  /** When true, this item is featured on the artist's discoverable profile. */
  show_on_profile?: boolean;
};

type VideoGridProps = {
  videos: Video[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSilentRefresh: () => void;
  onOpenUploadModal: () => void;
  selectMode?: boolean;
  selectedIds?: ReadonlySet<string>;
  onSelectedChange?: (id: string, selected: boolean) => void;
};

export function VideoGrid({
  videos,
  isLoading,
  error,
  onRefresh,
  onSilentRefresh,
  onOpenUploadModal,
  selectMode = false,
  selectedIds,
  onSelectedChange,
}: VideoGridProps) {
  const {
    pendingJobs,
    deleteDialog,
    deleteWatermarkedDialog,
    shareDialog,
    setShareDialog,
    watermarkStartNotification,
    setWatermarkStartNotification,
    videoPlayer,
    isOpeningVideo,
    handleVerificationComplete,
    handleVideoClick,
    handleClosePlayer,
    handleDeleteWatermarkedClick,
    handleDeleteWatermarkedCancel,
    handleDeleteWatermarkedConfirm,
    handleDownloadOriginal,
    handleDownloadEnvelope,
    handleCreateWatermark,
    handleRetryNormalize,
    retryingNormalizeId,
    handleDeleteClick,
    handleDeleteCancel,
    handleDeleteConfirm,
  } = useVideoActions({videos, onRefresh, onSilentRefresh});

  // Loading state
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-8">
        <LoadingSpinner size="lg" />
        <p className="mt-4 text-gray-500 dark:text-gray-400">Loading videos...</p>
      </div>
    );
  }

  // Error state (before empty — failed fetch must not look like "no videos")
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center bg-white dark:bg-gray-800 rounded-lg shadow">
        <h2 className="text-xl font-semibold text-red-500 mb-2">Error loading videos</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-6">{error}</p>
        <Button onClick={onRefresh} variant="outline">
          <RefreshCwIcon className="mr-2 h-4 w-4" />
          Try again
        </Button>
      </div>
    );
  }

  // Empty state when no videos are available
  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center bg-white dark:bg-gray-800 rounded-lg shadow">
        <div className="mb-4 p-4 bg-gray-100 dark:bg-gray-700 rounded-full">
          <UploadIcon className="h-8 w-8 text-gray-400" />
        </div>
        <h2 className="text-xl font-semibold mb-2">No videos yet</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-md">
          Upload your first video to get started. You can upload MP4, MOV, AVI, or WEBM files up to 500MB.
        </p>
        <Button onClick={onOpenUploadModal}>
          <UploadIcon className="mr-2 h-4 w-4" />
          Upload your first video
        </Button>
      </div>
    );
  }

  // Video pairs grid - responsive flex layout
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-6 justify-start">
        {videos.map((video) => (
          <Card key={video.id} className="overflow-hidden flex-shrink-0 w-fit min-w-0">
            <CardContent className="p-4">
              <div className="mb-3 flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {selectMode ? (
                      <input
                        type="checkbox"
                        checked={selectedIds?.has(video.id) ?? false}
                        disabled={!(video.status === "processed" && video.processed_url)}
                        onChange={(e) => onSelectedChange?.(video.id, e.target.checked)}
                        aria-label={`Select ${displayFileName(video.filename)}`}
                      />
                    ) : null}
                    <h3 className="font-medium text-lg truncate max-w-[450px]" title={displayFileName(video.filename)}>
                      {displayFileName(video.filename)}
                    </h3>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Uploaded {new Date(video.upload_date).toLocaleDateString()}
                  </p>
                  <VideoProcessingStatus video={video} pendingJob={pendingJobs[video.id]} />
                  <DescriptionEditor kind="video" id={video.id} value={video.description} onSaved={() => onSilentRefresh()} />
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <MediaShareDropdown
                    mediaKind="video"
                    mediaId={video.id}
                    mediaFilename={displayFileName(video.filename)}
                    publicLinksEnabled={video.status === "processed" && Boolean(video.processed_url)}
                    onShareToViewer={() => setShareDialog({isOpen: true, video})}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                    onClick={() => handleDeleteClick(video)}
                    title={`Delete "${displayFileName(video.filename)}"`}>
                    <TrashIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Video pair container */}
              <div className="flex gap-4 justify-start items-start">
                {/* Original video */}
                <div className="space-y-2 flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Original</h4>
                    {(video.normalization_status === "pending" || video.normalization_status === "normalizing") && (
                      <span className="text-xs text-amber-600 dark:text-amber-400" title={video.normalization_message ?? undefined}>
                        {video.normalization_message ? `Preparing: ${video.normalization_message}` : "Preparing for streaming…"}
                      </span>
                    )}
                    {(video.normalization_status === "completed" || video.normalized_url) && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">Ready</span>
                    )}
                    {video.normalization_status === "failed" && !video.processed_url && (
                      <>
                        <span className="text-xs text-red-500 dark:text-red-400" title={video.normalization_message ?? undefined}>
                          {video.normalization_message ? `Preparation failed: ${video.normalization_message}` : "Preparation failed"}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={retryingNormalizeId === video.id}
                          onClick={() => void handleRetryNormalize(video)}>
                          {retryingNormalizeId === video.id ? "Retrying…" : "Retry preparation"}
                        </Button>
                      </>
                    )}
                  </div>
                  <div
                    className="w-60 max-w-[240px] aspect-video relative bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => handleVideoClick(video, "original")}>
                    {(video.original_url || video.normalized_url) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute top-1 left-1 h-7 w-7 rounded-full bg-white/80 hover:bg-white shadow-sm z-10"
                        title="Download original upload"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDownloadOriginal(video);
                        }}>
                        <Download className="h-3 w-3" />
                      </Button>
                    )}
                    {isOpeningVideo === video.id && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40 z-10">
                        <LoadingSpinner size="sm" />
                      </div>
                    )}
                    {video.preview_thumbnail_data ? (
                      <DisplayAspectThumbnail
                        src={video.preview_thumbnail_data}
                        alt={`${displayFileName(video.filename)} - Browser Generated Preview`}
                        sourceDisplayAspect={video.source_display_aspect}
                      />
                    ) : video.original_thumbnail_url &&
                      !video.original_thumbnail_url.includes("placeholder-video-thumbnail") ? (
                      <Image
                        src={video.original_thumbnail_url}
                        alt={`${displayFileName(video.filename)} - Server Thumbnail`}
                        className="object-cover"
                        fill
                        sizes="240px"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gray-200 dark:bg-gray-700">
                        <span className="text-gray-400 text-xs">No preview</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Watermarked version */}
                <div className="space-y-2 flex-shrink-0">
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Watermarked</h4>
                  <div className="w-60 max-w-[240px] aspect-video relative bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden">
                    {/* Always-visible icon button to (re)create watermarked version; disabled while normalizing */}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute top-1 right-1 h-7 w-7 rounded-full bg-white/80 hover:bg-white shadow-sm z-10 disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed"
                      title={
                        video.normalization_status === "pending" || video.normalization_status === "normalizing"
                          ? "Video is being prepared for streaming. Wait for preparation to complete before adding a watermark."
                          : "Create or refresh watermarked version"
                      }
                      disabled={
                        video.normalization_status === "pending" || video.normalization_status === "normalizing"
                      }
                      onClick={() => handleCreateWatermark(video)}>
                      <QrCode className="h-3 w-3" />
                    </Button>

                    {video.status === "processed" && video.processed_url && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute top-1 left-1 h-7 w-7 rounded-full bg-white/80 hover:bg-white shadow-sm z-10"
                        title="Download watermarked video"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDownloadEnvelope(video, "watermarked");
                        }}>
                        <Download className="h-3 w-3" />
                      </Button>
                    )}

                    {/* Delete watermarked video button - only shown when watermarked version is available */}
                    {video.status === "processed" && video.processed_url && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute bottom-1 right-1 h-7 w-7 rounded-full bg-white/80 hover:bg-white shadow-sm z-10 text-gray-600 hover:text-red-500"
                        title="Delete watermarked video"
                        onClick={(e) => {
                          e.stopPropagation(); // Prevent triggering video play
                          handleDeleteWatermarkedClick(video);
                        }}>
                        <TrashIcon className="h-3 w-3" />
                      </Button>
                    )}

                    {video.status === "processed" &&
                    (video.processed_thumbnail_url ||
                      video.preview_thumbnail_data ||
                      (video.original_thumbnail_url &&
                        !video.original_thumbnail_url.includes("placeholder-video-thumbnail"))) ? (
                      <div
                        className="w-full h-full cursor-pointer hover:opacity-90 transition-opacity"
                        onClick={() => handleVideoClick(video, "watermarked")}>
                        {video.processed_thumbnail_url ? (
                          <Image
                            src={video.processed_thumbnail_url}
                            alt={`${displayFileName(video.filename)} - Watermarked`}
                            className="object-cover"
                            fill
                            sizes="240px"
                          />
                        ) : video.preview_thumbnail_data ? (
                          <DisplayAspectThumbnail
                            src={video.preview_thumbnail_data}
                            alt={`${displayFileName(video.filename)} - Watermarked Preview`}
                            sourceDisplayAspect={video.source_display_aspect}
                          />
                        ) : (
                          <Image
                            src={video.original_thumbnail_url as string}
                            alt={`${displayFileName(video.filename)} - Watermarked`}
                            className="object-cover"
                            fill
                            sizes="240px"
                          />
                        )}
                      </div>
                    ) : video.status !== "processed" &&
                      (video.status === "processing" || (!video.processed_url && pendingJobs[video.id])) &&
                      !pendingJobs[video.id]?.failed ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gray-200 dark:bg-gray-700 animate-pulse px-2">
                        <LoadingSpinner size="sm" />
                        <span className="text-gray-700 dark:text-gray-300 text-xs mt-2 text-center leading-snug">
                          {resolveWatermarkProgress(
                            pendingJobs[video.id]?.message ?? "Processing…",
                            pendingJobs[video.id]?.segmentsDone,
                            pendingJobs[video.id]?.segmentsTotal,
                          )?.label ??
                            pendingJobs[video.id]?.message ??
                            "Processing…"}
                        </span>
                      </div>
                    ) : video.status === "failed" || pendingJobs[video.id]?.failed ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-red-50 dark:bg-red-900/20">
                        <span className="text-red-500 text-xs text-center font-medium">Processing failed</span>
                        {(() => {
                          const failMessage = pendingJobs[video.id]?.message;
                          return failMessage ? (
                            <span className="text-red-600 dark:text-red-400 text-xs mt-1 text-center px-2 line-clamp-2">
                              {failMessage.length > 64 ? `${failMessage.substring(0, 64)}...` : failMessage}
                            </span>
                          ) : null;
                        })()}
                      </div>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gray-200 dark:bg-gray-700">
                        <span className="text-gray-400 text-xs text-center mb-2">
                          {video.normalization_status === "pending" || video.normalization_status === "normalizing"
                            ? "Pre-processing"
                            : "No watermarked version"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Delete confirmation dialog */}
      <DeleteConfirmDialog
        isOpen={deleteDialog.isOpen}
        onClose={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
        videoFilename={deleteDialog.video?.filename || ""}
        isDeleting={deleteDialog.isDeleting}
      />

      {/* Delete watermarked video confirmation dialog */}
      <DeleteWatermarkedConfirmDialog
        isOpen={deleteWatermarkedDialog.isOpen}
        onClose={handleDeleteWatermarkedCancel}
        onConfirm={handleDeleteWatermarkedConfirm}
        assetKind="video"
        assetFilename={deleteWatermarkedDialog.video?.filename || ""}
        isDeleting={deleteWatermarkedDialog.isDeleting}
      />

      {/* Share-to-viewer dialog (one-time transfer link) */}
      <ShareTransferDialog
        isOpen={shareDialog.isOpen}
        onClose={() => setShareDialog({isOpen: false, video: null})}
        assetKind="video"
        assetId={shareDialog.video?.id ?? null}
        assetFilename={shareDialog.video?.filename ?? ""}
      />

      {/* Watermark start notification */}
      <WatermarkStartNotification
        isOpen={watermarkStartNotification.isOpen}
        onClose={() => setWatermarkStartNotification({ isOpen: false, videoFilename: "" })}
        videoFilename={watermarkStartNotification.videoFilename}
      />

      {/* Video player */}
      {videoPlayer.videoUrl && (
        <VideoPlayer
          videoUrl={videoPlayer.videoUrl ?? ""}
          videoId={videoPlayer.videoId}
          onClose={handleClosePlayer}
          isOpen={videoPlayer.isOpen}
          enableFrameAnalysis={videoPlayer.enableFrameAnalysis}
          verificationStatus={videoPlayer.verificationStatus}
          verifiedUserId={videoPlayer.verifiedUserId}
          onVerificationComplete={handleVerificationComplete}
          displayAspectRatio={videoPlayer.displayAspectRatio}
        />
      )}
    </div>
  );
}
