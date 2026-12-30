import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

/** Checks a Firebase sign-in token against Google's public keys and returns who it belongs to. */
export async function verifyFirebaseToken(idToken: string, projectId: string, keys: JWTVerifyGetKey = googleKeys) {
  const { payload } = await jwtVerify(idToken, keys, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
    algorithms: ["RS256"],
  });
  if (!payload.sub || typeof payload.email !== "string" || payload.email_verified !== true) throw new Error("Google didn't share a verified email.");
  return { uid: payload.sub, email: payload.email.toLowerCase(), name: typeof payload.name === "string" ? payload.name : "" };
}
