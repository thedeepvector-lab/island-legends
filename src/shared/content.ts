import type { IslandId, NpcId, GameState } from "./types";
import { hash2 } from "./rng";

/* ───────────────────────── Recipes ───────────────────────── */

export type Station = "none" | "workbench" | "sawmill" | "smelter" | "loom" | "kitchen";
export type RecipeCat = "Tools" | "Building" | "Farming" | "Boat" | "Food" | "Decoration";
export interface Ingredient { item?: string; tag?: string; qty: number }
export interface RecipeDef { id: string; out: string; qty: number; cat: RecipeCat; ing: Ingredient[]; station: Station; locked?: boolean; tier?: number; event?: string }

const R = (id: string, out: string, qty: number, cat: RecipeCat, station: Station, ing: [string, number][], extra: Partial<RecipeDef> = {}): RecipeDef => ({
  id, out, qty, cat, station, ing: ing.map(([k, q]) => (k.startsWith("#") ? { tag: k.slice(1), qty: q } : { item: k, qty: q })), ...extra,
});

export const RECIPE_LIST: RecipeDef[] = [
  R("R_ROPE", "MAT_ROPE", 1, "Boat", "workbench", [["MAT_FIBRE", 3]]),
  R("R_CLOTH", "MAT_CLOTH", 1, "Boat", "loom", [["MAT_FIBRE", 4]], { locked: true }),
  R("R_DIVE", "TOOL_DIVE_01", 1, "Boat", "workbench", [["MAT_INGOT", 4], ["MAT_ROPE", 2], ["MAT_SEAWEED", 3]], { locked: true }),
  R("R_ROD", "TOOL_ROD_01", 1, "Tools", "workbench", [["MAT_WOOD", 5], ["MAT_FIBRE", 3]]),
  R("R_AXE2", "TOOL_AXE_02", 1, "Tools", "workbench", [["MAT_WOOD", 4], ["MAT_STONE", 5]]),
  R("R_PICK2", "TOOL_PICK_02", 1, "Tools", "workbench", [["MAT_WOOD", 4], ["MAT_STONE", 6], ["MAT_ROPE", 1]]),
  R("R_PLANK", "MAT_PLANK", 2, "Building", "workbench", [["MAT_WOOD", 3]]),
  R("R_PLANK_SAW", "MAT_PLANK", 4, "Building", "sawmill", [["MAT_WOOD", 3]]),
  R("R_INGOT", "MAT_INGOT", 1, "Building", "smelter", [["MAT_COPPER", 2], ["MAT_WOOD", 1]], { locked: true }),
  R("R_CRATE", "BLD_CRATE_01", 1, "Building", "workbench", [["MAT_WOOD", 8], ["MAT_ROPE", 2]]),
  R("R_WORKBENCH", "BLD_WORKBENCH", 1, "Building", "workbench", [["MAT_PLANK", 6], ["MAT_STONE", 4]]),
  R("R_SAWMILL", "BLD_SAWMILL", 1, "Building", "workbench", [["MAT_PLANK", 10], ["MAT_STONE", 8], ["MAT_ROPE", 2]]),
  R("R_SMELTER", "BLD_SMELTER", 1, "Building", "workbench", [["MAT_STONE", 12], ["MAT_PLANK", 4]], { locked: true }),
  R("R_LOOM", "BLD_LOOM", 1, "Building", "workbench", [["MAT_PLANK", 8], ["MAT_ROPE", 4], ["MAT_HARDWOOD", 2]], { locked: true }),
  R("R_KITCHEN", "BLD_KITCHEN", 1, "Building", "workbench", [["MAT_PLANK", 8], ["MAT_STONE", 6], ["MAT_INGOT", 2]]),
  R("R_BENCH", "BLD_BENCH", 1, "Building", "workbench", [["MAT_PLANK", 4], ["MAT_ROPE", 2]]),
  R("R_BOARD", "BLD_BOARD", 1, "Building", "workbench", [["MAT_PLANK", 4], ["MAT_ROPE", 1]]),
  R("R_STALL", "BLD_STALL", 1, "Building", "workbench", [["MAT_PLANK", 8], ["MAT_CLOTH", 2], ["MAT_ROPE", 2]], { tier: 3 }),
  R("R_PLANTER", "BLD_PLANTER", 1, "Farming", "workbench", [["MAT_WOOD", 6], ["MAT_STONE", 2]]),
  R("R_SCARECROW", "BLD_SCARECROW", 1, "Farming", "workbench", [["MAT_WOOD", 4], ["MAT_FIBRE", 6]]),
  R("R_SPRINKLER", "BLD_SPRINKLER", 1, "Farming", "workbench", [["MAT_INGOT", 2], ["MAT_PLANK", 4]]),
  R("R_JAM", "FOOD_JAM", 1, "Food", "none", [["MAT_BERRY", 4]]),
  R("R_GRILLED", "FOOD_GRILLED", 1, "Food", "none", [["#fish", 1], ["MAT_WOOD", 1]]),
  R("R_STEW", "FOOD_STEW", 1, "Food", "kitchen", [["CROP_SUNROOT", 2], ["CROP_STARCORN", 1], ["MAT_SEAWEED", 1]]),
  R("R_PIE", "FOOD_PIE", 1, "Food", "kitchen", [["CROP_PUMPKIN", 1], ["MAT_BERRY", 2]]),
  R("R_WRAP", "FOOD_WRAP", 1, "Food", "kitchen", [["MAT_SEAWEED", 2], ["#fish", 1]]),
  R("R_PATH", "DEC_PATH", 2, "Decoration", "workbench", [["MAT_STONE", 2]]),
  R("R_LANTERN", "DEC_LANTERN_01", 1, "Decoration", "workbench", [["MAT_WOOD", 2], ["MAT_ROPE", 1], ["MAT_SHELL", 1]]),
  R("R_FENCE", "DEC_FENCE", 2, "Decoration", "workbench", [["MAT_WOOD", 2]]),
  R("R_FLOWERS", "DEC_FLOWERS", 1, "Decoration", "workbench", [["MAT_FIBRE", 2], ["MAT_BERRY", 2], ["MAT_WOOD", 1]]),
  R("R_GLOWLAMP", "DEC_GLOWLAMP", 1, "Decoration", "workbench", [["MAT_GLOWCAP", 3], ["MAT_PLANK", 1]]),
  R("R_CORAL", "DEC_CORAL", 1, "Decoration", "workbench", [["MAT_CORAL", 4], ["MAT_STONE", 2]]),
  R("R_STATUE", "DEC_STATUE", 1, "Decoration", "workbench", [["MAT_OBSIDIAN", 6], ["MAT_PEARL", 1]], { tier: 4 }),
  R("R_EMBERLAMP", "DEC_EMBERLAMP", 1, "Decoration", "workbench", [["MAT_EMBER", 1], ["MAT_INGOT", 1]]),
  R("R_MOONGARDEN", "DEC_MOONGARDEN", 1, "Decoration", "workbench", [["MAT_MOONBLOOM", 3], ["MAT_STONE", 4]]),
  R("R_GARLAND", "DEC_GARLAND", 1, "Decoration", "workbench", [["MAT_WOOD", 3], ["MAT_ROPE", 2], ["MAT_SHELL", 2]], { event: "driftwood" }),
];
export const RECIPES: Record<string, RecipeDef> = Object.fromEntries(RECIPE_LIST.map((r) => [r.id, r]));
export const RECIPE_CATS: RecipeCat[] = ["Tools", "Building", "Farming", "Boat", "Food", "Decoration"];
export const STATION_NAMES: Record<Station, string> = { none: "Anywhere", workbench: "Workbench", sawmill: "Sawmill", smelter: "Smelter", loom: "Loom", kitchen: "Kitchen" };
export const STATION_RANGE = 8;

/* ───────────────────────── Structures ───────────────────────── */

export type BuildCat = "Essentials" | "Farming" | "Production" | "Social" | "Decoration";
export interface StructureDef { type: string; cat: BuildCat; w: number; d: number; station?: Station; storage?: number; walk?: boolean; plot?: boolean; light?: boolean; fixed?: boolean; water?: number }
const S = (type: string, cat: BuildCat, w: number, d: number, extra: Partial<StructureDef> = {}): StructureDef => ({ type, cat, w, d, ...extra });
export const STRUCTURE_LIST: StructureDef[] = [
  S("BLD_CRATE_01", "Essentials", 1, 1, { storage: 12 }),
  S("BLD_WORKBENCH", "Essentials", 2, 1, { station: "workbench" }),
  S("BLD_PLANTER", "Farming", 1, 1, { plot: true }),
  S("BLD_SPRINKLER", "Farming", 1, 1, { water: 4 }),
  S("BLD_SCARECROW", "Farming", 1, 1),
  S("BLD_SAWMILL", "Production", 2, 2, { station: "sawmill" }),
  S("BLD_SMELTER", "Production", 2, 2, { station: "smelter", light: true }),
  S("BLD_LOOM", "Production", 2, 1, { station: "loom" }),
  S("BLD_KITCHEN", "Production", 2, 1, { station: "kitchen" }),
  S("BLD_BENCH", "Social", 2, 1),
  S("BLD_STALL", "Social", 2, 2),
  S("BLD_BOARD", "Social", 1, 1),
  S("DEC_PATH", "Decoration", 1, 1, { walk: true }),
  S("DEC_LANTERN_01", "Decoration", 1, 1, { light: true }),
  S("DEC_FENCE", "Decoration", 1, 1),
  S("DEC_FLOWERS", "Decoration", 1, 1, { walk: true }),
  S("DEC_STATUE", "Decoration", 1, 1),
  S("DEC_GLOWLAMP", "Decoration", 1, 1, { light: true }),
  S("DEC_CORAL", "Decoration", 1, 1),
  S("DEC_EMBERLAMP", "Decoration", 1, 1, { light: true }),
  S("DEC_MOONGARDEN", "Decoration", 1, 1, { walk: true }),
  S("DEC_GARLAND", "Decoration", 1, 1),
  S("PLOT_WILD", "Farming", 2, 2, { plot: true, fixed: true }),
];
export const STRUCTURES: Record<string, StructureDef> = Object.fromEntries(STRUCTURE_LIST.map((s) => [s.type, s]));
export const BUILD_CATS: BuildCat[] = ["Essentials", "Farming", "Production", "Social", "Decoration"];
export const recipeFor = (item: string) => RECIPE_LIST.find((r) => r.out === item);

/** The six overgrown plots that already exist on the Farm Terrace. */
export const WILD_PLOTS = [[118, 68], [122, 68], [126, 68], [118, 73], [122, 73], [126, 73]].map(([x, z], i) => ({ id: `wild_${i}`, x, z }));

export const HOME_LEVELS = [
  { name: "Leaky Hut", cost: [] as [string, number][] },
  { name: "Cosy Cottage", cost: [["MAT_PLANK", 16], ["MAT_STONE", 10], ["MAT_ROPE", 4]] as [string, number][] },
  { name: "Wayfinder Lodge", cost: [["MAT_PLANK", 30], ["MAT_HARDWOOD", 12], ["MAT_INGOT", 6], ["MAT_CLOTH", 4]] as [string, number][] },
];

/* ───────────────────────── Crops ───────────────────────── */

export interface CropDef { id: string; name: string; seed: string; item: string; growMs: number; min: number; max: number; color: number }
export const CROPS: Record<string, CropDef> = {
  sunroot: { id: "sunroot", name: "Sunroot", seed: "SEED_SUNROOT", item: "CROP_SUNROOT", growMs: 8 * 60000, min: 2, max: 3, color: 0xff9f43 },
  starcorn: { id: "starcorn", name: "Starcorn", seed: "SEED_STARCORN", item: "CROP_STARCORN", growMs: 12 * 60000, min: 2, max: 3, color: 0xffd93b },
  pumpkin: { id: "pumpkin", name: "Puffpumpkin", seed: "SEED_PUMPKIN", item: "CROP_PUMPKIN", growMs: 16 * 60000, min: 1, max: 2, color: 0xff7b2e },
  moonmelon: { id: "moonmelon", name: "Moonmelon", seed: "SEED_MOONMELON", item: "CROP_MOONMELON", growMs: 22 * 60000, min: 1, max: 2, color: 0xbfe8d0 },
};
export const WATER_LASTS_MS = 12 * 60000;
export const DRY_RATE = 0.4;

/* ───────────────────────── Fishing ───────────────────────── */

export interface FishEntry { item: string; w: number; night?: boolean; size: [number, number] }
const F = (item: string, w: number, size: [number, number], night?: boolean): FishEntry => ({ item, w, size, night });
export const FISH_TABLES: Record<string, FishEntry[]> = {
  fs_dock: [F("FISH_DAB", 5, [12, 30]), F("FISH_SPRAT", 5, [6, 14])],
  fs_dockend: [F("FISH_DAB", 3, [14, 34]), F("FISH_SPRAT", 3, [8, 16]), F("FISH_PERCH", 5, [18, 40], true)],
  fs_sandbar: [F("FISH_DAB", 4, [12, 30]), F("FISH_SPRAT", 4, [6, 14]), F("FISH_DARTER", 1, [8, 18])],
  fs_pond: [F("FISH_TROUT", 6, [20, 52]), F("FISH_FERNFIN", 3, [14, 32])],
  fs_wjetty: [F("FISH_SPRAT", 4, [6, 14]), F("FISH_TROUT", 3, [20, 46])],
  fs_pjetty: [F("FISH_COD", 6, [30, 80]), F("FISH_BREAM", 3, [18, 42])],
  fs_cjetty: [F("FISH_DARTER", 6, [8, 18]), F("FISH_WRASSE", 3, [16, 38])],
  fs_reef: [F("FISH_DARTER", 4, [8, 20]), F("FISH_WRASSE", 4, [16, 40]), F("FISH_RAY", 2, [50, 120])],
  fs_pools: [F("FISH_EMBER", 6, [14, 36])],
  fs_ejetty: [F("FISH_COD", 4, [30, 80]), F("FISH_EMBER", 2, [14, 30])],
  fs_starpool: [F("FISH_FERNFIN", 4, [14, 32]), F("FISH_MOONFIN", 4, [30, 70], true)],
  fs_mjetty: [F("FISH_COD", 3, [30, 70]), F("FISH_MOONFIN", 3, [30, 70], true), F("FISH_SPRAT", 3, [6, 14])],
};
export const FISH_IDS = ["FISH_DAB", "FISH_SPRAT", "FISH_PERCH", "FISH_TROUT", "FISH_FERNFIN", "FISH_COD", "FISH_BREAM", "FISH_DARTER", "FISH_WRASSE", "FISH_RAY", "FISH_EMBER", "FISH_MOONFIN", "FISH_EEL"];

/* ───────────────────────── Clock, weather and live events ───────────────────────── */

export const DAY_MS = 24 * 60000;
/** Game hour 0–24. One island day lasts 24 real minutes; time comes from the server (UTC). */
export const gameHour = (now: number) => ((now % DAY_MS) / DAY_MS) * 24;
export const isNight = (now: number) => { const h = gameHour(now); return h < 5.5 || h >= 19.5; };
export type Weather = "sunny" | "cloudy" | "rain";
export function weatherAt(now: number): Weather {
  const r = hash2(Math.floor(now / 480000), 7, 4242);
  return r < 0.16 ? "rain" : r < 0.4 ? "cloudy" : "sunny";
}
export interface LiveEvent { id: string; name: string; desc: string; icon: string }
export function activeEvents(now: number): LiveEvent[] {
  const d = new Date(now), out: LiveEvent[] = [];
  const day = d.getUTCDay();
  if (day === 6 || day === 0) out.push({ id: "driftwood", name: "Driftwood Festival", icon: "🎏", desc: "This weekend every piece of driftwood gives 1 extra Wood, and you can craft the Festival Garland." });
  const week = Math.floor(now / (7 * 86400000));
  if (week % 3 === 0) out.push({ id: "rarefish", name: "Rare Fish Season", icon: "🐉", desc: "The see-through Tideglass Eel is visiting this week. It might bite at any fishing spot!" });
  return out;
}
export const eventOn = (now: number, id: string) => activeEvents(now).some((e) => e.id === id);

/* ───────────────────────── NPCs ───────────────────────── */

export interface NpcDef { id: NpcId; name: string; role: string; colors: { shirt: number; hair: number; skin: number; hat: string }; intro: string; chat: string[]; likes: string[]; story: string }
export const NPCS: Record<NpcId, NpcDef> = {
  mira: {
    id: "mira", name: "Mira", role: "Caretaker of Hearthhome", colors: { shirt: 0xff7a8a, hair: 0x5b3a29, skin: 0xd9a066, hat: "straw" },
    intro: "Well, look who the tide brought in! I'm Mira. I've kept this island tidy for years, waiting for a new Wayfinder. That's you, by the way.",
    chat: ["Every little thing you build makes Hearthhome feel more like home.", "If your backpack fills up, extra things wait safely in Overflow. Nothing is ever lost.", "Crops grow even while you're away. Water them and they grow much faster.", "The blue runes on the old stones have started glowing again. Edda will want to hear about that."],
    likes: ["MAT_BERRY", "FOOD_JAM", "DEC_FLOWERS", "CROP_SUNROOT"],
    story: "Mira's grandmother was the last keeper of the Hearthhome lighthouse. Mira promised her she would keep the island ready for the day a Wayfinder returned.",
  },
  tovan: {
    id: "tovan", name: "Tovan", role: "Boatwright", colors: { shirt: 0x3d7ea6, hair: 0x9a9a9a, skin: 0xb9774a, hat: "bandana" },
    intro: "Mind the splinters! Name's Tovan. If it floats, I built it, fixed it or sank it by accident.",
    chat: ["A boat is just a pile of planks that believes in itself.", "Steer yourself and you can scoop up crates and bottles on the way. Or pick Guided and enjoy the view.", "Every dock has a toolbox. You can craft there just like at a workbench.", "Night fishing off the new dock is the best-kept secret on Hearthhome."],
    likes: ["MAT_PLANK", "MAT_HARDWOOD", "FOOD_GRILLED", "MAT_INGOT"],
    story: "Tovan once sailed past the edge of every chart he owned. He came home with a notebook full of drawings he still won't explain.",
  },
  pip: {
    id: "pip", name: "Pip", role: "Forager", colors: { shirt: 0x6bcb77, hair: 0xe0823d, skin: 0xf1c27d, hat: "none" },
    intro: "Oh! Hello hello! I'm Pip. I know every leaf on this island by its first name.",
    chat: ["Sweetberry bushes grow back if you give them a few minutes.", "A Rain Barrel waters every plot nearby. Then you can go adventuring!", "Rain waters your crops for free. Lucky plants.", "Whisperwood has ferns that shine like spoons. I adore them."],
    likes: ["MAT_FERN", "MAT_GLOWCAP", "CROP_PUMPKIN", "MAT_MOONBLOOM"],
    story: "Pip arrived on Hearthhome inside a seed crate when they were tiny. Nobody is quite sure from where, and Pip likes it that way.",
  },
  neri: {
    id: "neri", name: "Neri", role: "Tide researcher", colors: { shirt: 0x7b6cf6, hair: 0x222a3a, skin: 0x8d5a3b, hat: "none" },
    intro: "Shh… listen. Hear the bells on my tide station? The water is pulling north. It didn't use to do that.",
    chat: ["The tide moves in a pattern. All of it points toward the Moonlit Ruins.", "With a Diving Kit you can search the shallows. Look for the bubbles.", "Pearls are rare. If you find one, you've had a lucky dive.", "I chart currents the way other people collect stamps."],
    likes: ["MAT_SEAWEED", "MAT_PEARL", "MAT_SHELL", "FOOD_WRAP"],
    story: "Neri taught herself to read the tides after a current carried her little raft safely home through a storm. She has trusted the sea ever since.",
  },
  edda: {
    id: "edda", name: "Edda", role: "Archivist", colors: { shirt: 0xc9a227, hair: 0xf0f0f0, skin: 0xe8b98a, hat: "explorer" },
    intro: "Careful where you step, dear, that pebble is historical. I'm Edda. I collect stories, and I think you are about to be in one.",
    chat: ["Every island hides a Memory Stone. Together they tell what really happened.", "The tide-gates once joined all these islands into one land.", "Your Collection book fills in as you discover things. I do love a full book.", "Blue runes, three fragments, one gate. It's all in the carvings."],
    likes: ["MAT_OBSIDIAN", "MAT_EMBER", "FISH_MOONFIN", "MAT_MOONBLOOM"],
    story: "Edda camped in Whisperwood forty years ago and heard the Giant Tree hum. She has been looking for the reason ever since.",
  },
};
export const FRIEND_LEVELS = [{ at: 0, name: "New face" }, { at: 20, name: "Acquaintance" }, { at: 50, name: "Friend" }, { at: 100, name: "Good friend" }, { at: 160, name: "Best friend" }];
export const friendLevel = (pts: number) => { let l = 0; FRIEND_LEVELS.forEach((f, i) => { if (pts >= f.at) l = i; }); return l; };
export const FRIEND_GIFTS: Record<NpcId, [string, number]> = { mira: ["DEC_FLOWERS", 3], tovan: ["MAT_PLANK", 10], pip: ["SEED_MOONMELON", 3], neri: ["MAT_PEARL", 1], edda: ["DEC_MOONGARDEN", 1] };

/* ───────────────────────── Quests ───────────────────────── */

export type Objective =
  | { k: "have"; item: string; n: number; text: string; at?: Pin; nodes?: string }
  | { k: "count"; ev: string; n: number; text: string; at?: Pin; nodes?: string }
  | { k: "life"; ev: string; n: number; text: string; at?: Pin; nodes?: string }
  | { k: "tool"; item: string; n: 1; text: string; at?: Pin }
  | { k: "stat"; stat: "requests" | "fishSpecies" | "memoryStones"; n: number; text: string; at?: Pin }
  | { k: "give"; npc: NpcId; items: [string, number][]; label: string; n: 1; text: string; at?: Pin; flag?: string; say?: string };
export interface Pin { island: IslandId; x: number; z: number }
export interface Rewards { shells?: number; shards?: number; rep?: number; xp?: number; items?: [string, number][]; tools?: string[]; flags?: string[]; recipes?: string[]; boatTier?: number; friend?: [NpcId, number]; hat?: string }
export type QuestType = "Main" | "Resident" | "Discovery" | "Collection" | "Challenge";
export interface QuestDef {
  id: string; name: string; type: QuestType; chapter?: string; giver: NpcId | null; requires: string[];
  desc: string; offer?: string; done: string; objectives: Objective[]; rewards: Rewards;
}
const P = (island: IslandId, x: number, z: number): Pin => ({ island, x, z });
const AT = { tovan: P("hearthhome", 122, 199), mira: P("hearthhome", 131, 152), pip: P("hearthhome", 132, 90), dock: P("hearthhome", 128.2, 206), eddaP: P("pebblebreak", 116, 116), neri: P("coralveil", 90, 116), eddaM: P("moonlit", 103, 178) };

export const QUEST_LIST: QuestDef[] = [
  /* ── Prologue: A New Shore ── */
  { id: "HH_PROLOGUE_001", name: "A New Shore", type: "Main", chapter: "Prologue: A New Shore", giver: null, requires: [],
    desc: "You have washed up on a sunny beach beside a battered little boat.",
    done: "The hull is cracked right through. Somebody nearby is hammering… perhaps they can help.",
    objectives: [{ k: "life", ev: "interact:hearthhome:wreck", n: 1, text: "Move to the boat and press E to inspect", at: P("hearthhome", 107, 223) }], rewards: { xp: 10 } },
  { id: "HH_PROLOGUE_002", name: "A Boat Worth Saving", type: "Main", chapter: "Prologue: A New Shore", giver: "tovan", requires: ["HH_PROLOGUE_001"],
    desc: "Tovan the boatwright can repair the skiff with a little wood and some rope.",
    offer: "Tovan studies the cracked hull and taps a loose plank. “This old skiff has crossed better seas than this one. Give me a little wood and some rope, and I can make her seaworthy again.”",
    done: "Tovan steps back. “There. She'll carry you to the next shore. Keep your eyes open—the islands are full of things people forgot.”",
    objectives: [
      { k: "have", item: "MAT_WOOD", n: 5, text: "Collect 5 Wood from driftwood on the beach", nodes: "driftwood" },
      { k: "have", item: "MAT_ROPE", n: 3, text: "Craft 3 Rope (9 Plant Fibre) at the work surface", at: P("hearthhome", 118, 195), nodes: "beach_grass" },
      { k: "give", npc: "tovan", items: [["MAT_WOOD", 5], ["MAT_ROPE", 3]], label: "Repair the skiff", n: 1, text: "Return to Tovan and choose Repair the skiff", at: AT.tovan, flag: "boatRepaired", say: "Tovan gets to work. Tap-tap-tap… a splash of tar… and the skiff floats proudly beside the dock." },
      { k: "life", ev: "interact:hearthhome:chart", n: 1, text: "Inspect the Sea Chart on the dock", at: AT.dock },
    ], rewards: { shells: 50, boatTier: 1, flags: ["mapUnlocked", "routeWhisperwood"], xp: 30, friend: ["tovan", 10] } },
  { id: "HH_PROLOGUE_003", name: "The Caretaker", type: "Main", chapter: "Prologue: A New Shore", giver: "mira", requires: ["HH_PROLOGUE_002"],
    desc: "Someone is waving from the village green.",
    done: "“This island is yours to look after now,” says Mira. “Here: a watering can that never runs dry and some Sunroot seeds. Pip will show up at the farm terrace too — he can't resist a new gardener.”",
    objectives: [{ k: "count", ev: "talk:mira", n: 1, text: "Talk to Mira near the village green", at: AT.mira }],
    rewards: { tools: ["TOOL_CAN_01"], items: [["SEED_SUNROOT", 3]], flags: ["metMira"], xp: 15, friend: ["mira", 10] } },
  { id: "HH_PROLOGUE_004", name: "First Sprouts", type: "Main", chapter: "Prologue: A New Shore", giver: "mira", requires: ["HH_PROLOGUE_003"],
    desc: "The Farm Terrace south of the green has six overgrown plots waiting for you.",
    done: "A tiny green shoot pokes out of the soil. In about eight minutes it will be a Sunroot. Crops keep growing even when you close the game!",
    objectives: [
      { k: "life", ev: "farm:prepare", n: 1, text: "Prepare a plot on the Farm Terrace", at: P("hearthhome", 123, 71) },
      { k: "life", ev: "farm:plant", n: 1, text: "Plant a seed", at: P("hearthhome", 123, 71) },
      { k: "life", ev: "farm:water", n: 1, text: "Water it", at: P("hearthhome", 123, 71) },
    ], rewards: { shells: 20, items: [["SEED_SUNROOT", 2]], xp: 20 } },
  { id: "HH_PROLOGUE_005", name: "A Place for Things", type: "Main", chapter: "Prologue: A New Shore", giver: "mira", requires: ["HH_PROLOGUE_004"],
    desc: "A Storage Crate keeps your treasures safe. It needs 8 Wood and 2 Rope.",
    done: "Your first building! Open the crate any time to move things in and out of storage.",
    objectives: [
      { k: "life", ev: "craft:BLD_CRATE_01", n: 1, text: "Craft a Storage Crate at a workbench", at: P("hearthhome", 110, 146) },
      { k: "life", ev: "place:BLD_CRATE_01", n: 1, text: "Press B and place it near home", at: P("hearthhome", 136, 153) },
    ], rewards: { shells: 30, xp: 25 } },
  { id: "HH_PROLOGUE_006", name: "First Voyage", type: "Main", chapter: "Prologue: A New Shore", giver: "tovan", requires: ["HH_PROLOGUE_005"],
    desc: "Time for the skiff's first trip: a short hop to Gullwing Sandbar.",
    done: "Mira smooths the scrap flat. “A forest island… that's Whisperwood! Your journal has new discoveries. Take these tools — a Wayfinder should never leave home without them.”",
    objectives: [
      { k: "life", ev: "arrive:sandbar", n: 1, text: "Open the Sea Chart at the dock and sail to Gullwing Sandbar", at: AT.dock },
      { k: "have", item: "QST_MAPSCRAP", n: 1, text: "Open the glinting bottle on the sandbar", at: P("sandbar", 36, 44) },
      { k: "give", npc: "mira", items: [], label: "Show Mira the map scrap", n: 1, text: "Sail home and show Mira the map scrap", at: AT.mira },
    ], rewards: { shells: 40, shards: 1, tools: ["TOOL_AXE_01", "TOOL_PICK_01"], flags: ["prologueDone"], xp: 40 } },

  /* ── Chapter 1: Quiet Harbour ── */
  { id: "CH1_DOCK", name: "Mending the Old Dock", type: "Main", chapter: "Chapter 1: Quiet Harbour", giver: "tovan", requires: ["HH_PROLOGUE_006"],
    desc: "The dock is half its old length. Twelve planks would fix it. (3 Wood makes 2 Planks.)",
    offer: "“See those stumps poking out of the water? That used to be dock. Twelve planks and I'll have her stretching out to sea again.”",
    done: "The new boards smell of fresh-cut wood. The dock reaches out to deeper water now — a perfect fishing spot. Tovan hands you a rod he made “by accident”.",
    objectives: [
      { k: "have", item: "MAT_PLANK", n: 12, text: "Craft 12 Planks", at: P("hearthhome", 118, 195) },
      { k: "give", npc: "tovan", items: [["MAT_PLANK", 12]], label: "Hand over 12 planks", n: 1, text: "Bring the planks to Tovan", at: AT.tovan, flag: "dockRestored", say: "Hammering echoes across the cove. Plank by plank, the old dock grows back out over the water." },
    ], rewards: { shells: 80, rep: 5, tools: ["TOOL_ROD_01"], xp: 50, friend: ["tovan", 15] } },
  { id: "CH1_NEIGHBOURS", name: "Good Neighbours", type: "Main", chapter: "Chapter 1: Quiet Harbour", giver: "mira", requires: ["HH_PROLOGUE_006"],
    desc: "Islanders with a 💬 above their head have a small request. Helping earns trust.",
    offer: "“A Wayfinder doesn't just sail,” says Mira. “They help. Ask around — folks here always need a hand.”",
    done: "“Word travels fast on a small island,” Mira laughs. “I'm opening my shop to you: seeds, decorations, and I'll buy whatever you don't need.”",
    objectives: [
      { k: "stat", stat: "requests", n: 2, text: "Finish 2 resident requests" },
      { k: "give", npc: "mira", items: [], label: "Tell Mira the good news", n: 1, text: "Tell Mira", at: AT.mira },
    ], rewards: { shells: 60, rep: 10, flags: ["shopOpen"], xp: 50, friend: ["mira", 15] } },

  /* ── Chapter 2: Green Current ── */
  { id: "CH2_ARRIVE", name: "Green Current", type: "Main", chapter: "Chapter 2: Green Current", giver: "pip", requires: ["CH1_DOCK"],
    desc: "The map scrap points west to a forest island called Whisperwood.",
    offer: "“Whisperwood! I forage there sometimes,” says Pip. “Last time, the Giant Tree in the middle was glowing blue. Blue! Trees are not supposed to do that.”",
    done: "The Giant Tree towers over everything. A fallen trunk blocks a hollow at its roots, and something inside is glowing.",
    objectives: [
      { k: "life", ev: "arrive:whisperwood", n: 1, text: "Sail to Whisperwood", at: AT.dock },
      { k: "life", ev: "discover:LM_GIANT", n: 1, text: "Find the Giant Tree", at: P("whisperwood", 100, 100) },
    ], rewards: { shells: 40, xp: 40 } },
  { id: "CH2_FRAGMENT", name: "The Whispering Giant", type: "Main", chapter: "Chapter 2: Green Current", giver: "pip", requires: ["CH2_ARRIVE"],
    desc: "Only a Stone Axe (4 Wood + 5 Stone) can cut through the fallen trunk.",
    done: "The stone is warm and hums softly. Carved on it is one third of a ring. A rune fragment!",
    objectives: [
      { k: "tool", item: "TOOL_AXE_02", n: 1, text: "Craft a Stone Axe (the dock toolbox works too)" },
      { k: "life", ev: "interact:whisperwood:trunk", n: 1, text: "Chop through the fallen trunk", at: P("whisperwood", 100, 99) },
      { k: "have", item: "QST_RUNE_1", n: 1, text: "Reach into the glowing hollow", at: P("whisperwood", 100, 93) },
    ], rewards: { shells: 60, shards: 1, xp: 60 } },
  { id: "CH2_SAIL", name: "Wind in the Canvas", type: "Main", chapter: "Chapter 2: Green Current", giver: "tovan", requires: ["CH2_FRAGMENT"],
    desc: "With Whisperwood hardwood, Tovan can turn the skiff into a Reinforced Sloop.",
    offer: "“Hardwood! Now we're talking. Bring me 6 Hardwood, 4 Rope and 6 Planks and I'll give her a proper mast.”",
    done: "The Reinforced Sloop can handle rougher water. The cliffs of Pebblebreak are within reach — once you have a pick strong enough to be worth the trip.",
    objectives: [
      { k: "have", item: "MAT_HARDWOOD", n: 6, text: "Gather 6 Hardwood from old Whisperwood trees", nodes: "mature_tree" },
      { k: "have", item: "MAT_ROPE", n: 4, text: "Have 4 Rope" },
      { k: "have", item: "MAT_PLANK", n: 6, text: "Have 6 Planks" },
      { k: "give", npc: "tovan", items: [["MAT_HARDWOOD", 6], ["MAT_ROPE", 4], ["MAT_PLANK", 6]], label: "Upgrade the boat", n: 1, text: "Bring everything to Tovan", at: AT.tovan },
    ], rewards: { shells: 80, boatTier: 2, xp: 70, rep: 5, friend: ["tovan", 15] } },

  /* ── Chapter 3: Beneath the Reef ── */
  { id: "CH3_PEBBLE", name: "Stone and Story", type: "Main", chapter: "Chapter 3: Beneath the Reef", giver: "tovan", requires: ["CH2_SAIL"],
    desc: "An archivist named Edda studies the old mine on Pebblebreak. She may know what the fragment is.",
    done: "Edda turns the fragment over and over. “A gate rune! There are three. One is under the reef at Coral Veil — you'll need to dive. Take my copper pick; the mine has all the copper you need.”",
    objectives: [
      { k: "tool", item: "TOOL_PICK_02", n: 1, text: "Craft a Stone Pickaxe (4 Wood + 6 Stone + 1 Rope)" },
      { k: "life", ev: "arrive:pebblebreak", n: 1, text: "Sail to Pebblebreak", at: AT.dock },
      { k: "count", ev: "talk:edda", n: 1, text: "Talk to Edda at the old mine", at: AT.eddaP },
    ], rewards: { shells: 50, tools: ["TOOL_PICK_03"], recipes: ["R_SMELTER", "R_INGOT", "R_DIVE"], xp: 60, friend: ["edda", 10] } },
  { id: "CH3_KIT", name: "Breathing Room", type: "Main", chapter: "Chapter 3: Beneath the Reef", giver: "edda", requires: ["CH3_PEBBLE"],
    desc: "A Diving Kit needs 4 Copper Ingots, 2 Rope and 3 Seaweed. Ingots are smelted from copper ore.",
    done: "Goggles on, reed ready. Coral Veil is now marked on your Sea Chart.",
    objectives: [
      { k: "life", ev: "place:BLD_SMELTER", n: 1, text: "Build a Smelter on Hearthhome (12 Stone + 4 Planks)" },
      { k: "life", ev: "craft:MAT_INGOT", n: 4, text: "Smelt 4 Copper Ingots (2 Copper Ore + 1 Wood each)", nodes: "copper_vein" },
      { k: "tool", item: "TOOL_DIVE_01", n: 1, text: "Craft a Diving Kit" },
    ], rewards: { shells: 80, shards: 1, xp: 80 } },
  { id: "CH3_REEF", name: "Beneath the Reef", type: "Main", chapter: "Chapter 3: Beneath the Reef", giver: "edda", requires: ["CH3_KIT"],
    desc: "Neri the tide researcher lives on Coral Veil. The second fragment lies under the Sunken Arch.",
    done: "Two fragments now hum together. Neri nods slowly. “The last one is on Ember Key. Your boat won't survive that crossing — ask Tovan about a cutter. You'll need a Loom for the sails.”",
    objectives: [
      { k: "life", ev: "arrive:coralveil", n: 1, text: "Sail to Coral Veil", at: AT.dock },
      { k: "count", ev: "talk:neri", n: 1, text: "Talk to Neri at the Tide Station", at: AT.neri },
      { k: "have", item: "QST_RUNE_2", n: 1, text: "Dive at the Sunken Arch (wade south-east from the sandbar)", at: P("coralveil", 131, 45) },
    ], rewards: { shells: 100, shards: 1, recipes: ["R_LOOM", "R_CLOTH"], xp: 90, friend: ["neri", 10] } },

  /* ── Chapter 4: Broken Gate ── */
  { id: "CH4_CUTTER", name: "A Bigger Boat", type: "Main", chapter: "Chapter 4: Broken Gate", giver: "tovan", requires: ["CH3_REEF"],
    desc: "The Explorer Cutter needs 16 Planks, 6 Copper Ingots and 4 Sailcloth (woven from fibre on a Loom).",
    offer: "“Ember Key? Through the cinder currents? Ha! …Actually, yes. Sixteen planks, six ingots, four sailcloth. She'll be the best thing I ever built.”",
    done: "The Explorer Cutter slides into the cove, copper fittings shining. Nowhere on the chart is out of reach.",
    objectives: [
      { k: "have", item: "MAT_PLANK", n: 16, text: "Have 16 Planks" },
      { k: "have", item: "MAT_INGOT", n: 6, text: "Have 6 Copper Ingots" },
      { k: "have", item: "MAT_CLOTH", n: 4, text: "Weave 4 Sailcloth on a Loom" },
      { k: "give", npc: "tovan", items: [["MAT_PLANK", 16], ["MAT_INGOT", 6], ["MAT_CLOTH", 4]], label: "Build the Explorer Cutter", n: 1, text: "Bring everything to Tovan", at: AT.tovan },
    ], rewards: { shells: 100, boatTier: 3, xp: 100, rep: 10, friend: ["tovan", 20] } },
  { id: "CH4_EMBER", name: "Warm Stones", type: "Main", chapter: "Chapter 4: Broken Gate", giver: "tovan", requires: ["CH4_CUTTER"],
    desc: "The third fragment waits in the Ember Cave, past the Steam Walk.",
    done: "Three fragments, three parts of one ring. They pull gently north-west, toward the Moonlit Ruins.",
    objectives: [
      { k: "life", ev: "arrive:emberkey", n: 1, text: "Sail to Ember Key", at: AT.dock },
      { k: "have", item: "QST_RUNE_3", n: 1, text: "Cross the Steam Walk to the Ember Altar", at: P("emberkey", 100, 62) },
    ], rewards: { shells: 100, shards: 1, xp: 100 } },
  { id: "CH4_GATE", name: "The Broken Gate", type: "Main", chapter: "Chapter 4: Broken Gate", giver: "edda", requires: ["CH4_EMBER"],
    desc: "Carry the three fragments to the tide-gate in the Moonlit Ruins.",
    done: "The ring blazes blue. Far away, on every island, old stones answer with the same light. The sea beyond the gate lies calm and open. Tovan's voice crackles from a shell-horn: “I saw that from HERE! I'm fitting your boat with a tide-keel. She's a Tidewake Vessel now!”",
    objectives: [
      { k: "life", ev: "arrive:moonlit", n: 1, text: "Sail to the Moonlit Ruins", at: AT.dock },
      { k: "life", ev: "puzzle:symbols", n: 1, text: "Wake the four stones in the order the Carved Wall shows", at: P("moonlit", 110, 148) },
      { k: "life", ev: "interact:moonlit:gate", n: 1, text: "Place the fragments in the Tide-Gate", at: P("moonlit", 110, 74) },
    ], rewards: { shells: 200, shards: 3, boatTier: 4, xp: 150, rep: 20, friend: ["edda", 20] } },

  /* ── Chapter 5: Far Horizon ── */
  { id: "CH5_HORIZON", name: "Far Horizon", type: "Main", chapter: "Chapter 5: Far Horizon", giver: "edda", requires: ["CH4_GATE"],
    desc: "One Memory Stone hides on each of the seven islands. Together they tell the story of the Great Shattering.",
    offer: "“The gate is awake, but why did it sleep? The Memory Stones know. There is one on every island — seven in all. Read them, dear, and come and tell me.”",
    done: "Edda writes the last line in her book. “They closed the gates to save the islands from a great wave — and now you have opened them in gentler times. The archipelago is one again. You are a Legend, Wayfinder.”",
    objectives: [
      { k: "stat", stat: "memoryStones", n: 7, text: "Read all 7 Memory Stones (one on every island)" },
      { k: "give", npc: "edda", items: [], label: "Tell Edda what the stones said", n: 1, text: "Tell Edda the whole story" },
    ], rewards: { shells: 300, shards: 5, hat: "crown", flags: ["storyDone"], xp: 200, rep: 30 } },

  /* ── Resident requests, discoveries, collections and challenges ── */
  { id: "REQ_MIRA_BERRIES", name: "Berries for Mira", type: "Resident", giver: "mira", requires: ["HH_PROLOGUE_003"],
    desc: "Mira wants 6 Sweetberries for a pie. Bushes grow along the Forest Edge.",
    offer: "“I promised the whole island a berry pie and I am exactly six berries short. Could you pick some from the forest edge?”",
    done: "“Perfect! Take these Starcorn seeds — they love the terrace soil.”",
    objectives: [
      { k: "have", item: "MAT_BERRY", n: 6, text: "Pick 6 Sweetberries", nodes: "berry_bush" },
      { k: "give", npc: "mira", items: [["MAT_BERRY", 6]], label: "Give 6 Sweetberries", n: 1, text: "Bring them to Mira", at: AT.mira },
    ], rewards: { shells: 30, rep: 5, items: [["SEED_STARCORN", 3]], friend: ["mira", 15], xp: 20 } },
  { id: "REQ_MIRA_DECOR", name: "A Brighter Green", type: "Resident", giver: "mira", requires: ["HH_PROLOGUE_006"],
    desc: "Place any 3 decorations on Hearthhome: paths, fences, flowers or lanterns.",
    offer: "“The green looks a bit bare, don't you think? Put out three decorations — anything you like. It's your island.”",
    done: "“Now THAT looks like somebody lives here. Have a couple of lanterns for the evenings.”",
    objectives: [
      { k: "count", ev: "place:decor", n: 3, text: "Place 3 decorations" },
      { k: "give", npc: "mira", items: [], label: "Show Mira", n: 1, text: "Tell Mira", at: AT.mira },
    ], rewards: { shells: 30, rep: 5, items: [["DEC_LANTERN_01", 2]], friend: ["mira", 15], xp: 20 } },
  { id: "DSC_MIRA_TOWER", name: "The Old Watchtower", type: "Discovery", giver: "mira", requires: ["HH_PROLOGUE_006"],
    desc: "Somewhere on top of the Rocky Ridge stands an old watchtower.",
    offer: "“My grandmother used to watch for ships from a tower on the ridge. I haven't climbed up in years. Is it still standing?”",
    done: "“Still there! She'd be so pleased. Here — for your trouble.”",
    objectives: [
      { k: "life", ev: "discover:LM_WATCHTOWER", n: 1, text: "Find the Old Watchtower on the Rocky Ridge", at: P("hearthhome", 213, 104) },
      { k: "give", npc: "mira", items: [], label: "Tell Mira about the tower", n: 1, text: "Tell Mira", at: AT.mira },
    ], rewards: { shells: 40, rep: 5, friend: ["mira", 10], xp: 30 } },
  { id: "REQ_TOVAN_STONE", name: "Ballast", type: "Resident", giver: "tovan", requires: ["HH_PROLOGUE_006"],
    desc: "Tovan needs 8 Stone to weigh down a boat he is building.",
    offer: "“A boat with no ballast is just a very fast way to get wet. Eight stones from the ridge, if you would.”",
    done: "“Heavy. Lovely. Here, take some shells.”",
    objectives: [
      { k: "have", item: "MAT_STONE", n: 8, text: "Mine 8 Stone on the Rocky Ridge", nodes: "rock" },
      { k: "give", npc: "tovan", items: [["MAT_STONE", 8]], label: "Give 8 Stone", n: 1, text: "Bring them to Tovan", at: AT.tovan },
    ], rewards: { shells: 35, rep: 5, friend: ["tovan", 15], xp: 20 } },
  { id: "CHL_TOVAN_CLEAN", name: "Clean Catch", type: "Challenge", giver: "tovan", requires: ["CH1_DOCK"],
    desc: "Land 3 fish without letting the marker leave the safe zone even once.",
    offer: "“Anyone can drag a fish in. Reeling one in clean, without a wobble — that takes a steady hand. Bet you can't do three.”",
    done: "“Three clean catches! I owe you a Star Shard. And an apology.”",
    objectives: [
      { k: "count", ev: "fish:clean", n: 3, text: "Catch 3 fish cleanly" },
      { k: "give", npc: "tovan", items: [], label: "Tell Tovan", n: 1, text: "Tell Tovan", at: AT.tovan },
    ], rewards: { shells: 60, shards: 1, friend: ["tovan", 15], xp: 40 } },
  { id: "REQ_PIP_HARVEST", name: "Pip's Taste Test", type: "Resident", giver: "pip", requires: ["HH_PROLOGUE_004"],
    desc: "Grow, harvest and bring Pip 3 Sunroot.",
    offer: "“You planted Sunroot! I can smell it from here. When it's ready, could I try three? For science.”",
    done: "“Crunchy! Sweet! A triumph! Try growing these Puffpumpkins next.”",
    objectives: [
      { k: "have", item: "CROP_SUNROOT", n: 3, text: "Harvest 3 Sunroot" },
      { k: "give", npc: "pip", items: [["CROP_SUNROOT", 3]], label: "Give 3 Sunroot", n: 1, text: "Bring them to Pip", at: AT.pip },
    ], rewards: { shells: 30, rep: 5, items: [["SEED_PUMPKIN", 3]], friend: ["pip", 15], xp: 20 } },
  { id: "REQ_PIP_FERNS", name: "Shiny Things", type: "Resident", giver: "pip", requires: ["CH2_ARRIVE"],
    desc: "Pip would love 5 Silverfern and 2 Glowcaps from Whisperwood.",
    offer: "“If you're going to Whisperwood anyway… five Silverferns? And two Glowcaps? I'll make you something that glows.”",
    done: "“Ta-da! A Glowcap Lamp. And some very special melon seeds.”",
    objectives: [
      { k: "have", item: "MAT_FERN", n: 5, text: "Gather 5 Silverfern", nodes: "fern" },
      { k: "have", item: "MAT_GLOWCAP", n: 2, text: "Gather 2 Glowcaps", nodes: "glowcap" },
      { k: "give", npc: "pip", items: [["MAT_FERN", 5], ["MAT_GLOWCAP", 2]], label: "Give the plants", n: 1, text: "Bring them to Pip", at: AT.pip },
    ], rewards: { shells: 40, rep: 5, items: [["DEC_GLOWLAMP", 1], ["SEED_MOONMELON", 2]], friend: ["pip", 20], xp: 30 } },
  { id: "REQ_NERI_SEAWEED", name: "Tide Samples", type: "Resident", giver: "neri", requires: ["CH3_KIT"],
    desc: "Neri needs 8 Seaweed to measure how the currents are changing.",
    offer: "“Seaweed remembers where the water has been. Eight pieces would tell me a great deal.”",
    done: "“Just as I thought. The currents all bend toward the ruins. Thank you.”",
    objectives: [
      { k: "have", item: "MAT_SEAWEED", n: 8, text: "Gather 8 Seaweed", nodes: "seaweed" },
      { k: "give", npc: "neri", items: [["MAT_SEAWEED", 8]], label: "Give 8 Seaweed", n: 1, text: "Bring them to Neri", at: AT.neri },
    ], rewards: { shells: 60, rep: 5, friend: ["neri", 20], xp: 30 } },
  { id: "COL_EDDA_FISH", name: "The Fish Pages", type: "Collection", giver: "edda", requires: ["CH3_PEBBLE"],
    desc: "Catch 5 different kinds of fish so Edda can sketch them in her archive.",
    offer: "“My archive has a whole chapter on fish and not one picture. Catch five different kinds and let me draw them!”",
    done: "“Marvellous. Look at those fins! Two Star Shards for a fellow collector.”",
    objectives: [
      { k: "stat", stat: "fishSpecies", n: 5, text: "Discover 5 fish species" },
      { k: "give", npc: "edda", items: [], label: "Show Edda your fish journal", n: 1, text: "Show Edda" },
    ], rewards: { shards: 2, rep: 10, friend: ["edda", 20], xp: 50 } },
];
export const QUESTS: Record<string, QuestDef> = Object.fromEntries(QUEST_LIST.map((q) => [q.id, q]));
export const MAIN_QUESTS = QUEST_LIST.filter((q) => q.type === "Main").map((q) => q.id);
export const MEMORY_STONES = ["hearth", "sandbar", "whisper", "pebble", "coral", "ember", "moon"].map((s) => `REL_STONE_${s}`);

/* ───────────────────────── Progression ───────────────────────── */

export const TIERS = [
  { name: "Castaway", unlock: "", proof: "" },
  { name: "Newcomer", unlock: "Basic tools and a small home plot", proof: "Finish the prologue" },
  { name: "Settler", unlock: "Storage, farm expansion, 6 extra backpack slots", proof: "Help Hearthhome: finish Chapter 1" },
  { name: "Wayfinder", unlock: "Faster voyages and the Market Stall", proof: "Discover 8 landmarks" },
  { name: "Artisan", unlock: "Wayfinder Statue and master recipes", proof: "Craft 60 things and build 2 production stations" },
  { name: "Islander", unlock: "Wayfinder Lodge home upgrade", proof: "Reach 60 Reputation" },
  { name: "Legend", unlock: "The Legend's Crown", proof: "Finish the main story" },
];
export function tierOf(s: GameState): number {
  const done = (id: string) => s.quests[id]?.st === "done";
  let t = 0;
  if (!done("HH_PROLOGUE_006")) return t; t = 1;
  if (!(done("CH1_DOCK") && done("CH1_NEIGHBOURS"))) return t; t = 2;
  if (Object.keys(s.disc).filter((d) => d.startsWith("LM_")).length < 8) return t; t = 3;
  const stations = new Set(s.structures.filter((x) => ["BLD_SAWMILL", "BLD_SMELTER", "BLD_LOOM", "BLD_KITCHEN"].includes(x.type)).map((x) => x.type)).size;
  if ((s.player.counters["craft:total"] ?? 0) < 60 || stations < 2) return t; t = 4;
  if (s.player.reputation < 60) return t; t = 5;
  if (!done("CH5_HORIZON")) return t;
  return 6;
}
export const skillLevel = (xp: number) => Math.min(10, 1 + Math.floor(Math.sqrt(xp / 20)));
export const playerLevel = (xp: number) => 1 + Math.floor(Math.sqrt(xp / 30));
export const packCapacity = (s: GameState) => 24 + (tierOf(s) >= 2 ? 6 : 0) + s.player.homeLevel * 3;
export const storageCapacity = (s: GameState) => s.structures.filter((x) => x.type === "BLD_CRATE_01").length * 12 + s.player.homeLevel * 12;
export const MAX_ENERGY = 100;
export const ENERGY_REGEN_MS = 36000; // +1 energy every 36 s
export const energyNow = (s: GameState, now: number) => Math.min(MAX_ENERGY, s.player.energy + Math.max(0, now - s.player.energyAt) / ENERGY_REGEN_MS);

/* ───────────────────────── Collections ───────────────────────── */

export const ITEM_DISC: Record<string, string> = {
  MAT_FIBRE: "PLANT_GRASS", MAT_BERRY: "PLANT_BERRY", MAT_SEAWEED: "PLANT_SEAWEED", MAT_FERN: "PLANT_FERN", MAT_GLOWCAP: "PLANT_GLOWCAP", MAT_MOONBLOOM: "PLANT_MOONBLOOM",
  CROP_SUNROOT: "PLANT_SUNROOT", CROP_STARCORN: "PLANT_STARCORN", CROP_PUMPKIN: "PLANT_PUMPKIN", CROP_MOONMELON: "PLANT_MOONMELON",
  MAT_STONE: "MIN_STONE", MAT_COPPER: "MIN_COPPER", MAT_OBSIDIAN: "MIN_OBSIDIAN", MAT_EMBER: "MIN_EMBER", MAT_PEARL: "MIN_PEARL", MAT_CORAL: "MIN_CORAL", MAT_SHELL: "MIN_SHELL",
  QST_MAPSCRAP: "REL_MAPSCRAP", QST_RUNE_1: "REL_RUNE_1", QST_RUNE_2: "REL_RUNE_2", QST_RUNE_3: "REL_RUNE_3",
};
export const CREATURES: Record<string, { name: string; icon: string; desc: string; fly?: boolean; water?: boolean }> = {
  crab: { name: "Sidestep Crab", icon: "🦀", desc: "Walks sideways and waves hello with one claw." },
  gull: { name: "Gullwing", icon: "🕊️", desc: "A noisy white seabird that loves chips it has never tasted.", fly: true },
  butterfly: { name: "Sunwing Butterfly", icon: "🦋", desc: "Its wings are the colour of a sunrise.", fly: true },
  tuftail: { name: "Tuftail", icon: "🐿️", desc: "A forest squirrel with a tail like a paintbrush." },
  frog: { name: "Pond Peeper", icon: "🐸", desc: "A tiny frog with a very big voice." },
  lizard: { name: "Rock Skink", icon: "🦎", desc: "Suns itself on warm stones and darts away when you get close." },
  turtle: { name: "Lagoon Turtle", icon: "🐢", desc: "A gentle sea turtle resting on the sand." },
  gecko: { name: "Ember Gecko", icon: "🦎", desc: "Its orange spots glow near warm vents." },
  firefly: { name: "Moon Firefly", icon: "✨", desc: "Blinks in time with the glowing runes.", fly: true },
};
export interface CollectionCat { id: string; name: string; icon: string; entries: { id: string; name: string; icon: string; hint: string }[] }
import { ITEMS } from "./items";
import { ISLANDS, ISLAND_ORDER } from "./world";
const itemEntry = (item: string, disc: string, hint: string) => ({ id: disc, name: ITEMS[item].name, icon: ITEMS[item].icon, hint });
export const COLLECTIONS: CollectionCat[] = [
  { id: "fish", name: "Fish", icon: "🐟", entries: FISH_IDS.map((f) => ({ id: f, name: ITEMS[f].name, icon: ITEMS[f].icon, hint: ITEMS[f].desc })) },
  { id: "plants", name: "Plants", icon: "🌿", entries: Object.entries(ITEM_DISC).filter(([, d]) => d.startsWith("PLANT_")).map(([i, d]) => itemEntry(i, d, ITEMS[i].desc)) },
  { id: "minerals", name: "Minerals & Shells", icon: "💎", entries: Object.entries(ITEM_DISC).filter(([, d]) => d.startsWith("MIN_")).map(([i, d]) => itemEntry(i, d, ITEMS[i].desc)) },
  { id: "creatures", name: "Creatures", icon: "🦀", entries: Object.entries(CREATURES).map(([k, c]) => ({ id: `CRE_${k}`, name: c.name, icon: c.icon, hint: c.desc })) },
  { id: "relics", name: "Relics", icon: "🗿", entries: [
    ...Object.entries(ITEM_DISC).filter(([, d]) => d.startsWith("REL_")).map(([i, d]) => itemEntry(i, d, ITEMS[i].desc)),
    ...MEMORY_STONES.map((id, i) => ({ id, name: `Memory Stone ${i + 1}`, icon: "🪨", hint: "A carved stone that remembers the Great Shattering." })),
    { id: "REL_CHEST", name: "Gate-Maker's Compass", icon: "🧭", hint: "Found in the chest inside the Gate Sanctum." },
  ] },
  { id: "landmarks", name: "Landmarks", icon: "🗼", entries: ISLAND_ORDER.flatMap((i) => ISLANDS[i].landmarks.map((l) => ({ id: l.id, name: l.name, icon: "📍", hint: `${ISLANDS[i].name}: ${l.desc}` }))) },
  { id: "stories", name: "Islander Stories", icon: "📖", entries: Object.values(NPCS).map((n) => ({ id: `STORY_${n.id}`, name: `${n.name}'s story`, icon: "💬", hint: n.story })) },
];
export const COLLECTION_TOTAL = COLLECTIONS.reduce((a, c) => a + c.entries.length, 0);
export const MILESTONES = [
  { at: 5, shells: 40, shards: 0 }, { at: 12, shells: 60, shards: 1 }, { at: 20, shells: 80, shards: 1 }, { at: 30, shells: 120, shards: 2 },
  { at: 42, shells: 160, shards: 2 }, { at: 55, shells: 220, shards: 3 }, { at: COLLECTION_TOTAL, shells: 500, shards: 5 },
];

/* ───────────────────────── Cosmetics and shop ───────────────────────── */

export const SKIN_TONES = [0xf6d3b3, 0xf1c27d, 0xd9a066, 0xb9774a, 0x8d5a3b, 0x5c3b28];
export const HAIR_COLORS = [0x2b2118, 0x5b3a29, 0x9c5a2c, 0xe0823d, 0xf2d16b, 0xe8e8e8, 0xff7ab2, 0x4aa3ff];
export const SHIRT_COLORS = [0xff5d73, 0xffc93c, 0x3fa672, 0x1e9aa0, 0x4a7dff, 0x9b6cf6, 0xff8a3d, 0xf4f4f4];
export const HATS: Record<string, { name: string; icon: string; cost: number; how?: string }> = {
  none: { name: "No hat", icon: "🙂", cost: 0 },
  straw: { name: "Straw Hat", icon: "👒", cost: 0 },
  bandana: { name: "Sailor Bandana", icon: "🧣", cost: 0 },
  flower: { name: "Flower Crown", icon: "🌺", cost: 2 },
  explorer: { name: "Explorer Hat", icon: "🤠", cost: 3 },
  captain: { name: "Captain's Hat", icon: "🎩", cost: 4 },
  crown: { name: "Legend's Crown", icon: "👑", cost: -1, how: "Finish the main story" },
};
export const SHOP: { item: string; price: number; tier?: number }[] = [
  { item: "SEED_SUNROOT", price: 4 }, { item: "SEED_STARCORN", price: 8 }, { item: "SEED_PUMPKIN", price: 14 }, { item: "SEED_MOONMELON", price: 30, tier: 2 },
  { item: "DEC_PATH", price: 3 }, { item: "DEC_FENCE", price: 4 }, { item: "DEC_FLOWERS", price: 18 }, { item: "DEC_LANTERN_01", price: 25 },
];

/* ───────────────────────── Sailing ───────────────────────── */

export const BOATS = [
  { name: "No boat", desc: "" },
  { name: "Patchwork Skiff", desc: "Reaches nearby safe islands." },
  { name: "Reinforced Sloop", desc: "Handles rougher routes and carries more." },
  { name: "Explorer Cutter", desc: "Sails long routes and follows chart markers." },
  { name: "Tidewake Vessel", desc: "Rides special currents through the ancient gates. Voyages are much faster." },
];
/** Returns null if the player may sail there, otherwise a friendly reason. */
export function routeBlock(s: GameState, to: IslandId): string | null {
  const p = s.player, done = (id: string) => s.quests[id]?.st === "done";
  if (p.boatTier < 1) return "Your boat is still broken. Help Tovan repair it first.";
  if (to === "hearthhome" || to === "sandbar") return null;
  if (!done("HH_PROLOGUE_006")) return "Finish your first voyage to Gullwing Sandbar and show Mira what you find.";
  if (to === "whisperwood") return null;
  if (p.boatTier < 2) return "The water is too rough for a skiff. You need the Reinforced Sloop (story: Wind in the Canvas).";
  if (to === "pebblebreak") return p.tools.includes("TOOL_PICK_02") ? null : "Pebblebreak is all cliffs and boulders. Craft a Stone Pickaxe first.";
  if (to === "coralveil") return p.tools.includes("TOOL_DIVE_01") ? null : "Everything worth seeing at Coral Veil is underwater. Craft a Diving Kit first.";
  if (p.boatTier < 3) return "Only the Explorer Cutter can make this crossing (story: A Bigger Boat).";
  if (to === "emberkey") return null;
  const runes = ["QST_RUNE_1", "QST_RUNE_2", "QST_RUNE_3"].filter((r) => (s.inv.pack[r] ?? 0) > 0).length;
  if (to === "moonlit") return runes === 3 || s.player.flags.gateActive ? null : `The mist around the ruins only parts for someone carrying all three rune fragments (${runes}/3).`;
  return null;
}
export const routeKnown = (s: GameState, to: IslandId): boolean => {
  const f = s.player.flags, done = (id: string) => s.quests[id]?.st === "done";
  if (to === "hearthhome") return true;
  if (to === "sandbar") return !!f.mapUnlocked;
  if (to === "whisperwood") return !!f.routeWhisperwood;
  if (to === "pebblebreak") return done("CH2_SAIL");
  if (to === "coralveil") return done("CH3_PEBBLE");
  if (to === "emberkey") return done("CH3_REEF");
  return done("CH4_EMBER");
};
