// Removes the sample people, posts, sessions and highlights. Real accounts and posts stay.
import postgres from "postgres";

try { process.loadEnvFile(".env.local"); } catch {}
const url = process.env.DATABASE_URL;
if (!url) { console.error("Set DATABASE_URL in .env.local first."); process.exit(1); }
const sql = postgres(url, { ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(url) ? false : "require", prepare: false, max: 1 });
sql`delete from users where sample`.then(async (r) => { console.log(`Removed ${r.count} sample profiles and everything they hosted.`); await sql.end(); },
  async (e) => { console.error(e.message); await sql.end(); process.exit(1); });
