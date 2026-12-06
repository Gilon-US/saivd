"use client";
import {Card, CardContent} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {UploadIcon, RefreshCwIcon, TrashIcon, Download, QrCode} from "lucide-react";
import {MediaShareDropdown} from "@/components/media/MediaShareDropdown";
import Image from "next/image";
import {useToast} from "@/hooks/useToast";
import {LoadingSpinner} from "@/components/ui/loading-spinner";
import {DeleteConfirmDialog} from "./DeleteConfirmDialog";
import {DownloadChoiceDialog} from "./DownloadChoiceDialog";
import {DeleteWatermarkedConfirmDialog} from "./DeleteWatermarkedConfirmDialog";
import {ShareTransferDialog} from "./ShareTransferDialog";
import {WatermarkStartNotification} from "./WatermarkStartNotification";
import {VideoPlayer} from "./VideoPlayer";
import {useState, useEffect, useRef, useCallback, useMemo} from "react";
import {probeDisplayAspectFromUrl} from "@/lib/video-display-aspect";
import {resolveWatermarkProgress} from "@/lib/watermark-progress";
import {VideoProcessingStatus} from "./VideoProcessingStatus";

export type Video = {
  id: string;
  filename: string;
  original_url: string;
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
};

type VideoGridProps = {
  videos: Video[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSilentRefresh: () => void;
  onOpenUploadModal: () => void;
};

export function VideoGrid({videos, isLoading, error, onRefresh, onSilentRefresh, onOpenUploadModal}: VideoGridProps) {
  const {toast} = useToast();
  const [pendingJobs, setPendingJobs] = useState<
    Record<
      string,
      {
        message: string | null;
        /** Job ID from watermark service; used to correlate with queue_status for progress updates. */
        jobId?: string | null;
        /** True when queue_status reported this job as failed. */
        failed?: boolean;
        segmentsDone?: number | null;
        segmentsTotal?: number | null;
      }
    >
  >({});
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    video: Video | null;
    isDeleting: boolean;
  }>({
    isOpen: false,
    video: null,
    isDeleting: false,
  });

  const [deleteWatermarkedDialog, setDeleteWatermarkedDialog] = useState<{
    isOpen: boolean;
    video: Video | null;
    isDeleting: boolean;
  }>({
    isOpen: false,
    video: null,
    isDeleting: false,
  });

  // Cross-app share-to-viewer dialog. Single video at a time (v1).
  const [shareDialog, setShareDialog] = useState<{isOpen: boolean; video: Video | null}>({
    isOpen: false,
    video: null,
  });

  const [watermarkStartNotification, setWatermarkStartNotification] = useState<{
    isOpen: boolean;
    videoFilename: string;
  }>({
    isOpen: false,
    videoFilename: "",
  });

  const [videoPlayer, setVideoPlayer] = useState<{
    isOpen: boolean;
    videoUrl: string | null;
    videoId: string | null;
    enableFrameAnalysis: boolean;
    verificationStatus: "verifying" | "verified" | "failed" | null;
    verifiedUserId: string | null;
    displayAspectRatio: number | null;
  }>({
    isOpen: false,
    videoUrl: null,
    videoId: null,
    enableFrameAnalysis: false,
    verificationStatus: null,
    verifiedUserId: null,
    displayAspectRatio: null,
  });

  const [isOpeningVideo, setIsOpeningVideo] = useState<string | null>(null);
  const [downloadChoice, setDownloadChoice] = useState<{video: Video; variant: "upload" | "watermarked"} | null>(null);
  const [downloadChoiceBusy, setDownloadChoiceBusy] = useState(false);
  const handleVerificationComplete = useCallback((status: "verified" | "failed", userId: string | null) => {
    console.log("[VideoGrid] Verification result received from VideoPlayer", {status, userId});
    setVideoPlayer((prev) => ({
      ...prev,
      verificationStatus: status,
      verifiedUserId: userId,
    }));
  }, []);

  const probeDisplayAspectFromUpload = async (video: Video): Promise<number | null> => {
    try {
      const response = await fetch(`/api/videos/${video.id}/play?variant=upload`);
      const data = await response.json();
      if (!response.ok || !data.success || !data.data?.playbackUrl) {
        return null;
      }
      return await probeDisplayAspectFromUrl(data.data.playbackUrl);
    } catch (error) {
      console.warn("[VideoGrid] Failed to probe display aspect from upload", {videoId: video.id, error});
      return null;
    }
  };

  const resolveDisplayAspectRatio = async (
    video: Video,
    playPayload?: {sourceDisplayAspect?: number | null},
  ): Promise<number | null> => {
    const fromPlay =
      typeof playPayload?.sourceDisplayAspect === "number" && playPayload.sourceDisplayAspect > 0
        ? playPayload.sourceDisplayAspect
        : null;
    if (fromPlay) return fromPlay;

    if (video.source_display_aspect && video.source_display_aspect > 0) {
      return video.source_display_aspect;
    }

    return probeDisplayAspectFromUpload(video);
  };

  const handleVideoClick = async (video: Video, variant: "original" | "watermarked" = "original") => {
    try {
      setIsOpeningVideo(video.id);
      console.log("[VideoGrid] Opening video for playback", {
        videoId: video.id,
        variant,
      });
      const response = await fetch(`/api/videos/${video.id}/play?variant=${variant}`);
      const data = await response.json();
      if (!response.ok || !data.success || !data.data?.playbackUrl) {
        throw new Error(data.error?.message || "Failed to generate playback URL");
      }

      const displayAspectRatio = await resolveDisplayAspectRatio(video, data.data);
      console.log("[VideoGrid] Playback display aspect", {
        videoId: video.id,
        variant,
        displayAspectRatio,
      });

      // For watermarked videos, open player in "verifying" state; frontend verification runs in VideoPlayer
      if (variant === "watermarked") {
        console.log("[VideoGrid] Opened watermarked video for playback – verification will run in VideoPlayer", {
          videoId: video.id,
          playbackUrl: data.data.playbackUrl?.slice(0, 60),
          enableFrameAnalysis: true,
          verificationStatus: "verifying",
        });
        setVideoPlayer({
          isOpen: true,
          videoUrl: data.data.playbackUrl,
          videoId: video.id,
          enableFrameAnalysis: true,
          verificationStatus: "verifying",
          verifiedUserId: null,
          displayAspectRatio,
        });
      } else {
            // Original videos don't need verification
            setVideoPlayer({
              isOpen: true,
              videoUrl: data.data.playbackUrl,
              videoId: video.id,
              enableFrameAnalysis: false,
              verificationStatus: null,
              verifiedUserId: null,
              displayAspectRatio,
            });
      }
    } catch (error) {
      console.error("Error opening video:", error);
      toast({
        title: "Unable to play video",
        description:
          error instanceof Error ? error.message : "There was a problem generating a playback URL. Please try again.",
        variant: "error",
      });
    } finally {
      setIsOpeningVideo(null);
    }
  };

  const handleClosePlayer = () => {
    setVideoPlayer({
      isOpen: false,
      videoUrl: null,
      videoId: null,
      enableFrameAnalysis: false,
      verificationStatus: null,
      verifiedUserId: null,
      displayAspectRatio: null,
    });
  };

  const handleDeleteWatermarkedClick = (video: Video) => {
    // Check if watermarked version exists
    if (!video.processed_url || video.status !== "processed") {
      toast({
        title: "Delete unavailable",
        description: "Watermarked version is not available for deletion.",
        variant: "error",
      });
      return;
    }

    setDeleteWatermarkedDialog({
      isOpen: true,
      video,
      isDeleting: false,
    });
  };

  const handleDeleteWatermarkedCancel = () => {
    setDeleteWatermarkedDialog({
      isOpen: false,
      video: null,
      isDeleting: false,
    });
  };

  const handleDeleteWatermarkedConfirm = async () => {
    if (!deleteWatermarkedDialog.video) return;

    setDeleteWatermarkedDialog((prev) => ({...prev, isDeleting: true}));

    try {
      const response = await fetch(`/api/videos/${deleteWatermarkedDialog.video.id}/watermarked`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to delete watermarked video");
      }

      toast({
        title: "Watermarked video deleted",
        description: `Watermarked version of "${deleteWatermarkedDialog.video.filename}" has been deleted successfully.`,
        variant: "success",
      });

      // Clear this video from pending jobs so the card shows empty state, not "Completed"
      const deletedVideoId = deleteWatermarkedDialog.video.id;
      setPendingJobs((prev) => {
        const next = {...prev};
        delete next[deletedVideoId];
        return next;
      });

      // Close dialog and refresh the grid
      setDeleteWatermarkedDialog({
        isOpen: false,
        video: null,
        isDeleting: false,
      });

      onRefresh();
    } catch (error) {
      console.error("Error deleting watermarked video:", error);
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Failed to delete watermarked video. Please try again.",
        variant: "error",
      });

      setDeleteWatermarkedDialog((prev) => ({...prev, isDeleting: false}));
    }
  };

  const handleDownloadWatermarked = async (video: Video) => {
    try {
      // Check if watermarked version exists
      if (!video.processed_url || video.status !== "processed") {
        toast({
          title: "Download unavailable",
          description: "Watermarked version is not available for download.",
          variant: "error",
        });
        return;
      }

      // Show loading toast
      toast({
        title: "Preparing download",
        description: `Generating download link for "${video.filename}"...`,
      });

      // Get presigned URL for watermarked video
      const response = await fetch(`/api/videos/${video.id}/play?variant=watermarked`);
      const data = await response.json();

      if (!response.ok || !data.success || !data.data?.playbackUrl) {
        throw new Error(data.error?.message || "Failed to generate download URL");
      }

      const presignedUrl = data.data.playbackUrl;

      // Fetch the video file as a blob
      const videoResponse = await fetch(presignedUrl);
      if (!videoResponse.ok) {
        throw new Error("Failed to fetch video file");
      }

      const blob = await videoResponse.blob();

      // Create object URL from blob
      const blobUrl = URL.createObjectURL(blob);

      // Create temporary anchor element for download
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = video.filename.replace(/\.[^/.]+$/, "-watermarked.mp4"); // Add -watermarked suffix
      document.body.appendChild(anchor);
      anchor.click();

      // Cleanup
      document.body.removeChild(anchor);
      URL.revokeObjectURL(blobUrl);

      // Show success toast
      toast({
        title: "Download started",
        description: `Downloading "${video.filename}"...`,
        variant: "success",
      });
    } catch (error) {
      console.error("Error downloading watermarked video:", error);
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Failed to download video. Please try again.",
        variant: "error",
      });
    }
  };

  const handleDownloadOriginal = async (video: Video) => {
    try {
      if (!video.original_url) {
        toast({
          title: "Download unavailable",
          description: "Original upload is not available for download.",
          variant: "error",
        });
        return;
      }

      toast({
        title: "Preparing download",
        description: `Generating download link for "${video.filename}"...`,
      });

      const response = await fetch(`/api/videos/${video.id}/play?variant=upload`);
      const data = await response.json();

      if (!response.ok || !data.success || !data.data?.playbackUrl) {
        throw new Error(data.error?.message || "Failed to generate download URL");
      }

      const presignedUrl = data.data.playbackUrl;
      const videoResponse = await fetch(presignedUrl);
      if (!videoResponse.ok) {
        throw new Error("Failed to fetch video file");
      }

      const blob = await videoResponse.blob();
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = video.filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(blobUrl);

      toast({
        title: "Download started",
        description: `Downloading "${video.filename}"...`,
        variant: "success",
      });
    } catch (error) {
      console.error("Error downloading original upload:", error);
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Failed to download video. Please try again.",
        variant: "error",
      });
    }
  };

  const handleDownloadEnvelope = async (video: Video, variant: "upload" | "watermarked") => {
    try {
      toast({
        title: "Preparing download",
        description: `Preparing a blurred encrypted copy of "${video.filename}"...`,
      });

      const response = await fetch(`/api/videos/${video.id}/envelope?variant=${variant}`);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error?.message || "Failed to prepare the encrypted download");
      }

      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const stem = video.filename.replace(/\.[^/.]+$/, "") || "video";
      anchor.href = blobUrl;
      anchor.download = variant === "watermarked" ? `${stem}-watermarked.saivd` : `${stem}.saivd`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(blobUrl);

      toast({
        title: "Download started",
        description: anchor.download,
        variant: "success",
      });
    } catch (error) {
      console.error("Error downloading encrypted video:", error);
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Failed to download video. Please try again.",
        variant: "error",
      });
    }
  };

  const runDownloadChoice = async (kind: "standard" | "blurred") => {
    if (!downloadChoice) return;
    const {video, variant} = downloadChoice;
    setDownloadChoiceBusy(true);
    try {
      if (kind === "standard") {
        if (variant === "watermarked") await handleDownloadWatermarked(video);
        else await handleDownloadOriginal(video);
      } else {
        await handleDownloadEnvelope(video, variant);
      }
    } finally {
      setDownloadChoiceBusy(false);
      setDownloadChoice(null);
    }
  };

  const handleCreateWatermark = async (video: Video) => {
    toast({
      title: "Creating watermarked version",
      description: `Starting watermark process for "${video.filename}"`,
    });

    try {
      const response = await fetch(`/api/videos/${video.id}/watermark`, {
        method: "POST",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to create watermarked video");
      }

      const initialMessage: string | null = data.data?.message ?? null;
      const jobId = data.data?.jobId != null ? String(data.data.jobId) : null;

      setPendingJobs((prev) => ({
        ...prev,
        [video.id]: {
          message: initialMessage,
          jobId,
        },
      }));

      // Show notification modal
      setWatermarkStartNotification({
        isOpen: true,
        videoFilename: video.filename,
      });

      // Refresh the video list so the status is updated to processing
      onRefresh();
    } catch (error) {
      console.error("Error creating watermarked version:", error);
      toast({
        title: "Watermark failed",
        description: error instanceof Error ? error.message : "Failed to create watermarked video. Please try again.",
        variant: "error",
      });
    }
  };

  // Poll internal watermark status endpoint every 2 seconds whenever the video
  // list is visible. If the status route reports completed jobs, refresh the videos
  // so any processing/completed states are reflected.
  // Use a ref to access current videos without causing effect re-runs
  const videosRef = useRef(videos);
  useEffect(() => {
    videosRef.current = videos;
  }, [videos]);

  const needsStatusPolling = useMemo(() => {
    const hasActiveVideos = videos.some(
      (v) =>
        v.status === "processing" ||
        v.normalization_status === "pending" ||
        v.normalization_status === "normalizing",
    );
    const hasPendingJobs = Object.keys(pendingJobs).length > 0;
    return hasActiveVideos || hasPendingJobs;
  }, [videos, pendingJobs]);

  // Ref so the setState updater always reads the latest poll result (avoids stale closure)
  const latestPollJobsRef = useRef<
    { jobId?: string | null; status?: string | null; message?: string | null; pathKey?: string | null; videoId?: string | number | null; segmentsDone?: number | null; segmentsTotal?: number | null }[]
  >([]);

  useEffect(() => {
    if (!needsStatusPolling) return;

    let isCancelled = false;
    let intervalId: NodeJS.Timeout | null = null;

    const poll = async () => {
      if (isCancelled) return;

      try {
        const response = await fetch("/api/videos/watermark/status");
        if (!response.ok || isCancelled) return;

        const json = await response.json();
        if (!json.success || !json.data?.jobs || isCancelled) return;

        const jobs = json.data.jobs as typeof latestPollJobsRef.current;
        latestPollJobsRef.current = jobs;

        // Update pendingJobs with messages from status polling.
        // Match jobs to videos by: 1) videoId (primary), 2) pathKey, 3) jobId, 4) queue order fallback.
        setPendingJobs((prevPendingJobs) => {
          const currentVideos = videosRef.current;
          const jobs = latestPollJobsRef.current;
          const updatedPendingJobs: typeof prevPendingJobs = {...prevPendingJobs};
          let hasUpdates = false;

          const jobIdStr = (j: { jobId?: string | null }) => (j.jobId != null ? String(j.jobId) : null);

          // Jobs without pathKey (processing or failed) we may match by jobId or by queue order
          const processingOrFailedJobsWithoutPath = jobs.filter((j) => {
            const s = (j.status ?? "").toLowerCase();
            return (s === "processing" || s === "failed") && !j.pathKey;
          });
          const processingVideos = currentVideos
            .filter((v) => v.status === "processing")
            .sort((a, b) => {
              const aAt = (a as Video & { updated_at?: string }).updated_at ?? a.upload_date ?? a.id;
              const bAt = (b as Video & { updated_at?: string }).updated_at ?? b.upload_date ?? b.id;
              return aAt.localeCompare(bAt) || a.id.localeCompare(b.id);
            });

          for (const job of jobs) {
            const statusLower = (job.status ?? "").toLowerCase();
            const isHandledStatus =
              statusLower === "processing" ||
              statusLower === "success" ||
              statusLower === "completed" ||
              statusLower === "failed";
            if (!isHandledStatus) continue;

            const raw = job.videoId;
            const videoIdStr =
              raw != null && String(raw).trim() !== "" ? String(raw).trim() : null;

            const isFailed = statusLower === "failed";
            const isSuccess = statusLower === "success" || statusLower === "completed";

            // Primary: update by video id key when API returns videoId (no need for video to be in current list)
            if (videoIdStr) {
              if (isSuccess) {
                if (updatedPendingJobs[videoIdStr]) {
                  delete updatedPendingJobs[videoIdStr];
                  hasUpdates = true;
                }
                continue;
              }
              updatedPendingJobs[videoIdStr] = {
                message: job.message ?? null,
                jobId: jobIdStr(job) ?? prevPendingJobs[videoIdStr]?.jobId ?? undefined,
                failed: isFailed ? true : prevPendingJobs[videoIdStr]?.failed,
                segmentsDone: job.segmentsDone ?? null,
                segmentsTotal: job.segmentsTotal ?? null,
              };
              hasUpdates = true;
              continue;
            }

            // Fallback: resolve matchingVideo when no videoId
            let matchingVideo: Video | undefined;
            if (job.pathKey) {
              const originalKey = job.pathKey.replace(/-watermarked(\.[^./]+)$/, "$1");
              matchingVideo = currentVideos.find((v) => v.original_url === originalKey);
            }
            if (!matchingVideo && jobIdStr(job)) {
              matchingVideo = currentVideos.find((v) => prevPendingJobs[v.id]?.jobId === String(job.jobId));
            }
            if (!matchingVideo && (statusLower === "processing" || statusLower === "failed")) {
              const jobIndex = processingOrFailedJobsWithoutPath.indexOf(job);
              if (jobIndex >= 0 && jobIndex < processingVideos.length) {
                matchingVideo = processingVideos[jobIndex];
              }
            }

            if (matchingVideo) {
              if (isSuccess) {
                if (updatedPendingJobs[matchingVideo.id]) {
                  delete updatedPendingJobs[matchingVideo.id];
                  hasUpdates = true;
                }
                continue;
              }
              updatedPendingJobs[matchingVideo.id] = {
                message: job.message ?? null,
                jobId: jobIdStr(job) ?? prevPendingJobs[matchingVideo.id]?.jobId ?? undefined,
                failed: isFailed ? true : prevPendingJobs[matchingVideo.id]?.failed,
                segmentsDone: job.segmentsDone ?? null,
                segmentsTotal: job.segmentsTotal ?? null,
              };
              hasUpdates = true;
            }
          }

          // Drop leftovers for videos already finished in the DB (Redis may still list success jobs).
          for (const video of currentVideos) {
            if (
              (video.status === "processed" || Boolean(video.processed_url)) &&
              updatedPendingJobs[video.id]
            ) {
              delete updatedPendingJobs[video.id];
              hasUpdates = true;
            }
          }

          // When we have job data, always return new state so React reliably re-renders
          if (jobs.length > 0) return updatedPendingJobs;
          return hasUpdates ? updatedPendingJobs : prevPendingJobs;
        });

        // Check if any jobs are completed or if videos were updated
        const hasCompletedJobs = json.data.hasCompletedJobs ?? false;
        const videosUpdated = json.data.videosUpdated ?? 0;

        // Also check if any videos are currently in "processing" (watermark) or normalizing state
        const currentVideos = videosRef.current;
        const hasProcessingVideos = currentVideos.some((v) => v.status === "processing");
        const hasNormalizingVideos = currentVideos.some(
          (v) => v.normalization_status === "pending" || v.normalization_status === "normalizing"
        );

        // Refresh if:
        // 1. There are completed jobs (which means videos might have been updated)
        // 2. Videos were actually updated in this poll
        // 3. There are processing videos (watermark) – to check for status changes
        // 4. There are videos normalizing – so normalization callbacks’ DB updates show in the UI
        if ((hasCompletedJobs || videosUpdated > 0 || hasProcessingVideos || hasNormalizingVideos) && !isCancelled) {
          console.log("[VideoGrid] Refreshing videos after status poll", {
            hasCompletedJobs,
            videosUpdated,
            hasProcessingVideos,
            hasNormalizingVideos,
          });
          onSilentRefresh();
        }
      } catch (error) {
        if (!isCancelled) {
          console.error("Error polling watermark status:", error);
        }
      }
    };

    // Initial poll immediately, then every 2 seconds
    void poll();
    intervalId = setInterval(() => {
      void poll();
    }, 2000);

    return () => {
      isCancelled = true;
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };
  }, [needsStatusPolling, onSilentRefresh]);

  const handleDeleteClick = (video: Video) => {
    setDeleteDialog({
      isOpen: true,
      video,
      isDeleting: false,
    });
  };

  const handleDeleteCancel = () => {
    setDeleteDialog({
      isOpen: false,
      video: null,
      isDeleting: false,
    });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteDialog.video) return;

    setDeleteDialog((prev) => ({...prev, isDeleting: true}));

    try {
      const response = await fetch(`/api/videos/${deleteDialog.video.id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Video deleted",
          description: `"${deleteDialog.video.filename}" has been deleted successfully.`,
        });

        // Close dialog and refresh the grid
        setDeleteDialog({
          isOpen: false,
          video: null,
          isDeleting: false,
        });

        onRefresh();
      } else {
        throw new Error(data.error?.message || "Failed to delete video");
      }
    } catch (error) {
      console.error("Error deleting video:", error);
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Failed to delete video. Please try again.",
        variant: "error",
      });

      setDeleteDialog((prev) => ({...prev, isDeleting: false}));
    }
  };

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
                  <h3 className="font-medium text-lg truncate max-w-[450px]" title={video.filename}>
                    {video.filename}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Uploaded {new Date(video.upload_date).toLocaleDateString()}
                  </p>
                  <VideoProcessingStatus video={video} pendingJob={pendingJobs[video.id]} />
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <MediaShareDropdown
                    mediaKind="video"
                    mediaId={video.id}
                    mediaFilename={video.filename}
                    publicLinksEnabled={video.status === "processed" && Boolean(video.processed_url)}
                    onShareToViewer={() => setShareDialog({isOpen: true, video})}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                    onClick={() => handleDeleteClick(video)}
                    title={`Delete "${video.filename}"`}>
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
                    {video.normalization_status === "failed" && (
                      <span className="text-xs text-red-500 dark:text-red-400" title={video.normalization_message ?? undefined}>
                        {video.normalization_message ? `Preparation failed: ${video.normalization_message}` : "Preparation failed"}
                      </span>
                    )}
                  </div>
                  <div
                    className="w-60 max-w-[240px] aspect-video relative bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => handleVideoClick(video, "original")}>
                    {video.original_url && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute top-1 left-1 h-7 w-7 rounded-full bg-white/80 hover:bg-white shadow-sm z-10"
                        title="Download original upload"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDownloadChoice({video, variant: "upload"});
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
                      // Using <img> for base64 data URLs is appropriate since Next.js Image component
                      // is designed for external URLs and file paths, not data URLs
                      // Use object-contain to preserve aspect ratio without stretching
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={video.preview_thumbnail_data}
                        alt={`${video.filename} - Browser Generated Preview`}
                        className="object-contain w-full h-full"
                      />
                    ) : video.original_thumbnail_url &&
                      !video.original_thumbnail_url.includes("placeholder-video-thumbnail") ? (
                      <Image
                        src={video.original_thumbnail_url}
                        alt={`${video.filename} - Server Thumbnail`}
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
                          setDownloadChoice({video, variant: "watermarked"});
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
                            alt={`${video.filename} - Watermarked`}
                            className="object-cover"
                            fill
                            sizes="240px"
                          />
                        ) : video.preview_thumbnail_data ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={video.preview_thumbnail_data}
                            alt={`${video.filename} - Watermarked Preview`}
                            className="object-contain w-full h-full"
                          />
                        ) : (
                          <Image
                            src={video.original_thumbnail_url as string}
                            alt={`${video.filename} - Watermarked`}
                            className="object-cover"
                            fill
                            sizes="240px"
                          />
                        )}
                      </div>
                    ) : video.status !== "processed" &&
                      !video.processed_url &&
                      (video.status === "processing" || pendingJobs[video.id]) &&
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

      <DownloadChoiceDialog
        isOpen={downloadChoice !== null}
        filename={downloadChoice?.video.filename || ""}
        versionLabel={downloadChoice?.variant === "watermarked" ? "Watermarked version" : "Original upload"}
        isPreparing={downloadChoiceBusy}
        onClose={() => {
          if (!downloadChoiceBusy) setDownloadChoice(null);
        }}
        onStandard={() => {
          void runDownloadChoice("standard");
        }}
        onBlurred={() => {
          void runDownloadChoice("blurred");
        }}
      />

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
