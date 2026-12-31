import {generateKeyPairSync} from "node:crypto";
import {issueGalleryPass} from "../gallery-pass";

describe("gallery pass", () => {
  it("refuses to issue a pass without the private key", () => {
    const previous = process.env.DRM_PASS_PRIVATE_KEY;
    delete process.env.DRM_PASS_PRIVATE_KEY;
    expect(() => issueGalleryPass({sub: "id", name: "A", plan: "premium", planEndsAt: "2027-01-01"})).toThrow(/no pass issued/);
    process.env.DRM_PASS_PRIVATE_KEY = previous;
  });

  it("signs a pass with the expected fields", () => {
    const {privateKey} = generateKeyPairSync("ed25519");
    process.env.DRM_PASS_PRIVATE_KEY = privateKey.export({type: "pkcs8", format: "pem"}).toString();
    process.env.NEXT_PUBLIC_APP_URL = "https://creator.example.test";
    process.env.NEXT_PUBLIC_SAIVD_VIEWER_URL = "https://viewer.example.test";
    const pass = issueGalleryPass({sub: "creator-1", name: "Ada", plan: "premium", planEndsAt: "2027-01-01T00:00:00.000Z"});
    const claims = JSON.parse(Buffer.from(pass.split(".")[0], "base64url").toString("utf8"));
    expect(Object.keys(claims).sort()).toEqual(["aud", "exp", "iat", "iss", "jti", "name", "plan", "planEndsAt", "sub"]);
    expect(claims.iss).toBe("https://creator.example.test");
    expect(claims.exp - claims.iat).toBe(120);
  });

  it("uses DRM_PASS_ISSUER when local callbacks rewrite the app URL", () => {
    const {privateKey} = generateKeyPairSync("ed25519");
    process.env.DRM_PASS_PRIVATE_KEY = privateKey.export({type: "pkcs8", format: "pem"}).toString();
    process.env.NEXT_PUBLIC_APP_URL = "https://example.ngrok-free.app";
    process.env.NEXT_PUBLIC_SAIVD_VIEWER_URL = "http://localhost:3001";
    process.env.DRM_PASS_ISSUER = "http://localhost:3000";
    const pass = issueGalleryPass({sub: "creator-1", name: "Ada", plan: "premium", planEndsAt: "2027-01-01T00:00:00.000Z"});
    const claims = JSON.parse(Buffer.from(pass.split(".")[0], "base64url").toString("utf8"));
    expect(claims.iss).toBe("http://localhost:3000");
    expect(claims.aud).toBe("http://localhost:3001");
    delete process.env.DRM_PASS_ISSUER;
  });
});
