import { describe, expect, it } from "vitest";
import { ISLANDS, ISLAND_ORDER, NODE_TYPES, getLayout, reachGrid, reachableNear, terrainHeight, walkHeight, WADE_DEPTH } from "@/shared/world";
import { QUEST_LIST, RECIPE_LIST, STRUCTURE_LIST, FISH_TABLES, SHOP, COLLECTIONS, WILD_PLOTS } from "@/shared/content";
import { ITEMS } from "@/shared/items";
import { placeBlock, newGame } from "@/shared/rules";

/** Pass 5 of the content pipeline: validate paths, quest reachability and safe spawn. */
describe.each(ISLAND_ORDER)("island %s", (id) => {
  const def = ISLANDS[id], l = getLayout(id);
  it("has a safe arrival on dry land beside a jetty that reaches the water", () => {
    expect(walkHeight(def, def.spawn.x, def.spawn.z, {})).not.toBeNull();
    expect(terrainHeight(def, def.spawn.x, def.spawn.z)).toBeGreaterThan(0.3);
    expect(terrainHeight(def, def.boat.x, def.boat.z)).toBeLessThan(WADE_DEPTH);
    expect(def.specials.some((s) => s.kind === "chart")).toBe(true);
  });
  it("every NPC, special, landmark and fishing spot can be reached on foot", () => {
    for (const s of def.specials) expect(reachableNear(l, s.x, s.z, (s.r ?? 3.4) - 0.5), `special ${s.id}`).toBe(true);
    for (const n of def.npcs) expect(reachableNear(l, n.x, n.z, 2), `npc ${n.npc}`).toBe(true);
    for (const m of def.landmarks) expect(reachableNear(l, m.x, m.z, m.r - 1), `landmark ${m.id}`).toBe(true);
    for (const f of def.fishSpots) { expect(reachableNear(l, f.x, f.z, 4), `fish ${f.id}`).toBe(true); expect(terrainHeight(def, f.x, f.z), `fish ${f.id} is in water`).toBeLessThan(0); }
  });
  it("generates every resource cluster in full, on valid ground, deterministically", () => {
    const want: Record<string, number> = {};
    for (const c of def.nodeClusters) want[c.type] = (want[c.type] ?? 0) + c.n;
    for (const [type, n] of Object.entries(want)) expect(l.nodes.filter((x) => x.type === type).length, type).toBe(n);
    for (const n of l.nodes) {
      const t = NODE_TYPES[n.type];
      expect(reachableNear(l, n.x, n.z, t.tool === "dive" ? 3 : 2), n.id).toBe(true);
    }
    expect(new Set(l.nodes.map((n) => n.id)).size).toBe(l.nodes.length);
  });
  it("gated areas stay closed until their puzzle is solved, and nothing needed beforehand is behind them", () => {
    const closed = { reach: reachGrid(def, {}), size: def.size };
    for (const s of def.specials) {
      const behind = (id === "moonlit" && ["chest", "gate", "warp"].includes(s.id));
      expect(reachableNear(closed, s.x, s.z, (s.r ?? 3.4) - 0.5), `${s.id} with gates closed`).toBe(!behind);
    }
  });
});

describe("content integrity", () => {
  it("every id referenced by recipes, quests, fish tables, shops and structures exists", () => {
    for (const r of RECIPE_LIST) { expect(ITEMS[r.out], r.id).toBeTruthy(); for (const i of r.ing) if (i.item) expect(ITEMS[i.item], `${r.id}:${i.item}`).toBeTruthy(); }
    for (const s of STRUCTURE_LIST) if (!s.fixed) { expect(ITEMS[s.type], s.type).toBeTruthy(); expect(RECIPE_LIST.some((r) => r.out === s.type), `recipe for ${s.type}`).toBe(true); }
    for (const q of QUEST_LIST) {
      for (const req of q.requires) expect(QUEST_LIST.some((x) => x.id === req), `${q.id} requires ${req}`).toBe(true);
      for (const o of q.objectives) {
        if (o.k === "have" || o.k === "tool") expect(ITEMS[o.item], `${q.id}:${o.item}`).toBeTruthy();
        if (o.k === "give") for (const [it] of o.items) expect(ITEMS[it]).toBeTruthy();
        if (o.at) expect(ISLANDS[o.at.island]).toBeTruthy();
      }
      for (const [it] of q.rewards.items ?? []) expect(ITEMS[it]).toBeTruthy();
      for (const t of q.rewards.tools ?? []) expect(ITEMS[t].type).toBe("Tool");
    }
    for (const isl of ISLAND_ORDER) for (const f of ISLANDS[isl].fishSpots) { expect(FISH_TABLES[f.id], f.id).toBeTruthy(); expect(FISH_TABLES[f.id].some((x) => !x.night), `${f.id} has a daytime fish`).toBe(true); }
    for (const e of SHOP) expect(ITEMS[e.item]).toBeTruthy();
    expect(new Set(COLLECTIONS.flatMap((c) => c.entries.map((e) => e.id))).size).toBe(COLLECTIONS.reduce((a, c) => a + c.entries.length, 0));
  });
  it("the starter island follows the coordinate plan from the design document", () => {
    const d = ISLANDS.hearthhome, zone = (n: string) => d.zones.find((z) => z.id === n)!;
    expect(d.size).toBe(256);
    expect(zone("beach")).toMatchObject({ x0: 0, x1: 256, z0: 210, z1: 256 });
    expect(zone("green")).toMatchObject({ x0: 80, x1: 176, z0: 105, z1: 185 });
    expect(zone("forest")).toMatchObject({ x0: 0, x1: 95, z0: 55, z1: 170 });
    expect(zone("ridge")).toMatchObject({ x0: 165, x1: 256, z0: 45, z1: 165 });
    expect(zone("farm")).toMatchObject({ x0: 95, x1: 165, z0: 45, z1: 100 });
    expect(zone("dock")).toMatchObject({ x0: 95, x1: 165, z0: 185, z1: 210 });
    const inside = (z: { x0: number; x1: number; z0: number; z1: number }, x: number, y: number) => x >= z.x0 && x <= z.x1 && y >= z.z0 && y <= z.z1;
    expect(inside(zone("beach"), d.spawn.x, d.spawn.z)).toBe(true);
    for (const p of WILD_PLOTS) expect(inside(zone("farm"), p.x, p.z)).toBe(true);
    const l = getLayout("hearthhome");
    expect(l.nodes.filter((n) => n.type === "rock").every((n) => n.x > 160)).toBe(true);
    expect(l.nodes.filter((n) => n.type === "young_tree").every((n) => n.x < 100)).toBe(true);
    expect(l.nodes.filter((n) => n.type === "driftwood").every((n) => n.z > 195)).toBe(true);
  });
  it("there is plenty of flat room to build near home", () => {
    const s = newGame("x", "x", 0);
    let free = 0;
    for (let x = 90; x < 170; x += 2) for (let z = 110; z < 180; z += 2) if (!placeBlock(s, "BLD_CRATE_01", x, z, 0)) free++;
    expect(free).toBeGreaterThan(600);
  });
});
