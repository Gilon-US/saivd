"use client";

import {useState} from "react";
import {Button} from "@/components/ui/button";
import {VideoGrid} from "@/components/video/VideoGrid";
import {ImageGrid} from "@/components/image/ImageGrid";
import {UploadModal} from "@/components/video/UploadModal";
import {PurgeOriginalsButton} from "@/components/video/PurgeOriginalsButton";
import {useVideos} from "@/hooks/useVideos";
import {useImages} from "@/hooks/useImages";
import {useToast} from "@/hooks/useToast";
import {cn} from "@/lib/utils";
import {UploadIcon, RefreshCwIcon} from "lucide-react";
import {GallerySendControls} from "@/components/gallery/GallerySendControls";
import {imageReadyForGallery, videoReadyForGallery} from "@/lib/gallery-transfer-ready";
import type {MediaUploadResult} from "@/components/media/MediaUploader";
import type {ImageBatchUploadResult} from "@/hooks/useImageUpload";
import type {VideoBatchUploadResult} from "@/hooks/useVideoUpload";

type MediaTab = "videos" | "images";

export default function VideosPage() {
  const [activeTab, setActiveTab] = useState<MediaTab>("videos");
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedVideoIds, setSelectedVideoIds] = useState<Set<string>>(() => new Set());
  const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(() => new Set());
  const [sending, setSending] = useState(false);
  const [sendMessage, setSendMessage] = useState<string | null>(null);
  const {videos, isLoading, error, refresh, refreshSilently} = useVideos();
  const {
    images,
    isLoading: imagesLoading,
    error: imagesError,
    refresh: refreshImages,
    deleteImage,
  } = useImages();
  const {toast} = useToast();

  const handleOpenUploadModal = () => {
    setIsUploadModalOpen(true);
  };

  const handleCloseUploadModal = () => {
    setIsUploadModalOpen(false);
  };

  const handleRefresh = () => {
    if (activeTab === "videos") {
      refresh();
    } else {
      refreshImages();
    }
  };

  const handleUploadComplete = (result: MediaUploadResult) => {
    if (result.kind !== "video") return;
    setActiveTab("videos");
    setTimeout(() => refresh(), 1000);
  };

  const handleVideoBatchComplete = (result: VideoBatchUploadResult) => {
    if (result.succeeded.length === 0) return;
    setActiveTab("videos");
    setTimeout(() => refresh(), 1000);
  };

  const handleImageBatchComplete = (_result: ImageBatchUploadResult) => {
    setActiveTab("images");
    setTimeout(() => refreshImages(), 800);
  };

  const isRefreshing = activeTab === "videos" ? isLoading : imagesLoading;
  const selectedCount = selectedVideoIds.size + selectedImageIds.size;

  const toggleSelected = (kind: "video" | "image", id: string, selected: boolean) => {
    const setter = kind === "video" ? setSelectedVideoIds : setSelectedImageIds;
    setter((prev) => {
      const next = new Set(prev);
      if (selected) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const sendToGallery = async () => {
    setSending(true);
    setSendMessage(null);
    const response = await fetch("/api/gallery/transfers", {
      method: "POST",
      credentials: "include",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({video_ids: [...selectedVideoIds], image_ids: [...selectedImageIds]}),
    });
    const body = await response.json().catch(() => ({}));
    setSending(false);
    if (!response.ok) {
      setSendMessage(body?.error?.message || "The gallery transfer could not be saved");
      return;
    }
    setSelectMode(false);
    setSelectedVideoIds(new Set());
    setSelectedImageIds(new Set());
    setSendMessage("Watermarked media is waiting in your gallery. Open my gallery to approve the copy.");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">My Media</h1>
          <p className="text-gray-500 dark:text-gray-400">
            {activeTab === "videos"
              ? "View and manage your uploaded videos"
              : "View and manage your uploaded images — original and watermarked versions"}
          </p>
        </div>
        <div className="flex space-x-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefreshing}>
            <RefreshCwIcon className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          {activeTab === "videos" ? <PurgeOriginalsButton onPurged={refresh} /> : null}
          <Button size="sm" onClick={handleOpenUploadModal}>
            <UploadIcon className="h-4 w-4 mr-2" />
            Upload
          </Button>
        </div>
      </div>

      <GallerySendControls
        selectMode={selectMode}
        selectedCount={selectedCount}
        sending={sending}
        message={sendMessage}
        onToggleSelect={() => {
          setSelectMode((on) => !on);
          setSendMessage(null);
        }}
        onSelectReady={() => {
          setSelectedVideoIds(new Set(videos.filter(videoReadyForGallery).map((video) => video.id)));
          setSelectedImageIds(new Set(images.filter(imageReadyForGallery).map((image) => image.id)));
        }}
        onClear={() => {
          setSelectedVideoIds(new Set());
          setSelectedImageIds(new Set());
        }}
        onSend={() => void sendToGallery()}
      />

      <nav className="flex gap-2 border-b border-gray-200 dark:border-gray-700 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("videos")}
          className={cn(
            "px-3 py-2 rounded-md text-sm font-medium transition-colors",
            activeTab === "videos"
              ? "bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900"
              : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
          )}>
          My Videos
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("images")}
          className={cn(
            "px-3 py-2 rounded-md text-sm font-medium transition-colors",
            activeTab === "images"
              ? "bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900"
              : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
          )}>
          My Images
        </button>
      </nav>

      {activeTab === "videos" ? (
        <VideoGrid
          videos={videos}
          isLoading={isLoading}
          error={error}
          onRefresh={refresh}
          onSilentRefresh={refreshSilently}
          onOpenUploadModal={handleOpenUploadModal}
          selectMode={selectMode}
          selectedIds={selectedVideoIds}
          onSelectedChange={(id, selected) => toggleSelected("video", id, selected)}
        />
      ) : (
        <ImageGrid
          images={images}
          isLoading={imagesLoading}
          error={imagesError}
          onRefresh={refreshImages}
          onOpenUploadModal={handleOpenUploadModal}
          selectMode={selectMode}
          selectedIds={selectedImageIds}
          onSelectedChange={(id, selected) => toggleSelected("image", id, selected)}
          onDelete={async (id) => {
            await deleteImage(id);
            toast({title: "Image deleted", variant: "success"});
          }}
        />
      )}

      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={handleCloseUploadModal}
        onUploadComplete={handleUploadComplete}
        onImageBatchComplete={handleImageBatchComplete}
        onVideoBatchComplete={handleVideoBatchComplete}
        existingVideos={videos}
      />
    </div>
  );
}
