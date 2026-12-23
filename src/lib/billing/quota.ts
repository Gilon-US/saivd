import {NextResponse} from "next/server";
import {loadBillingAccount} from "@/lib/billing/account";
import {measureCreatorTotalBytes} from "@/lib/billing/usage";
import {formatBytes} from "@/lib/billing/format";

export async function refuseIfOverQuota(userId: string, incomingBytes: number): Promise<NextResponse | null> {
  const account = await loadBillingAccount(userId);
  if (!account) {
    return NextResponse.json(
      {success: false, error: {code: "storage_unavailable", message: "Storage plan could not be read"}},
      {status: 503},
    );
  }
  if (account.exempt || !account.schemaReady) return null;

  let usedBytes = 0;
  try {
    usedBytes = (await measureCreatorTotalBytes(userId)).totalBytes;
  } catch {
    return NextResponse.json(
      {success: false, error: {code: "storage_unavailable", message: "Storage usage could not be read"}},
      {status: 503},
    );
  }

  if (usedBytes + Math.max(0, incomingBytes) > account.capBytes) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "storage_limit",
          message: `Storage limit reached. ${formatBytes(usedBytes)} of ${formatBytes(account.capBytes)} is used.`,
        },
      },
      {status: 403},
    );
  }
  return null;
}
