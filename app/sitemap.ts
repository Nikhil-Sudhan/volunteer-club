import type { MetadataRoute } from "next";
import { q } from "@/lib/db";
import { appUrl } from "@/lib/email";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const [posts, highlights] = await Promise.all([
    q<{ slug: string }>("select slug from posts where status in ('live','wrapped') and not sample order by created_at desc limit 5000"),
    q<{ slug: string }>("select h.slug from highlights h join users u on u.id = h.host_id where not u.sample order by h.wrapped_at desc limit 5000"),
  ]);
  return ["", "/explore", "/highlights", "/skills", "/organise", ...posts.map((p) => `/events/${p.slug}`), ...highlights.map((h) => `/highlights/${h.slug}`)].map((path) => ({ url: base + path }));
}
