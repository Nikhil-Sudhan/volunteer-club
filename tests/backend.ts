// Test only: an in-memory Postgres on port 5499, and a mail server on 2525 that keeps every email.
import http from "node:http";
import net from "node:net";
import { spawn } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";

const mails: { to: string; raw: string }[] = [];
net.createServer((s) => {
  let to = "", data = false, buf = "";
  s.write("220 test\r\n");
  s.on("error", () => {});
  s.on("data", (d) => {
    buf += d.toString("utf8");
    for (;;) {
      if (data) {
        const end = buf.indexOf("\r\n.\r\n");
        if (end < 0) return;
        mails.push({ to, raw: buf.slice(0, end).replace(/=\r\n/g, "").replace(/=3D/g, "=") });
        buf = buf.slice(end + 5);
        data = false;
        s.write("250 ok\r\n");
        continue;
      }
      const nl = buf.indexOf("\r\n");
      if (nl < 0) return;
      const line = buf.slice(0, nl);
      buf = buf.slice(nl + 2);
      if (/^EHLO/i.test(line)) s.write("250-test\r\n250 AUTH PLAIN\r\n");
      else if (/^AUTH/i.test(line)) s.write("235 ok\r\n");
      else if (/^RCPT TO:<(.+)>/i.test(line)) { to = /<(.+)>/.exec(line)![1]; s.write("250 ok\r\n"); }
      else if (/^DATA/i.test(line)) { data = true; s.write("354 go\r\n"); }
      else if (/^QUIT/i.test(line)) { s.write("221 bye\r\n"); s.end(); }
      else s.write("250 ok\r\n");
    }
  });
}).listen(2525, "127.0.0.1");

/** One database session shared the way Supabase's transaction pooler shares it: whoever starts keeps it until their transaction ends. */
let tail: Promise<void> = Promise.resolve();
function lock(): Promise<() => void> {
  let free!: () => void;
  const mine = new Promise<void>((r) => (free = r));
  const turn = tail.then(() => free);
  tail = tail.then(() => mine);
  return turn;
}
const IDLE = Buffer.from([0x5a, 0, 0, 0, 5, 0x49]); // "ready for query", no open transaction
function pooler(db: PGlite) {
  return net.createServer((s) => {
    let buf = Buffer.alloc(0), started = false, busy = false, free: (() => void) | null = null;
    const pump = async () => {
      if (busy) return;
      busy = true;
      for (;;) {
        const size = started ? (buf.length >= 5 ? 1 + buf.readInt32BE(1) : Infinity) : buf.length >= 8 ? buf.readInt32BE(0) : Infinity;
        if (buf.length < size) break;
        const msg = buf.subarray(0, size);
        buf = buf.subarray(size);
        if (!started && msg.readInt32BE(4) === 80877103) { s.write("N"); continue; }
        if (started && msg[0] === 0x58) { s.end(); break; }
        started = true;
        free ??= await lock();
        const out = Buffer.from(await db.execProtocolRaw(new Uint8Array(msg)));
        if (out.length && s.writable) s.write(out);
        if (out.subarray(-6).equals(IDLE)) { free(); free = null; }
      }
      busy = false;
    };
    s.setNoDelay(true);
    s.on("data", (d) => { buf = Buffer.concat([buf, d]); void pump(); });
    s.on("error", () => {});
    s.on("close", async () => { if (free) { await db.exec("rollback").catch(() => {}); free(); free = null; } });
  });
}

async function main() {
  const db = await PGlite.create();
  await new Promise<void>((ok) => pooler(db).listen(5499, "127.0.0.1", ok));
  // Runs the real setup script, twice, to prove it's safe to repeat.
  for (let i = 0; i < 2; i++)
    await new Promise<void>((ok, no) =>
      spawn(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/db-setup.ts", "--samples"], { stdio: "inherit", env: { ...process.env, DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:5499/postgres" } })
        .on("exit", (c) => (c ? no(new Error("setup failed")) : ok())));
  http.createServer(async (req, res) => {
    const u = new URL(req.url!, "http://x");
    if (u.pathname === "/sql") {
      let body = "";
      for await (const c of req) body += c;
      const free = await lock();
      try { return void res.end(JSON.stringify((await db.query(body)).rows)); }
      catch (e) { res.statusCode = 500; return void res.end(JSON.stringify(String(e))); }
      finally { free(); }
    }
    if (u.pathname === "/reset") {
      const free = await lock();
      try { await db.exec("delete from users where not sample; delete from pending; delete from rate_hits"); }
      catch (e) { res.statusCode = 500; return void res.end(JSON.stringify(String(e))); }
      finally { free(); }
      mails.length = 0;
      return void res.end("[]");
    }
    res.end(JSON.stringify(mails.filter((m) => m.to === u.searchParams.get("to"))));
  }).listen(2526, "127.0.0.1");
}
main().catch((e) => { console.error(e); process.exit(1); });
