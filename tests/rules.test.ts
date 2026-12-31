import { beforeAll, describe, expect, it } from "vitest";
import { Bot, freshDb } from "./helpers";
import { CROPS, packCapacity } from "@/shared/content";
import { applyAction, cropProgress, give, makeCtx, newGame, placeBlock, plotInfo, roomFor, slotsUsed } from "@/shared/rules";
import { RuleError, type GameState } from "@/shared/types";
import { db } from "@/server/db";
import { runAction } from "@/server/repo";

const T0 = Date.UTC(2026, 10, 24, 8);
function game(): GameState {
  const s = newGame("u", "Test", T0);
  applyAction(s, { type: "profile.create", payload: { name: "Test" } }, makeCtx(T0));
  return s;
}
const run = (s: GameState, type: string, payload: Record<string, unknown>, pos?: { x: number; z: number }, now = T0 + 60000) => {
  const ctx = makeCtx(now, () => 0.5); applyAction(s, { type, payload, pos }, ctx); return ctx;
};
const code = (fn: () => unknown) => { try { fn(); } catch (e) { if (e instanceof RuleError) return e.code; throw e; } return "ok"; };

describe("inventory", () => {
  it("stacks items and sends what doesn't fit to safe overflow storage", () => {
    const s = game(), ctx = makeCtx(T0);
    give(s, ctx, "MAT_WOOD", 99 * packCapacity(s) + 7);
    expect(slotsUsed(s.inv.pack)).toBe(packCapacity(s));
    expect(s.inv.overflow.MAT_WOOD).toBe(7);
    expect(ctx.overflowed).toBe(true);
    expect(roomFor(s, "pack", "MAT_STONE")).toBe(0);
    // Quest items always fit and never use a slot.
    give(s, ctx, "QST_MAPSCRAP", 1);
    expect(s.inv.pack.QST_MAPSCRAP).toBe(1);
  });
  it("protects quest items from being discarded, stored or sold", () => {
    const s = game(); give(s, makeCtx(T0), "QST_MAPSCRAP", 1);
    expect(code(() => run(s, "inv.discard", { item: "QST_MAPSCRAP", qty: 1 }))).toBe("protected");
    expect(code(() => run(s, "inv.move", { item: "QST_MAPSCRAP", qty: 1, from: "pack", to: "storage" }))).toBe("protected");
  });
  it("moves overflow back into the backpack when there is room", () => {
    const s = game(); s.inv.overflow.MAT_STONE = 5;
    run(s, "inv.move", { item: "MAT_STONE", qty: 99, from: "overflow", to: "pack" });
    expect(s.inv.pack.MAT_STONE).toBe(5); expect(s.inv.overflow.MAT_STONE).toBeUndefined();
  });
});

describe("crafting", () => {
  it("explains exactly what is missing", () => {
    const s = game(); s.inv.pack.MAT_FIBRE = 2;
    try { run(s, "craft", { recipe: "R_ROPE", qty: 1 }, { x: 118, z: 195 }); expect.unreachable(); }
    catch (e) { expect((e as RuleError).message).toBe("You need 1 more Plant Fibre."); }
  });
  it("needs the right station in range and deducts ingredients atomically", () => {
    const s = game(); s.inv.pack.MAT_FIBRE = 9;
    expect(code(() => run(s, "craft", { recipe: "R_ROPE", qty: 3 }, { x: 40, z: 40 }))).toBe("no_station");
    expect(s.inv.pack.MAT_FIBRE).toBe(9);
    run(s, "craft", { recipe: "R_ROPE", qty: 3 }, { x: 118, z: 195 });
    expect(s.inv.pack).toEqual({ MAT_ROPE: 3 });
  });
  it("keeps locked recipes locked and never crafts a second copy of a tool", () => {
    const s = game(); s.inv.pack = { MAT_COPPER: 10, MAT_WOOD: 20, MAT_FIBRE: 20 };
    expect(code(() => run(s, "craft", { recipe: "R_INGOT", qty: 1 }, { x: 118, z: 195 }))).toBe("cannot_craft");
    run(s, "craft", { recipe: "R_ROD", qty: 1 }, { x: 118, z: 195 });
    expect(code(() => run(s, "craft", { recipe: "R_ROD", qty: 1 }, { x: 118, z: 195 }))).toBe("cannot_craft");
  });
  it("accepts any fish for tagged ingredients, cheapest first", () => {
    const s = game(); s.inv.pack = { FISH_RAY: 1, FISH_SPRAT: 1, MAT_WOOD: 1 };
    run(s, "craft", { recipe: "R_GRILLED", qty: 1 });
    expect(s.inv.pack).toEqual({ FISH_RAY: 1, FOOD_GRILLED: 1 });
  });
});

describe("gathering", () => {
  it("validates range, tool tier, depletion and cooldown", async () => {
    const { getLayout } = await import("@/shared/world");
    const nodes = getLayout("hearthhome").nodes;
    const drift = nodes.filter((n) => n.type === "driftwood"), tree = nodes.find((n) => n.type === "young_tree")!;
    const s = game();
    expect(code(() => run(s, "gather", { nodeId: drift[0].id }, { x: drift[0].x + 30, z: drift[0].z }))).toBe("too_far");
    expect(code(() => run(s, "gather", { nodeId: tree.id }, tree))).toBe("need_tool");
    run(s, "gather", { nodeId: drift[0].id }, drift[0]);
    expect(s.inv.pack.MAT_WOOD).toBeGreaterThan(0);
    expect(code(() => run(s, "gather", { nodeId: drift[0].id }, drift[0], T0 + 70000))).toBe("depleted");
    expect(code(() => run(s, "gather", { nodeId: drift[1].id }, drift[1], T0 + 60200))).toBe("cooldown");
    run(s, "gather", { nodeId: drift[0].id }, drift[0], T0 + 60000 + 91000); // regrown
  });
  it("Tovan's wood pile never runs out, so the tutorial can't get stuck", () => {
    const s = game();
    for (let i = 0; i < 8; i++) run(s, "gather", { nodeId: "woodpile" }, { x: 114, z: 202 }, T0 + 60000 + i * 5000);
    expect(s.inv.pack.MAT_WOOD).toBe(8);
  });
});

describe("building", () => {
  it("validates grid, bounds, water, paths and collisions; rotation changes the footprint", () => {
    const s = game(); s.inv.pack = { BLD_CRATE_01: 2, BLD_WORKBENCH: 1 };
    expect(placeBlock(s, "BLD_CRATE_01", 150, 150, 0)).toBeNull();
    expect(placeBlock(s, "BLD_CRATE_01", 150.5, 150, 0)).toMatch(/grid/);
    expect(placeBlock(s, "BLD_CRATE_01", 128, 150, 0)).toMatch(/paths/);
    expect(placeBlock(s, "BLD_CRATE_01", 130, 244, 0)).toBeTruthy();
    expect(placeBlock(s, "BLD_CRATE_01", 2, 2, 0)).toMatch(/edge/);
    run(s, "build.place", { type: "BLD_CRATE_01", x: 150, z: 150, rot: 0 }, { x: 150, z: 150 });
    expect(placeBlock(s, "BLD_CRATE_01", 150, 150, 0)).toMatch(/already built/);
    expect(placeBlock(s, "BLD_WORKBENCH", 149, 150, 0)).toMatch(/already built/); // 2 wide, overlaps
    expect(placeBlock(s, "BLD_WORKBENCH", 149, 150, 1)).toBeNull();               // rotated: 1 wide
    expect(code(() => run(s, "build.place", { type: "BLD_SAWMILL", x: 154, z: 150, rot: 0 }, { x: 150, z: 150 }))).toBe("missing_items");
  });
  it("moves and picks up structures with a full refund, and refuses to strand stored items", () => {
    const s = game(); s.inv.pack = { BLD_CRATE_01: 1 };
    run(s, "build.place", { type: "BLD_CRATE_01", x: 150, z: 150, rot: 0 }, { x: 150, z: 150 });
    const id = s.structures.find((x) => x.type === "BLD_CRATE_01")!.id;
    run(s, "build.move", { id, x: 152, z: 151, rot: 1 }, { x: 150, z: 150 });
    expect(s.structures.find((x) => x.id === id)).toMatchObject({ x: 152, z: 151, rot: 1 });
    s.inv.pack.MAT_WOOD = 10;
    run(s, "inv.move", { item: "MAT_WOOD", qty: 10, from: "pack", to: "storage" }, { x: 152, z: 151 });
    expect(code(() => run(s, "build.remove", { id }, { x: 152, z: 151 }))).toBe("storage_full");
    run(s, "inv.move", { item: "MAT_WOOD", qty: 10, from: "storage", to: "pack" }, { x: 152, z: 151 });
    run(s, "build.remove", { id }, { x: 152, z: 151 });
    expect(s.inv.pack.BLD_CRATE_01).toBe(1);
  });
  it("only allows building on the home island", () => {
    const s = game(); s.inv.pack = { BLD_CRATE_01: 1 }; s.player.island = "sandbar";
    expect(code(() => run(s, "build.place", { type: "BLD_CRATE_01", x: 50, z: 50, rot: 0 }, { x: 50, z: 50 }))).toBe("not_home");
  });
});

describe("farming", () => {
  it("grows from server timestamps, faster when watered, and never dies", () => {
    const grow = CROPS.sunroot.growMs;
    const dry = { prepared: true, crop: "sunroot", progress: 0, tickAt: T0, wateredUntil: 0 };
    expect(cropProgress(dry, T0 + grow, false)).toBeCloseTo(grow * 0.4);
    expect(cropProgress({ ...dry, wateredUntil: T0 + grow * 2 }, T0 + grow, false)).toBe(grow);
    expect(cropProgress(dry, T0 + grow * 100, false)).toBe(grow); // long offline: still there, fully grown
    expect(cropProgress(dry, T0 + grow, true)).toBe(grow);        // rain barrel nearby
  });
  it("runs the whole cycle: prepare → plant → water → harvest → seed back", () => {
    const s = game(); s.player.tools.push("TOOL_CAN_01"); s.inv.pack.SEED_SUNROOT = 1;
    const p = s.structures[0], at = { x: p.x, z: p.z };
    expect(code(() => run(s, "farm.plant", { id: p.id, seed: "SEED_SUNROOT" }, at))).toBe("not_ready");
    run(s, "farm.prepare", { id: p.id }, at);
    run(s, "farm.plant", { id: p.id, seed: "SEED_SUNROOT" }, at);
    run(s, "farm.water", { id: p.id }, at, T0 + 61000);
    expect(code(() => run(s, "farm.harvest", { id: p.id }, at, T0 + 120000))).toBe("growing");
    const later = T0 + 61000 + CROPS.sunroot.growMs + 1000;
    expect(plotInfo(s, p, later).ripe).toBe(true);
    run(s, "farm.harvest", { id: p.id }, at, later);
    expect(s.inv.pack.CROP_SUNROOT).toBeGreaterThanOrEqual(2);
    expect(s.inv.pack.SEED_SUNROOT).toBe(1);
    expect(s.structures[0].s).toEqual({ prepared: true });
  });
});

describe("server persistence and idempotency", () => {
  const bot = new Bot("idem");
  beforeAll(async () => { freshDb(); await bot.load(); await bot.do("profile.create", { name: "Idem" }); });

  it("a repeated request with the same key returns the first answer and changes nothing", async () => {
    const a = await bot.raw("gather", { nodeId: "woodpile" }, { x: 114, z: 202 }, "same-key-0001");
    const b = await bot.raw("gather", { nodeId: "woodpile" }, { x: 114, z: 202 }, "same-key-0001");
    expect(a).toEqual(b);
    const rows = await db().execute({ sql: "SELECT quantity FROM inventory WHERE player_id = ? AND item_id = 'MAT_WOOD'", args: ["idem"] });
    expect(Number(rows.rows[0].quantity)).toBe(1);
  });
  it("simultaneous requests cannot duplicate items or spend ingredients twice", async () => {
    const b2 = new Bot("race"); await b2.load(); await b2.do("profile.create", { name: "Race" });
    for (let i = 0; i < 3; i++) await b2.do("gather", { nodeId: "woodpile" }, { x: 114, z: 202 });
    // Three wood, recipe needs three: fire five crafts at once, exactly one may succeed.
    const results = await Promise.all(Array.from({ length: 5 }, (_, i) => runAction("race", { type: "craft", payload: { recipe: "R_PLANK", qty: 1 }, pos: { x: 118, z: 195 }, key: `race-key-${i}` }, { now: b2.now + 20000 })));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const inv = await db().execute({ sql: "SELECT item_id, quantity FROM inventory WHERE player_id = ?", args: ["race"] });
    expect(Object.fromEntries(inv.rows.map((r) => [r.item_id, Number(r.quantity)]))).toEqual({ MAT_PLANK: 2 });
  });
  it("the repair hand-in is idempotent: repeating it cannot consume materials twice", async () => {
    const b = new Bot("repair"); await b.load(); await b.do("profile.create", { name: "Rep" });
    await b.do("interact", { id: "wreck" }, b.special("wreck"));
    await b.gather("MAT_WOOD", 10, ["wood_pile"]);
    await b.gather("MAT_FIBRE", 9, ["beach_grass"]);
    await b.craft("R_ROPE", 3, b.special("worksurface"));
    await b.do("quest.give", { id: "HH_PROLOGUE_002" }, b.npc("tovan"));
    const again = await b.raw("quest.give", { id: "HH_PROLOGUE_002" }, b.npc("tovan"));
    expect(again.ok).toBe(false);
    expect(b.have("MAT_WOOD")).toBe(5);
  });
  it("fishing: cast, bite, reel; reeling early loses the fish but never the rod", async () => {
    const b = new Bot("fish"); await b.load(); await b.do("profile.create", { name: "Fin" });
    expect((await b.raw("fish.cast", { spot: "fs_dock" }, { x: 127, z: 212 })).ok).toBe(false); // no rod yet
    for (let i = 0; i < 5; i++) await b.do("gather", { nodeId: "woodpile" }, { x: 114, z: 202 });
    await b.gather("MAT_FIBRE", 3, ["beach_grass"]);
    await b.craft("R_ROD", 1, b.special("worksurface"));
    await b.do("fish.cast", { spot: "fs_dock" }, { x: 127, z: 212 });
    expect(b.s.player.cast).toBeTruthy();
    expect(JSON.stringify(b.s)).not.toContain("species"); // the fish stays secret until it is landed
    b.now -= 9000; // reel immediately
    expect((await b.raw("fish.reel", { result: "clean" })).ok).toBe(false);
    await b.do("fish.cast", { spot: "fs_dock" }, { x: 127, z: 212 });
    b.now += 13000;
    const r = await b.do("fish.reel", { result: "clean" });
    const ev = r.ok ? r.events.find((e) => e.t === "fish") : null;
    expect(ev).toBeTruthy();
    expect(b.s.player.tools).toContain("TOOL_ROD_01");
    expect(b.s.player.counters["fish:clean"]).toBe(1);
  });
  it("resident requests can be cancelled; story quests cannot", async () => {
    const b = new Bot("cancel"); await b.load(); await b.do("profile.create", { name: "Can" });
    expect((await b.raw("quest.abandon", { id: "HH_PROLOGUE_001" })).ok).toBe(false);
    expect((await b.raw("quest.accept", { id: "REQ_MIRA_BERRIES" }, b.npc("mira"))).ok).toBe(false); // not unlocked yet
  });
});
