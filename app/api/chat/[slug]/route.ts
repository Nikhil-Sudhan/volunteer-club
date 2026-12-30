import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { canRun } from "@/lib/queries";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const v = await getViewer();
  const inIt = v && ((await one("select 1 from signups where post_slug = $1 and user_id = $2 and status = 'going'", [slug, v.id])) || (await canRun(slug, v.id)));
  if (!inIt) return NextResponse.json({ messages: [] }, { status: 403 });
  const after = Number(new URL(req.url).searchParams.get("after")) || 0;
  const rows = await q(
    `select * from (select m.id::int as id, m.body, m.created_at, u.handle, m.user_id = p.host_id as host from messages m join users u on u.id = m.user_id join posts p on p.slug = m.post_slug
       where m.post_slug = $1 and m.id > $2 order by m.id desc limit 200) t order by id`,
    [slug, after],
  );
  return NextResponse.json({
    messages: rows.map((r) => ({
      id: r.id, text: r.body, handle: r.handle, host: r.host, mine: r.handle === v.handle,
      at: new Date(r.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }),
    })),
  });
}
