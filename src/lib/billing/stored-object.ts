import {DeleteObjectCommand, HeadObjectCommand} from "@aws-sdk/client-s3";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";

export async function storedObjectBytes(key: string): Promise<number | null> {
  try {
    const head = await wasabiClient.send(new HeadObjectCommand({Bucket: WASABI_BUCKET, Key: key}));
    return typeof head.ContentLength === "number" ? head.ContentLength : 0;
  } catch {
    return null;
  }
}

export async function deleteStoredObject(key: string): Promise<void> {
  try {
    await wasabiClient.send(new DeleteObjectCommand({Bucket: WASABI_BUCKET, Key: key}));
  } catch {
    // Keep the quota refusal even if cleanup fails.
  }
}
