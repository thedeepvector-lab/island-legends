import { createClient, type Client } from "@libsql/client";

/**
 * Turso / libSQL connection. Locally this is just a file (TURSO_DATABASE_URL=file:./local.db);
 * in production point it at your Turso database and set TURSO_AUTH_TOKEN.
 */
let client: Client | null = null;
let ready: Promise<void> | null = null;

export function db(): Client {
  if (!client) {
    client = createClient({ url: process.env.TURSO_DATABASE_URL || "file:./local.db", authToken: process.env.TURSO_AUTH_TOKEN || undefined });
  }
  return client;
}
/** For tests: swap in a throw-away database. */
export function useDatabase(c: Client) { client = c; ready = null; }

/** Ordered, append-only list. Never edit an old entry: add a new one. */
export const MIGRATIONS: { id: number; name: string; sql: string[] }[] = [
  {
    id: 1, name: "initial schema",
    sql: [
      `CREATE TABLE players (
        player_id TEXT PRIMARY KEY, display_name TEXT NOT NULL, created_at INTEGER NOT NULL,
        level INTEGER NOT NULL DEFAULT 1, experience INTEGER NOT NULL DEFAULT 0, home_island_id TEXT NOT NULL,
        shells INTEGER NOT NULL DEFAULT 0, star_shards INTEGER NOT NULL DEFAULT 0, reputation INTEGER NOT NULL DEFAULT 0,
        settings_json TEXT NOT NULL, state_json TEXT NOT NULL, private_json TEXT NOT NULL DEFAULT '{}',
        save_version INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
      `CREATE TABLE inventory (
        player_id TEXT NOT NULL, container TEXT NOT NULL, item_id TEXT NOT NULL, quantity INTEGER NOT NULL CHECK (quantity > 0),
        slot INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (player_id, container, item_id))`,
      `CREATE TABLE islands (
        island_id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, type TEXT NOT NULL, seed INTEGER NOT NULL, biome TEXT NOT NULL,
        layout_version INTEGER NOT NULL, visibility TEXT NOT NULL DEFAULT 'private')`,
      `CREATE TABLE structures (
        owner_id TEXT NOT NULL, structure_id TEXT NOT NULL, island_id TEXT NOT NULL, type TEXT NOT NULL,
        pos_x INTEGER NOT NULL, pos_z INTEGER NOT NULL, rotation INTEGER NOT NULL, state_json TEXT, PRIMARY KEY (owner_id, structure_id))`,
      `CREATE TABLE resource_nodes (
        player_id TEXT NOT NULL, island_id TEXT NOT NULL, node_id TEXT NOT NULL, resource_type TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0, respawn_at INTEGER NOT NULL, PRIMARY KEY (player_id, island_id, node_id))`,
      `CREATE TABLE quest_states (
        player_id TEXT NOT NULL, quest_id TEXT NOT NULL, status TEXT NOT NULL, objective_state_json TEXT NOT NULL,
        completed_at INTEGER, PRIMARY KEY (player_id, quest_id))`,
      `CREATE TABLE discoveries (
        player_id TEXT NOT NULL, discovery_id TEXT NOT NULL, discovered_at INTEGER NOT NULL, location_id TEXT NOT NULL,
        data_json TEXT, PRIMARY KEY (player_id, discovery_id))`,
      `CREATE TABLE friendships (
        player_id TEXT NOT NULL, npc_id TEXT NOT NULL, points INTEGER NOT NULL, relationship_state TEXT NOT NULL, PRIMARY KEY (player_id, npc_id))`,
      `CREATE TABLE ledger (
        transaction_id INTEGER PRIMARY KEY AUTOINCREMENT, player_id TEXT NOT NULL, currency TEXT NOT NULL, delta INTEGER NOT NULL,
        reason TEXT NOT NULL, created_at INTEGER NOT NULL)`,
      `CREATE INDEX ledger_player ON ledger (player_id, created_at)`,
      `CREATE TRIGGER ledger_no_update BEFORE UPDATE ON ledger BEGIN SELECT RAISE(ABORT, 'ledger is immutable'); END`,
      `CREATE TRIGGER ledger_no_delete BEFORE DELETE ON ledger BEGIN SELECT RAISE(ABORT, 'ledger is immutable'); END`,
      `CREATE TABLE idempotency_keys (
        player_id TEXT NOT NULL, key TEXT NOT NULL, response_json TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (player_id, key))`,
    ],
  },
];

export async function migrateDatabase(c: Client = db()): Promise<number[]> {
  await c.execute("CREATE TABLE IF NOT EXISTS schema_migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL)");
  const done = new Set((await c.execute("SELECT id FROM schema_migrations")).rows.map((r) => Number(r.id)));
  const applied: number[] = [];
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    await c.batch([...m.sql, { sql: "INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)", args: [m.id, m.name, Date.now()] }], "write");
    applied.push(m.id);
  }
  return applied;
}

/** Makes sure the tables exist (runs once per server process). */
export function ensureSchema(): Promise<void> {
  if (!ready) ready = migrateDatabase().then(() => undefined).catch((e) => { ready = null; throw e; });
  return ready;
}
