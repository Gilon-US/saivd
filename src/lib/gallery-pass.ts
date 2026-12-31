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
  let text = value.trim();
  if (text.startsWith("\"") && text.endsWith("\"")) text = text.slice(1, -1);
  return text.replace(/\\n/g, "\n");
}

function requiredAddress(name: string): string {
  const value = (process.env[name] || "").trim().replace(/\/$/, "");
  if (!value) throw new Error(`${name} is missing; no pass issued`);
  return value;
}

export function issueGalleryPass(input: {sub: string; name: string; plan: string; planEndsAt: string}): string {
  const raw = process.env.DRM_PASS_PRIVATE_KEY?.trim();
  if (!raw) throw new Error("DRM_PASS_PRIVATE_KEY is missing; no pass issued");
  const now = Math.floor(Date.now() / 1000);
  const claims: GalleryPassClaims = {
    iss: (process.env.DRM_PASS_ISSUER || "").trim().replace(/\/$/, "") || requiredAddress("NEXT_PUBLIC_APP_URL"),
    aud: requiredAddress("NEXT_PUBLIC_SAIVD_VIEWER_URL"),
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
