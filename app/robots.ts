import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/email";

export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/me", "/admin", "/approve/", "/api/", "/organise/new"] }, sitemap: `${appUrl()}/sitemap.xml` };
}
