import { fbm, mulberry32, strHash } from "./rng";
import type { IslandId, NpcId } from "./types";

/* ───────────────────────── Types ───────────────────────── */

export type Biome = "beach" | "sandbar" | "forest" | "rock" | "reef" | "volcano" | "ruins";
type Feature =
  | { k: "flat"; x0: number; x1: number; z0: number; z1: number; h: number; blend: number }
  | { k: "hill"; x: number; z: number; r: number; h: number }
  | { k: "dent"; x: number; z: number; r: number; h: number };

export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface Platform extends Rect { y: number; flag?: string; notFlag?: string }
export interface Wall extends Rect { h: number; style: "rock" | "ruin"; openFlag?: string }
export interface Zone extends Rect { id: string; name: string }
export interface NodeDef { id: string; type: string; x: number; z: number }
export interface DecorDef { kind: string; x: number; z: number; s: number; rot: number }
export interface SpecialDef {
  id: string; kind: string; name: string; verb: string; x: number; z: number; r?: number;
  text?: string; hold?: number; flag?: string; notFlag?: string; icon?: string; symbol?: number;
}
export interface LandmarkDef { id: string; name: string; x: number; z: number; r: number; desc: string }
export interface FishSpot { id: string; name: string; x: number; z: number; flag?: string }
export interface CreatureDef { kind: string; n: number; x: number; z: number; r: number }
export interface NpcSpot { npc: NpcId; x: number; z: number; face: number; flag?: string }
export interface Hazard { id: string; kind: "vent" | "beam"; x: number; z: number; x1?: number; r: number; period: number; phase: number; reset: { x: number; z: number } }
interface Cluster { type: string; n: number; x: number; z: number; r: number }

export interface IslandDef {
  id: IslandId; name: string; tagline: string; biome: Biome; seed: number; size: number;
  rx: number; rz: number; exp: number; wobble: number; land: number; edge: number; drop: number; rough: number;
  features: Feature[];
  chart: { x: number; y: number };
  spawn: { x: number; z: number };
  boat: { x: number; z: number; rot: number };
  platforms: Platform[]; walls: Wall[]; zones: Zone[];
  nodeClusters: Cluster[]; decorClusters: Cluster[]; fixedNodes: NodeDef[];
  specials: SpecialDef[]; landmarks: LandmarkDef[]; fishSpots: FishSpot[]; creatures: CreatureDef[]; npcs: NpcSpot[];
  hazards: Hazard[]; noBuild: Rect[];
  difficulty: string; boatTier: number;
}

/* ───────────────────────── Node types ───────────────────────── */

export interface NodeType {
  name: string; verb: "Gather" | "Chop" | "Mine" | "Dive"; tool: "hands" | "axe" | "pick" | "dive"; tier: number;
  yields: { item: string; min: number; max: number; chance?: number }[];
  time: number; respawn: number; hmin: number; hmax: number; infinite?: boolean; solid: number; disc?: string;
}
export const NODE_TYPES: Record<string, NodeType> = {
  driftwood: { name: "Driftwood", verb: "Gather", tool: "hands", tier: 0, yields: [{ item: "MAT_WOOD", min: 1, max: 2 }], time: 2.2, respawn: 90, hmin: 0.25, hmax: 1.5, solid: 0 },
  wood_pile: { name: "Tovan's Wood Pile", verb: "Gather", tool: "hands", tier: 0, yields: [{ item: "MAT_WOOD", min: 1, max: 1 }], time: 2.6, respawn: 0, hmin: 0, hmax: 9, infinite: true, solid: 0.8 },
  beach_grass: { name: "Beach Grass", verb: "Gather", tool: "hands", tier: 0, yields: [{ item: "MAT_FIBRE", min: 2, max: 3 }], time: 2, respawn: 75, hmin: 0.5, hmax: 2.4, solid: 0, disc: "PLANT_GRASS" },
  shell: { name: "Seashell", verb: "Gather", tool: "hands", tier: 0, yields: [{ item: "MAT_SHELL", min: 1, max: 1 }], time: 1.2, respawn: 240, hmin: 0.15, hmax: 1.1, solid: 0 },
  young_tree: { name: "Young Tree", verb: "Chop", tool: "axe", tier: 1, yields: [{ item: "MAT_WOOD", min: 3, max: 5 }], time: 4, respawn: 180, hmin: 1.6, hmax: 30, solid: 0.5 },
  mature_tree: { name: "Old Whisperwood Tree", verb: "Chop", tool: "axe", tier: 2, yields: [{ item: "MAT_HARDWOOD", min: 3, max: 4 }, { item: "MAT_WOOD", min: 1, max: 2 }], time: 5, respawn: 240, hmin: 1.6, hmax: 30, solid: 0.8 },
  rock: { name: "Rock Deposit", verb: "Mine", tool: "pick", tier: 1, yields: [{ item: "MAT_STONE", min: 2, max: 4 }], time: 5, respawn: 200, hmin: 1.2, hmax: 30, solid: 0.9, disc: "MIN_STONE" },
  boulder: { name: "Great Boulder", verb: "Mine", tool: "pick", tier: 2, yields: [{ item: "MAT_STONE", min: 4, max: 6 }], time: 5.5, respawn: 220, hmin: 1.2, hmax: 30, solid: 1.3 },
  copper_vein: { name: "Copper Vein", verb: "Mine", tool: "pick", tier: 3, yields: [{ item: "MAT_COPPER", min: 1, max: 3 }], time: 6, respawn: 300, hmin: 1.2, hmax: 30, solid: 1, disc: "MIN_COPPER" },
  obsidian: { name: "Obsidian Shard", verb: "Mine", tool: "pick", tier: 2, yields: [{ item: "MAT_OBSIDIAN", min: 1, max: 3 }], time: 5, respawn: 260, hmin: 1.2, hmax: 30, solid: 0.9, disc: "MIN_OBSIDIAN" },
  ember_crystal: { name: "Ember Crystal", verb: "Mine", tool: "pick", tier: 3, yields: [{ item: "MAT_EMBER", min: 1, max: 2 }], time: 6, respawn: 360, hmin: 1.2, hmax: 30, solid: 0.8, disc: "MIN_EMBER" },
  berry_bush: { name: "Sweetberry Bush", verb: "Gather", tool: "hands", tier: 0, yields: [{ item: "MAT_BERRY", min: 2, max: 4 }], time: 2.4, respawn: 240, hmin: 1.4, hmax: 30, solid: 0.7, disc: "PLANT_BERRY" },
  seaweed: { name: "Seaweed", verb: "Gather", tool: "hands", tier: 0, yields: [{ item: "MAT_SEAWEED", min: 1, max: 3 }], time: 2.4, respawn: 150, hmin: -0.55, hmax: 0.35, solid: 0, disc: "PLANT_SEAWEED" },
  fern: { name: "Silverfern", verb: "Gather", tool: "hands", tier: 0, yields: [{ item: "MAT_FERN", min: 1, max: 2 }], time: 2.2, respawn: 200, hmin: 1.4, hmax: 30, solid: 0, disc: "PLANT_FERN" },
  glowcap: { name: "Glowcap", verb: "Gather", tool: "hands", tier: 0, yields: [{ item: "MAT_GLOWCAP", min: 1, max: 2 }], time: 2.2, respawn: 280, hmin: 1.4, hmax: 30, solid: 0, disc: "PLANT_GLOWCAP" },
  moonbloom: { name: "Moonbloom", verb: "Gather", tool: "hands", tier: 0, yields: [{ item: "MAT_MOONBLOOM", min: 1, max: 2 }], time: 2.4, respawn: 300, hmin: 1.2, hmax: 30, solid: 0, disc: "PLANT_MOONBLOOM" },
  dive_spot: { name: "Reef Shallows", verb: "Dive", tool: "dive", tier: 1, yields: [{ item: "MAT_SEAWEED", min: 1, max: 2 }, { item: "MAT_CORAL", min: 1, max: 2 }, { item: "MAT_PEARL", min: 1, max: 1, chance: 0.3 }], time: 5, respawn: 240, hmin: -1.9, hmax: -0.75, solid: 0, disc: "MIN_PEARL" },
};

/* ───────────────────────── Island definitions ───────────────────────── */

const base = (o: Partial<IslandDef> & Pick<IslandDef, "id" | "name" | "tagline" | "biome" | "size" | "rx" | "rz" | "chart" | "spawn" | "boat">): IslandDef => ({
  seed: strHash(o.id), exp: 2.6, wobble: 0.07, land: 2.6, edge: 0.3, drop: 26, rough: 0.8,
  features: [], platforms: [], walls: [], zones: [], nodeClusters: [], decorClusters: [], fixedNodes: [],
  specials: [], landmarks: [], fishSpots: [], creatures: [], npcs: [], hazards: [], noBuild: [],
  difficulty: "Calm", boatTier: 1, ...o,
});

/** Standard north jetty for visited islands: x centred, crossing the shoreline. */
const jetty = (c: number, shoreZ: number): Platform => ({ x0: c - 2, x1: c + 2, z0: shoreZ - 14, z1: shoreZ + 9, y: 0.9 });
const toolbox = (x: number, z: number): SpecialDef => ({ id: "toolbox", kind: "station", name: "Boat Toolbox", verb: "Craft", x, z, icon: "🧰" });
const chart = (x: number, z: number): SpecialDef => ({ id: "chart", kind: "chart", name: "Sea Chart", verb: "Sail", x, z, icon: "🧭" });

export const ISLANDS: Record<IslandId, IslandDef> = {
  /* Hearthhome — 256 m × 256 m, origin south-west, X east, Z north (GDD §5). */
  hearthhome: base({
    id: "hearthhome", name: "Hearthhome", tagline: "A sunny beach, a village green and an old dock to call home.",
    biome: "beach", size: 256, rx: 124, rz: 124, exp: 4, wobble: 0.03, land: 2.6, edge: 0.22, rough: 0.7,
    chart: { x: 50, y: 64 }, spawn: { x: 99, z: 219 }, boat: { x: 137, z: 219, rot: 0 }, boatTier: 0,
    features: [
      { k: "flat", x0: 12, x1: 244, z0: 214, z1: 238, h: 0.95, blend: 14 },
      { k: "flat", x0: 84, x1: 172, z0: 109, z1: 181, h: 3.2, blend: 10 },
      { k: "flat", x0: 99, x1: 161, z0: 49, z1: 96, h: 4.6, blend: 8 },
      { k: "flat", x0: 110, x1: 150, z0: 186, z1: 202, h: 1.25, blend: 8 },
      { k: "hill", x: 45, z: 112, r: 40, h: 3 }, { k: "hill", x: 30, z: 70, r: 30, h: 2.5 },
      { k: "hill", x: 214, z: 104, r: 48, h: 10 }, { k: "hill", x: 226, z: 66, r: 34, h: 5 },
      { k: "dent", x: 130, z: 240, r: 40, h: 6 },
    ],
    platforms: [
      { x0: 127, x1: 133, z0: 196, z1: 216, y: 1.3, notFlag: "dockRestored" },
      { x0: 127, x1: 133, z0: 196, z1: 234, y: 1.3, flag: "dockRestored" },
    ],
    zones: [
      { id: "beach", name: "Beach Arrival", x0: 0, x1: 256, z0: 210, z1: 256 },
      { id: "dock", name: "Old Dock", x0: 95, x1: 165, z0: 185, z1: 210 },
      { id: "green", name: "Village Green", x0: 80, x1: 176, z0: 105, z1: 185 },
      { id: "forest", name: "Forest Edge", x0: 0, x1: 95, z0: 55, z1: 170 },
      { id: "ridge", name: "Rocky Ridge", x0: 165, x1: 256, z0: 45, z1: 165 },
      { id: "farm", name: "Farm Terrace", x0: 95, x1: 165, z0: 45, z1: 100 },
    ],
    fixedNodes: [{ id: "woodpile", type: "wood_pile", x: 114, z: 202 }],
    nodeClusters: [
      { type: "driftwood", n: 7, x: 70, z: 226, r: 42 }, { type: "driftwood", n: 6, x: 190, z: 226, r: 42 },
      { type: "beach_grass", n: 6, x: 78, z: 212, r: 26 }, { type: "beach_grass", n: 6, x: 180, z: 212, r: 28 },
      { type: "shell", n: 4, x: 60, z: 236, r: 40 }, { type: "shell", n: 4, x: 200, z: 236, r: 40 },
      { type: "young_tree", n: 12, x: 46, z: 118, r: 40 }, { type: "berry_bush", n: 7, x: 60, z: 88, r: 30 },
      { type: "berry_bush", n: 3, x: 70, z: 150, r: 16 },
      { type: "rock", n: 10, x: 206, z: 112, r: 36 }, { type: "rock", n: 3, x: 220, z: 68, r: 18 },
      { type: "seaweed", n: 5, x: 40, z: 246, r: 36 },
    ],
    decorClusters: [
      { type: "palm", n: 14, x: 60, z: 206, r: 50 }, { type: "palm", n: 14, x: 200, z: 206, r: 50 },
      { type: "tree", n: 34, x: 42, z: 110, r: 52 }, { type: "bush", n: 14, x: 50, z: 120, r: 50 },
      { type: "boulder", n: 14, x: 212, z: 100, r: 46 }, { type: "tree", n: 8, x: 128, z: 26, r: 60 },
      { type: "flower", n: 26, x: 128, z: 145, r: 44 }, { type: "tuft", n: 40, x: 128, z: 128, r: 110 },
      { type: "palm", n: 6, x: 128, z: 22, r: 70 },
    ],
    specials: [
      { id: "wreck", kind: "boat_wreck", name: "Damaged Boat", verb: "Inspect", x: 107, z: 223, r: 4.6, notFlag: "boatRepaired", icon: "⛵" },
      { id: "worksurface", kind: "station", name: "Tovan's Work Surface", verb: "Craft", x: 118, z: 195, icon: "🛠️" },
      chart(128.2, 206),
      { id: "workbench", kind: "station", name: "Village Workbench", verb: "Craft", x: 110, z: 146, icon: "🛠️" },
      { id: "home", kind: "home", name: "Your Home", verb: "Open", x: 143, z: 160, r: 5.5, icon: "🏠" },
      { id: "board", kind: "board", name: "Notice Board", verb: "Open", x: 122, z: 166, icon: "📋" },
      { id: "sign_beach", kind: "sign", name: "Weathered Sign", verb: "Open", x: 94, z: 213, icon: "🪧", text: "WELCOME TO HEARTHHOME. Someone has scratched underneath: “The dock is tired but the tide is kind. — T.”" },
      { id: "sign_mine", kind: "sign", name: "Boarded-up Mine", verb: "Open", x: 183, z: 122, icon: "🪧", text: "Old planks cover the tunnel. A faded note reads: “Copper ran out here long ago. Try Pebblebreak. Mind the bats.”" },
      { id: "stone_hearth", kind: "memory", name: "Memory Stone", verb: "Open", x: 234, z: 56, icon: "🪨", text: "“Before the Shattering, you could walk from this hill to the forest without wetting your boots.”" },
    ],
    landmarks: [
      { id: "LM_LIGHTHOUSE", name: "Old Lighthouse", x: 226, z: 64, r: 12, desc: "Its lamp has been dark for years, but the view reaches every horizon." },
      { id: "LM_WATCHTOWER", name: "Old Watchtower", x: 213, z: 104, r: 11, desc: "A crumbling lookout on top of the Rocky Ridge." },
      { id: "LM_MINE", name: "Blocked Mine", x: 183, z: 122, r: 9, desc: "A boarded-up tunnel in the side of the ridge." },
      { id: "LM_GREEN", name: "Village Green", x: 128, z: 146, r: 16, desc: "The heart of Hearthhome, where everyone meets." },
    ],
    fishSpots: [
      { id: "fs_dock", name: "Old Dock", x: 124.5, z: 214 },
      { id: "fs_dockend", name: "End of the New Dock", x: 130, z: 236.4, flag: "dockRestored" },
    ],
    creatures: [{ kind: "crab", n: 4, x: 70, z: 232, r: 30 }, { kind: "gull", n: 3, x: 190, z: 230, r: 30 }, { kind: "butterfly", n: 5, x: 128, z: 140, r: 30 }],
    npcs: [
      { npc: "tovan", x: 122, z: 199, face: 0.6 },
      { npc: "mira", x: 131, z: 152, face: 2.6 },
      { npc: "pip", x: 132, z: 90, face: 0, flag: "metMira" },
    ],
    noBuild: [{ x0: 108, x1: 152, z0: 184, z1: 256 }, { x0: 126, x1: 130, z0: 96, z1: 186 }, { x0: 114, x1: 132, z0: 64, z1: 80 }, { x0: 139, x1: 147, z0: 157, z1: 164 }, { x0: 222, x1: 230, z0: 60, z1: 68 }, { x0: 210, x1: 216, z0: 101, z1: 107 }],
  }),

  sandbar: base({
    id: "sandbar", name: "Gullwing Sandbar", tagline: "A sliver of sand where the tide leaves little presents.",
    biome: "sandbar", size: 100, rx: 34, rz: 26, land: 1.5, edge: 0.5, rough: 0.3, drop: 14,
    chart: { x: 60, y: 55 }, spawn: { x: 50, z: 64 }, boat: { x: 55, z: 82, rot: 0 },
    platforms: [jetty(50, 76)],
    zones: [{ id: "all", name: "Gullwing Sandbar", x0: 0, x1: 100, z0: 0, z1: 100 }],
    nodeClusters: [{ type: "driftwood", n: 4, x: 50, z: 50, r: 30 }, { type: "seaweed", n: 6, x: 50, z: 50, r: 36 }, { type: "shell", n: 6, x: 50, z: 50, r: 30 }, { type: "beach_grass", n: 3, x: 50, z: 50, r: 16 }],
    decorClusters: [{ type: "palm", n: 3, x: 44, z: 48, r: 10 }, { type: "boulder", n: 3, x: 62, z: 44, r: 10 }],
    specials: [
      chart(50, 72), toolbox(47, 70),
      { id: "dig", kind: "dig", name: "Glinting Bottle", verb: "Open", x: 36, z: 44, hold: 2, notFlag: "gotMapScrap", icon: "🍾" },
      { id: "stone_sandbar", kind: "memory", name: "Memory Stone", verb: "Open", x: 68, z: 50, icon: "🪨", text: "“The tide-gates sang when they opened. Children would race the sound along the shore.”" },
    ],
    landmarks: [{ id: "LM_ARCH", name: "Lonely Arch", x: 62, z: 44, r: 9, desc: "A wave-worn arch of rock with a perfect view of home." }],
    fishSpots: [{ id: "fs_sandbar", name: "Sandbar Jetty", x: 45.5, z: 82 }],
    creatures: [{ kind: "crab", n: 3, x: 50, z: 50, r: 18 }, { kind: "gull", n: 4, x: 50, z: 46, r: 18 }],
  }),

  whisperwood: base({
    id: "whisperwood", name: "Whisperwood", tagline: "A hushed forest of giant trees, streams and silver ferns.",
    biome: "forest", size: 200, rx: 84, rz: 84, land: 3, rough: 1.2,
    chart: { x: 28, y: 50 }, spawn: { x: 100, z: 164 }, boat: { x: 105, z: 190, rot: 0 },
    features: [{ k: "hill", x: 100, z: 88, r: 34, h: 3 }, { k: "dent", x: 150, z: 120, r: 16, h: 4.4 }, { k: "flat", x0: 90, x1: 110, z0: 150, z1: 172, h: 2.2, blend: 8 }],
    platforms: [jetty(100, 184)],
    zones: [
      { id: "landing", name: "Mossy Landing", x0: 60, x1: 140, z0: 150, z1: 200 }, { id: "grove", name: "Giant's Grove", x0: 70, x1: 130, z0: 60, z1: 120 },
      { id: "pond", name: "Still Pond", x0: 130, x1: 175, z0: 100, z1: 140 }, { id: "deep", name: "Deep Whisperwood", x0: 0, x1: 200, z0: 0, z1: 200 },
    ],
    nodeClusters: [
      { type: "mature_tree", n: 12, x: 100, z: 100, r: 60 }, { type: "young_tree", n: 8, x: 100, z: 140, r: 36 },
      { type: "fern", n: 10, x: 100, z: 100, r: 64 }, { type: "glowcap", n: 6, x: 70, z: 70, r: 34 },
      { type: "berry_bush", n: 5, x: 130, z: 80, r: 30 }, { type: "beach_grass", n: 5, x: 100, z: 172, r: 30 }, { type: "driftwood", n: 4, x: 100, z: 178, r: 36 },
      { type: "rock", n: 4, x: 60, z: 120, r: 24 },
    ],
    decorClusters: [{ type: "bigtree", n: 46, x: 100, z: 100, r: 76 }, { type: "bush", n: 24, x: 100, z: 100, r: 76 }, { type: "tuft", n: 40, x: 100, z: 100, r: 78 }, { type: "boulder", n: 8, x: 100, z: 100, r: 70 }],
    specials: [
      chart(100, 178), toolbox(96, 176),
      { id: "trunk", kind: "trunk", name: "Fallen Trunk", verb: "Chop", x: 100, z: 99, r: 4.5, hold: 4, notFlag: "trunkCleared", icon: "🪵" },
      { id: "hollow", kind: "rune", name: "Glowing Hollow", verb: "Open", x: 100, z: 93, r: 4.5, hold: 2, flag: "trunkCleared", notFlag: "gotRune1", icon: "💠" },
      { id: "camp", kind: "sign", name: "Abandoned Camp", verb: "Open", x: 62, z: 134, icon: "🏕️", text: "A cold fire ring and a torn notebook page: “Day 9. The big tree hums at night. Blue light in the hollow. The tide-gate story might be true. — E.”" },
      { id: "stone_whisper", kind: "memory", name: "Memory Stone", verb: "Open", x: 146, z: 68, icon: "🪨", text: "“When the land broke, the oldest tree held its ground and kept a piece of the gate safe in its roots.”" },
    ],
    landmarks: [
      { id: "LM_GIANT", name: "The Giant Tree", x: 100, z: 90, r: 14, desc: "Taller than a lighthouse and older than any story." },
      { id: "LM_CAMP", name: "Abandoned Camp", x: 62, z: 134, r: 9, desc: "Someone studied this forest long ago and left in a hurry." },
      { id: "LM_POND", name: "Still Pond", x: 150, z: 120, r: 14, desc: "A mirror-smooth pond hidden between the roots." },
    ],
    fishSpots: [{ id: "fs_pond", name: "Still Pond", x: 150, z: 120 }, { id: "fs_wjetty", name: "Mossy Jetty", x: 95.5, z: 190 }],
    creatures: [{ kind: "tuftail", n: 4, x: 100, z: 120, r: 40 }, { kind: "frog", n: 3, x: 146, z: 128, r: 12 }, { kind: "butterfly", n: 4, x: 90, z: 140, r: 24 }],
  }),

  pebblebreak: base({
    id: "pebblebreak", name: "Pebblebreak", tagline: "Grey cliffs, tumbling stones and an old copper mine.",
    biome: "rock", size: 200, rx: 82, rz: 82, land: 3.4, rough: 1.6, exp: 3,
    chart: { x: 74, y: 40 }, spawn: { x: 100, z: 162 }, boat: { x: 105, z: 188, rot: 0 }, boatTier: 2, difficulty: "Choppy",
    features: [{ k: "hill", x: 70, z: 80, r: 44, h: 9 }, { k: "hill", x: 140, z: 70, r: 30, h: 6 }, { k: "flat", x0: 88, x1: 112, z0: 146, z1: 170, h: 2.4, blend: 8 }, { k: "flat", x0: 104, x1: 132, z0: 96, z1: 118, h: 4.4, blend: 8 }],
    platforms: [jetty(100, 182)],
    zones: [
      { id: "shore", name: "Pebble Shore", x0: 50, x1: 150, z0: 140, z1: 200 }, { id: "mine", name: "Old Mine Yard", x0: 96, x1: 140, z0: 88, z1: 126 },
      { id: "cliffs", name: "Windy Cliffs", x0: 20, x1: 110, z0: 40, z1: 120 }, { id: "all", name: "Pebblebreak", x0: 0, x1: 200, z0: 0, z1: 200 },
    ],
    nodeClusters: [
      { type: "rock", n: 10, x: 100, z: 130, r: 40 }, { type: "boulder", n: 8, x: 80, z: 90, r: 44 }, { type: "copper_vein", n: 8, x: 120, z: 104, r: 22 },
      { type: "driftwood", n: 4, x: 100, z: 174, r: 36 }, { type: "beach_grass", n: 4, x: 100, z: 168, r: 30 }, { type: "seaweed", n: 4, x: 100, z: 184, r: 40 },
    ],
    decorClusters: [{ type: "boulder", n: 40, x: 100, z: 100, r: 76 }, { type: "pine", n: 12, x: 100, z: 100, r: 70 }, { type: "tuft", n: 20, x: 100, z: 100, r: 76 }],
    specials: [
      chart(100, 176), toolbox(96, 174),
      { id: "sign_pmine", kind: "sign", name: "Mine Carvings", verb: "Open", x: 126, z: 112, icon: "🪧", text: "Spirals and waves are carved around the tunnel mouth. One picture shows three blue stones fitting into a great stone ring." },
      { id: "stone_pebble", kind: "memory", name: "Memory Stone", verb: "Open", x: 62, z: 76, icon: "🪨", text: "“The miners felt it first — a hum in the rock, then the sea rushing in where the valley used to be.”" },
    ],
    landmarks: [
      { id: "LM_PMINE", name: "Old Copper Mine", x: 122, z: 108, r: 12, desc: "The tunnel walls still glitter with orange ore." },
      { id: "LM_OVERLOOK", name: "Cliff Overlook", x: 70, z: 80, r: 12, desc: "The highest point of Pebblebreak. Hold on to your hat." },
      { id: "LM_SEAARCH", name: "Sea Arch", x: 150, z: 136, r: 12, desc: "The waves carved a doorway straight through the cliff." },
    ],
    fishSpots: [{ id: "fs_pjetty", name: "Pebble Jetty", x: 95.5, z: 188 }],
    creatures: [{ kind: "lizard", n: 4, x: 100, z: 120, r: 36 }, { kind: "gull", n: 4, x: 90, z: 150, r: 30 }],
    npcs: [{ npc: "edda", x: 116, z: 116, face: 3.6 }],
  }),

  coralveil: base({
    id: "coralveil", name: "Coral Veil", tagline: "Turquoise shallows, sandbars and a reef full of colour.",
    biome: "reef", size: 200, rx: 56, rz: 50, land: 1.7, edge: 0.45, rough: 0.35, drop: 5.5, wobble: 0.1,
    chart: { x: 44, y: 24 }, spawn: { x: 100, z: 134 }, boat: { x: 105, z: 158, rot: 0 }, boatTier: 2, difficulty: "Breezy",
    features: [{ k: "hill", x: 44, z: 70, r: 22, h: 3.2 }, { k: "hill", x: 160, z: 84, r: 20, h: 3.0 }, { k: "hill", x: 110, z: 36, r: 18, h: 2.8 }],
    platforms: [jetty(100, 151)],
    zones: [{ id: "bar", name: "Main Sandbar", x0: 50, x1: 150, z0: 60, z1: 150 }, { id: "all", name: "Coral Shallows", x0: 0, x1: 200, z0: 0, z1: 200 }],
    nodeClusters: [
      { type: "dive_spot", n: 9, x: 100, z: 90, r: 86 }, { type: "seaweed", n: 10, x: 100, z: 96, r: 76 }, { type: "shell", n: 8, x: 100, z: 100, r: 60 },
      { type: "driftwood", n: 4, x: 100, z: 100, r: 50 }, { type: "beach_grass", n: 4, x: 100, z: 104, r: 30 },
    ],
    decorClusters: [{ type: "palm", n: 9, x: 100, z: 102, r: 34 }, { type: "coral", n: 34, x: 100, z: 92, r: 92 }, { type: "tuft", n: 12, x: 100, z: 100, r: 40 }],
    specials: [
      chart(100, 146), toolbox(96, 144),
      { id: "arch", kind: "rune", name: "Sunken Arch", verb: "Dive", x: 131, z: 45, r: 5, hold: 4, notFlag: "gotRune2", icon: "💠" },
      { id: "station", kind: "sign", name: "Tide Station", verb: "Open", x: 86, z: 112, icon: "📈", text: "Neri's driftwood tower of bottles, strings and bells. A chalk note: “Tides are pulling toward the old gate again. Stronger every week.”" },
      { id: "stone_coral", kind: "memory", name: "Memory Stone", verb: "Open", x: 158, z: 84, icon: "🪨", text: "“This reef was a hilltop garden once. The fish have looked after it ever since.”" },
    ],
    landmarks: [
      { id: "LM_SUNKEN", name: "The Sunken Arch", x: 131, z: 45, r: 13, desc: "Carved stone under clear water, glowing faintly blue." },
      { id: "LM_TIDESTATION", name: "Tide Station", x: 86, z: 112, r: 9, desc: "Neri's home-made tide-measuring tower." },
      { id: "LM_TURTLE", name: "Turtle Cove", x: 44, z: 70, r: 13, desc: "A quiet sandbar where sea turtles come to rest." },
    ],
    fishSpots: [{ id: "fs_cjetty", name: "Reef Jetty", x: 95.5, z: 157 }, { id: "fs_reef", name: "Reef Edge", x: 142, z: 50 }],
    creatures: [{ kind: "turtle", n: 3, x: 44, z: 70, r: 12 }, { kind: "crab", n: 4, x: 100, z: 100, r: 30 }],
    npcs: [{ npc: "neri", x: 90, z: 116, face: 1.2 }],
  }),

  emberkey: base({
    id: "emberkey", name: "Ember Key", tagline: "Black rock, warm pools and caves that glow like coals.",
    biome: "volcano", size: 200, rx: 80, rz: 80, land: 3.2, rough: 1.4, exp: 2.8,
    chart: { x: 82, y: 18 }, spawn: { x: 100, z: 160 }, boat: { x: 105, z: 186, rot: 0 }, boatTier: 3, difficulty: "Rough",
    features: [
      { k: "flat", x0: 90, x1: 110, z0: 144, z1: 168, h: 2.4, blend: 8 }, { k: "flat", x0: 66, x1: 134, z0: 46, z1: 128, h: 4.2, blend: 10 },
      { k: "hill", x: 100, z: 30, r: 26, h: 9 }, { k: "dent", x: 148, z: 132, r: 9, h: 5 }, { k: "dent", x: 160, z: 116, r: 7, h: 4.6 },
    ],
    platforms: [jetty(100, 180)],
    walls: [
      { x0: 68, x1: 96, z0: 99, z1: 101, h: 5, style: "rock" }, { x0: 104, x1: 132, z0: 99, z1: 101, h: 5, style: "rock" },
      { x0: 68, x1: 70, z0: 50, z1: 101, h: 5, style: "rock" }, { x0: 130, x1: 132, z0: 50, z1: 101, h: 5, style: "rock" }, { x0: 68, x1: 132, z0: 50, z1: 52, h: 5, style: "rock" },
      { x0: 94, x1: 96, z0: 99, z1: 126, h: 4, style: "rock" }, { x0: 104, x1: 106, z0: 99, z1: 126, h: 4, style: "rock" },
    ],
    hazards: [
      { id: "v1", kind: "vent", x: 100, z: 120, r: 3.0, period: 4.4, phase: 0, reset: { x: 100, z: 131 } },
      { id: "v2", kind: "vent", x: 100, z: 112, r: 3.0, period: 4.4, phase: 1.5, reset: { x: 100, z: 131 } },
      { id: "v3", kind: "vent", x: 100, z: 104, r: 3.0, period: 4.4, phase: 3, reset: { x: 100, z: 131 } },
    ],
    zones: [
      { id: "landing", name: "Cinder Landing", x0: 60, x1: 140, z0: 140, z1: 200 }, { id: "vents", name: "Steam Walk", x0: 94, x1: 106, z0: 99, z1: 128 },
      { id: "cave", name: "Ember Cave", x0: 68, x1: 132, z0: 50, z1: 101 }, { id: "pools", name: "Warm Pools", x0: 134, x1: 172, z0: 104, z1: 144 }, { id: "all", name: "Ember Key", x0: 0, x1: 200, z0: 0, z1: 200 },
    ],
    nodeClusters: [
      { type: "obsidian", n: 10, x: 100, z: 134, r: 50 }, { type: "ember_crystal", n: 7, x: 100, z: 74, r: 26 }, { type: "boulder", n: 6, x: 60, z: 130, r: 26 },
      { type: "driftwood", n: 3, x: 100, z: 172, r: 30 }, { type: "copper_vein", n: 3, x: 140, z: 150, r: 18 },
    ],
    decorClusters: [{ type: "lavarock", n: 40, x: 100, z: 110, r: 78 }, { type: "deadtree", n: 10, x: 100, z: 130, r: 60 }],
    specials: [
      chart(100, 174), toolbox(96, 172),
      { id: "sign_vents", kind: "sign", name: "Scorched Sign", verb: "Open", x: 108, z: 132, icon: "🪧", text: "STEAM WALK. The vents puff a little before they blow. Wait for the puff, then the WHOOSH, then walk. If you get steamed you'll just hop back here — no harm done." },
      { id: "altar", kind: "rune", name: "Ember Altar", verb: "Open", x: 100, z: 62, r: 4.5, hold: 3, notFlag: "gotRune3", icon: "💠" },
      { id: "stone_ember", kind: "memory", name: "Memory Stone", verb: "Open", x: 148, z: 122, icon: "🪨", text: "“The gate-makers forged their runes here, where the mountain keeps its fire close to the sea.”" },
    ],
    landmarks: [
      { id: "LM_POOLS", name: "Warm Pools", x: 150, z: 126, r: 14, desc: "Steaming pools as warm as a bath." },
      { id: "LM_ECAVE", name: "Ember Cave", x: 100, z: 76, r: 16, desc: "A roofless cavern where crystals glow like embers." },
      { id: "LM_RIM", name: "Crater Rim", x: 100, z: 36, r: 12, desc: "The quiet top of an old volcano." },
    ],
    fishSpots: [{ id: "fs_pools", name: "Warm Pools", x: 148, z: 132 }, { id: "fs_ejetty", name: "Cinder Jetty", x: 95.5, z: 186 }],
    creatures: [{ kind: "gecko", n: 5, x: 110, z: 140, r: 30 }],
  }),

  moonlit: base({
    id: "moonlit", name: "Moonlit Ruins", tagline: "Ancient stones and night flowers around a silent tide-gate.",
    biome: "ruins", size: 220, rx: 96, rz: 96, land: 3, rough: 0.9, exp: 3,
    chart: { x: 22, y: 12 }, spawn: { x: 110, z: 186 }, boat: { x: 115, z: 212, rot: 0 }, boatTier: 3, difficulty: "Mysterious",
    features: [{ k: "flat", x0: 54, x1: 166, z0: 54, z1: 170, h: 3.4, blend: 12 }, { k: "flat", x0: 100, x1: 120, z0: 170, z1: 194, h: 2.4, blend: 8 }, { k: "dent", x: 46, z: 150, r: 9, h: 3.6 }],
    platforms: [jetty(110, 206)],
    walls: [
      // Sanctum ring (north wall has the rune door G1)
      { x0: 60, x1: 106, z0: 135, z1: 137, h: 4, style: "ruin" }, { x0: 114, x1: 160, z0: 135, z1: 137, h: 4, style: "ruin" },
      { x0: 106, x1: 114, z0: 135, z1: 137, h: 4, style: "ruin", openFlag: "symbolsSolved" },
      { x0: 60, x1: 62, z0: 60, z1: 137, h: 4, style: "ruin" }, { x0: 158, x1: 160, z0: 60, z1: 137, h: 4, style: "ruin" }, { x0: 60, x1: 160, z0: 60, z1: 62, h: 4, style: "ruin" },
      // Weaving colonnade
      { x0: 60, x1: 132, z0: 123, z1: 125, h: 3, style: "ruin" }, { x0: 88, x1: 160, z0: 111, z1: 113, h: 3, style: "ruin" },
      { x0: 60, x1: 106, z0: 99, z1: 101, h: 3, style: "ruin" }, { x0: 114, x1: 160, z0: 99, z1: 101, h: 3, style: "ruin" },
    ],
    hazards: [
      { id: "b1", kind: "beam", x: 96, x1: 154, z: 118, r: 2.6, period: 9, phase: 0, reset: { x: 110, z: 131 } },
      { id: "b2", kind: "beam", x: 66, x1: 124, z: 106, r: 2.6, period: 8, phase: 2, reset: { x: 110, z: 131 } },
    ],
    zones: [
      { id: "landing", name: "Silent Landing", x0: 70, x1: 150, z0: 168, z1: 220 }, { id: "court", name: "Court of Symbols", x0: 80, x1: 140, z0: 137, z1: 168 },
      { id: "colonnade", name: "Moonbeam Colonnade", x0: 60, x1: 160, z0: 100, z1: 136 }, { id: "sanctum", name: "Gate Sanctum", x0: 60, x1: 160, z0: 60, z1: 100 }, { id: "all", name: "Moonlit Ruins", x0: 0, x1: 220, z0: 0, z1: 220 },
    ],
    nodeClusters: [{ type: "moonbloom", n: 9, x: 110, z: 150, r: 70 }, { type: "rock", n: 5, x: 60, z: 160, r: 26 }, { type: "glowcap", n: 4, x: 160, z: 160, r: 24 }, { type: "driftwood", n: 3, x: 110, z: 196, r: 30 }],
    decorClusters: [{ type: "pillar", n: 22, x: 110, z: 150, r: 80 }, { type: "glowplant", n: 40, x: 110, z: 120, r: 90 }, { type: "tree", n: 12, x: 110, z: 110, r: 92 }, { type: "tuft", n: 24, x: 110, z: 120, r: 90 }],
    specials: [
      chart(110, 200), toolbox(106, 198),
      { id: "plaque", kind: "sign", name: "Entrance Plaque", verb: "Open", x: 117, z: 174, icon: "🪧", text: "COURT OF SYMBOLS. “Wake the four stones as the old wall teaches.” The path behind you always leads back to the dock." },
      { id: "stele", kind: "stele", name: "Carved Wall", verb: "Open", x: 124, z: 160, icon: "🧱" },
      { id: "ped_0", kind: "pedestal", name: "Moon Stone", verb: "Open", x: 98, z: 150, symbol: 0, icon: "🌙" },
      { id: "ped_1", kind: "pedestal", name: "Wave Stone", verb: "Open", x: 106, z: 145, symbol: 1, icon: "🌊" },
      { id: "ped_2", kind: "pedestal", name: "Star Stone", verb: "Open", x: 114, z: 145, symbol: 2, icon: "⭐" },
      { id: "ped_3", kind: "pedestal", name: "Shell Stone", verb: "Open", x: 122, z: 150, symbol: 3, icon: "🐚" },
      { id: "chest", kind: "chest", name: "Ancient Chest", verb: "Open", x: 140, z: 80, hold: 2, notFlag: "ruinChest", icon: "🧰" },
      { id: "gate", kind: "gate", name: "The Tide-Gate", verb: "Repair", x: 110, z: 74, r: 6, hold: 4, notFlag: "gateActive", icon: "⛩️" },
      { id: "warp", kind: "warp", name: "Homeward Circle", verb: "Open", x: 84, z: 80, icon: "🌀" },
      { id: "stone_moon", kind: "memory", name: "Memory Stone", verb: "Open", x: 46, z: 132, icon: "🪨", text: "“We closed the gates to keep the great wave out. We did not know they would sleep so long. Whoever wakes them: be kind to the sea.”" },
    ],
    landmarks: [
      { id: "LM_TOWER", name: "Ruin Tower", x: 150, z: 160, r: 12, desc: "A leaning tower wrapped in glowing vines." },
      { id: "LM_TIDEGATE", name: "The Tide-Gate", x: 110, z: 74, r: 14, desc: "A ring of stone big enough to sail a ship through." },
      { id: "LM_STARPOOL", name: "Star Pool", x: 46, z: 150, r: 12, desc: "A pool so still it holds the whole night sky." },
    ],
    fishSpots: [{ id: "fs_starpool", name: "Star Pool", x: 46, z: 150 }, { id: "fs_mjetty", name: "Silent Jetty", x: 105.5, z: 212 }],
    creatures: [{ kind: "firefly", n: 7, x: 110, z: 150, r: 50 }, { kind: "frog", n: 2, x: 48, z: 146, r: 8 }],
    npcs: [{ npc: "edda", x: 103, z: 178, face: 0.4 }],
  }),
};

export const ISLAND_ORDER: IslandId[] = ["hearthhome", "sandbar", "whisperwood", "pebblebreak", "coralveil", "emberkey", "moonlit"];
/** Order in which the four stones must be woken (shown on the Carved Wall). */
export const SYMBOL_ORDER = [1, 3, 0, 2];
export const SYMBOL_NAMES = ["Moon", "Wave", "Star", "Shell"]; // index = pedestal symbol id
export const SYMBOL_ICONS = ["🌙", "🌊", "⭐", "🐚"];

/* ───────────────────────── Terrain ───────────────────────── */

const sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sm = (t: number) => { t = sat(t); return t * t * (3 - 2 * t); };

export function terrainHeight(def: IslandDef, x: number, z: number): number {
  const c = def.size / 2;
  const u = (x - c) / def.rx, v = (z - c) / def.rz;
  const ang = Math.atan2(v, u);
  const wob = 1 + def.wobble * (fbm(Math.cos(ang) * 1.6 + 7, Math.sin(ang) * 1.6 + 7, def.seed, 2) - 0.5) * 2;
  const d = Math.pow(Math.pow(Math.abs(u), def.exp) + Math.pow(Math.abs(v), def.exp), 1 / def.exp) / wob;
  let h: number;
  if (d < 1) {
    const k = sm((1 - d) / def.edge);
    h = def.land * k + (fbm(x * 0.06, z * 0.06, def.seed + 3, 3) - 0.5) * 2 * def.rough * k;
  } else h = -(d - 1) * def.drop;
  for (const f of def.features) {
    if (f.k === "flat") {
      const dx = Math.max(f.x0 - x, 0, x - f.x1), dz = Math.max(f.z0 - z, 0, z - f.z1);
      const w = sm(1 - Math.hypot(dx, dz) / f.blend);
      if (w > 0 && d < 1.02) h = h + (f.h - h) * w * sm((1.02 - d) / 0.06);
    } else {
      const t = sm(1 - Math.hypot(x - f.x, z - f.z) / f.r);
      if (t > 0) h += (f.k === "hill" ? f.h : -f.h) * t;
    }
  }
  return Math.max(h, -7);
}

export type Flags = Record<string, number>;
const flagOk = (o: { flag?: string; notFlag?: string }, flags: Flags) => (!o.flag || !!flags[o.flag]) && (!o.notFlag || !flags[o.notFlag]);
export const isActive = flagOk;

export function platformAt(def: IslandDef, x: number, z: number, flags: Flags): Platform | null {
  for (const p of def.platforms) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && flagOk(p, flags)) return p;
  return null;
}
/** Height the player stands at (docks count), or null if the spot cannot be walked on. */
export function walkHeight(def: IslandDef, x: number, z: number, flags: Flags): number | null {
  const p = platformAt(def, x, z, flags);
  if (p) return p.y;
  if (x < 1 || z < 1 || x > def.size - 1 || z > def.size - 1) return null;
  const h = terrainHeight(def, x, z);
  return h >= WADE_DEPTH ? h : null;
}
export const WADE_DEPTH = -0.7;
export function wallAt(def: IslandDef, x: number, z: number, flags: Flags, pad = 0): Wall | null {
  for (const w of def.walls) {
    if (w.openFlag && flags[w.openFlag]) continue;
    if (x >= w.x0 - pad && x <= w.x1 + pad && z >= w.z0 - pad && z <= w.z1 + pad) return w;
  }
  return null;
}
export function zoneAt(def: IslandDef, x: number, z: number): Zone | null {
  for (const zn of def.zones) if (x >= zn.x0 && x <= zn.x1 && z >= zn.z0 && z <= zn.z1) return zn;
  return null;
}

/* ───────────────────────── Layout generation (seeded, 5 passes) ───────────────────────── */

export interface Layout { nodes: NodeDef[]; nodeById: Record<string, NodeDef>; decor: DecorDef[]; reach: Uint8Array; size: number }
const layouts = new Map<string, Layout>();
const ALL_FLAGS: Flags = new Proxy({}, { get: (_t, k) => (k === "boatRepaired" ? 0 : 1) }) as Flags;

/** Flood-fill of every 1 m cell a player can walk to from the spawn point. */
export function reachGrid(def: IslandDef, flags: Flags): Uint8Array {
  const n = def.size, g = new Uint8Array(n * n);
  const ok = (x: number, z: number) => walkHeight(def, x + 0.5, z + 0.5, flags) !== null && !wallAt(def, x + 0.5, z + 0.5, flags, 0.3);
  const sx = Math.floor(def.spawn.x), sz = Math.floor(def.spawn.z);
  const stack = [sx + sz * n];
  g[sx + sz * n] = 1;
  while (stack.length) {
    const i = stack.pop()!, x = i % n, z = (i - x) / n;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= n || nz >= n) continue;
      const j = nx + nz * n;
      if (!g[j] && ok(nx, nz)) { g[j] = 1; stack.push(j); }
    }
  }
  return g;
}
export function reachableNear(l: { reach: Uint8Array; size: number }, x: number, z: number, r: number): boolean {
  const n = l.size;
  for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
    if (dx * dx + dz * dz > r * r) continue;
    const cx = Math.floor(x) + dx, cz = Math.floor(z) + dz;
    if (cx >= 0 && cz >= 0 && cx < n && cz < n && l.reach[cx + cz * n]) return true;
  }
  return false;
}

export function getLayout(id: IslandId): Layout {
  const hit = layouts.get(id);
  if (hit) return hit;
  const def = ISLANDS[id];
  const rnd = mulberry32(def.seed);
  const reach = reachGrid(def, ALL_FLAGS);
  const l: Layout = { nodes: [...def.fixedNodes], nodeById: {}, decor: [], reach, size: def.size };
  // Things that generated content must keep clear of (paths, landmarks, quest spots).
  const keep: { x: number; z: number; r: number }[] = [
    { ...def.spawn, r: 5 }, ...def.specials.map((s) => ({ x: s.x, z: s.z, r: 4.5 })), ...def.npcs.map((s) => ({ x: s.x, z: s.z, r: 4 })),
    ...def.fishSpots.map((s) => ({ x: s.x, z: s.z, r: 3 })), ...def.fixedNodes.map((s) => ({ x: s.x, z: s.z, r: 3 })),
    ...def.hazards.map((s) => ({ x: s.x, z: s.z, r: 5 })),
  ];
  if (id === "hearthhome") keep.push({ x: 124, z: 72, r: 12 }, { x: 143, z: 160, r: 9 }, { x: 226, z: 64, r: 6 }, { x: 213, z: 104, r: 5 });
  if (id === "whisperwood") keep.push({ x: 100, z: 88, r: 9 });
  const clear = (x: number, z: number, pad: number) => {
    for (const k of keep) if (Math.hypot(k.x - x, k.z - z) < k.r + pad) return false;
    for (const p of def.platforms) if (x > p.x0 - 3 && x < p.x1 + 3 && z > p.z0 - 3 && z < p.z1 + 3) return false;
    for (const w of def.walls) if (x > w.x0 - 2 && x < w.x1 + 2 && z > w.z0 - 2 && z < w.z1 + 2) return false;
    for (const r of def.noBuild) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return false;
    return true;
  };
  // Pass 3: resources.
  def.nodeClusters.forEach((c, ci) => {
    const t = NODE_TYPES[c.type];
    let placed = 0;
    for (let tries = 0; tries < c.n * 80 && placed < c.n; tries++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * c.r;
      const x = Math.round((c.x + Math.cos(a) * r) * 2) / 2, z = Math.round((c.z + Math.sin(a) * r) * 2) / 2;
      if (x < 2 || z < 2 || x > def.size - 2 || z > def.size - 2) continue;
      const h = terrainHeight(def, x, z);
      if (h < t.hmin || h > t.hmax || !clear(x, z, 1)) continue;
      if (!reachableNear(l, x, z, t.hmin < WADE_DEPTH ? 2.5 : 1.5)) continue;
      if (l.nodes.some((n) => Math.hypot(n.x - x, n.z - z) < 4)) continue;
      l.nodes.push({ id: `${c.type}_${ci}_${placed}`, type: c.type, x, z });
      placed++;
    }
  });
  // Pass 3b: vegetation and scenery.
  for (const c of def.decorClusters) {
    const water = c.type === "coral";
    let placed = 0;
    for (let tries = 0; tries < c.n * 40 && placed < c.n; tries++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * c.r;
      const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
      if (x < 2 || z < 2 || x > def.size - 2 || z > def.size - 2) continue;
      const h = terrainHeight(def, x, z);
      if (water ? h > -0.9 || h < -3.5 : h < (c.type === "palm" ? 0.7 : 1.3)) continue;
      const soft = c.type === "tuft" || c.type === "flower" || c.type === "glowplant";
      if (!clear(x, z, soft ? -2 : 1.5)) continue;
      if (!soft && l.nodes.some((n) => Math.hypot(n.x - x, n.z - z) < 3)) continue;
      if (!soft && l.decor.some((n) => DECOR_SOLID[n.kind] && Math.hypot(n.x - x, n.z - z) < 3.4)) continue;
      l.decor.push({ kind: c.type, x, z, s: 0.8 + rnd() * 0.5, rot: rnd() * Math.PI * 2 });
      placed++;
    }
  }
  for (const n of l.nodes) l.nodeById[n.id] = n;
  layouts.set(id, l);
  return l;
}
/** Collision radius for scenery (0 = walk-through). */
export const DECOR_SOLID: Record<string, number> = { palm: 0.45, tree: 0.6, bigtree: 0.9, pine: 0.5, bush: 0.7, boulder: 1.0, lavarock: 1.0, pillar: 0.7, deadtree: 0.4, coral: 0, tuft: 0, flower: 0, glowplant: 0 };

export const chartDistance = (a: IslandId, b: IslandId) => Math.hypot(ISLANDS[a].chart.x - ISLANDS[b].chart.x, ISLANDS[a].chart.y - ISLANDS[b].chart.y);
export const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
