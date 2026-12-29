"use client";

import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import type {Video} from "@/components/video/VideoGrid";
import {useToast} from "@/hooks/useToast";
import {probeDisplayAspectFromUrl} from "@/lib/video-display-aspect";
import {downloadBlob} from "@/lib/download-blob";
import {displayFileName} from "@/lib/display-file-name";

type PendingJob = {
  message: string | null;
  /** Job ID from watermark service; used to correlate with queue_status for progress updates. */
  jobId?: string | null;
  /** True when queue_status reported this job as failed. */
  failed?: boolean;
  segmentsDone?: number | null;
  segmentsTotal?: number | null;
};

type PollJob = {
  jobId?: string | null;
  status?: string | null;
  message?: string | null;
  pathKey?: string | null;
  videoId?: string | number | null;
  segmentsDone?: number | null;
  segmentsTotal?: number | null;
};

/**
 * Playback, watermark, polling, original/encrypted download, and delete for a video grid.
 * Creator and artist screens share this hook and keep their own markup.
 */
export function useVideoActions({
  videos,
  onRefresh,
  onSilentRefresh,
}: {
  videos: Video[];
  onRefresh: () => void;
  onSilentRefresh: () => void;
}) {
  const {toast} = useToast();
  const [pendingJobs, setPendingJobs] = useState<Record<string, PendingJob>>({});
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
  const [retryingNormalizeId, setRetryingNormalizeId] = useState<string | null>(null);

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
        description: `Watermarked version of "${displayFileName(deleteWatermarkedDialog.video.filename)}" has been deleted successfully.`,
        variant: "success",
      });

      const deletedVideoId = deleteWatermarkedDialog.video.id;
      setPendingJobs((prev) => {
        const next = {...prev};
        delete next[deletedVideoId];
        return next;
      });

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

  /** Download the original upload, or the normalized file when the original is gone. */
  const handleDownloadOriginal = async (video: Video) => {
    try {
      if (!video.original_url && !video.normalized_url) {
        toast({
          title: "Download unavailable",
          description: "Original upload is not available for download.",
          variant: "error",
        });
        return;
      }

      toast({
        title: "Preparing download",
        description: `Generating download link for "${displayFileName(video.filename)}"...`,
      });

      const response = await fetch(`/api/videos/${video.id}/play?variant=upload`);
      const data = await response.json();

      if (!response.ok || !data.success || !data.data?.playbackUrl) {
        throw new Error(data.error?.message || "Failed to generate download URL");
      }

      const videoResponse = await fetch(data.data.playbackUrl as string);
      if (!videoResponse.ok) {
        throw new Error("Failed to fetch video file");
      }

      const filename =
        (typeof data.data.downloadFilename === "string" && data.data.downloadFilename.trim()) ||
        video.filename.trim() ||
        "video";
      downloadBlob(await videoResponse.blob(), filename);

      toast({
        title: "Download started",
        description: displayFileName(filename),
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
        description: `Preparing a blurred encrypted copy of "${displayFileName(video.filename)}"...`,
      });

      const response = await fetch(`/api/videos/${video.id}/envelope?variant=${variant}`);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error?.message || "Failed to prepare the encrypted download");
      }

      const blob = await response.blob();
      const stem = video.filename.replace(/\.[^/.]+$/, "") || "video";
      const filename = variant === "watermarked" ? `${stem}-watermarked.saivd` : `${stem}.saivd`;
      downloadBlob(blob, filename);

      toast({
        title: "Download started",
        description: displayFileName(filename),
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

  const handleRetryNormalize = async (video: Video) => {
    if (video.normalization_status !== "failed" || retryingNormalizeId) return;
    setRetryingNormalizeId(video.id);
    try {
      const response = await fetch(`/api/videos/${video.id}/normalize`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        credentials: "include",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        throw new Error(data.error?.message || "Preparation could not be started");
      }
      toast({
        title: "Preparation restarted",
        description: `Preparing "${displayFileName(video.filename)}" for streaming.`,
      });
      onRefresh();
    } catch (error) {
      toast({
        title: "Preparation failed",
        description: error instanceof Error ? error.message : "Preparation could not be started. Please try again.",
        variant: "error",
      });
    } finally {
      setRetryingNormalizeId(null);
    }
  };

  const handleCreateWatermark = async (video: Video) => {
    toast({
      title: "Creating watermarked version",
      description: `Starting watermark process for "${displayFileName(video.filename)}"`,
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

      setWatermarkStartNotification({
        isOpen: true,
        videoFilename: video.filename,
      });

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

  const latestPollJobsRef = useRef<PollJob[]>([]);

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

        setPendingJobs((prevPendingJobs) => {
          const currentVideos = videosRef.current;
          const jobs = latestPollJobsRef.current;
          const updatedPendingJobs: typeof prevPendingJobs = {...prevPendingJobs};
          let hasUpdates = false;

          const jobIdStr = (j: {jobId?: string | null}) => (j.jobId != null ? String(j.jobId) : null);

          const processingOrFailedJobsWithoutPath = jobs.filter((j) => {
            const s = (j.status ?? "").toLowerCase();
            return (s === "processing" || s === "failed") && !j.pathKey;
          });
          const processingVideos = currentVideos
            .filter((v) => v.status === "processing")
            .sort((a, b) => {
              const aAt = (a as Video & {updated_at?: string}).updated_at ?? a.upload_date ?? a.id;
              const bAt = (b as Video & {updated_at?: string}).updated_at ?? b.upload_date ?? b.id;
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
            const videoIdStr = raw != null && String(raw).trim() !== "" ? String(raw).trim() : null;

            const isFailed = statusLower === "failed";
            const isSuccess = statusLower === "success" || statusLower === "completed";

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

          for (const video of currentVideos) {
            // Only clear when watermark finished. Re-watermark leaves processed_url set
            // while status is still "processing" — keep pendingJobs for progress UI.
            if (video.status === "processed" && updatedPendingJobs[video.id]) {
              delete updatedPendingJobs[video.id];
              hasUpdates = true;
            }
          }

          if (jobs.length > 0) return updatedPendingJobs;
          return hasUpdates ? updatedPendingJobs : prevPendingJobs;
        });

        const hasCompletedJobs = json.data.hasCompletedJobs ?? false;
        const videosUpdated = json.data.videosUpdated ?? 0;

        const currentVideos = videosRef.current;
        const hasProcessingVideos = currentVideos.some((v) => v.status === "processing");
        const hasNormalizingVideos = currentVideos.some(
          (v) => v.normalization_status === "pending" || v.normalization_status === "normalizing",
        );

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
          description: `"${displayFileName(deleteDialog.video.filename)}" has been deleted successfully.`,
        });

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

  return {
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
  };
}
