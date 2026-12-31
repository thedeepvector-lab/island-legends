import { createClient } from "@libsql/client";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { useDatabase } from "@/server/db";
import { loadPlayer, runAction } from "@/server/repo";
import { mulberry32 } from "@/shared/rng";
import { ISLANDS, NODE_TYPES, getLayout } from "@/shared/world";
import { placeBlock } from "@/shared/rules";
import type { ActionResult, GameEvent, GameState, IslandId } from "@/shared/types";

export function freshDb() {
  const dir = mkdtempSync(path.join(tmpdir(), "island-"));
  const c = createClient({ url: `file:${path.join(dir, "test.db")}` });
  useDatabase(c);
  return c;
}

/** A scripted player that talks to the real server code (rules + Turso persistence). */
export class Bot {
  now = Date.UTC(2026, 10, 24, 8, 0, 0); // a Tuesday: no weekend festival
  n = 0;
  s!: GameState;
  events: GameEvent[] = [];
  rnd = mulberry32(12345);
  constructor(public id = "bot") {}
  async load() { const r = await loadPlayer(this.id, { now: this.now, rnd: this.rnd }); this.s = { v: 1, priv: {}, ...r.state } as GameState; return this; }
  async raw(type: string, payload: Record<string, unknown> = {}, pos?: { x: number; z: number }, key?: string): Promise<ActionResult> {
    this.now += 9000;
    const r = await runAction(this.id, { type, payload, pos, key: key ?? `key-${this.id}-${this.n++}` }, { now: this.now, rnd: this.rnd });
    if (r.ok) { Object.assign(this.s, r.patch); this.events.push(...r.events); }
    return r;
  }
  async do(type: string, payload: Record<string, unknown> = {}, pos?: { x: number; z: number }) {
    const r = await this.raw(type, payload, pos);
    if (!r.ok) throw new Error(`${type} ${JSON.stringify(payload)} failed: [${r.code}] ${r.message}`);
    return r;
  }
  get island() { return ISLANDS[this.s.player.island]; }
  have(item: string) { return this.s.inv.pack[item] ?? 0; }
  special(id: string) { const sp = this.island.specials.find((x) => x.id === id)!; return { x: sp.x, z: sp.z }; }
  npc(id: string) { const n = this.island.npcs.find((x) => x.npc === id)!; return { x: n.x, z: n.z }; }
  /** Gather from nodes of the given types until the backpack holds `n` of `item`. */
  async gather(item: string, n: number, types: string[]) {
    for (let guard = 0; guard < 400 && this.have(item) < n; guard++) {
      const isl = this.s.player.island;
      const node = getLayout(isl).nodes.find((nd) => types.includes(nd.type) && (this.s.nodes[`${isl}:${nd.id}`] ?? 0) <= this.now + 9000);
      if (!node) { this.now += 120000; continue; }
      await this.do("gather", { nodeId: node.id }, { x: node.x, z: node.z });
    }
    if (this.have(item) < n) throw new Error(`could not gather ${n} ${item} on ${this.s.player.island} (types ${types}); have ${this.have(item)}; node types here: ${[...new Set(getLayout(this.s.player.island).nodes.map((x) => x.type))]}`);
    void NODE_TYPES;
  }
  async craft(recipe: string, qty = 1, at?: { x: number; z: number }) { return this.do("craft", { recipe, qty }, at ?? this.special(this.island.specials.find((x) => x.kind === "station")!.id)); }
  async sail(to: IslandId) {
    await this.do("travel.depart", { to, mode: "guided" }, this.special("chart"));
    this.now += 120000;
    await this.do("travel.arrive");
  }
  /** Find a valid grid cell near (x,z) and place the structure there. */
  async place(type: string, x: number, z: number) {
    for (let r = 0; r < 14; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      if (!placeBlock(this.s, type, x + dx, z + dz, 0)) return this.do("build.place", { type, x: x + dx, z: z + dz, rot: 0 }, { x: x + dx, z: z + dz });
    }
    throw new Error(`no room for ${type}`);
  }
  done(q: string) { return this.s.quests[q]?.st === "done"; }
}
