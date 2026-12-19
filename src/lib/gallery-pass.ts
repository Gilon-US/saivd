import {createPrivateKey, randomUUID, sign} from "node:crypto";

export type GalleryPassClaims = {
  iss: string;
  aud: string;
  sub: string;
  name: string;
  plan: string;
  planEndsAt: string;
  jti: string;
  iat: number;
  exp: number;
};

function pem(value: string) {
  return value.includes("\\n") ? value.replace(/\\n/g, "\n") : value;
}

export function issueGalleryPass(input: {sub: string; name: string; plan: string; planEndsAt: string}): string {
  const raw = process.env.DRM_PASS_PRIVATE_KEY?.trim();
  if (!raw) throw new Error("DRM_PASS_PRIVATE_KEY is missing; no pass issued");
  const now = Math.floor(Date.now() / 1000);
  const claims: GalleryPassClaims = {
    iss: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100",
    aud: process.env.NEXT_PUBLIC_VIEWER_URL || "http://127.0.0.1:3101",
    sub: input.sub,
    name: input.name,
    plan: input.plan,
    planEndsAt: input.planEndsAt,
    jti: randomUUID(),
    iat: now,
    exp: now + 120,
  };
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const signature = sign(null, Buffer.from(payload), createPrivateKey(pem(raw))).toString("base64url");
  return `${payload}.${signature}`;
}
