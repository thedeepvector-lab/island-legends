import { ISLANDS, ISLAND_ORDER, terrainHeight, getLayout, reachableNear, NODE_TYPES } from "../src/shared/world";
const only = process.argv[2];
for (const id of ISLAND_ORDER) {
  if (only && only !== id && only !== "summary") continue;
  const def = ISLANDS[id], l = getLayout(id);
  if (only !== "summary") {
    const step = def.size / 64;
    for (let r = 63; r >= 0; r--) {
      let line = "";
      for (let c = 0; c < 64; c++) {
        const x = (c + 0.5) * step, z = (r + 0.5) * step, h = terrainHeight(def, x, z);
        let ch = h < -0.7 ? " " : h < 0 ? "~" : h < 1.2 ? "." : h < 3 ? ":" : h < 5 ? "o" : h < 8 ? "O" : "#";
        if (def.platforms.some(p => x >= p.x0 - step/2 && x <= p.x1 + step/2 && z >= p.z0 && z <= p.z1)) ch = "=";
        if (def.walls.some(p => x >= p.x0 - step/2 && x <= p.x1 + step/2 && z >= p.z0 - step/2 && z <= p.z1 + step/2)) ch = "W";
        if (Math.abs(def.spawn.x - x) < step/2 && Math.abs(def.spawn.z - z) < step/2) ch = "S";
        for (const s of def.specials) if (Math.abs(s.x - x) < step/2 && Math.abs(s.z - z) < step/2) ch = "*";
        for (const s of def.npcs) if (Math.abs(s.x - x) < step/2 && Math.abs(s.z - z) < step/2) ch = "N";
        line += ch;
      }
      console.log(line);
    }
  }
  const counts: Record<string, number> = {};
  for (const n of l.nodes) counts[n.type] = (counts[n.type] || 0) + 1;
  const want: Record<string, number> = {};
  for (const c of def.nodeClusters) want[c.type] = (want[c.type] || 0) + c.n;
  console.log(id, "nodes", Object.entries(counts).map(([k, v]) => `${k}:${v}/${want[k] ?? v}`).join(" "), "decor", l.decor.length, "/", def.decorClusters.reduce((a, c) => a + c.n, 0));
  const pts = [["spawn", def.spawn.x, def.spawn.z, 0.5], ...def.specials.map(s => [s.id, s.x, s.z, (s.r ?? 3.2) - 0.8]), ...def.npcs.map(s => [s.npc, s.x, s.z, 2]), ...def.fishSpots.map(s => [s.id, s.x, s.z, 3.5]), ...def.landmarks.map(s => [s.id, s.x, s.z, s.r - 1])] as [string, number, number, number][];
  for (const [n, x, z, r] of pts) { const h = terrainHeight(def, x, z); const ok = reachableNear(l, x, z, r); if (!ok || only === id) console.log("  ", ok ? "ok " : "UNREACHABLE", n, x, z, "h=" + h.toFixed(2)); }
}
