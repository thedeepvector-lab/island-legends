import { ITEMS, isProtected, itemName } from "./items";
import {
  RECIPES, STRUCTURES, STATION_RANGE, STATION_NAMES, CROPS, WATER_LASTS_MS, DRY_RATE, FISH_TABLES, NPCS, QUESTS, QUEST_LIST, MEMORY_STONES,
  TIERS, tierOf, skillLevel, packCapacity, storageCapacity, energyNow, MAX_ENERGY, ITEM_DISC, CREATURES, COLLECTION_TOTAL, MILESTONES, HATS, SHOP,
  SKIN_TONES, HAIR_COLORS, SHIRT_COLORS, routeBlock, isNight, weatherAt, eventOn, friendLevel, FRIEND_GIFTS, HOME_LEVELS, WILD_PLOTS, FISH_IDS,
  type Objective, type QuestDef, type Rewards, type Station,
} from "./content";
import { ISLANDS, NODE_TYPES, getLayout, terrainHeight, platformAt, isActive, chartDistance, SYMBOL_ORDER, DECOR_SOLID, type IslandDef, type SpecialDef } from "./world";
import { RuleError, type ActionEnvelope, type Bag, type Container, type GameEvent, type GameState, type IslandId, type LedgerEntry, type NpcId, type PlotState, type Settings, type Structure } from "./types";

export const SAVE_VERSION = 1;
export interface Ctx { now: number; rnd: () => number; events: GameEvent[]; ledger: LedgerEntry[]; pos: { x: number; z: number } | null; gained: Bag; overflowed: boolean }
export const makeCtx = (now: number, rnd: () => number = Math.random): Ctx => ({ now, rnd, events: [], ledger: [], pos: null, gained: {}, overflowed: false });

const fail = (code: string, message: string): never => { throw new RuleError(code, message); };
const int = (v: unknown, lo: number, hi: number, name: string): number => {
  if (typeof v !== "number" || !Number.isFinite(v) || Math.floor(v) !== v || v < lo || v > hi) fail("bad_input", `That ${name} doesn't look right.`);
  return v as number;
};
const str = (v: unknown, name: string): string => { if (typeof v !== "string" || v.length > 64) fail("bad_input", `Missing ${name}.`); return v as string; };
const rint = (ctx: Ctx, min: number, max: number) => min + Math.floor(ctx.rnd() * (max - min + 1));

export const DEFAULT_SETTINGS: Settings = {
  master: 0.8, music: 0.5, ambience: 0.7, effects: 0.8, quality: "medium", reducedMotion: false, uiScale: 1, camSensitivity: 1, invertY: false, subtitles: true, hints: true,
  keys: { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD", interact: "KeyE", inventory: "KeyI", journal: "KeyJ", map: "KeyM", build: "KeyB", craft: "KeyC", collection: "KeyK", help: "KeyH", run: "ShiftLeft" },
};

/* ───────────────────────── New game ───────────────────────── */

export function newGame(id: string, name: string, now: number): GameState {
  const s: GameState = {
    v: SAVE_VERSION,
    player: {
      id, name, created: false, createdAt: now, xp: 0, shells: 0, shards: 0, reputation: 0,
      avatar: { skin: 1, hair: 1, shirt: 3, hat: "none" }, hats: ["none", "straw", "bandana"], tools: [],
      island: "hearthhome", pos: null, boatTier: 0, homeLevel: 0, energy: 60, energyAt: now,
      skills: { gather: 0, craft: 0, wayfind: 0, fish: 0 }, flags: {}, recipes: [], counters: {}, quick: [null, null, null, null, null],
      voyage: null, lastGatherAt: 0, gifts: {}, puzzle: {}, fog: {}, settings: structuredClone(DEFAULT_SETTINGS), cast: null,
    },
    inv: { pack: {}, storage: {}, overflow: {} },
    structures: WILD_PLOTS.map((p) => ({ id: p.id, island: "hearthhome" as IslandId, type: "PLOT_WILD", x: p.x, z: p.z, rot: 0, s: {} })),
    nodes: {}, quests: {}, disc: {}, friends: {}, priv: {},
  };
  return s;
}
/** Bring an older save up to the current version. Add a step here whenever SAVE_VERSION grows. */
export function migrate(s: GameState): GameState {
  if (!s.v) s.v = 1;
  s.player.settings = { ...DEFAULT_SETTINGS, ...s.player.settings, keys: { ...DEFAULT_SETTINGS.keys, ...(s.player.settings?.keys ?? {}) } };
  s.priv ??= {};
  return s;
}

/* ───────────────────────── Inventory helpers ───────────────────────── */

export const slotsUsed = (bag: Bag) => Object.entries(bag).reduce((a, [id, q]) => a + (isProtected(id) ? 0 : Math.ceil(q / (ITEMS[id]?.stack ?? 99))), 0);
const capacityOf = (s: GameState, c: Container) => (c === "pack" ? packCapacity(s) : c === "storage" ? storageCapacity(s) : 9999);
/** How many of `item` still fit into a container. */
export function roomFor(s: GameState, c: Container, item: string): number {
  if (isProtected(item)) return c === "pack" ? 99 : 0;
  const bag = s.inv[c], stack = ITEMS[item].stack, have = bag[item] ?? 0;
  const partial = have % stack === 0 ? 0 : stack - (have % stack);
  return partial + Math.max(0, capacityOf(s, c) - slotsUsed(bag)) * stack;
}
const count = (s: GameState, item: string) => s.inv.pack[item] ?? 0;
function take(s: GameState, item: string, qty: number, c: Container = "pack") {
  const have = s.inv[c][item] ?? 0;
  if (have < qty) fail("missing_items", `You need ${qty - have} more ${itemName(item)}.`);
  if (have === qty) delete s.inv[c][item]; else s.inv[c][item] = have - qty;
}
function discover(s: GameState, ctx: Ctx, id: string, d?: { size?: number }) {
  const cur = s.disc[id];
  if (!cur) { s.disc[id] = { at: ctx.now, loc: s.player.island, d }; ctx.events.push({ t: "discovery", id }); return true; }
  if (d?.size && (cur.d?.size ?? 0) < d.size) cur.d = { ...cur.d, size: d.size };
  return false;
}
export function give(s: GameState, ctx: Ctx, item: string, qty: number) {
  const def = ITEMS[item];
  if (!def) fail("bad_item", "Unknown item.");
  if (def.type === "Tool") { if (!s.player.tools.includes(item)) { s.player.tools.push(item); ctx.gained[item] = 1; autoQuick(s, item); } return; }
  const fit = Math.min(qty, roomFor(s, "pack", item));
  if (fit > 0) s.inv.pack[item] = (s.inv.pack[item] ?? 0) + fit;
  if (qty > fit) { s.inv.overflow[item] = (s.inv.overflow[item] ?? 0) + (qty - fit); ctx.overflowed = true; }
  ctx.gained[item] = (ctx.gained[item] ?? 0) + qty;
  if (ITEM_DISC[item]) discover(s, ctx, ITEM_DISC[item]);
  if ((def.energy || def.type === "Seed") && fit > 0) autoQuick(s, item);
}
function autoQuick(s: GameState, item: string) {
  const q = s.player.quick;
  if (q.includes(item)) return;
  const i = q.indexOf(null);
  if (i >= 0) q[i] = item;
}
function money(s: GameState, ctx: Ctx, cur: "shells" | "shards" | "reputation", delta: number, reason: string) {
  if (!delta) return;
  if (s.player[cur] + delta < 0) fail("too_poor", cur === "shells" ? `You need ${-delta - s.player.shells} more Shells.` : "You need more Star Shards.");
  s.player[cur] += delta;
  ctx.ledger.push({ currency: cur, delta, reason });
}
function addXp(s: GameState, ctx: Ctx, skill: keyof GameState["player"]["skills"], n: number) {
  const before = skillLevel(s.player.skills[skill]);
  s.player.skills[skill] += n; s.player.xp += n;
  const after = skillLevel(s.player.skills[skill]);
  if (after > before) ctx.events.push({ t: "level", skill, level: after });
}
const toast = (ctx: Ctx, msg: string, tone: "good" | "info" | "warn" = "info") => ctx.events.push({ t: "toast", msg, tone });

/* ───────────────────────── Quest helpers ───────────────────────── */

const questDone = (s: GameState, id: string) => s.quests[id]?.st === "done";
export function statValue(s: GameState, stat: string): number {
  if (stat === "requests") return QUEST_LIST.filter((q) => q.type !== "Main" && questDone(s, q.id)).length;
  if (stat === "fishSpecies") return FISH_IDS.filter((f) => s.disc[f]).length;
  if (stat === "memoryStones") return MEMORY_STONES.filter((m) => s.disc[m]).length;
  return 0;
}
/** Progress (0…n) of one objective. Shared by the server and the journal UI. */
export function objectiveProgress(s: GameState, q: QuestDef, i: number): number {
  const o = q.objectives[i], st = s.quests[q.id];
  if (!st) return 0;
  if (st.st === "done") return o.n;
  const latched = st.p[i] ?? 0;
  switch (o.k) {
    case "have": return Math.max(latched, Math.min(o.n, count(s, o.item)));
    case "count": case "give": return Math.min(o.n, latched);
    case "life": return Math.max(latched, Math.min(o.n, s.player.counters[o.ev] ?? 0));
    case "tool": return s.player.tools.includes(o.item) ? 1 : latched;
    case "stat": return Math.max(latched, Math.min(o.n, statValue(s, o.stat)));
  }
}
export const objectiveDone = (s: GameState, q: QuestDef, i: number) => objectiveProgress(s, q, i) >= q.objectives[i].n;
/** Index of the first unfinished objective (objectives are shown one step at a time). */
export const currentObjective = (s: GameState, q: QuestDef) => { for (let i = 0; i < q.objectives.length; i++) if (!objectiveDone(s, q, i)) return i; return -1; };
export function questAvailable(s: GameState, q: QuestDef) { return !s.quests[q.id] && q.requires.every((r) => questDone(s, r)); }
/** A `give` step the player can do right now with this NPC. */
export function giveOptions(s: GameState, npc: NpcId): { quest: QuestDef; i: number; o: Extract<Objective, { k: "give" }>; ready: boolean }[] {
  const out = [];
  for (const q of QUEST_LIST) {
    if (s.quests[q.id]?.st !== "active") continue;
    const i = currentObjective(s, q);
    if (i < 0) continue;
    const o = q.objectives[i];
    if (o.k !== "give" || o.npc !== npc) continue;
    out.push({ quest: q, i, o, ready: o.items.every(([it, n]) => count(s, it) >= n) });
  }
  return out;
}
function bump(s: GameState, ctx: Ctx, ev: string, n = 1) {
  s.player.counters[ev] = (s.player.counters[ev] ?? 0) + n;
  for (const q of QUEST_LIST) {
    const st = s.quests[q.id];
    if (st?.st !== "active") continue;
    q.objectives.forEach((o, i) => {
      if (o.k === "count" && o.ev === ev && (st.p[i] ?? 0) < o.n) { st.p[i] = Math.min(o.n, (st.p[i] ?? 0) + n); ctx.events.push({ t: "quest.progressed", id: q.id }); }
      else if (o.k === "life" && o.ev === ev) ctx.events.push({ t: "quest.progressed", id: q.id });
    });
  }
}
export function rewardLines(r: Rewards): string[] {
  const out: string[] = [];
  if (r.shells) out.push(`${r.shells} Shells`);
  if (r.shards) out.push(`${r.shards} Star Shard${r.shards > 1 ? "s" : ""}`);
  if (r.rep) out.push(`${r.rep} Reputation`);
  for (const [it, n] of r.items ?? []) out.push(`${n} × ${itemName(it)}`);
  for (const t of r.tools ?? []) out.push(itemName(t));
  if (r.boatTier) out.push(`Boat: ${["", "Patchwork Skiff", "Reinforced Sloop", "Explorer Cutter", "Tidewake Vessel"][r.boatTier]}`);
  for (const rc of r.recipes ?? []) out.push(`Recipe: ${itemName(RECIPES[rc].out)}`);
  if (r.hat) out.push(HATS[r.hat].name);
  if (r.flags?.includes("shopOpen")) out.push("Mira's shop is open");
  if (r.flags?.includes("mapUnlocked")) out.push("World map and Sea Chart unlocked");
  if (r.flags?.includes("routeWhisperwood")) out.push("Route discovered: Whisperwood");
  return out;
}
function grant(s: GameState, ctx: Ctx, r: Rewards, reason: string) {
  if (r.shells) money(s, ctx, "shells", r.shells, reason);
  if (r.shards) money(s, ctx, "shards", r.shards, reason);
  if (r.rep) money(s, ctx, "reputation", r.rep, reason);
  if (r.xp) s.player.xp += r.xp;
  for (const [it, n] of r.items ?? []) give(s, ctx, it, n);
  for (const t of r.tools ?? []) give(s, ctx, t, 1);
  for (const f of r.flags ?? []) s.player.flags[f] = 1;
  for (const rc of r.recipes ?? []) if (!s.player.recipes.includes(rc)) s.player.recipes.push(rc);
  if (r.boatTier) s.player.boatTier = Math.max(s.player.boatTier, r.boatTier);
  if (r.friend) befriend(s, r.friend[0], r.friend[1]);
  if (r.hat && !s.player.hats.includes(r.hat)) s.player.hats.push(r.hat);
}
function befriend(s: GameState, npc: NpcId, pts: number) {
  const f = (s.friends[npc] ??= { pts: 0, st: "met" });
  f.pts = Math.min(200, f.pts + pts);
}

/** Runs after every action: starts and completes quests, awards tiers and milestones. Rewards are granted exactly once. */
export function afterAction(s: GameState, ctx: Ctx) {
  if (!s.player.created) return;
  for (let guard = 0; guard < 12; guard++) {
    let changed = false;
    for (const q of QUEST_LIST) {
      if (q.type === "Main" && questAvailable(s, q)) { s.quests[q.id] = { st: "active", p: [] }; ctx.events.push({ t: "quest.started", id: q.id }); changed = true; }
      const st = s.quests[q.id];
      if (st?.st === "active" && q.objectives.every((_, i) => objectiveDone(s, q, i))) {
        st.st = "done"; st.at = ctx.now; st.p = q.objectives.map((o) => o.n);
        grant(s, ctx, q.rewards, `quest:${q.id}`);
        ctx.events.push({ t: "quest.completed", id: q.id, rewards: rewardLines(q.rewards) });
        bump(s, ctx, "quest:done"); if (q.type !== "Main") bump(s, ctx, "request:done");
        changed = true;
      }
    }
    for (const npc of Object.keys(s.friends) as NpcId[]) {
      if (friendLevel(s.friends[npc].pts) >= 2 && !s.player.flags[`gift_${npc}`]) {
        s.player.flags[`gift_${npc}`] = 1;
        const [it, n] = FRIEND_GIFTS[npc];
        give(s, ctx, it, n); discover(s, ctx, `STORY_${npc}`);
        ctx.events.push({ t: "milestone", title: `${NPCS[npc].name} is now your friend`, rewards: [`${n} × ${itemName(it)}`, `${NPCS[npc].name}'s story added to your Collection`] });
        changed = true;
      }
    }
    const total = Object.keys(s.disc).length;
    for (const m of MILESTONES) {
      if (total >= m.at && !s.player.flags[`ms_${m.at}`]) {
        s.player.flags[`ms_${m.at}`] = 1;
        money(s, ctx, "shells", m.shells, `milestone:${m.at}`); money(s, ctx, "shards", m.shards, `milestone:${m.at}`);
        ctx.events.push({ t: "milestone", title: m.at >= COLLECTION_TOTAL ? "Collection complete!" : `${m.at} discoveries`, rewards: [`${m.shells} Shells`, ...(m.shards ? [`${m.shards} Star Shards`] : [])] });
        changed = true;
      }
    }
    const tier = tierOf(s);
    if (tier > (s.player.flags.tier ?? 0)) { s.player.flags.tier = tier; ctx.events.push({ t: "tier", tier }); changed = true; }
    if (s.player.flags.storyDone && !s.player.flags.ending) { s.player.flags.ending = 1; ctx.events.push({ t: "ending" }); changed = true; }
    if (!changed) break;
  }
  if (Object.keys(ctx.gained).length) ctx.events.unshift({ t: "items", items: Object.entries(ctx.gained).map(([item, qty]) => ({ item, qty })), overflow: ctx.overflowed });
}

/* ───────────────────────── Geometry / validation helpers ───────────────────────── */

const SLACK = 2.5;
function near(ctx: Ctx, x: number, z: number, range: number, what: string) {
  if (!ctx.pos) fail("no_position", "Move a little and try again.");
  if (Math.hypot(ctx.pos!.x - x, ctx.pos!.z - z) > range + SLACK) fail("too_far", `Walk closer to ${what}.`);
}
const toolTier = (s: GameState, kind: string) => Math.max(0, ...s.player.tools.map((t) => (ITEMS[t].tool?.kind === kind ? ITEMS[t].tool!.tier : 0)));
export const hasTool = toolTier;
export function gatherSeconds(s: GameState, type: string, now: number) {
  const t = NODE_TYPES[type];
  return t.time * (1 - 0.04 * (skillLevel(s.player.skills.gather) - 1)) * (energyNow(s, now) >= 50 ? 0.8 : 1);
}
/** Why a node can't be gathered right now (null = it can). */
export function gatherBlock(s: GameState, type: string): string | null {
  const t = NODE_TYPES[type];
  if (t.tool === "hands") return null;
  const have = toolTier(s, t.tool);
  if (have >= t.tier) return null;
  if (t.tool === "dive") return "You need a Diving Kit to search underwater.";
  const kind = t.tool === "axe" ? "axe" : "pickaxe";
  if (have === 0) return `You need ${t.tool === "axe" ? "an axe" : "a pickaxe"} for this. Finish the prologue to get your first tools.`;
  const want = t.tool === "axe" ? "Stone Axe" : t.tier === 2 ? "Stone Pickaxe" : "Copper Pick (Edda on Pebblebreak has one)";
  return `Your ${kind} isn't strong enough. This needs a ${want}.`;
}
export function footprint(type: string, x: number, z: number, rot: number) {
  const d = STRUCTURES[type], odd = rot % 2 === 1;
  return { x0: x, z0: z, x1: x + (odd ? d.d : d.w), z1: z + (odd ? d.w : d.d) };
}
const rectDist = (r: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
/** Placement validation shared by the ghost preview and the server. Returns null when valid. */
export function placeBlock(s: GameState, type: string, x: number, z: number, rot: number, ignoreId?: string): string | null {
  const def = ISLANDS.hearthhome, sd = STRUCTURES[type];
  if (!sd || sd.fixed) return "That can't be built.";
  if (!Number.isInteger(x) || !Number.isInteger(z) || ![0, 1, 2, 3].includes(rot)) return "Not on the grid.";
  const r = footprint(type, x, z, rot);
  if (r.x0 < 6 || r.z0 < 6 || r.x1 > def.size - 6 || r.z1 > def.size - 6) return "Too close to the edge of the island.";
  let lo = Infinity, hi = -Infinity;
  for (const [px, pz] of [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1], [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2]]) {
    const h = terrainHeight(def, px, pz); lo = Math.min(lo, h); hi = Math.max(hi, h);
    if (platformAt(def, px, pz, { dockRestored: 1 })) return "The dock must stay clear.";
  }
  if (lo < 0.9) return "Too close to the water.";
  if (hi - lo > 1.1) return "The ground is too steep here.";
  for (const nb of def.noBuild) if (r.x1 > nb.x0 && r.x0 < nb.x1 && r.z1 > nb.z0 && r.z0 < nb.z1) return "Keep the main paths clear.";
  for (const o of s.structures) {
    if (o.island !== "hearthhome" || o.id === ignoreId) continue;
    const f = footprint(o.type, o.x, o.z, o.rot);
    if (r.x1 > f.x0 && r.x0 < f.x1 && r.z1 > f.z0 && r.z0 < f.z1) return "Something is already built here.";
  }
  const l = getLayout("hearthhome");
  for (const n of l.nodes) if (rectDist(r, n.x, n.z) < 1.4) return `Too close to ${NODE_TYPES[n.type].name}.`;
  for (const d of l.decor) if (DECOR_SOLID[d.kind] && rectDist(r, d.x, d.z) < DECOR_SOLID[d.kind] + 0.3) return "A tree or rock is in the way.";
  for (const sp of def.specials) if (rectDist(r, sp.x, sp.z) < 3) return `Too close to ${sp.name}.`;
  for (const n of def.npcs) if (rectDist(r, n.x, n.z) < 3) return `${NPCS[n.npc].name} is standing there!`;
  return null;
}
function stationNear(s: GameState, ctx: Ctx, station: Station): boolean {
  if (station === "none") return true;
  if (!ctx.pos) return false;
  const isl = s.player.island, p = ctx.pos;
  if (station === "workbench" && ISLANDS[isl].specials.some((sp) => sp.kind === "station" && Math.hypot(sp.x - p.x, sp.z - p.z) <= STATION_RANGE + SLACK)) return true;
  return s.structures.some((st) => st.island === isl && STRUCTURES[st.type].station === station && Math.hypot(st.x + 0.5 - p.x, st.z + 0.5 - p.z) <= STATION_RANGE + SLACK);
}
/** Stations within reach of a position (used by the crafting screen). */
export function stationsNear(s: GameState, pos: { x: number; z: number }): Station[] {
  const ctx = { pos } as Ctx;
  return (["workbench", "sawmill", "smelter", "loom", "kitchen"] as Station[]).filter((st) => stationNear(s, ctx, st));
}
export function tagCount(s: GameState, tag: string) { return Object.entries(s.inv.pack).reduce((a, [id, q]) => a + (ITEMS[id]?.tags?.includes(tag) ? q : 0), 0); }
export function recipeBlock(s: GameState, id: string, qty: number, now: number): string | null {
  const r = RECIPES[id];
  if (!r) return "Unknown recipe.";
  if (r.locked && !s.player.recipes.includes(id)) return "You haven't learned this recipe yet. Keep following the story.";
  if (r.tier && tierOf(s) < r.tier) return `Unlocks when you become a ${TIERS[r.tier].name}: ${TIERS[r.tier].proof}.`;
  if (r.event && !eventOn(now, r.event)) return "Only craftable during the Driftwood Festival (every weekend).";
  if (ITEMS[r.out].type === "Tool" && s.player.tools.includes(r.out)) return "You already own this tool.";
  for (const ing of r.ing) {
    const have = ing.item ? count(s, ing.item) : tagCount(s, ing.tag!);
    if (have < ing.qty * qty) return `You need ${ing.qty * qty - have} more ${ing.item ? itemName(ing.item) : `${ing.tag} (any kind)`}.`;
  }
  return null;
}

/* ───────────────────────── Farming ───────────────────────── */

const sprinklerNear = (s: GameState, st: Structure) => s.structures.some((o) => o.type === "BLD_SPRINKLER" && Math.hypot(o.x - st.x, o.z - st.z) <= (STRUCTURES.BLD_SPRINKLER.water ?? 4) + 1);
/** Growth in ms, worked out from server timestamps so crops grow while the player is away. */
export function cropProgress(p: PlotState, now: number, auto: boolean): number {
  if (!p.crop) return 0;
  const from = p.tickAt ?? now, elapsed = Math.max(0, now - from);
  const wet = auto ? elapsed : Math.max(0, Math.min(now, p.wateredUntil ?? 0) - from);
  return Math.min(CROPS[p.crop].growMs, (p.progress ?? 0) + wet + (elapsed - wet) * DRY_RATE);
}
export const plotInfo = (s: GameState, st: Structure, now: number) => {
  const p = st.s ?? {}, auto = sprinklerNear(s, st);
  const prog = cropProgress(p, now, auto), grow = p.crop ? CROPS[p.crop].growMs : 1;
  return { progress: prog, frac: p.crop ? prog / grow : 0, ripe: !!p.crop && prog >= grow, watered: auto || (p.wateredUntil ?? 0) > now, auto };
};
function settle(s: GameState, st: Structure, now: number) {
  const p = (st.s ??= {});
  if (!p.crop) return;
  p.progress = cropProgress(p, now, sprinklerNear(s, st)); p.tickAt = now;
}
/** Rain waters every planted plot. Called whenever the player's save is touched. */
export function settleWorld(s: GameState, now: number) {
  if (weatherAt(now) !== "rain") return;
  for (const st of s.structures) if (st.s?.crop && (st.s.wateredUntil ?? 0) < now + WATER_LASTS_MS / 2) { settle(s, st, now); st.s.wateredUntil = now + WATER_LASTS_MS; }
}

/* ───────────────────────── Actions ───────────────────────── */

type P = Record<string, unknown>;
type Handler = (s: GameState, p: P, ctx: Ctx) => void;
const island = (s: GameState): IslandDef => ISLANDS[s.player.island];
function findSpecial(s: GameState, id: string): SpecialDef {
  const sp = island(s).specials.find((x) => x.id === id);
  if (!sp || !isActive(sp, s.player.flags)) fail("not_here", "That isn't here any more.");
  return sp!;
}
function findPlot(s: GameState, ctx: Ctx, id: string): Structure {
  const st = s.structures.find((x) => x.id === id && x.island === s.player.island);
  if (!st || !STRUCTURES[st.type].plot) fail("not_here", "That plot isn't here.");
  near(ctx, st!.x + 0.5, st!.z + 0.5, 4, "the plot");
  return st!;
}
function npcHere(s: GameState, ctx: Ctx, npc: NpcId) {
  const spot = island(s).npcs.find((n) => n.npc === npc && isActive(n, s.player.flags));
  if (!spot) fail("not_here", `${NPCS[npc]?.name ?? "They"} isn't on this island.`);
  near(ctx, spot!.x, spot!.z, 5, NPCS[npc].name);
}
const needNoVoyage = (s: GameState) => { if (s.player.voyage) fail("at_sea", "You are at sea! Finish your voyage first."); };

export const ACTIONS: Record<string, Handler> = {
  "profile.create": (s, p) => {
    const name = str(p.name, "name").trim().replace(/\s+/g, " ");
    if (!/^[\p{L}\p{N} _'-]{2,16}$/u.test(name)) fail("bad_name", "Pick a name with 2 to 16 letters or numbers.");
    s.player.name = name; s.player.created = true;
    setAvatar(s, p.avatar);
  },
  "profile.avatar": (s, p) => setAvatar(s, p.avatar),
  "settings.save": (s, p) => {
    const i = (p.settings ?? {}) as Partial<Settings>, d = s.player.settings;
    const vol = (v: unknown, f: number) => (typeof v === "number" && v >= 0 && v <= 1 ? v : f);
    s.player.settings = {
      master: vol(i.master, d.master), music: vol(i.music, d.music), ambience: vol(i.ambience, d.ambience), effects: vol(i.effects, d.effects),
      quality: i.quality === "low" || i.quality === "high" || i.quality === "medium" ? i.quality : d.quality,
      reducedMotion: !!i.reducedMotion, invertY: !!i.invertY, subtitles: i.subtitles !== false, hints: i.hints !== false,
      uiScale: typeof i.uiScale === "number" ? Math.min(1.4, Math.max(0.8, i.uiScale)) : d.uiScale,
      camSensitivity: typeof i.camSensitivity === "number" ? Math.min(2, Math.max(0.3, i.camSensitivity)) : d.camSensitivity,
      keys: Object.fromEntries(Object.keys(DEFAULT_SETTINGS.keys).map((k) => [k, typeof i.keys?.[k] === "string" && i.keys[k].length < 20 ? i.keys[k] : d.keys[k]])),
    };
  },
  "pos.save": (s, p) => {
    const fog = p.fog as Record<string, string> | undefined;
    if (fog && typeof fog === "object") for (const [k, v] of Object.entries(fog)) if (ISLANDS[k as IslandId] && typeof v === "string" && /^[0-9a-f]{64}$/.test(v)) s.player.fog[k] = orHex(s.player.fog[k], v);
  },

  gather: (s, p, ctx) => {
    needNoVoyage(s);
    const id = str(p.nodeId, "node"), isl = s.player.island, node = getLayout(isl).nodeById[id];
    if (!node) fail("not_here", "That isn't here.");
    const t = NODE_TYPES[node.type], key = `${isl}:${id}`;
    near(ctx, node.x, node.z, t.tool === "dive" ? 4.5 : 3.4, t.name);
    const block = gatherBlock(s, node.type);
    if (block) fail("need_tool", block);
    if ((s.nodes[key] ?? 0) > ctx.now) fail("depleted", `${t.name} isn't ready yet. It will be back soon.`);
    if (ctx.now - s.player.lastGatherAt < gatherSeconds(s, node.type, ctx.now) * 600) fail("cooldown", "Whoa, slow down a little!");
    s.player.lastGatherAt = ctx.now;
    for (const y of t.yields) {
      if (y.chance && ctx.rnd() > y.chance) continue;
      give(s, ctx, y.item, rint(ctx, y.min, y.max) + (node.type === "driftwood" && eventOn(ctx.now, "driftwood") ? 1 : 0));
    }
    if (!t.infinite) s.nodes[key] = ctx.now + t.respawn * 1000;
    s.player.energy = Math.max(0, energyNow(s, ctx.now) - 1); s.player.energyAt = ctx.now;
    addXp(s, ctx, "gather", 2);
    bump(s, ctx, `gather:${node.type}`); bump(s, ctx, "gather:total");
  },

  interact: (s, p, ctx) => {
    needNoVoyage(s);
    const sp = findSpecial(s, str(p.id, "target")), f = s.player.flags, isl = s.player.island;
    near(ctx, sp.x, sp.z, sp.r ?? 3.4, sp.name);
    switch (sp.kind) {
      case "chart": if (!f.boatRepaired) fail("no_boat", "There's no point reading the chart until the boat is repaired."); break;
      case "memory": if (discover(s, ctx, `REL_STONE_${sp.id.slice(6)}`)) addXp(s, ctx, "wayfind", 8); break;
      case "dig": f.gotMapScrap = 1; give(s, ctx, "QST_MAPSCRAP", 1); money(s, ctx, "shells", 5, "bottle"); toast(ctx, "Inside the bottle: a torn corner of an old sea chart!", "good"); break;
      case "trunk":
        if (toolTier(s, "axe") < 2) fail("need_tool", "This trunk is as hard as iron. You need a Stone Axe (4 Wood + 5 Stone).");
        f.trunkCleared = 1; give(s, ctx, "MAT_HARDWOOD", 2); toast(ctx, "The trunk splits! Blue light spills out of the hollow behind it.", "good"); break;
      case "rune": {
        if (sp.id === "arch" && toolTier(s, "dive") < 1) fail("need_tool", "The arch is underwater. You need a Diving Kit.");
        const n = sp.id === "hollow" ? 1 : sp.id === "arch" ? 2 : 3;
        f[`gotRune${n}`] = 1; give(s, ctx, `QST_RUNE_${n}`, 1); addXp(s, ctx, "wayfind", 15); break;
      }
      case "pedestal": {
        if (f.symbolsSolved) { toast(ctx, "The stone hums contentedly."); break; }
        const seq = (s.player.puzzle.symbols ??= []);
        if (sp.symbol === SYMBOL_ORDER[seq.length]) {
          seq.push(sp.symbol!);
          if (seq.length === SYMBOL_ORDER.length) { f.symbolsSolved = 1; bump(s, ctx, "puzzle:symbols"); ctx.events.push({ t: "puzzle", id: "symbols", ok: true, solved: true }); }
          else ctx.events.push({ t: "puzzle", id: "symbols", ok: true });
        } else { s.player.puzzle.symbols = []; ctx.events.push({ t: "puzzle", id: "symbols", ok: false }); }
        break;
      }
      case "chest": f.ruinChest = 1; discover(s, ctx, "REL_CHEST"); money(s, ctx, "shells", 100, "chest"); money(s, ctx, "shards", 2, "chest"); toast(ctx, "Inside: a brass compass that always points to the Tide-Gate.", "good"); break;
      case "gate": {
        if (!f.symbolsSolved) fail("locked", "The gate is silent. Wake the four stones first.");
        for (const r of ["QST_RUNE_1", "QST_RUNE_2", "QST_RUNE_3"]) if (!count(s, r)) fail("missing_items", "You need all three rune fragments.");
        for (const r of ["QST_RUNE_1", "QST_RUNE_2", "QST_RUNE_3"]) take(s, r, 1);
        f.gateActive = 1; break;
      }
    }
    bump(s, ctx, `interact:${isl}:${sp.id}`);
  },

  discover: (s, p, ctx) => {
    const id = str(p.id, "discovery");
    if (id.startsWith("CRE_")) {
      const kind = id.slice(4);
      if (!CREATURES[kind] || !island(s).creatures.some((c) => c.kind === kind)) fail("not_here", "That creature doesn't live here.");
      if (discover(s, ctx, id)) addXp(s, ctx, "wayfind", 4);
      return;
    }
    const lm = island(s).landmarks.find((l) => l.id === id);
    if (!lm) fail("not_here", "Nothing to discover here.");
    near(ctx, lm!.x, lm!.z, lm!.r + 6, lm!.name);
    if (discover(s, ctx, id)) { addXp(s, ctx, "wayfind", 6); bump(s, ctx, `discover:${id}`); }
  },

  craft: (s, p, ctx) => {
    needNoVoyage(s);
    const id = str(p.recipe, "recipe"), r = RECIPES[id];
    if (!r) fail("bad_recipe", "Unknown recipe.");
    const qty = ITEMS[r.out].type === "Tool" ? 1 : int(p.qty ?? 1, 1, 20, "amount");
    const block = recipeBlock(s, id, qty, ctx.now);
    if (block) fail("cannot_craft", block);
    if (!stationNear(s, ctx, r.station)) fail("no_station", `Stand near a ${STATION_NAMES[r.station]} to craft this.`);
    for (const ing of r.ing) {
      if (ing.item) take(s, ing.item, ing.qty * qty);
      else {
        let left = ing.qty * qty;
        const pool = Object.keys(s.inv.pack).filter((k) => ITEMS[k].tags?.includes(ing.tag!)).sort((a, b) => (ITEMS[a].sell ?? 0) - (ITEMS[b].sell ?? 0));
        for (const k of pool) { const n = Math.min(left, count(s, k)); take(s, k, n); left -= n; if (!left) break; }
      }
    }
    give(s, ctx, r.out, r.qty * qty);
    addXp(s, ctx, "craft", 2 * qty);
    bump(s, ctx, `craft:${r.out}`, r.qty * qty); bump(s, ctx, "craft:total", qty);
  },

  "build.place": (s, p, ctx) => {
    needNoVoyage(s);
    if (s.player.island !== "hearthhome") fail("not_home", "You can only build on your home island, Hearthhome.");
    const type = str(p.type, "structure"), x = int(p.x, 0, 256, "spot"), z = int(p.z, 0, 256, "spot"), rot = int(p.rot ?? 0, 0, 3, "rotation");
    const block = placeBlock(s, type, x, z, rot);
    if (block) fail("blocked", block);
    near(ctx, x, z, 30, "the spot");
    if (!count(s, type)) fail("missing_items", `You don't have a ${itemName(type)}. Craft one at a workbench first.`);
    take(s, type, 1);
    const n = (s.player.counters.sid = (s.player.counters.sid ?? 0) + 1);
    const st: Structure = { id: `s${n}`, island: "hearthhome", type, x, z, rot };
    if (STRUCTURES[type].plot) st.s = { prepared: true };
    s.structures.push(st);
    bump(s, ctx, `place:${type}`); bump(s, ctx, "place:total");
    if (STRUCTURES[type].cat === "Decoration") bump(s, ctx, "place:decor");
  },
  "build.move": (s, p, ctx) => {
    if (s.player.island !== "hearthhome") fail("not_home", "You can only build on your home island.");
    const st = s.structures.find((x) => x.id === p.id);
    if (!st || STRUCTURES[st.type].fixed) fail("not_here", "That can't be moved.");
    const x = int(p.x, 0, 256, "spot"), z = int(p.z, 0, 256, "spot"), rot = int(p.rot ?? 0, 0, 3, "rotation");
    const block = placeBlock(s, st!.type, x, z, rot, st!.id);
    if (block) fail("blocked", block);
    near(ctx, x, z, 30, "the spot");
    st!.x = x; st!.z = z; st!.rot = rot;
  },
  "build.remove": (s, p, ctx) => {
    if (s.player.island !== "hearthhome") fail("not_home", "You can only build on your home island.");
    const i = s.structures.findIndex((x) => x.id === p.id), st = s.structures[i];
    if (!st || STRUCTURES[st.type].fixed) fail("not_here", "That can't be picked up.");
    if (STRUCTURES[st.type].storage && slotsUsed(s.inv.storage) > storageCapacity(s) - STRUCTURES[st.type].storage!) fail("storage_full", "This crate still holds your things. Empty some storage first.");
    s.structures.splice(i, 1);
    give(s, ctx, st.type, 1);
    toast(ctx, `${itemName(st.type)} packed up and returned to you.`);
  },
  "home.upgrade": (s, _p, ctx) => {
    if (s.player.island !== "hearthhome") fail("not_home", "Your home is on Hearthhome.");
    const sp = ISLANDS.hearthhome.specials.find((x) => x.id === "home")!;
    near(ctx, sp.x, sp.z, 6, "your home");
    const next = HOME_LEVELS[s.player.homeLevel + 1];
    if (!next) fail("maxed", "Your home is already as grand as it gets.");
    if (s.player.homeLevel === 1 && tierOf(s) < 5) fail("tier", `The Wayfinder Lodge unlocks when you become an Islander: ${TIERS[5].proof}.`);
    for (const [it, n] of next.cost) if (count(s, it) < n) fail("missing_items", `You need ${n - count(s, it)} more ${itemName(it)}.`);
    for (const [it, n] of next.cost) take(s, it, n);
    s.player.homeLevel++;
    money(s, ctx, "reputation", 10, "home");
    toast(ctx, `Your home is now a ${next.name}! More backpack and storage space unlocked.`, "good");
  },

  "farm.prepare": (s, p, ctx) => {
    const st = findPlot(s, ctx, str(p.id, "plot"));
    if (st.s?.prepared) fail("already", "This plot is already prepared.");
    st.s = { prepared: true };
    bump(s, ctx, "farm:prepare");
  },
  "farm.plant": (s, p, ctx) => {
    const st = findPlot(s, ctx, str(p.id, "plot")), seed = str(p.seed, "seed"), crop = ITEMS[seed]?.crop;
    if (!st.s?.prepared) fail("not_ready", "Prepare the soil first.");
    if (st.s!.crop) fail("occupied", "Something is already growing here.");
    if (!crop) fail("bad_item", "That isn't a seed.");
    take(s, seed, 1);
    st.s = { prepared: true, crop, progress: 0, tickAt: ctx.now, wateredUntil: weatherAt(ctx.now) === "rain" ? ctx.now + WATER_LASTS_MS : 0 };
    bump(s, ctx, "farm:plant");
  },
  "farm.water": (s, p, ctx) => {
    const st = findPlot(s, ctx, str(p.id, "plot"));
    if (!toolTier(s, "can")) fail("need_tool", "You need a watering can. Mira has one for you.");
    if (!st.s?.crop) fail("empty", "Nothing is planted here yet.");
    if (plotInfo(s, st, ctx.now).ripe) fail("ripe", "This crop is ready to harvest!");
    settle(s, st, ctx.now);
    st.s!.wateredUntil = ctx.now + WATER_LASTS_MS;
    bump(s, ctx, "farm:water");
  },
  "farm.harvest": (s, p, ctx) => {
    const st = findPlot(s, ctx, str(p.id, "plot"));
    if (!st.s?.crop) fail("empty", "Nothing is planted here.");
    if (!plotInfo(s, st, ctx.now).ripe) fail("growing", "Not ready yet. Water it to help it grow faster.");
    const c = CROPS[st.s!.crop!];
    give(s, ctx, c.item, rint(ctx, c.min, c.max)); give(s, ctx, c.seed, 1);
    st.s = { prepared: true };
    addXp(s, ctx, "gather", 4);
    bump(s, ctx, "farm:harvest");
  },

  "inv.move": (s, p, ctx) => {
    const item = str(p.item, "item"), from = str(p.from, "container") as Container, to = str(p.to, "container") as Container;
    if (!ITEMS[item] || !s.inv[from] || !s.inv[to] || from === to) fail("bad_input", "That can't be moved.");
    if (to === "overflow") fail("bad_input", "Overflow is only for things that didn't fit.");
    if (isProtected(item)) fail("protected", "Quest items stay safely in your backpack.");
    if (from === "storage" || to === "storage") {
      if (s.player.island !== "hearthhome") fail("not_home", "Your storage is on Hearthhome.");
      const home = ISLANDS.hearthhome.specials.find((x) => x.id === "home")!;
      const spots = [...s.structures.filter((x) => x.type === "BLD_CRATE_01").map((x) => ({ x: x.x + 0.5, z: x.z + 0.5 })), ...(s.player.homeLevel > 0 ? [home] : [])];
      if (!ctx.pos || !spots.some((c) => Math.hypot(c.x - ctx.pos!.x, c.z - ctx.pos!.z) <= 6 + SLACK)) fail("too_far", "Stand next to a Storage Crate to use storage.");
    }
    const want = int(p.qty, 1, 9999, "amount"), qty = Math.min(want, s.inv[from][item] ?? 0, roomFor(s, to, item));
    if (qty <= 0) fail("full", (s.inv[from][item] ?? 0) <= 0 ? "You don't have that." : to === "pack" ? "Your backpack is full." : "Storage is full. Build another Storage Crate.");
    take(s, item, qty, from);
    s.inv[to][item] = (s.inv[to][item] ?? 0) + qty;
  },
  "inv.discard": (s, p) => {
    const item = str(p.item, "item");
    if (isProtected(item)) fail("protected", "Quest items can't be thrown away.");
    take(s, item, int(p.qty, 1, 9999, "amount"));
    s.player.quick = s.player.quick.map((q) => (q === item && !count(s, item) ? null : q));
  },
  "inv.use": (s, p, ctx) => {
    const item = str(p.item, "item"), e = ITEMS[item]?.energy;
    if (!e) fail("bad_item", "You can't eat that.");
    if (energyNow(s, ctx.now) >= MAX_ENERGY) fail("full", "You're full of energy already!");
    take(s, item, 1);
    s.player.energy = Math.min(MAX_ENERGY, energyNow(s, ctx.now) + e!); s.player.energyAt = ctx.now;
    toast(ctx, `Yum! +${e} energy.`, "good");
    if (!count(s, item)) s.player.quick = s.player.quick.map((q) => (q === item ? null : q));
  },
  "inv.quick": (s, p) => {
    const slot = int(p.slot, 0, 4, "slot"), item = p.item === null ? null : str(p.item, "item");
    if (item && !ITEMS[item]) fail("bad_item", "Unknown item.");
    s.player.quick = s.player.quick.map((q, i) => (i === slot ? item : q === item ? null : q));
  },

  "npc.talk": (s, p, ctx) => {
    const npc = str(p.npc, "name") as NpcId;
    npcHere(s, ctx, npc);
    if (!s.friends[npc]) befriend(s, npc, 5);
    bump(s, ctx, `talk:${npc}`);
    // Safety net: never leave a gardener without seeds.
    if (npc === "mira" && s.player.flags.metMira && !Object.keys({ ...s.inv.pack, ...s.inv.storage, ...s.inv.overflow }).some((k) => ITEMS[k]?.type === "Seed") && !s.structures.some((x) => x.s?.crop)) {
      give(s, ctx, "SEED_SUNROOT", 2); toast(ctx, "Mira: “Out of seeds? Here, I always keep spares.”", "good");
    }
  },
  "quest.accept": (s, p, ctx) => {
    const q = QUESTS[str(p.id, "quest")];
    if (!q || q.type === "Main" || !q.giver) fail("bad_quest", "That request isn't available.");
    if (!questAvailable(s, q)) fail("bad_quest", "That request isn't available right now.");
    npcHere(s, ctx, q.giver!);
    s.quests[q.id] = { st: "active", p: [] };
    ctx.events.push({ t: "quest.started", id: q.id });
  },
  "quest.give": (s, p, ctx) => {
    const q = QUESTS[str(p.id, "quest")], st = q && s.quests[q.id];
    if (!q || st?.st !== "active") fail("bad_quest", "That quest isn't active.");
    const i = currentObjective(s, q), o = q.objectives[i];
    if (!o || o.k !== "give") fail("not_ready", "Finish the earlier steps first.");
    const g = o as Extract<Objective, { k: "give" }>;
    npcHere(s, ctx, g.npc);
    for (const [it, n] of g.items) if (count(s, it) < n) fail("missing_items", `You need ${n - count(s, it)} more ${itemName(it)}.`);
    for (const [it, n] of g.items) take(s, it, n);
    q.objectives.forEach((ob, j) => { if (j <= i) st!.p[j] = ob.n; });
    if (g.flag) s.player.flags[g.flag] = 1;
    if (g.say) toast(ctx, g.say, "good");
    ctx.events.push({ t: "quest.progressed", id: q.id });
  },
  "quest.abandon": (s, p) => {
    const q = QUESTS[str(p.id, "quest")];
    if (!q || q.type === "Main" || s.quests[q.id]?.st !== "active") fail("bad_quest", "Only resident requests can be cancelled.");
    delete s.quests[q.id];
  },
  "npc.gift": (s, p, ctx) => {
    const npc = str(p.npc, "name") as NpcId, item = str(p.item, "item");
    npcHere(s, ctx, npc);
    if (isProtected(item) || !ITEMS[item]) fail("protected", "You can't give that away.");
    const day = Math.floor(ctx.now / (4 * 3600000));
    if (s.player.gifts[npc] === day) fail("already", `${NPCS[npc].name} has already had a gift recently. Try again later!`);
    take(s, item, 1);
    s.player.gifts[npc] = day;
    const liked = NPCS[npc].likes.includes(item);
    befriend(s, npc, liked ? 14 : 5);
    toast(ctx, liked ? `${NPCS[npc].name} loves it! “${itemName(item)}! How did you know?”` : `${NPCS[npc].name}: “Oh, thank you. That's kind.”`, "good");
  },
  "shop.buy": (s, p, ctx) => {
    if (!s.player.flags.shopOpen) fail("locked", "Mira's shop opens after the story “Good Neighbours”.");
    npcHere(s, ctx, "mira");
    const entry = SHOP.find((e) => e.item === p.item), qty = int(p.qty ?? 1, 1, 50, "amount");
    if (!entry) fail("bad_item", "Mira doesn't sell that.");
    if (entry!.tier && tierOf(s) < entry!.tier) fail("tier", `Mira saves these for ${TIERS[entry!.tier].name}s.`);
    money(s, ctx, "shells", -entry!.price * qty, `buy:${entry!.item}`);
    give(s, ctx, entry!.item, qty);
  },
  "shop.sell": (s, p, ctx) => {
    if (!s.player.flags.shopOpen) fail("locked", "Mira's shop opens after the story “Good Neighbours”.");
    npcHere(s, ctx, "mira");
    const item = str(p.item, "item"), def = ITEMS[item], qty = int(p.qty ?? 1, 1, 9999, "amount");
    if (!def?.sell || isProtected(item)) fail("bad_item", "Mira can't buy that.");
    take(s, item, qty);
    money(s, ctx, "shells", def!.sell! * qty, `sell:${item}`);
    if (!count(s, item)) s.player.quick = s.player.quick.map((q) => (q === item ? null : q));
  },
  "shop.hat": (s, p, ctx) => {
    const id = str(p.hat, "hat"), hat = HATS[id];
    if (!hat || hat.cost < 0) fail("bad_item", hat?.how ? `Earned a different way: ${hat.how}.` : "Unknown hat.");
    if (s.player.hats.includes(id)) fail("already", "You already own that hat.");
    money(s, ctx, "shards", -hat.cost, `hat:${id}`);
    s.player.hats.push(id); s.player.avatar.hat = id;
  },

  "travel.depart": (s, p, ctx) => {
    needNoVoyage(s);
    const to = str(p.to, "destination") as IslandId, from = s.player.island;
    if (!ISLANDS[to] || to === from) fail("bad_route", "Pick a different island.");
    const ch = island(s).specials.find((x) => x.kind === "chart")!;
    near(ctx, ch.x, ch.z, 8, "the Sea Chart on the dock");
    const block = routeBlock(s, to);
    if (block) fail("route_blocked", block);
    const speed = (s.player.boatTier >= 4 ? 0.6 : 1) * (tierOf(s) >= 3 ? 0.85 : 1);
    const duration = Math.round((14 + chartDistance(from, to) * 0.4) * speed);
    const kinds: ("crate" | "bottle" | "fish")[] = ["crate", "bottle", "fish"];
    const n = rint(ctx, 2, 3);
    s.player.voyage = {
      from, to, departAt: ctx.now, duration, mode: p.mode === "steer" ? "steer" : "guided", weather: weatherAt(ctx.now),
      events: Array.from({ length: n }, (_, i) => ({ id: i, type: kinds[rint(ctx, 0, 2)], t: (i + 1) / (n + 1) + (ctx.rnd() - 0.5) * 0.1, lane: i === 0 ? 0 : Math.round((ctx.rnd() * 2 - 1) * 9), claimed: false })),
    };
    s.player.cast = null; delete s.priv.fish;
    bump(s, ctx, "travel:departed");
  },
  "travel.event": (s, p, ctx) => {
    const v = s.player.voyage;
    if (!v) fail("not_at_sea", "You aren't sailing.");
    const ev = v!.events.find((e) => e.id === p.id);
    if (!ev || ev.claimed) fail("already", "Already collected.");
    if (ctx.now - v!.departAt < ev!.t * v!.duration * 1000 * 0.5) fail("too_soon", "You haven't reached that yet.");
    ev!.claimed = true;
    if (ev!.type === "crate") { give(s, ctx, ["MAT_WOOD", "MAT_PLANK", "MAT_ROPE", "MAT_FIBRE"][rint(ctx, 0, 3)], rint(ctx, 2, 4)); toast(ctx, "You hauled a floating crate aboard!", "good"); }
    else if (ev!.type === "bottle") { money(s, ctx, "shells", rint(ctx, 8, 20), "bottle"); toast(ctx, "A message in a bottle: “Whoever finds this, the shells are yours. Fair winds!”", "good"); }
    else { give(s, ctx, "FISH_SPRAT", rint(ctx, 1, 2)); toast(ctx, "A sprat jumped right into the boat!", "good"); }
  },
  "travel.arrive": (s, _p, ctx) => {
    const v = s.player.voyage;
    if (!v) fail("not_at_sea", "You aren't sailing.");
    if (ctx.now - v!.departAt < v!.duration * 1000 * 0.6) fail("too_soon", "Still sailing…");
    s.player.island = v!.to; s.player.pos = { ...ISLANDS[v!.to].spawn }; s.player.voyage = null; ctx.pos = null;
    if (!s.player.flags[`seen_${v!.to}`]) { s.player.flags[`seen_${v!.to}`] = 1; ctx.events.push({ t: "island.reveal", island: v!.to }); addXp(s, ctx, "wayfind", 10); }
    bump(s, ctx, `arrive:${v!.to}`);
  },

  "fish.cast": (s, p, ctx) => {
    needNoVoyage(s);
    if (!toolTier(s, "rod")) fail("need_tool", "You need a Fishing Rod (5 Wood + 3 Plant Fibre).");
    const spot = island(s).fishSpots.find((f) => f.id === p.spot);
    if (!spot || !isActive(spot, s.player.flags)) fail("not_here", "There's no fishing spot here.");
    near(ctx, spot!.x, spot!.z, 6, "the ripples");
    const night = isNight(ctx.now);
    const table = FISH_TABLES[spot!.id].filter((f) => !f.night || night).map((f) => ({ ...f }));
    if (eventOn(ctx.now, "rarefish")) table.push({ item: "FISH_EEL", w: 0.7, size: [60, 140] });
    let roll = ctx.rnd() * table.reduce((a, f) => a + f.w, 0), pick = table[0];
    for (const f of table) { roll -= f.w; if (roll <= 0) { pick = f; break; } }
    const lvl = skillLevel(s.player.skills.fish);
    const rarity = ["Common", "Uncommon", "Rare", "Legendary"].indexOf(ITEMS[pick.item].rarity);
    s.priv.fish = { species: pick.item, size: rint(ctx, pick.size[0], pick.size[1]) };
    s.player.cast = { spot: spot!.id, castAt: ctx.now, biteAt: ctx.now + rint(ctx, 5000, 12000 - lvl * 300), zone: Math.max(0.16, 0.34 - rarity * 0.05 + lvl * 0.008) };
  },
  "fish.reel": (s, p, ctx) => {
    const c = s.player.cast, f = s.priv.fish, result = p.result;
    s.player.cast = null; delete s.priv.fish;
    if (!c || !f) fail("no_cast", "Cast your line first.");
    if (result === "cancel") return;
    if (ctx.now < c!.biteAt - 400) fail("too_soon", "You reeled in too early. Wait for the splash!");
    if (result !== "ok" && result !== "clean") { toast(ctx, "It got away! Your rod is fine — cast again.", "warn"); bump(s, ctx, "fish:miss"); return; }
    give(s, ctx, f!.species, 1);
    const isNew = !s.disc[f!.species], record = !isNew && (s.disc[f!.species].d?.size ?? 0) < f!.size;
    discover(s, ctx, f!.species, { size: f!.size });
    addXp(s, ctx, "fish", result === "clean" ? 5 : 3);
    bump(s, ctx, "fish:any"); if (result === "clean") bump(s, ctx, "fish:clean");
    ctx.events.push({ t: "fish", species: f!.species, size: f!.size, isNew, record, clean: result === "clean" });
  },
};

function setAvatar(s: GameState, a: unknown) {
  const v = (a ?? {}) as Record<string, unknown>;
  const idx = (n: unknown, len: number, f: number) => (typeof n === "number" && Number.isInteger(n) && n >= 0 && n < len ? n : f);
  const cur = s.player.avatar;
  s.player.avatar = {
    skin: idx(v.skin, SKIN_TONES.length, cur.skin), hair: idx(v.hair, HAIR_COLORS.length, cur.hair), shirt: idx(v.shirt, SHIRT_COLORS.length, cur.shirt),
    hat: typeof v.hat === "string" && s.player.hats.includes(v.hat) ? v.hat : cur.hat,
  };
}
function orHex(a: string | undefined, b: string) {
  if (!a || a.length !== b.length) return b;
  let out = "";
  for (let i = 0; i < b.length; i++) out += (parseInt(a[i], 16) | parseInt(b[i], 16)).toString(16);
  return out;
}

/** Apply one action to a (cloned) state. Throws RuleError with a friendly message when it isn't allowed. */
export function applyAction(s: GameState, env: Pick<ActionEnvelope, "type" | "payload" | "pos">, ctx: Ctx) {
  const h = ACTIONS[env.type];
  if (!h) fail("unknown_action", "Unknown action.");
  if (!s.player.created && env.type !== "profile.create" && env.type !== "settings.save") fail("no_profile", "Create your Wayfinder first.");
  const def = island(s);
  if (env.pos && Number.isFinite(env.pos.x) && Number.isFinite(env.pos.z) && !s.player.voyage) {
    ctx.pos = { x: Math.min(def.size, Math.max(0, env.pos.x)), z: Math.min(def.size, Math.max(0, env.pos.z)) };
    s.player.pos = { x: Math.round(ctx.pos.x * 10) / 10, z: Math.round(ctx.pos.z * 10) / 10 };
  }
  settleWorld(s, ctx.now);
  h(s, env.payload ?? {}, ctx);
  afterAction(s, ctx);
}
