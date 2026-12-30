import "server-only";
import { isLocalDb } from "./db";

const ready = !!(process.env.SMTP_USER && process.env.SMTP_PASS);
/** Before email is connected, and only on your own computer, codes and links are shown on the page instead. */
export const showInstead = !ready && !process.env.VERCEL && (isLocalDb || process.env.NODE_ENV !== "production");

export function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return `http://localhost:${process.env.PORT ?? 3000}`;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Sends an email. Returns false when email isn't connected and the page should show the code or link itself. */
export async function sendMail(m: { to: string; subject: string; intro: string; code?: string; button?: { label: string; href: string }; outro?: string }) {
  if (!ready) {
    if (showInstead) return false;
    throw new Error("Email isn't set up: add SMTP_USER and SMTP_PASS.");
  }
  const { createTransport } = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT ?? 465);
  const transport = createTransport({
    host: process.env.SMTP_HOST ?? "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transport.sendMail({
    from: process.env.MAIL_FROM ?? `The Volunteer Club <${process.env.SMTP_USER}>`,
    to: m.to,
    subject: m.subject,
    text: [m.intro, m.code, m.button && `${m.button.label}: ${m.button.href}`, m.outro].filter(Boolean).join("\n\n"),
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#1d1537;font-size:17px;line-height:1.5">
<p style="font-weight:bold;color:#b45309">The Volunteer Club</p><p>${esc(m.intro)}</p>
${m.code ? `<p style="font-size:34px;font-weight:bold;letter-spacing:.3em;background:#fff1e2;border-radius:16px;padding:16px;text-align:center">${m.code}</p>` : ""}
${m.button ? `<p><a href="${esc(m.button.href)}" style="display:inline-block;background:#fe8403;color:#1d1537;font-weight:bold;text-decoration:none;border-radius:99px;padding:14px 26px">${esc(m.button.label)}</a></p>` : ""}
${m.outro ? `<p style="color:#5b5470;font-size:14px">${esc(m.outro)}</p>` : ""}</div>`,
  });
  return true;
}
