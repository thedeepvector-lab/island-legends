import type { InStatement, Transaction } from "@libsql/client";
import { db, ensureSchema } from "./db";
import { SAVE_VERSION, applyAction, afterAction, makeCtx, migrate, newGame, settleWorld } from "@/shared/rules";
import { playerLevel } from "@/shared/content";
import { ISLANDS, getLayout } from "@/shared/world";
import { RuleError, SECTIONS, type ActionEnvelope, type ActionResult, type Container, type GameState, type IslandId, type LedgerEntry, type SectionKey } from "@/shared/types";

type Public = Pick<GameState, SectionKey>;
const pub = (s: GameState): Public => ({ player: s.player, inv: s.inv, structures: s.structures, nodes: s.nodes, quests: s.quests, disc: s.disc, friends: s.friends });

/* ───────── Load: rebuild a GameState from the normalised tables ───────── */

async function load(tx: Transaction, playerId: string, now: number): Promise<GameState | null> {
  const a = [playerId];
  const [p, inv, st, nodes, quests, disc, fr] = await tx.batch([
    { sql: "SELECT * FROM players WHERE player_id = ?", args: a },
    { sql: "SELECT container, item_id, quantity FROM inventory WHERE player_id = ? ORDER BY slot", args: a },
    { sql: "SELECT * FROM structures WHERE owner_id = ? ORDER BY rowid", args: a },
    { sql: "SELECT island_id, node_id, respawn_at FROM resource_nodes WHERE player_id = ?", args: a },
    { sql: "SELECT * FROM quest_states WHERE player_id = ?", args: a },
    { sql: "SELECT * FROM discoveries WHERE player_id = ?", args: a },
    { sql: "SELECT * FROM friendships WHERE player_id = ?", args: a },
  ]);
  const row = p.rows[0];
  if (!row) return null;
  const player = JSON.parse(String(row.state_json));
  player.id = playerId; player.name = String(row.display_name); player.createdAt = Number(row.created_at);
  player.xp = Number(row.experience); player.shells = Number(row.shells); player.shards = Number(row.star_shards); player.reputation = Number(row.reputation);
  player.settings = JSON.parse(String(row.settings_json));
  const s: GameState = { v: Number(row.save_version), player, inv: { pack: {}, storage: {}, overflow: {} }, structures: [], nodes: {}, quests: {}, disc: {}, friends: {}, priv: JSON.parse(String(row.private_json || "{}")) };
  for (const r of inv.rows) s.inv[String(r.container) as Container][String(r.item_id)] = Number(r.quantity);
  for (const r of st.rows) s.structures.push({ id: String(r.structure_id), island: String(r.island_id).split(":").pop() as IslandId, type: String(r.type), x: Number(r.pos_x), z: Number(r.pos_z), rot: Number(r.rotation), ...(r.state_json ? { s: JSON.parse(String(r.state_json)) } : {}) });
  for (const r of nodes.rows) if (Number(r.respawn_at) > now) s.nodes[`${r.island_id}:${r.node_id}`] = Number(r.respawn_at);
  for (const r of quests.rows) s.quests[String(r.quest_id)] = { st: String(r.status) as "active" | "done", p: JSON.parse(String(r.objective_state_json)), ...(r.completed_at ? { at: Number(r.completed_at) } : {}) };
  for (const r of disc.rows) s.disc[String(r.discovery_id)] = { at: Number(r.discovered_at), loc: String(r.location_id), ...(r.data_json ? { d: JSON.parse(String(r.data_json)) } : {}) };
  for (const r of fr.rows) s.friends[String(r.npc_id)] = { pts: Number(r.points), st: String(r.relationship_state) };
  return migrate(s);
}

/* ───────── Save: only the sections that changed are rewritten, all in one transaction ───────── */

function writes(s: GameState, changed: Set<SectionKey | "priv">, now: number, isNew: boolean): InStatement[] {
  const id = s.player.id, out: InStatement[] = [];
  if (isNew || changed.has("player") || changed.has("priv")) {
    const { settings, ...rest } = s.player;
    const args = [s.player.name, playerLevel(s.player.xp), s.player.xp, s.player.shells, s.player.shards, s.player.reputation, JSON.stringify(settings), JSON.stringify(rest), JSON.stringify(s.priv), SAVE_VERSION, now];
    if (isNew) {
      out.push({ sql: "INSERT INTO players (display_name, level, experience, shells, star_shards, reputation, settings_json, state_json, private_json, save_version, updated_at, player_id, created_at, home_island_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)", args: [...args, id, s.player.createdAt, `${id}:hearthhome`] });
      out.push({ sql: "INSERT OR IGNORE INTO islands (island_id, owner_id, type, seed, biome, layout_version, visibility) VALUES (?,?,?,?,?,?,?)", args: [`${id}:hearthhome`, id, "hearthhome", ISLANDS.hearthhome.seed, ISLANDS.hearthhome.biome, 1, "private"] });
    } else out.push({ sql: "UPDATE players SET display_name=?, level=?, experience=?, shells=?, star_shards=?, reputation=?, settings_json=?, state_json=?, private_json=?, save_version=?, updated_at=? WHERE player_id=?", args: [...args, id] });
  }
  if (isNew || changed.has("inv")) {
    out.push({ sql: "DELETE FROM inventory WHERE player_id = ?", args: [id] });
    for (const c of ["pack", "storage", "overflow"] as Container[]) Object.entries(s.inv[c]).forEach(([item, q], slot) => out.push({ sql: "INSERT INTO inventory (player_id, container, item_id, quantity, slot, updated_at) VALUES (?,?,?,?,?,?)", args: [id, c, item, q, slot, now] }));
  }
  if (isNew || changed.has("structures")) {
    out.push({ sql: "DELETE FROM structures WHERE owner_id = ?", args: [id] });
    for (const st of s.structures) out.push({ sql: "INSERT INTO structures (owner_id, structure_id, island_id, type, pos_x, pos_z, rotation, state_json) VALUES (?,?,?,?,?,?,?,?)", args: [id, st.id, `${id}:${st.island}`, st.type, st.x, st.z, st.rot, st.s ? JSON.stringify(st.s) : null] });
  }
  if (isNew || changed.has("nodes")) {
    out.push({ sql: "DELETE FROM resource_nodes WHERE player_id = ?", args: [id] });
    for (const [key, at] of Object.entries(s.nodes)) {
      const [isl, node] = key.split(":");
      out.push({ sql: "INSERT INTO resource_nodes (player_id, island_id, node_id, resource_type, quantity, respawn_at) VALUES (?,?,?,?,0,?)", args: [id, isl, node, getLayout(isl as IslandId).nodeById[node]?.type ?? "unknown", at] });
    }
  }
  if (isNew || changed.has("quests")) {
    out.push({ sql: "DELETE FROM quest_states WHERE player_id = ?", args: [id] });
    for (const [q, v] of Object.entries(s.quests)) out.push({ sql: "INSERT INTO quest_states (player_id, quest_id, status, objective_state_json, completed_at) VALUES (?,?,?,?,?)", args: [id, q, v.st, JSON.stringify(v.p), v.at ?? null] });
  }
  if (isNew || changed.has("disc")) {
    out.push({ sql: "DELETE FROM discoveries WHERE player_id = ?", args: [id] });
    for (const [d, v] of Object.entries(s.disc)) out.push({ sql: "INSERT INTO discoveries (player_id, discovery_id, discovered_at, location_id, data_json) VALUES (?,?,?,?,?)", args: [id, d, v.at, v.loc, v.d ? JSON.stringify(v.d) : null] });
  }
  if (isNew || changed.has("friends")) {
    out.push({ sql: "DELETE FROM friendships WHERE player_id = ?", args: [id] });
    for (const [n, v] of Object.entries(s.friends)) out.push({ sql: "INSERT INTO friendships (player_id, npc_id, points, relationship_state) VALUES (?,?,?,?)", args: [id, n, v.pts, v.st] });
  }
  return out;
}
const ledgerWrites = (id: string, l: LedgerEntry[], now: number): InStatement[] => l.map((e) => ({ sql: "INSERT INTO ledger (player_id, currency, delta, reason, created_at) VALUES (?,?,?,?,?)", args: [id, e.currency, e.delta, e.reason, now] }));

/* ───────── Public API ───────── */

export interface Hooks { now?: number; rnd?: () => number }

/**
 * Opens a write transaction, retrying briefly when the database is busy with another writer.
 * Write transactions are serialised, so two requests from the same player can never interleave.
 */
async function withWriteTx<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let tx: Transaction | null = null;
    try {
      tx = await db().transaction("write");
      const out = await fn(tx);
      if (!tx.closed) await tx.commit();
      return out;
    } catch (e) {
      if (tx && !tx.closed) await tx.rollback().catch(() => {});
      const busy = /SQLITE_BUSY|database is locked|BUSY/i.test(String((e as { code?: string })?.code ?? "") + String((e as Error)?.message ?? ""));
      if (!busy || attempt >= 12) throw e;
      await new Promise((r) => setTimeout(r, 15 + Math.random() * 40 * (attempt + 1)));
    } finally { tx?.close(); }
  }
}

/** GET /api/player — returns the authoritative save, creating a fresh one on first visit. */
export async function loadPlayer(playerId: string, hooks: Hooks = {}): Promise<{ state: Public; now: number }> {
  await ensureSchema();
  const now = hooks.now ?? Date.now();
  return withWriteTx(async (tx) => {
    let s = await load(tx, playerId, now);
    const isNew = !s;
    if (!s) s = newGame(playerId, "Wayfinder", now);
    const before = snapshot(s);
    const ctx = makeCtx(now, hooks.rnd);
    settleWorld(s, now); afterAction(s, ctx);
    const changed = diff(before, s);
    const w = [...writes(s, changed, now, isNew), ...ledgerWrites(playerId, ctx.ledger, now), { sql: "DELETE FROM idempotency_keys WHERE player_id = ? AND created_at < ?", args: [playerId, now - 86400000] }];
    await tx.batch(w);
    return { state: pub(s), now };
  });
}

const snapshot = (s: GameState) => Object.fromEntries([...SECTIONS, "priv" as const].map((k) => [k, JSON.stringify(s[k])])) as Record<SectionKey | "priv", string>;
const diff = (before: Record<string, string>, s: GameState) => new Set(([...SECTIONS, "priv"] as (SectionKey | "priv")[]).filter((k) => JSON.stringify(s[k]) !== before[k]));

/**
 * Runs one player action inside a single write transaction:
 * idempotency check → load → validate + apply rules → persist changed sections + ledger → commit.
 * A repeated request with the same key returns the first response and changes nothing.
 */
export async function runAction(playerId: string, env: ActionEnvelope, hooks: Hooks = {}): Promise<ActionResult> {
  await ensureSchema();
  const now = hooks.now ?? Date.now();
  return withWriteTx(async (tx): Promise<ActionResult> => {
    const dup = await tx.execute({ sql: "SELECT response_json FROM idempotency_keys WHERE player_id = ? AND key = ?", args: [playerId, env.key] });
    if (dup.rows[0]) { await tx.rollback(); return JSON.parse(String(dup.rows[0].response_json)); }
    let s = await load(tx, playerId, now);
    const isNew = !s;
    if (!s) s = newGame(playerId, "Wayfinder", now);
    const before = snapshot(s);
    const ctx = makeCtx(now, hooks.rnd);
    try { applyAction(s, env, ctx); }
    catch (e) {
      if (e instanceof RuleError) { await tx.rollback(); return { ok: false, code: e.code, message: e.message, now }; }
      throw e;
    }
    const changed = diff(before, s);
    const patch: Partial<Public> = {};
    for (const k of SECTIONS) if (changed.has(k) || isNew) (patch as Record<string, unknown>)[k] = s[k];
    const result: ActionResult = { ok: true, patch, events: ctx.events, now };
    await tx.batch([
      ...writes(s, changed, now, isNew), ...ledgerWrites(playerId, ctx.ledger, now),
      { sql: "INSERT INTO idempotency_keys (player_id, key, response_json, created_at) VALUES (?,?,?,?)", args: [playerId, env.key, JSON.stringify(result), now] },
    ]);
    return result;
  });
}

/** Island manifest for GET /api/world/:id — only islands the player may know about. */
export async function worldManifest(playerId: string, islandId: string) {
  const def = ISLANDS[islandId as IslandId];
  if (!def) return null;
  const { state } = await loadPlayer(playerId);
  const known = islandId === "hearthhome" || state.player.island === islandId || state.player.flags[`seen_${islandId}`];
  if (!known) return null;
  const l = getLayout(def.id);
  return { id: def.id, name: def.name, biome: def.biome, seed: def.seed, size: def.size, layoutVersion: 1, spawn: def.spawn, nodes: l.nodes, zones: def.zones, landmarks: def.landmarks.filter((m) => state.disc[m.id]) };
}
