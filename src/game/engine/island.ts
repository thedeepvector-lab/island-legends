import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm, hash2 } from "@/shared/rng";
import { footprint, plotInfo, questAvailable, giveOptions } from "@/shared/rules";
import { CREATURES, NPCS, QUEST_LIST, STRUCTURES } from "@/shared/content";
import { DECOR_SOLID, ISLANDS, NODE_TYPES, getLayout, isActive, terrainHeight, walkHeight, type IslandDef, type Layout, type NodeDef, type SpecialDef, type Biome } from "@/shared/world";
import type { GameState, IslandId, NpcId, Structure } from "@/shared/types";
import { COLORS, box, cyl, ball, grp, makeBoat, makeCharacter, makeCreature, makeDecor, makeDock, makeLandmark, makeNode, makeSpecial, makeStructure, mat, textSprite, type Character } from "./assets";

export interface Target { key: string; kind: "node" | "special" | "npc" | "plot" | "crate" | "station" | "fish" | "creature"; x: number; z: number; range: number; id: string; node?: NodeDef; special?: SpecialDef; struct?: Structure; npc?: NpcId }
interface Creature { kind: string; obj: THREE.Object3D; x: number; z: number; hx: number; hz: number; hr: number; tx: number; tz: number; state: "idle" | "wander" | "flee" | "sleep"; t: number; y: number; phase: number }
export interface Circle { x: number; z: number; r: number }
export interface RectC { x0: number; x1: number; z0: number; z1: number }

const BIOME: Record<Biome, { grass: number; grass2: number; sand: number; high: number; water: number; deep: number }> = {
  beach: { grass: 0x8fce6a, grass2: 0x7cc060, sand: 0xf3dfa2, high: 0xa3aaa0, water: 0x35b8c9, deep: 0xd9c98e },
  sandbar: { grass: 0xd9d78a, grass2: 0xcfd07e, sand: 0xf6e6b0, high: 0xd9d78a, water: 0x3cc4d2, deep: 0xdccb93 },
  forest: { grass: 0x5fae5a, grass2: 0x4f9c50, sand: 0xdccf9c, high: 0x4a8f4c, water: 0x2ea3b5, deep: 0xb9b083 },
  rock: { grass: 0x97a889, grass2: 0x8c9c83, sand: 0xc9c4b2, high: 0x8b9299, water: 0x2f95ad, deep: 0x9c9a8c },
  reef: { grass: 0xf0e2ae, grass2: 0xead9a0, sand: 0xf8ecc0, high: 0xd6d48c, water: 0x3fd4cf, deep: 0xe6dcae },
  volcano: { grass: 0x5a4f55, grass2: 0x4d4349, sand: 0x6e6468, high: 0x3d3338, water: 0x2b8ea6, deep: 0x4b4347 },
  ruins: { grass: 0x6fa98a, grass2: 0x629c80, sand: 0xcfd2c0, high: 0x8fa39a, water: 0x2c7fa8, deep: 0x8f9a94 },
};
export const biomeColors = (b: Biome) => BIOME[b];

/** Merge many small static meshes into one mesh per material: far fewer draw calls. */
function mergeStatic(src: THREE.Object3D, shadows: boolean): THREE.Group {
  src.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>(), out = new THREE.Group();
  src.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
      g = g.applyMatrix4(m.matrixWorld);
      const arr = buckets.get(m.material as THREE.Material) ?? [];
      arr.push(g); buckets.set(m.material as THREE.Material, arr);
    } else if ((o as THREE.Sprite).isSprite) { const s = o.clone(); o.getWorldPosition(s.position); out.add(s); }
  });
  for (const [material, list] of buckets) {
    const merged = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = shadows; mesh.receiveShadow = true; mesh.userData.merged = true;
    out.add(mesh);
  }
  return out;
}

export class IslandView {
  group = new THREE.Group();
  def: IslandDef; layout: Layout;
  circles: Circle[] = [];
  nodeCircles = new Map<string, Circle>();
  rects: RectC[] = [];
  targets: Target[] = [];
  private nodes = new Map<string, { def: NodeDef; on: THREE.Object3D; off: THREE.Object3D; ready: boolean }>();
  private specials = new Map<string, { def: SpecialDef; obj: THREE.Object3D | null; sig: string }>();
  private structs = new Map<string, { obj: THREE.Object3D; sig: string }>();
  private npcs = new Map<NpcId, { ch: Character; x: number; z: number; face: number; marker: THREE.Sprite | null; mark: string; spot: IslandDef["npcs"][number] }>();
  private dyn = new THREE.Group();
  private docks = new Map<string, THREE.Object3D>();
  private walls = new Map<number, THREE.Object3D>();
  creatures: Creature[] = [];
  hazards: { def: IslandDef["hazards"][number]; obj: THREE.Object3D; x: number; z: number; on: boolean; warn: boolean }[] = [];
  boat: THREE.Object3D | null = null;
  private boatSig = "";
  private own: THREE.BufferGeometry[] = [];

  constructor(public id: IslandId, private quality: "low" | "medium" | "high") {
    this.def = ISLANDS[id]; this.layout = getLayout(id);
    this.buildTerrain();
    this.buildStatic();
    this.group.add(this.dyn);
    for (const n of this.layout.nodes) {
      const on = makeNode(n.type, true), off = makeNode(n.type, false), y = this.nodeY(n);
      const rot = hash2(n.x * 7, n.z * 13, 5) * Math.PI * 2;
      for (const o of [on, off]) { o.position.set(n.x, y, n.z); o.rotation.y = rot; this.dyn.add(o); }
      off.visible = false;
      this.nodes.set(n.id, { def: n, on, off, ready: true });
    }
    for (const c of this.def.creatures) for (let i = 0; i < c.n; i++) {
      const a = hash2(i * 31, c.x, 9) * 6.28, r = Math.sqrt(hash2(i * 17, c.z, 3)) * c.r;
      const obj = makeCreature(c.kind);
      const cr: Creature = { kind: c.kind, obj, x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, hx: c.x, hz: c.z, hr: c.r, tx: c.x, tz: c.z, state: "idle", t: 1 + i, y: 0, phase: i * 1.7 };
      this.dyn.add(obj); this.creatures.push(cr);
    }
    for (const h of this.def.hazards) {
      const obj = h.kind === "vent"
        ? grp(cyl(1.1, 1.4, 0.4, COLORS.lava, [0, 0.2, 0], undefined, 8), cyl(1, 1.6, 4.5, mat(0xffffff, { opacity: 0.55 }), [0, 2.6, 0], undefined, 8), ball(0.5, mat(0xffffff, { opacity: 0.6 }), [0, 0.7, 0]))
        : grp(cyl(1.3, 1.3, 7, mat(0xdfe9ff, { emissive: 0xbcd4ff, ei: 1.2, opacity: 0.45 }), [0, 3.5, 0], undefined, 10), cyl(2.2, 2.2, 0.06, mat(0xdfe9ff, { emissive: 0xbcd4ff, ei: 1, opacity: 0.5 }), [0, 0.08, 0], undefined, 14));
      obj.position.set(h.x, terrainHeight(this.def, h.x, h.z), h.z);
      this.dyn.add(obj);
      this.hazards.push({ def: h, obj, x: h.x, z: h.z, on: false, warn: false });
    }
  }

  private nodeY(n: NodeDef) { return NODE_TYPES[n.type].tool === "dive" ? 0.02 : Math.max(terrainHeight(this.def, n.x, n.z), n.type === "seaweed" ? -0.5 : -9); }
  groundY(x: number, z: number) { return terrainHeight(this.def, x, z); }

  /* ── Terrain: flat-shaded mesh with colours chosen from height, slope and zone ── */
  private buildTerrain() {
    const d = this.def, seg = this.quality === "low" ? 96 : this.quality === "medium" ? 128 : 168, pad = 60, size = d.size + pad * 2, B = BIOME[d.biome];
    const g0 = new THREE.PlaneGeometry(size, size, seg, seg); g0.rotateX(-Math.PI / 2);
    const p0 = g0.attributes.position;
    for (let i = 0; i < p0.count; i++) { const x = p0.getX(i) + d.size / 2, z = p0.getZ(i) + d.size / 2; p0.setXYZ(i, x, terrainHeight(d, x, z), z); }
    const g = g0.toNonIndexed(); g0.dispose();
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), c2 = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      const ys = [p.getY(i), p.getY(i + 1), p.getY(i + 2)], y = (ys[0] + ys[1] + ys[2]) / 3, steep = Math.max(...ys) - Math.min(...ys);
      const n = fbm(x * 0.15, z * 0.15, d.seed + 9, 2);
      if (y < 0.05) c.setHex(B.deep).multiplyScalar(0.92 + Math.max(-0.35, y * 0.06));
      else if (y < 1.15) c.setHex(B.sand);
      else { c.setHex(n > 0.5 ? B.grass : B.grass2); if (y > 6.5 || steep > 1.5) c.lerp(c2.setHex(B.high), Math.min(1, (y - 6.5) / 3 + steep / 3)); }
      if (this.id === "hearthhome" && y >= 1.15) {
        if (x > 126 && x < 130 && z > 96 && z < 196) c.setHex(0xe6cf98);
        else if (x > 113 && x < 133 && z > 63 && z < 81) c.setHex(0xa98a5f);
        else if (x > 168 && z > 45 && z < 165 && n > 0.42) c.lerp(c2.setHex(0xa3aaa0), 0.7);
      }
      if (this.id === "moonlit" && y >= 1.15 && x > 62 && x < 158 && z > 62 && z < 170 && n > 0.45) c.lerp(c2.setHex(0xb9c2b6), 0.6);
      c.multiplyScalar(0.94 + n * 0.12);
      for (let k = 0; k < 3; k++) { col[(i + k) * 3] = c.r; col[(i + k) * 3 + 1] = c.g; col[(i + k) * 3 + 2] = c.b; }
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    m.receiveShadow = true; this.own.push(g);
    this.group.add(m);
  }

  /* ── Scenery, landmarks, docks: built once and merged ── */
  private buildStatic() {
    const d = this.def, s = new THREE.Group();
    this.layout.decor.forEach((dc, i) => {
      const o = makeDecor(dc.kind, i);
      o.position.set(dc.x, dc.kind === "coral" ? terrainHeight(d, dc.x, dc.z) : terrainHeight(d, dc.x, dc.z) - 0.05, dc.z); o.rotation.y = dc.rot; o.scale.setScalar(dc.s);
      s.add(o);
      if (DECOR_SOLID[dc.kind]) this.circles.push({ x: dc.x, z: dc.z, r: DECOR_SOLID[dc.kind] * dc.s });
    });
    for (const lm of d.landmarks) {
      const o = makeLandmark(lm.id);
      if (!o) continue;
      o.position.set(lm.x, terrainHeight(d, lm.x, lm.z) - 0.2, lm.z); s.add(o);
      const r = { LM_LIGHTHOUSE: 2.4, LM_WATCHTOWER: 1.9, LM_GIANT: 0, LM_TOWER: 2.8 }[lm.id as string];
      if (r) this.circles.push({ x: lm.x, z: lm.z, r });
    }
    if (this.id === "whisperwood") this.circles.push({ x: 100, z: 87.5, r: 3.2 });
    this.static = mergeStatic(s, this.quality === "high");
    this.group.add(this.static);
  }
  private static!: THREE.Group;

  /** Bring the 3D scene in line with the save: nodes, structures, docks, gates, NPC markers. */
  sync(s: GameState, now: number) {
    const d = this.def, f = s.player.flags, targets: Target[] = [];
    // Resource nodes
    for (const [id, v] of this.nodes) {
      const ready = (s.nodes[`${this.id}:${id}`] ?? 0) <= now, t = NODE_TYPES[v.def.type];
      if (ready !== v.ready) { v.ready = ready; v.on.visible = ready; v.off.visible = !ready; }
      if (ready) targets.push({ key: `n:${id}`, kind: "node", id, x: v.def.x, z: v.def.z, range: t.tool === "dive" ? 4.2 : 3, node: v.def });
      if (t.solid) { if (ready) this.nodeCircles.set(id, { x: v.def.x, z: v.def.z, r: t.solid }); else this.nodeCircles.set(id, { x: v.def.x, z: v.def.z, r: Math.min(0.4, t.solid) }); }
    }
    // Specials
    for (const sp of d.specials) {
      const active = isActive(sp, f);
      const sig = `${active}|${sp.kind === "home" ? s.player.homeLevel : ""}|${sp.kind === "gate" ? f.gateActive ?? 0 : ""}|${sp.kind === "pedestal" ? (f.symbolsSolved || (s.player.puzzle.symbols ?? []).includes(sp.symbol!) ? 1 : 0) : ""}`;
      let v = this.specials.get(sp.id);
      if (!v || v.sig !== sig) {
        if (v?.obj) this.dyn.remove(v.obj);
        let obj: THREE.Object3D | null = null;
        const keep = active || sp.kind === "gate" || sp.kind === "chest";
        if (keep) {
          obj = makeSpecial(sp.kind, sp.id, { symbol: sp.symbol, level: s.player.homeLevel, active: sp.kind === "gate" ? !!f.gateActive : sig.endsWith("1") });
          const under = sp.kind === "rune" && sp.id === "arch";
          obj.position.set(sp.x, under ? 0 : terrainHeight(d, sp.x, sp.z) - 0.03, sp.z);
          if (sp.kind === "home") obj.rotation.y = 0;
          if (sp.kind === "chart" || sp.kind === "station") obj.position.y = (walkHeight(d, sp.x, sp.z, f) ?? obj.position.y);
          if (sp.kind === "boat_wreck") obj.position.y = 0.05;
          if (sp.kind === "trunk") obj.rotation.y = 0;
          this.dyn.add(obj);
        }
        v = { def: sp, obj, sig }; this.specials.set(sp.id, v);
      }
      if (active) targets.push({ key: `s:${sp.id}`, kind: "special", id: sp.id, x: sp.x, z: sp.z, range: sp.r ?? 3.2, special: sp });
    }
    // Docks / jetties (some depend on flags)
    d.platforms.forEach((p, i) => {
      const on = isActive(p, f), key = `p${i}`;
      if (on && !this.docks.has(key)) { const o = makeDock(p.x1 - p.x0, p.z1 - p.z0, !!p.flag); o.position.set(p.x0, p.y, p.z0); this.dyn.add(o); this.docks.set(key, o); }
      if (!on && this.docks.has(key)) { this.dyn.remove(this.docks.get(key)!); this.docks.delete(key); }
    });
    // Walls and rune doors
    d.walls.forEach((w, i) => {
      const open = !!(w.openFlag && f[w.openFlag]);
      if (!open && !this.walls.has(i)) {
        const h = w.h, cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2, base = terrainHeight(d, cx, cz);
        const door = !!w.openFlag;
        const o = door ? grp(box(w.x1 - w.x0, h, 0.5, mat(COLORS.rune, { emissive: COLORS.rune, ei: 0.7, opacity: 0.75 }), [0, h / 2, 0]), textSprite("🔒", 1.2)) : box(w.x1 - w.x0, h, w.z1 - w.z0, w.style === "rock" ? COLORS.lava : COLORS.stonePale, [0, h / 2, 0]);
        if (door) (o.children[1] as THREE.Sprite).position.set(0, h + 0.8, 0);
        const holder = grp(o);
        if (!door) for (let k = 0; k < (w.x1 - w.x0 + w.z1 - w.z0) / 5; k++) { const lx = (hash2(k, i, 4) - 0.5) * (w.x1 - w.x0), lz = (hash2(k, i, 8) - 0.5) * (w.z1 - w.z0); holder.add(box(1.6, 0.7 + hash2(k, i, 2), 1.6 + (w.z1 - w.z0 > 4 ? 0 : 0.6), w.style === "rock" ? 0x4a3f44 : COLORS.stone, [lx, h + 0.2, lz])); }
        holder.position.set(cx, base - 0.3, cz); this.dyn.add(holder); this.walls.set(i, holder);
      }
      if (open && this.walls.has(i)) { this.dyn.remove(this.walls.get(i)!); this.walls.delete(i); }
    });
    // Structures (home island only)
    this.rects = [];
    const seen = new Set<string>();
    for (const st of s.structures) {
      if (st.island !== this.id) continue;
      seen.add(st.id);
      const sd = STRUCTURES[st.type], info = sd.plot ? plotInfo(s, st, now) : null;
      const sig = `${st.type}|${st.x}|${st.z}|${st.rot}|${info ? `${st.s?.prepared}|${st.s?.crop}|${info.ripe}|${info.watered}|${Math.floor(info.frac * 4)}` : ""}`;
      const fp = footprint(st.type, st.x, st.z, st.rot), cx = (fp.x0 + fp.x1) / 2, cz = (fp.z0 + fp.z1) / 2;
      let v = this.structs.get(st.id);
      if (!v || v.sig !== sig) {
        if (v) this.dyn.remove(v.obj);
        const obj = makeStructure(st.type, info ? { prepared: st.s?.prepared, crop: st.s?.crop, frac: info.frac, ripe: info.ripe, watered: info.watered } : undefined);
        obj.position.set(cx, terrainHeight(d, cx, cz) - 0.02, cz); obj.rotation.y = -st.rot * Math.PI / 2;
        this.dyn.add(obj); v = { obj, sig }; this.structs.set(st.id, v);
      }
      if (!sd.walk && !sd.plot) this.rects.push({ x0: fp.x0 + 0.08, x1: fp.x1 - 0.08, z0: fp.z0 + 0.08, z1: fp.z1 - 0.08 });
      if (sd.plot) targets.push({ key: `p:${st.id}`, kind: "plot", id: st.id, x: cx, z: cz, range: sd.fixed ? 2.6 : 2.2, struct: st });
      else if (sd.storage) targets.push({ key: `c:${st.id}`, kind: "crate", id: st.id, x: cx, z: cz, range: 2.6, struct: st });
      else if (sd.station) targets.push({ key: `t:${st.id}`, kind: "station", id: st.id, x: cx, z: cz, range: 3, struct: st });
    }
    for (const [id, v] of this.structs) if (!seen.has(id)) { this.dyn.remove(v.obj); this.structs.delete(id); }
    // NPCs
    for (const spot of d.npcs) {
      const on = isActive(spot, f);
      let v = this.npcs.get(spot.npc);
      if (on && !v) {
        const ch = makeCharacter(NPCS[spot.npc].colors);
        ch.root.position.set(spot.x, terrainHeight(d, spot.x, spot.z), spot.z); ch.root.rotation.y = spot.face;
        const name = textSprite(NPCS[spot.npc].name, 0.5, { bg: "#f2fbf7" }); name.position.set(0, 2.55, 0); ch.root.add(name);
        this.dyn.add(ch.root);
        v = { ch, x: spot.x, z: spot.z, face: spot.face, marker: null, mark: "", spot }; this.npcs.set(spot.npc, v);
      }
      if (!on && v) { this.dyn.remove(v.ch.root); this.npcs.delete(spot.npc); v = undefined; }
      if (v) {
        const gives = giveOptions(s, spot.npc);
        const offer = QUEST_LIST.some((q) => q.type !== "Main" && q.giver === spot.npc && questAvailable(s, q));
        const mark = gives.some((x) => x.ready) ? "❗" : offer ? "💬" : gives.length ? "…" : "";
        if (mark !== v.mark) {
          if (v.marker) v.ch.root.remove(v.marker);
          v.marker = mark ? textSprite(mark, 0.8, mark === "…" ? { bg: "#ffffff" } : {}) : null; v.mark = mark;
          if (v.marker) { v.marker.position.set(0, 3.3, 0); v.ch.root.add(v.marker); }
        }
        targets.push({ key: `c:${spot.npc}`, kind: "npc", id: spot.npc, x: spot.x, z: spot.z, range: 3.4, npc: spot.npc });
      }
    }
    for (const fs of d.fishSpots) if (isActive(fs, f)) targets.push({ key: `f:${fs.id}`, kind: "fish", id: fs.id, x: fs.x, z: fs.z, range: 5 });
    // Boat at the jetty
    const bsig = `${s.player.boatTier}|${s.player.voyage ? 1 : 0}`;
    if (bsig !== this.boatSig) {
      if (this.boat) this.dyn.remove(this.boat);
      this.boat = null;
      if (s.player.boatTier > 0 && !s.player.voyage) { this.boat = makeBoat(s.player.boatTier); this.boat.position.set(d.boat.x, 0, d.boat.z); this.dyn.add(this.boat); }
      this.boatSig = bsig;
    }
    this.targets = targets;
    this.fishRipples(f);
  }
  private ripples: THREE.Object3D[] = [];
  private ripSig = "";
  private fishRipples(f: Record<string, number>) {
    const act = this.def.fishSpots.filter((x) => isActive(x, f)), sig = act.map((x) => x.id).join();
    if (sig === this.ripSig) return;
    this.ripples.forEach((r) => this.dyn.remove(r)); this.ripples = [];
    for (const fsp of act) {
      const r = grp(...[0.5, 0.9, 1.3].map((rad) => { const t = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.035, 4, 18), mat(0xffffff, { opacity: 0.6 })); t.rotation.x = Math.PI / 2; this.own.push(t.geometry); return t; }));
      r.position.set(fsp.x, 0.06, fsp.z); this.dyn.add(r); this.ripples.push(r);
    }
    this.ripSig = sig;
  }

  npcPos(npc: NpcId) { const v = this.npcs.get(npc); return v ? { x: v.x, z: v.z } : null; }

  /** Per-frame animation: wildlife, hazards, NPCs, boat bobbing. */
  update(dt: number, t: number, px: number, pz: number, night: boolean, reduced: boolean) {
    for (const v of this.npcs.values()) {
      const dist = Math.hypot(px - v.x, pz - v.z);
      const want = dist < 7 ? Math.atan2(px - v.x, pz - v.z) : v.face;
      let dr = want - v.ch.root.rotation.y; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI;
      v.ch.root.rotation.y += dr * Math.min(1, dt * 4);
      v.ch.body.position.y = Math.sin(t * 2 + v.x) * 0.02; v.ch.armL.rotation.x = Math.sin(t * 1.4 + v.x) * 0.12; v.ch.armR.rotation.x = -Math.sin(t * 1.4 + v.x) * 0.12;
      if (dist < 5 && !reduced) v.ch.armR.rotation.z = 0;
      if (v.marker && !reduced) v.marker.position.y = 3.3 + Math.sin(t * 3) * 0.12;
    }
    if (this.boat) { this.boat.position.y = Math.sin(t * 1.3) * 0.08 - 0.05; this.boat.rotation.z = Math.sin(t * 0.9) * 0.04; }
    this.ripples.forEach((r, i) => r.children.forEach((c, k) => { const s = 0.7 + ((t * 0.4 + k * 0.33 + i) % 1) * 0.7; c.scale.set(s, s, 1); }));
    for (const c of this.creatures) this.creature(c, dt, t, px, pz, night);
    for (const h of this.hazards) {
      const ph = ((t + h.def.phase) % h.def.period) / h.def.period;
      if (h.def.kind === "vent") {
        h.on = ph > 0.62; h.warn = ph > 0.42 && !h.on;
        const steam = h.obj.children[1], puff = h.obj.children[2];
        steam.visible = h.on; if (h.on) steam.scale.set(1, 0.6 + Math.sin(t * 20) * 0.08 + (ph - 0.62) * 1.2, 1);
        puff.visible = h.warn; if (h.warn) puff.scale.setScalar(0.6 + Math.sin(t * 14) * 0.25);
      } else {
        const k = (Math.sin((t / h.def.period) * Math.PI * 2 + h.def.phase) + 1) / 2;
        h.x = h.def.x + ((h.def.x1 ?? h.def.x) - h.def.x) * k; h.on = true;
        h.obj.position.x = h.x;
      }
    }
    const gate = this.specials.get("gate")?.obj?.getObjectByName("gateglow");
    if (gate && !reduced) gate.rotation.z = t * 0.3;
  }
  private creature(c: Creature, dt: number, t: number, px: number, pz: number, night: boolean) {
    const info = CREATURES[c.kind], d = Math.hypot(px - c.x, pz - c.z);
    c.t -= dt;
    const shy = c.kind !== "turtle" && c.kind !== "firefly" && c.kind !== "butterfly";
    if (shy && d < 2.6 && c.state !== "flee") { c.state = "flee"; c.t = 1.6; const a = Math.atan2(c.z - pz, c.x - px); c.tx = c.x + Math.cos(a) * 7; c.tz = c.z + Math.sin(a) * 7; }
    else if (c.t <= 0) {
      if (night && (c.kind === "gull" || c.kind === "butterfly" || c.kind === "tuftail")) { c.state = "sleep"; c.t = 6; }
      else if (c.state === "wander" || c.state === "flee") { c.state = "idle"; c.t = 1.5 + hash2(Math.floor(t), c.phase * 10, 1) * 3; }
      else { c.state = "wander"; c.t = 2 + hash2(Math.floor(t), c.phase * 7, 2) * 3; const a = hash2(Math.floor(t * 3), c.phase * 5, 3) * 6.28, r = hash2(Math.floor(t), c.phase, 4) * c.hr; c.tx = c.hx + Math.cos(a) * r; c.tz = c.hz + Math.sin(a) * r; }
    }
    if (c.state === "wander" || c.state === "flee") {
      const sp = (c.state === "flee" ? 4.5 : info.fly ? 2.2 : c.kind === "turtle" ? 0.4 : 1.3) * dt, dx = c.tx - c.x, dz = c.tz - c.z, len = Math.hypot(dx, dz);
      if (len > 0.2) {
        const nx = c.x + (dx / len) * sp, nz = c.z + (dz / len) * sp;
        if (info.fly || walkHeight(this.def, nx, nz, {}) !== null) { c.x = nx; c.z = nz; c.obj.rotation.y = Math.atan2(dx, dz); } else c.t = 0;
      }
    }
    const ground = Math.max(terrainHeight(this.def, c.x, c.z), 0);
    const fly = info.fly && c.state !== "sleep" ? (c.kind === "gull" ? 3.5 : 1.2) + Math.sin(t * 2 + c.phase) * 0.4 : 0;
    c.y += (ground + fly - c.y) * Math.min(1, dt * 3);
    const hop = c.kind === "frog" && c.state === "wander" ? Math.abs(Math.sin(t * 6 + c.phase)) * 0.3 : 0;
    c.obj.position.set(c.x, c.y + hop + (c.kind === "firefly" ? 1 : 0), c.z);
    if (c.kind === "butterfly" || c.kind === "gull") { const w = Math.sin(t * (c.kind === "gull" ? 7 : 16) + c.phase) * 0.6; if (c.obj.children[0]) c.obj.children[c.kind === "gull" ? 1 : 0].rotation.z = c.kind === "gull" ? w * 0.3 : 0.5 + w; if (c.kind === "butterfly") c.obj.children[1].rotation.z = -0.5 - w; }
    c.obj.visible = c.kind !== "firefly" || night;
  }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.userData.merged) m.geometry.dispose(); });
    this.own.forEach((g) => g.dispose());
    this.group.removeFromParent();
  }
}

const mapCache = new Map<string, HTMLCanvasElement>();
export function drawIslandMap(def: IslandDef, res: number): HTMLCanvasElement {
  const key = `${def.id}:${res}`;
  const hit = mapCache.get(key); if (hit) return hit;
  const cv = document.createElement("canvas"); cv.width = cv.height = res;
  const ctx = cv.getContext("2d")!, img = ctx.createImageData(res, res), B = BIOME[def.biome], c = new THREE.Color();
  for (let py = 0; py < res; py++) for (let px = 0; px < res; px++) {
    const x = ((px + 0.5) / res) * def.size, z = (1 - (py + 0.5) / res) * def.size, h = terrainHeight(def, x, z);
    if (h < -0.7) c.setHex(B.water).multiplyScalar(0.85); else if (h < 0) c.setHex(B.water).lerp(new THREE.Color(0xffffff), 0.35); else if (h < 1.15) c.setHex(B.sand); else c.setHex(h > 6.5 ? B.high : B.grass).multiplyScalar(0.92 + Math.min(0.2, h * 0.015));
    for (const p of def.platforms) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && !p.notFlag) c.setHex(0x9b6b43);
    for (const w of def.walls) if (x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1) c.setHex(0x6f787e);
    c.convertLinearToSRGB();
    const i = (py * res + px) * 4; img.data[i] = c.r * 255; img.data[i + 1] = c.g * 255; img.data[i + 2] = c.b * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  mapCache.set(key, cv);
  return cv;
}
