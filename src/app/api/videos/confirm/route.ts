import {NextRequest, NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {
  applyProvenanceToInsertRow,
  parseProvenanceFromConfirmBody,
} from "@/lib/media-provenance";
import {refuseIfOverQuota} from "@/lib/billing/quota";
import {deleteStoredObject, storedObjectBytes} from "@/lib/billing/stored-object";
import {
  descriptionWithCreatedLine,
  formatCreatedLine,
  mediaInfoFromConfirmBody,
  mergeMediaInfo,
  readOriginalMediaInfo,
  type OriginalMediaInfo,
} from "@/lib/original-media-info";
import {displayAspectFromIsoBmff} from "@/lib/iso-bmff-display";
import {GetObjectCommand} from "@aws-sdk/client-s3";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";

/**
 * POST /api/videos/confirm
 *
 * Confirms that a video has been successfully uploaded to Wasabi storage.
 *
 * Request body:
 * - key: The key of the uploaded file in Wasabi
 * - filename: The original name of the file
 * - filesize: The size of the file in bytes
 * - contentType: The MIME type of the file
 * - title: Optional display title (trimmed; empty → null)
 * - caption: Optional caption (trimmed; empty → null)
 * - location* / c2pa*: Optional provenance from bind-time client inspection
 *
 * Response:
 * - success: Boolean indicating if the request was successful
 * - data: Object containing video information
 * - error: Object containing error details if request failed
 */
function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const supabase = await createClient();
    const {data} = await supabase.auth.getUser();

    // Create a mutable copy of the data object for potential updates
    const userData = {user: data.user};

    // Require authentication
    if (!userData.user) {
      return NextResponse.json(
        {success: false, error: {code: "unauthorized", message: "Authentication required"}},
        {status: 401}
      );
    }

    // Parse request body
    const body = (await request.json()) as Record<string, unknown>;
    const {
      key,
      filename,
      filesize: _filesize,
      contentType,
      previewThumbnailData,
      sourceDisplayAspect,
      title,
      caption,
      description,
    } = body;
    if (typeof description === "string" && description.length > 2000) {
      return NextResponse.json(
        {success: false, error: {code: "validation_error", message: "Description must be 2000 characters or fewer"}},
        {status: 400},
      );
    }

    // Validate input
    if (
      typeof key !== "string" ||
      typeof filename !== "string" ||
      typeof _filesize !== "number" ||
      typeof contentType !== "string"
    ) {
      return NextResponse.json(
        {success: false, error: {code: "validation_error", message: "Missing required fields"}},
        {status: 400}
      );
    }

    const titleValue = optionalText(title);
    const captionValue = optionalText(caption);
    const provenance = parseProvenanceFromConfirmBody(body);

    const storedBytes = await storedObjectBytes(key);
    if (storedBytes == null) {
      return NextResponse.json(
        {success: false, error: {code: "not_found", message: "Uploaded file not found or inaccessible"}},
        {status: 404}
      );
    }

    // The object is already in Wasabi, so usage already includes these bytes.
    const quotaError = await refuseIfOverQuota(userData.user.id, 0);
    if (quotaError) {
      await deleteStoredObject(key);
      return quotaError;
    }

    // Thumbnail generation is now handled in the browser via preview_thumbnail_data
    // Server-side thumbnail generation can be added later as an enhancement
    const thumbnailUrl = null;

    const clientDisplayAspect =
      typeof sourceDisplayAspect === "number" && Number.isFinite(sourceDisplayAspect) && sourceDisplayAspect > 0
        ? sourceDisplayAspect
        : null;

    let originalBytes: Uint8Array | null = null;
    if (storedBytes <= 120 * 1024 * 1024) {
      try {
        const object = await wasabiClient.send(new GetObjectCommand({Bucket: WASABI_BUCKET, Key: key}));
        if (object.Body) originalBytes = await object.Body.transformToByteArray();
      } catch (readError) {
        console.warn("Could not read uploaded original for media information:", readError);
      }
    }

    const parsedDisplayAspect = (originalBytes ? displayAspectFromIsoBmff(originalBytes) : null) ?? clientDisplayAspect;

    let mediaInfo: OriginalMediaInfo = mediaInfoFromConfirmBody(body);
    if (originalBytes) {
      mediaInfo = mergeMediaInfo(mediaInfo, await readOriginalMediaInfo(originalBytes, "video"));
    }
    if (mediaInfo.lat == null && provenance.locationLat != null && provenance.locationLng != null) {
      mediaInfo = {...mediaInfo, lat: provenance.locationLat, lng: provenance.locationLng};
    }
    const createdLine = formatCreatedLine(mediaInfo);
    const userDescription = typeof description === "string" ? description.trim() : "";
    const storedDescription = createdLine
      ? descriptionWithCreatedLine(userDescription, createdLine)
      : userDescription;

    // Only include optional keys when non-empty so inserts succeed before
    // title/caption and c2pa/location migrations are applied.
    const videoRow: Record<string, unknown> = {
      user_id: userData.user.id, // We know user is authenticated here
      filename,
      filesize: storedBytes,
      content_type: contentType,
      original_url: key,
      original_thumbnail_url: thumbnailUrl,
      preview_thumbnail_data: previewThumbnailData,
      source_display_aspect: parsedDisplayAspect,
      status: "uploaded", // Explicitly set status
      normalization_status: "pending",
      upload_date: new Date().toISOString(),
    };
    if (titleValue !== null) videoRow.title = titleValue;
    if (captionValue !== null) videoRow.caption = captionValue;
    if (storedDescription) {
      if (storedDescription.length > 2000) {
        return NextResponse.json(
          {success: false, error: {code: "validation_error", message: "Description must be 2000 characters or fewer"}},
          {status: 400},
        );
      }
      videoRow.description = storedDescription;
    }
    applyProvenanceToInsertRow(videoRow, provenance);
    if (
      videoRow.location_lat == null &&
      mediaInfo.lat != null &&
      mediaInfo.lng != null
    ) {
      videoRow.location_lat = mediaInfo.lat;
      videoRow.location_lng = mediaInfo.lng;
      videoRow.location_visibility = videoRow.location_visibility ?? "hidden";
      videoRow.location_source = videoRow.location_source ?? "exif";
    }

    // Store video metadata in Supabase (normalization_status pending until normalize callback runs)
    const {data: video, error} = await supabase
      .from("videos")
      .insert(videoRow)
      .select()
      .single();

    if (error) {
      console.error("Error storing video metadata:", error);
      return NextResponse.json(
        {success: false, error: {code: "database_error", message: "Failed to store video metadata"}},
        {status: 500}
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: video.id,
        key,
        filename: video.filename,
        originalUrl: video.original_url,
        thumbnailUrl: video.original_thumbnail_url,
        uploadedAt: video.upload_date,
      },
    });
  } catch (error: unknown) {
    console.error("Error confirming upload:", error);
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: "Failed to confirm upload"}},
      {status: 500}
    );
  }
}
