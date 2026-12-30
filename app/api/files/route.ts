import { NextResponse } from "next/server";
import { getViewer, limit, Problem } from "@/lib/auth";
import { one, q } from "@/lib/db";

const MAX = 3.5 * 1024 * 1024;

/** Works the type out from the bytes themselves, not from what the browser claims. */
function sniff(b: Buffer) {
  if (b.subarray(0, 3).toString("hex") === "ffd8ff") return "image/jpeg";
  if (b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "image/png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (b.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  return null;
}

export async function POST(req: Request) {
  const no = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return no("Not allowed.", 403);
  const v = await getViewer();
  if (!v) return no("Sign in or join the Club first.", 401);
  if (Number(req.headers.get("content-length") ?? 0) > MAX + 10_000) return no("That file is too big. Keep it under 3.5 MB.", 413);
  try {
    await limit(`file:${v.id}`, 40, 60);
  } catch (e) {
    if (e instanceof Problem) return no(e.message, 429);
    throw e;
  }
  const form = await req.formData();
  const file = form.get("file");
  const kind = String(form.get("kind"));
  if (!(file instanceof File) || !["post", "checkin", "credential"].includes(kind)) return no("Pick a file first.");
  if (file.size > MAX) return no("That file is too big. Keep it under 3.5 MB.", 413);
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = sniff(bytes);
  if (!mime || (mime === "application/pdf" && kind !== "credential")) return no(kind === "credential" ? "Use a photo or a PDF." : "Use a JPG, PNG or WebP photo.");
  // Clear out this person's older uploads that never ended up on anything, to save space.
  await q(
    `delete from files f where f.owner_id = $1 and f.created_at < now() - interval '1 day' and not exists (select 1 from posts where photo_id = f.id)
       and not exists (select 1 from checkins where photo_id = f.id) and not exists (select 1 from highlights where photo_id = f.id) and not exists (select 1 from verifications where file_id = f.id)`,
    [v.id],
  );
  const row = await one("insert into files (owner_id, kind, mime, data) values ($1,$2,$3,decode($4::text,'base64')) returning id", [v.id, kind, mime, bytes.toString("base64")]);
  return NextResponse.json({ ok: true, id: row!.id });
}
