"use client";

import {useState} from "react";
import type {ImageRecord} from "@/hooks/useImages";
import {useToast} from "@/hooks/useToast";
import {downloadBlob} from "@/lib/download-blob";
import {imageOriginalDownloadUrl} from "@/lib/image-verification-url";
import {displayFileName} from "@/lib/display-file-name";

/** Watermark, original/encrypted download, and delete for one image card. */
export function useImageCardActions(
  image: ImageRecord,
  onDelete: (id: string) => Promise<void>,
  onRefresh: () => void,
) {
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isWatermarking, setIsWatermarking] = useState(false);
  const {toast} = useToast();

  const handleCreateWatermark = async () => {
    toast({
      title: "Creating watermarked version",
      description: `Starting watermark process for "${displayFileName(image.filename)}"`,
    });

    setIsWatermarking(true);
    try {
      const response = await fetch(`/api/images/${image.id}/watermark`, {method: "POST"});
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to create watermarked image");
      }

      toast({
        title: "Watermark complete",
        description: `"${displayFileName(image.filename)}" has been watermarked successfully.`,
        variant: "success",
      });
      onRefresh();
    } catch (error) {
      console.error("Error creating watermarked image:", error);
      toast({
        title: "Watermark failed",
        description: error instanceof Error ? error.message : "Failed to create watermarked image. Please try again.",
        variant: "error",
      });
      onRefresh();
    } finally {
      setIsWatermarking(false);
    }
  };

  const isProcessing = image.status === "processing" || isWatermarking;

  /** Download the original upload bytes in the source format (no .saivd encryption). */
  const handleDownloadOriginal = async () => {
    try {
      if (!image.original_url) {
        toast({
          title: "Download unavailable",
          description: "Original upload is not available for download.",
          variant: "error",
        });
        return;
      }

      toast({
        title: "Preparing download",
        description: `Preparing download for "${displayFileName(image.filename)}"...`,
      });

      const response = await fetch(imageOriginalDownloadUrl(image.id), {credentials: "include"});
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          (data as {error?: {message?: string}})?.error?.message || "Failed to download original file",
        );
      }

      const filename = image.filename.trim() || "image";
      downloadBlob(await response.blob(), filename);

      toast({
        title: "Download started",
        description: displayFileName(filename),
        variant: "success",
      });
    } catch (error) {
      console.error("Error downloading original upload:", error);
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Failed to download image. Please try again.",
        variant: "error",
      });
    }
  };

  const handleDownloadEnvelope = async (variant: "upload" | "watermarked") => {
    try {
      toast({
        title: "Preparing download",
        description: `Preparing a blurred encrypted copy of "${displayFileName(image.filename)}"...`,
      });

      const response = await fetch(`/api/images/${image.id}/envelope?variant=${variant}`);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error?.message || "Failed to prepare the encrypted download");
      }

      const stem = image.filename.replace(/\.[^/.]+$/, "") || "image";
      const filename = variant === "watermarked" ? `${stem}-watermarked.saivd` : `${stem}.saivd`;
      downloadBlob(await response.blob(), filename);

      toast({
        title: "Download started",
        description: displayFileName(filename),
        variant: "success",
      });
    } catch (error) {
      console.error("Error downloading encrypted image:", error);
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Failed to download image. Please try again.",
        variant: "error",
      });
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDelete(image.id);
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  return {
    deleting,
    deleteError,
    isWatermarking,
    isProcessing,
    handleCreateWatermark,
    handleDownloadOriginal,
    handleDownloadEnvelope,
    handleDelete,
  };
}

/** Delete the watermarked copy of an image. The original upload stays. */
export function useImageWatermarkDelete(onRefresh: () => void) {
  const {toast} = useToast();
  const [deleteWatermarkedDialog, setDeleteWatermarkedDialog] = useState<{
    isOpen: boolean;
    image: ImageRecord | null;
    isDeleting: boolean;
  }>({
    isOpen: false,
    image: null,
    isDeleting: false,
  });

  const handleDeleteWatermarkedClick = (image: ImageRecord) => {
    if (!image.processed_url || image.status !== "processed") {
      toast({
        title: "Delete unavailable",
        description: "Watermarked version is not available for deletion.",
        variant: "error",
      });
      return;
    }

    setDeleteWatermarkedDialog({
      isOpen: true,
      image,
      isDeleting: false,
    });
  };

  const handleDeleteWatermarkedCancel = () => {
    setDeleteWatermarkedDialog({
      isOpen: false,
      image: null,
      isDeleting: false,
    });
  };

  const handleDeleteWatermarkedConfirm = async () => {
    if (!deleteWatermarkedDialog.image) return;

    setDeleteWatermarkedDialog((prev) => ({...prev, isDeleting: true}));

    try {
      const response = await fetch(`/api/images/${deleteWatermarkedDialog.image.id}/watermarked`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to delete watermarked image");
      }

      toast({
        title: "Watermarked image deleted",
        description: `Watermarked version of "${displayFileName(deleteWatermarkedDialog.image.filename)}" has been deleted successfully.`,
        variant: "success",
      });

      setDeleteWatermarkedDialog({
        isOpen: false,
        image: null,
        isDeleting: false,
      });
      onRefresh();
    } catch (error) {
      console.error("Error deleting watermarked image:", error);
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Failed to delete watermarked image. Please try again.",
        variant: "error",
      });
      setDeleteWatermarkedDialog((prev) => ({...prev, isDeleting: false}));
    }
  };

  return {
    deleteWatermarkedDialog,
    handleDeleteWatermarkedClick,
    handleDeleteWatermarkedCancel,
    handleDeleteWatermarkedConfirm,
  };
}
