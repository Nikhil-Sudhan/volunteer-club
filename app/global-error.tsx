"use client";
// Shown when the page frame itself can't load, for example if the database is unreachable. It can't use the site's styles.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#fff", color: "#1d1537", fontFamily: "system-ui, sans-serif" }}>
        <title>The Volunteer Club</title>
        <main style={{ padding: 24, maxWidth: 480 }}>
          <h1 style={{ fontSize: 40, margin: 0 }}>That didn&apos;t load</h1>
          <p style={{ fontSize: 18, lineHeight: 1.5 }}>Something went wrong on our side. Please try again.</p>
          <button type="button" onClick={() => retry()} style={{ background: "#fe8403", color: "#1d1537", border: 0, borderRadius: 99, padding: "14px 26px", font: "inherit", fontWeight: 700, cursor: "pointer" }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
