import { existsSync, readFileSync } from "node:fs";
// Load .env.local / .env without extra dependencies.
for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
async function main() {
  const { migrateDatabase } = await import("../src/server/db");
  const applied = await migrateDatabase();
  console.log(applied.length ? `Applied migrations: ${applied.join(", ")}` : "Database is already up to date.");
}
main().catch((e) => { console.error(e); process.exit(1); });
