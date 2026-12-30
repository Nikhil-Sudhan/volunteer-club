// Creates the tables in the database DATABASE_URL points to. Add --samples to include the sample listings.
import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { seedSamples } from "../lib/seed";

try { process.loadEnvFile(".env.local"); } catch {}
const url = process.env.DATABASE_URL;
if (!url) { console.error("Set DATABASE_URL in .env.local first."); process.exit(1); }
const sql = postgres(url, { ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(url) ? false : "require", prepare: false, max: 1, onnotice: () => {} });

async function main() {
  await sql.unsafe(await readFile("supabase/schema.sql", "utf8"));
  console.log("Tables are ready.");
  if (process.argv.includes("--samples")) {
    const [{ n }] = await sql`select count(*)::int as n from users where sample`;
    if (n > 0) console.log("Sample listings are already in.");
    else {
      await sql.begin((t) => seedSamples(async (text, params = []) => [...(await t.unsafe(text, params as any))] as any));
      console.log("Sample listings added.");
    }
  }
}
main().then(() => sql.end(), async (e) => { console.error(e.message); await sql.end(); process.exit(1); });
