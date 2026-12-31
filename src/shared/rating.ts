import { STRUCTURES } from "./content";
import type { GameState } from "./types";

export interface Rating { score: number; stars: number; parts: { name: string; value: number; tip: string | null }[] }

/**
 * Island rating (GDD §10): variety, coherence, facilities, landscaping and visitor access.
 * Each part is capped, so a few thoughtful arrangements score as well as piles of expensive items.
 */
export function islandRating(s: GameState): Rating {
  const mine = s.structures.filter((x) => x.island === "hearthhome" && !STRUCTURES[x.type].fixed);
  const types = new Set(mine.map((x) => x.type)), count = (t: string) => mine.filter((x) => x.type === t).length;
  const decor = mine.filter((x) => STRUCTURES[x.type].cat === "Decoration");
  const variety = Math.min(1, types.size / 10);
  const facilities = Math.min(1, (["BLD_CRATE_01", "BLD_WORKBENCH", "BLD_SAWMILL", "BLD_SMELTER", "BLD_LOOM", "BLD_KITCHEN"].filter((t) => types.has(t)).length + s.player.homeLevel) / 6);
  const landscaping = Math.min(1, Math.sqrt(decor.length) / 5);
  // Coherence: decorations that sit close to another structure look arranged rather than scattered.
  const grouped = decor.filter((d) => mine.some((o) => o !== d && Math.hypot(o.x - d.x, o.z - d.z) <= 4)).length;
  const coherence = decor.length ? Math.min(1, (grouped / decor.length) * Math.min(1, decor.length / 4)) : 0;
  const access = [count("BLD_BENCH") > 0, count("BLD_BOARD") > 0, count("BLD_STALL") > 0, count("DEC_PATH") >= 6, count("DEC_LANTERN_01") + count("DEC_GLOWLAMP") + count("DEC_EMBERLAMP") >= 2].filter(Boolean).length / 5;
  const parts = [
    { name: "Variety", value: variety, tip: variety < 1 ? `Build ${10 - types.size} more different kinds of things.` : null },
    { name: "Facilities", value: facilities, tip: facilities < 1 ? "Add a storage crate, workbench or production station, or upgrade your home." : null },
    { name: "Landscaping", value: landscaping, tip: landscaping < 1 ? "Place more paths, fences, flowers and lamps." : null },
    { name: "Cosiness", value: coherence, tip: coherence < 1 ? "Group decorations close together (within 4 steps of each other) instead of scattering them." : null },
    { name: "Visitor welcome", value: access, tip: access < 1 ? "Visitors like a Guest Bench, a Notice Board, a Market Stall, 6 path tiles and 2 lamps." : null },
  ];
  const score = Math.round((parts.reduce((a, p) => a + p.value, 0) / parts.length) * 100);
  return { score, stars: Math.max(1, Math.min(5, 1 + Math.floor(score / 22))), parts };
}
