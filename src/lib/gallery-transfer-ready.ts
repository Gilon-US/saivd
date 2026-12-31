export function videoReadyForGallery(video: {
  status?: string | null;
  processed_url?: string | null;
}): boolean {
  return video.status === "processed" && Boolean(video.processed_url);
}

export function imageReadyForGallery(image: {
  status?: string | null;
  processed_url?: string | null;
}): boolean {
  return image.status === "processed" && Boolean(image.processed_url);
}
