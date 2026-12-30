const reserved = new Set(
  "admin administrator support help isher isherfoundation official moderator team staff thevolunteerclub volunteerclub explore organise skills join settings yourhandle you me".split(" "),
);

export const cleanHandle = (s: string) => s.trim().replace(/^@/, "").toLowerCase();

export type HandleProblem = "short" | "long" | "start" | "chars" | "ending" | "reserved" | "taken";
export function handleProblem(value: string): Exclude<HandleProblem, "taken"> | null {
  const h = cleanHandle(value);
  if (h.length < 3) return "short";
  if (h.length > 30) return "long";
  if (!/^[a-z]/.test(h)) return "start";
  if (!/^[a-z0-9._]+$/.test(h)) return "chars";
  if (/[._]$/.test(h) || /[._]{2}/.test(h)) return "ending";
  return reserved.has(h.replace(/[._]/g, "")) ? "reserved" : null;
}

export const isEmail = (s: string) => s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/** Age in whole years for a YYYY-MM-DD date, or null when it isn't a real date. */
export function ageFrom(dob: string, now = new Date()): number | null {
  const [y, m, d] = dob.split("-").map(Number);
  if (!y || !m || !d) return null;
  const real = new Date(Date.UTC(y, m - 1, d));
  if (real.getUTCMonth() !== m - 1 || real.getUTCDate() !== d) return null;
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age;
}

/** "90 minutes a week" -> 1.5, "3 hours" -> 3. Falls back to one hour. */
export function hoursFrom(text: string): number {
  const m = /(\d+(?:\.\d+)?)\s*(min|hour|hr|h\b|day)/i.exec(text);
  if (!m) return 1;
  const n = Number(m[1]);
  const hours = /^min/i.test(m[2]) ? n / 60 : /^day/i.test(m[2]) ? n * 6 : n;
  return Math.min(24, Math.max(0.25, Math.round(hours * 100) / 100));
}

export const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
export const safeNext = (s?: string | null) => (s && /^\/(?![/\\])/.test(s) ? s : null);
export const isWebLink = (s: string) => /^https:\/\/[^\s]+$/i.test(s) && s.length < 500;

/** Search params as plain strings. */
export type Search = Promise<Record<string, string | string[] | undefined>>;
export async function flat(search: Search): Promise<Record<string, string | undefined>> {
  return Object.fromEntries(Object.entries(await search).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
}
