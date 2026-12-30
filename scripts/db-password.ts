// Asks for the Supabase address and password (the password stays hidden), checks that they work, then saves them in .env.local.
import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import postgres from "postgres";

function ask(question: string, hidden = false) {
  process.stdout.write(question);
  const silent = new Writable({ write: (_chunk, _enc, done) => done() });
  const rl = createInterface({ input: process.stdin, output: hidden ? silent : process.stdout, terminal: process.stdin.isTTY });
  return new Promise<string>((ok) => rl.question("", (a) => { rl.close(); if (hidden) process.stdout.write("\n"); ok(a.trim()); }));
}
async function main() {
  const file = await readFile(".env.local", "utf8").catch(() => "DATABASE_URL=\n");
  const saved = /^DATABASE_URL=(\S+)$/m.exec(file)?.[1];
  const address = saved ?? (await ask("Paste the Transaction pooler address from Supabase, leaving [YOUR-PASSWORD] as it is: "));
  const found = /^postgres(?:ql)?:\/\/([^:@/]+)(?::.*)?@([^@/:]+):(\d+)\/(\w+)/.exec(address);
  if (!found) throw new Error("That doesn't look like the Transaction pooler address.");
  const [, user, host, port, name] = found;
  const password = await ask("Paste your database password and press Enter (it stays hidden): ", true);
  if (!password) throw new Error("Nothing was entered. Run the command again.");
  const url = `postgresql://${user}:${encodeURIComponent(password)}@${host}:${port}/${name}`;
  const sql = postgres(url, { ssl: "require", prepare: false, max: 1, connect_timeout: 15, onnotice: () => {} });
  try { await sql`select 1`; } finally { await sql.end({ timeout: 2 }); }
  const line = `DATABASE_URL=${url}`;
  await writeFile(".env.local", /^DATABASE_URL=.*$/m.test(file) ? file.replace(/^DATABASE_URL=.*$/m, () => line) : `${file}\n${line}\n`);
  console.log("Connected and saved.");
}
main().catch((e) => { console.error(`Not saved: ${e.message}`); process.exit(1); });
