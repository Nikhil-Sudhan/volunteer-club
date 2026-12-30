// Checks the Google sign-in token rules with keys made here, so no Firebase project is needed.
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { verifyFirebaseToken } from "../lib/google";

const project = "test-club";
async function main() {
  const real = await generateKeyPair("RS256"), fake = await generateKeyPair("RS256");
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(real.publicKey)), kid: "k1", alg: "RS256" }] });
  const make = (claims: object, o: { aud?: string; iss?: string; exp?: string | number; key?: CryptoKey } = {}) =>
    new SignJWT({ email: "Asha@Example.com", email_verified: true, name: "Asha", ...claims }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setSubject("uid1").setIssuedAt()
      .setAudience(o.aud ?? project).setIssuer(o.iss ?? `https://securetoken.google.com/${project}`).setExpirationTime(o.exp ?? "1h").sign((o.key ?? real.privateKey) as CryptoKey);
  const good = await verifyFirebaseToken(await make({}), project, keys);
  if (good.uid !== "uid1" || good.email !== "asha@example.com" || good.name !== "Asha") throw new Error("A valid token was misread.");
  const bad: Record<string, Promise<string>> = {
    "signed by someone else": make({}, { key: fake.privateKey as CryptoKey }),
    "another project": make({}, { aud: "other" }),
    "another issuer": make({}, { iss: "https://securetoken.google.com/other" }),
    "expired": make({}, { exp: Math.floor(Date.now() / 1000) - 60 }),
    "email not verified": make({ email_verified: false }),
    "no email": make({ email: undefined }),
  };
  for (const [why, token] of Object.entries(bad)) {
    const accepted = await verifyFirebaseToken(await token, project, keys).then(() => true, () => false);
    if (accepted) throw new Error(`Accepted a token that should fail: ${why}`);
  }
  console.log(`Google sign-in check: 1 valid token accepted, ${Object.keys(bad).length} bad ones refused.`);
}
main().catch((e) => { console.error(e); process.exit(1); });
