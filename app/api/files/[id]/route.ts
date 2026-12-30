import { getViewer } from "@/lib/auth";
import { one } from "@/lib/db";
import { canRun } from "@/lib/queries";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const gone = new Response("Not found", { status: 404 });
  if (!/^[0-9a-f-]{36}$/.test(id)) return gone;
  const f = await one("select owner_id, kind, post_slug, mime from files where id = $1", [id]);
  if (!f) return gone;
  if (f.kind !== "post") {
    // Check-in photos are for the organiser; verification documents are for our team.
    const v = await getViewer();
    const allowed = v && (f.owner_id === v.id || (f.kind === "credential" ? v.isAdmin : !!f.post_slug && (await canRun(f.post_slug, v.id))));
    if (!allowed) return gone;
  }
  const row = await one("select encode(data, 'base64') as d from files where id = $1", [id]);
  return new Response(new Uint8Array(Buffer.from(row!.d, "base64")), {
    headers: {
      "Content-Type": f.mime,
      "Cache-Control": f.kind === "post" ? "public, max-age=31536000, immutable" : "private, no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": "inline",
    },
  });
}
