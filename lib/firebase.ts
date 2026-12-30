"use client";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** Opens Google's sign-in window and returns a token for our server to check. Null if the person closed it. */
export async function googleToken(): Promise<string | null> {
  if (!config.apiKey || !config.projectId) throw new Error("Google sign-in isn't switched on yet. Use your email for now.");
  const [{ getApps, initializeApp }, { getAuth, GoogleAuthProvider, inMemoryPersistence, setPersistence, signInWithPopup }] = await Promise.all([import("firebase/app"), import("firebase/auth")]);
  const auth = getAuth(getApps()[0] ?? initializeApp(config));
  try {
    // Our own session cookie keeps people signed in, so Firebase doesn't need to.
    await setPersistence(auth, inMemoryPersistence);
    const { user } = await signInWithPopup(auth, new GoogleAuthProvider());
    return await user.getIdToken();
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return null;
    if (code === "auth/popup-blocked") throw new Error("Your browser blocked the Google window. Allow pop-ups and try again.");
    if (code === "auth/unauthorized-domain") throw new Error("This web address isn't on Firebase's list of authorised domains yet.");
    throw new Error("Google sign-in didn't go through. Please try again.");
  }
}
