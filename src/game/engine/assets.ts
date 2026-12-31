import * as THREE from "three";
import { CROPS } from "@/shared/content";
import type { Avatar } from "@/shared/types";
import { HAIR_COLORS, SHIRT_COLORS, SKIN_TONES } from "@/shared/content";

/**
 * Every model in the game is built here from simple shapes (original low-poly art, no downloaded assets).
 * Geometries and materials are cached and shared, which keeps draw setup and memory small.
 */
const mats = new Map<string, THREE.Material>();
const geos = new Map<string, THREE.BufferGeometry>();

export function mat(color: number, o: { emissive?: number; ei?: number; opacity?: number; side?: THREE.Side } = {}): THREE.MeshLambertMaterial {
  const key = `${color}|${o.emissive ?? 0}|${o.ei ?? 0}|${o.opacity ?? 1}|${o.side ?? 0}`;
  let m = mats.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, flatShading: true, emissive: o.emissive ?? 0, emissiveIntensity: o.ei ?? 1, transparent: (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide });
    mats.set(key, m);
  }
  return m;
}
const geo = <T extends THREE.BufferGeometry>(key: string, make: () => T): T => { let g = geos.get(key); if (!g) { g = make(); geos.set(key, g); } return g as T; };
type V3 = [number, number, number];
const place = (m: THREE.Object3D, p?: V3, r?: V3) => { if (p) m.position.set(...p); if (r) m.rotation.set(...r); return m; };
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p?: V3, r?: V3) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return place(o, p, r) as THREE.Mesh; };

export const box = (w: number, h: number, d: number, c: number | THREE.Material, p?: V3, r?: V3) => mesh(geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), typeof c === "number" ? mat(c) : c, p, r);
export const cyl = (rt: number, rb: number, h: number, c: number | THREE.Material, p?: V3, r?: V3, seg = 7) => mesh(geo(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), typeof c === "number" ? mat(c) : c, p, r);
export const cone = (rad: number, h: number, c: number | THREE.Material, p?: V3, r?: V3, seg = 7) => mesh(geo(`k${rad},${h},${seg}`, () => new THREE.ConeGeometry(rad, h, seg)), typeof c === "number" ? mat(c) : c, p, r);
export const ball = (rad: number, c: number | THREE.Material, p?: V3, detail = 0, scale?: V3) => { const o = mesh(geo(`s${rad},${detail}`, () => new THREE.IcosahedronGeometry(rad, detail)), typeof c === "number" ? mat(c) : c, p); if (scale) o.scale.set(...scale); return o; };
export const torus = (rad: number, tube: number, c: number | THREE.Material, p?: V3, r?: V3, arc = Math.PI * 2) => mesh(geo(`t${rad},${tube},${arc}`, () => new THREE.TorusGeometry(rad, tube, 6, 14, arc)), typeof c === "number" ? mat(c) : c, p, r);
export const grp = (...kids: THREE.Object3D[]) => { const g = new THREE.Group(); kids.forEach((k) => g.add(k)); return g; };

const C = {
  wood: 0x9b6b43, woodDark: 0x6e4a2c, woodPale: 0xc9a373, leaf: 0x4caf6a, leafDark: 0x2f8752, leafLime: 0x8fd16a, palm: 0x3fa672, sand: 0xf3dfa2,
  stone: 0x9aa3a8, stoneDark: 0x6f787e, stonePale: 0xc6ccd0, copper: 0xe08a3c, obsidian: 0x26232e, ember: 0xff8a3d, rune: 0x5ad1ff, white: 0xf7f4ea,
  red: 0xff5d73, yellow: 0xffc93c, teal: 0x1e9aa0, ink: 0x123b4a, soil: 0x6b4a34, soilWet: 0x4a3324, cloth: 0xfff2d6, coral: 0xff7a8a, lava: 0x3a2f33,
};
export const COLORS = C;

/* ───────────────────────── Text sprites ───────────────────────── */

const spriteCache = new Map<string, THREE.Texture>();
export function textSprite(text: string, size = 1, opts: { bg?: string; fg?: string } = {}): THREE.Sprite {
  const key = `${text}|${opts.bg}|${opts.fg}`;
  let tex = spriteCache.get(key);
  let aspect = 1;
  if (!tex) {
    const cv = document.createElement("canvas"), ctx = cv.getContext("2d")!;
    const font = "700 44px 'Baloo 2', 'Nunito Variable', system-ui, sans-serif";
    ctx.font = font;
    const w = Math.ceil(ctx.measureText(text).width) + 36;
    cv.width = Math.max(64, w); cv.height = 64;
    ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (opts.bg) { ctx.fillStyle = opts.bg; ctx.beginPath(); ctx.roundRect(2, 2, cv.width - 4, 60, 28); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = "#123b4a"; ctx.stroke(); }
    ctx.fillStyle = opts.fg ?? "#123b4a"; ctx.fillText(text, cv.width / 2, 35);
    tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.aspect = cv.width / cv.height;
    spriteCache.set(key, tex);
  }
  aspect = tex.userData.aspect;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  sp.scale.set(size * aspect, size, 1);
  sp.renderOrder = 10;
  return sp;
}

/* ───────────────────────── Nature ───────────────────────── */

const leafBlob = (r: number, c: number, p: V3, sy = 0.8) => ball(r, c, p, 0, [1, sy, 1]);
function palm() {
  const g = grp();
  for (let i = 0; i < 4; i++) g.add(cyl(0.16 - i * 0.015, 0.2 - i * 0.015, 1.2, C.wood, [i * 0.12, 0.6 + i * 1.1, 0], [0, 0, -0.1 - i * 0.03]));
  const top = grp(); top.position.set(0.5, 4.5, 0);
  for (let i = 0; i < 6; i++) { const f = box(2.2, 0.06, 0.5, i % 2 ? C.palm : C.leafDark, [1, -0.25, 0], [0, 0, -0.45]); const h = grp(f); h.rotation.y = (i / 6) * Math.PI * 2; top.add(h); }
  top.add(ball(0.2, C.woodDark, [0.1, -0.15, 0.1]), ball(0.2, C.woodDark, [-0.12, -0.18, -0.05]));
  g.add(top);
  return g;
}
const tree = (h = 1) => grp(cyl(0.22, 0.3, 1.8 * h, C.wood, [0, 0.9 * h, 0]), leafBlob(1.3 * h, C.leaf, [0, 2.5 * h, 0]), leafBlob(0.9 * h, C.leafLime, [0.6 * h, 3.1 * h, 0.2]), leafBlob(0.8 * h, C.leafDark, [-0.6 * h, 2.9 * h, -0.3]));
const bigTree = () => grp(cyl(0.45, 0.7, 5, C.woodDark, [0, 2.5, 0]), leafBlob(2.6, C.leafDark, [0, 6.2, 0]), leafBlob(1.8, C.leaf, [1.4, 7, 0.6]), leafBlob(1.7, 0x3d9960, [-1.3, 6.8, -0.8]), leafBlob(1.4, C.leaf, [0.2, 7.8, -0.6]));
const pine = () => grp(cyl(0.16, 0.24, 1.2, C.woodDark, [0, 0.6, 0]), cone(1.2, 1.8, C.leafDark, [0, 1.9, 0]), cone(0.95, 1.6, 0x3d9960, [0, 2.9, 0]), cone(0.6, 1.3, C.leafDark, [0, 3.8, 0]));
const bush = (c = C.leaf) => grp(leafBlob(0.75, c, [0, 0.5, 0]), leafBlob(0.55, C.leafLime, [0.5, 0.4, 0.2]), leafBlob(0.5, C.leafDark, [-0.45, 0.38, -0.2]));
const rockPile = (c: number, s = 1) => grp(ball(0.8 * s, c, [0, 0.45 * s, 0], 0, [1, 0.75, 1]), ball(0.5 * s, C.stoneDark, [0.7 * s, 0.3 * s, 0.2 * s]), ball(0.4 * s, C.stonePale, [-0.6 * s, 0.25 * s, 0.4 * s]));
const tuft = (c = C.leafLime) => grp(cone(0.12, 0.6, c, [0, 0.3, 0], [0.2, 0, 0], 4), cone(0.1, 0.5, c, [0.15, 0.25, 0.05], [0, 0, -0.3], 4), cone(0.1, 0.45, c, [-0.14, 0.22, -0.05], [0, 0, 0.3], 4));
const flower = (c: number) => grp(cyl(0.03, 0.03, 0.4, C.leaf, [0, 0.2, 0], undefined, 4), ball(0.13, c, [0, 0.45, 0]));
const crystal = (c: number, glow = 0.9) => { const m = mat(c, { emissive: c, ei: glow }); return grp(cone(0.3, 1.1, m, [0, 0.55, 0], undefined, 5), cone(0.2, 0.7, m, [0.35, 0.35, 0.1], [0, 0, -0.4], 5), cone(0.18, 0.6, m, [-0.3, 0.3, -0.1], [0, 0, 0.5], 5)); };

export function makeDecor(kind: string, seed: number): THREE.Object3D {
  switch (kind) {
    case "palm": return palm();
    case "tree": return tree();
    case "bigtree": return bigTree();
    case "pine": return pine();
    case "bush": return bush();
    case "boulder": return rockPile(C.stone, 1.3);
    case "lavarock": return rockPile(C.lava, 1.3);
    case "tuft": return tuft();
    case "flower": return flower([C.red, C.yellow, C.white, 0xb48cff][seed % 4]);
    case "glowplant": return grp(tuft(0x49c6a5), ball(0.12, mat(C.rune, { emissive: C.rune, ei: 1 }), [0, 0.65, 0]));
    case "pillar": return seed % 3 ? grp(cyl(0.45, 0.5, 2.6 + (seed % 2), C.stonePale, [0, 1.3 + (seed % 2) * 0.5, 0], undefined, 8), box(1.2, 0.25, 1.2, C.stone, [0, 0.12, 0])) : grp(cyl(0.45, 0.5, 1, C.stonePale, [0, 0.5, 0], undefined, 8), cyl(0.45, 0.45, 1.6, C.stone, [0.9, 0.4, 0.2], [0, 0, 1.4], 8));
    case "deadtree": return grp(cyl(0.12, 0.2, 2.2, 0x4a4043, [0, 1.1, 0]), cyl(0.06, 0.09, 1, 0x4a4043, [0.35, 1.8, 0], [0, 0, -0.9]), cyl(0.05, 0.08, 0.8, 0x4a4043, [-0.3, 1.5, 0], [0, 0, 0.8]));
    case "coral": return grp(cone(0.25, 0.9, [C.coral, 0xffb347, 0xb48cff][seed % 3], [0, 0.45, 0], [Math.PI, 0, 0], 5), ball(0.3, [0xffb347, C.coral, 0x7be0d2][seed % 3], [0.4, 0.25, 0.1]), cyl(0.06, 0.08, 0.8, 0xff9fb0, [-0.3, 0.4, 0], [0, 0, 0.3], 5));
    default: return tuft();
  }
}

/** Resource node model. `ready=false` shows the depleted look (stump, rubble or nothing). */
export function makeNode(type: string, ready: boolean): THREE.Object3D {
  switch (type) {
    case "driftwood": return ready ? grp(cyl(0.14, 0.17, 1.5, C.woodPale, [0, 0.15, 0], [0, 0.3, Math.PI / 2], 6), cyl(0.1, 0.12, 1.1, 0xb89468, [0.2, 0.3, 0.25], [0.2, -0.6, Math.PI / 2], 6)) : grp();
    case "wood_pile": { const g = grp(); for (let i = 0; i < 6; i++) g.add(cyl(0.15, 0.15, 1.4, i % 2 ? C.wood : C.woodPale, [0, 0.15 + Math.floor(i / 3) * 0.3, (i % 3) * 0.32 - 0.32], [0, 0, Math.PI / 2], 6)); return g; }
    case "beach_grass": return ready ? grp(tuft(0xc8d67a), place(tuft(0xb5c96a), [0.3, 0, 0.2]), place(tuft(0xd6dd8c), [-0.25, 0, -0.15])) : place(tuft(0xb5a36a), [0, -0.35, 0]);
    case "shell": return ready ? grp(cone(0.2, 0.3, 0xffd9c9, [0, 0.12, 0], [1.2, 0, 0], 6), ball(0.08, C.white, [0.05, 0.1, 0.1])) : grp();
    case "young_tree": return ready ? tree(0.85) : grp(cyl(0.22, 0.28, 0.4, C.wood, [0, 0.2, 0]));
    case "mature_tree": return ready ? grp(cyl(0.4, 0.55, 3.4, 0x5a3d28, [0, 1.7, 0]), leafBlob(2, 0x2c7a4b, [0, 4.4, 0]), leafBlob(1.4, 0x3d9960, [1, 5, 0.4]), leafBlob(1.2, 0x2c7a4b, [-0.9, 5.1, -0.5])) : grp(cyl(0.45, 0.55, 0.5, 0x5a3d28, [0, 0.25, 0]));
    case "rock": return ready ? rockPile(C.stone) : grp(ball(0.3, C.stoneDark, [0, 0.12, 0]), ball(0.2, C.stone, [0.35, 0.1, 0.1]));
    case "boulder": return ready ? rockPile(C.stoneDark, 1.5) : grp(ball(0.4, C.stoneDark, [0, 0.15, 0]));
    case "copper_vein": return ready ? grp(rockPile(C.stoneDark), ball(0.3, mat(C.copper, { emissive: C.copper, ei: 0.25 }), [0.2, 0.8, 0.3]), ball(0.22, mat(C.copper, { emissive: C.copper, ei: 0.25 }), [-0.4, 0.55, 0.4]), ball(0.2, mat(C.copper, { emissive: C.copper, ei: 0.25 }), [0.6, 0.45, -0.2])) : grp(ball(0.35, C.stoneDark, [0, 0.14, 0]));
    case "obsidian": return ready ? grp(cone(0.45, 1.3, C.obsidian, [0, 0.65, 0], undefined, 5), cone(0.3, 0.8, 0x3b3648, [0.45, 0.4, 0.1], [0, 0, -0.3], 5)) : grp(ball(0.3, C.obsidian, [0, 0.1, 0]));
    case "ember_crystal": return ready ? grp(ball(0.5, C.lava, [0, 0.25, 0]), crystal(C.ember)) : grp(ball(0.5, C.lava, [0, 0.25, 0]));
    case "berry_bush": { const g = bush(0x3d9960); if (ready) for (let i = 0; i < 7; i++) g.add(ball(0.1, 0x5b6ee1, [Math.cos(i * 2.3) * 0.6, 0.45 + (i % 3) * 0.22, Math.sin(i * 2.3) * 0.6])); return g; }
    case "seaweed": return ready ? grp(cone(0.14, 0.9, 0x2f8f6b, [0, 0.4, 0], [0, 0, 0.15], 4), cone(0.12, 0.7, 0x3aa67a, [0.2, 0.3, 0.1], [0, 0, -0.25], 4), cone(0.1, 0.6, 0x2f8f6b, [-0.18, 0.25, -0.1], [0.2, 0, 0.3], 4)) : grp();
    case "fern": return ready ? grp(...[0, 1, 2, 3, 4].map((i) => { const h = grp(box(0.9, 0.04, 0.3, mat(0xb9e4d0, { emissive: 0x7fd8c0, ei: 0.25 }), [0.45, 0.25, 0], [0, 0, 0.5])); h.rotation.y = i * 1.26; return h; })) : grp();
    case "glowcap": return ready ? grp(cyl(0.06, 0.08, 0.35, C.white, [0, 0.17, 0], undefined, 5), ball(0.22, mat(0x7be0d2, { emissive: 0x49e0c8, ei: 1 }), [0, 0.38, 0], 0, [1, 0.6, 1]), cyl(0.04, 0.05, 0.2, C.white, [0.25, 0.1, 0.1], undefined, 5), ball(0.13, mat(0x7be0d2, { emissive: 0x49e0c8, ei: 1 }), [0.25, 0.22, 0.1], 0, [1, 0.6, 1])) : grp();
    case "moonbloom": return ready ? grp(cyl(0.03, 0.04, 0.6, C.leafDark, [0, 0.3, 0], undefined, 4), ball(0.2, mat(0xf3d9ff, { emissive: 0xc79bff, ei: 0.9 }), [0, 0.65, 0], 0, [1, 0.5, 1]), ball(0.09, mat(C.yellow, { emissive: C.yellow, ei: 0.6 }), [0, 0.72, 0])) : grp(cyl(0.03, 0.04, 0.3, C.leafDark, [0, 0.15, 0], undefined, 4));
    case "dive_spot": return ready ? grp(torus(0.7, 0.05, mat(0xffffff, { opacity: 0.7 }), [0, 0, 0], [Math.PI / 2, 0, 0]), torus(0.35, 0.04, mat(0xffffff, { opacity: 0.6 }), [0.2, 0.02, 0.1], [Math.PI / 2, 0, 0]), ball(0.09, mat(0xffffff, { opacity: 0.8 }), [0, 0.2, 0]), ball(0.06, mat(0xffffff, { opacity: 0.8 }), [0.25, 0.35, 0.1])) : grp();
    default: return rockPile(C.stone);
  }
}

/* ───────────────────────── Buildings and props ───────────────────────── */

const post = (h: number, p: V3) => cyl(0.14, 0.16, h, C.woodDark, [p[0], p[1], p[2]], undefined, 6);
/** Dock or jetty covering a platform rectangle (local origin at its south-west corner, deck at y=0). */
export function makeDock(w: number, len: number, lamps = false): THREE.Object3D {
  const g = grp();
  for (let z = 0; z < len; z += 0.8) g.add(box(w, 0.14, 0.7, Math.round(z / 0.8) % 2 ? C.wood : C.woodPale, [w / 2, -0.07, z + 0.4]));
  for (let z = 1; z < len; z += 4) { g.add(post(3, [0.1, -1.2, z]), post(3, [w - 0.1, -1.2, z])); }
  if (lamps) for (let z = 3; z < len; z += 8) g.add(place(makeStructure("DEC_LANTERN_01"), [w - 0.2, 0, z]));
  return g;
}
export function makeBoat(tier: number, wrecked = false): THREE.Object3D {
  const len = 3.6 + tier * 0.7, wid = 1.5 + tier * 0.15, hullC = [C.wood, C.wood, 0x7a5236, 0x2f6f8f, 0x21506e][tier] ?? C.wood;
  const g = grp(
    box(wid, 0.5, len, hullC, [0, 0.25, 0]), box(wid * 0.75, 0.5, 0.9, hullC, [0, 0.3, len / 2 + 0.3], [0.25, 0, 0]), box(wid * 0.85, 0.45, 0.6, hullC, [0, 0.28, -len / 2 - 0.2], [-0.2, 0, 0]),
    box(wid + 0.15, 0.1, len + 0.2, C.woodPale, [0, 0.52, 0]), box(wid - 0.3, 0.12, 0.4, C.woodDark, [0, 0.45, -0.6]),
  );
  if (!wrecked) {
    const mh = 3 + tier * 0.5;
    g.add(cyl(0.08, 0.1, mh, C.woodDark, [0, 0.5 + mh / 2, 0.3], undefined, 6));
    const sw = 1.1 + tier * 0.2;
    const sail = mesh(geo(`sail${tier}`, () => { const sh = new THREE.Shape(); sh.moveTo(-sw, 0.2); sh.lineTo(sw, 0.2); sh.lineTo(sw * 0.55, mh - 0.9); sh.lineTo(-sw * 0.55, mh - 0.9); sh.closePath(); return new THREE.ShapeGeometry(sh); }), mat([C.cloth, C.cloth, C.cloth, 0xffd9a0, 0x9fe8ff][tier] ?? C.cloth, { side: THREE.DoubleSide, emissive: tier === 4 ? C.rune : 0, ei: 0.25 }), [0, 1.1, 0.42]);
    g.add(box(sw * 2 + 0.2, 0.08, 0.08, C.woodDark, [0, 1.3, 0.4]), box(sw * 1.2, 0.08, 0.08, C.woodDark, [0, mh + 0.2, 0.4]), box(sw * 0.5, mh - 1.3, 0.02, tier >= 3 ? C.teal : C.red, [0, 1.3 + (mh - 1.1) / 2, 0.44]));
    sail.name = "sail"; g.add(sail);
    if (tier >= 2) g.add(box(0.5, 0.3, 0.06, C.red, [0, 0.5 + mh, 0.05]));
    if (tier >= 3) g.add(box(wid + 0.2, 0.08, 0.2, C.copper, [0, 0.6, len / 2 - 0.2]), box(wid + 0.2, 0.08, 0.2, C.copper, [0, 0.6, -len / 2 + 0.2]));
  } else {
    g.add(box(0.5, 0.52, 0.7, 0x2b2118, [wid / 2 - 0.2, 0.26, 0.4]), cyl(0.08, 0.1, 2.4, C.woodDark, [0.8, 0.5, -0.5], [0, 0.4, 1.3], 6));
    g.rotation.z = 0.28;
  }
  return g;
}
const signpost = (label: string, c = C.woodPale) => grp(post(1.6, [0, 0.8, 0]), box(1.3, 0.7, 0.1, c, [0, 1.35, 0.1]), place(textSprite(label, 0.55), [0, 1.36, 0.2]));
const table = (c = C.woodPale) => grp(box(2, 0.14, 1, c, [0, 0.9, 0]), post(0.9, [-0.85, 0.45, -0.35]), post(0.9, [0.85, 0.45, -0.35]), post(0.9, [-0.85, 0.45, 0.35]), post(0.9, [0.85, 0.45, 0.35]), box(0.5, 0.12, 0.2, C.stoneDark, [-0.4, 1.03, 0]), cyl(0.05, 0.05, 0.6, C.woodDark, [0.4, 1.03, 0.1], [0, 0.6, Math.PI / 2], 5));
const roof = (w: number, d: number, h: number, c: number, y: number) => { const r = cone(Math.max(w, d) * 0.75, h, c, [0, y + h / 2, 0], [0, Math.PI / 4, 0], 4); r.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); return r; };
export function makeHome(level: number): THREE.Object3D {
  if (level === 0) return grp(box(4, 2, 3.4, C.woodPale, [0, 1, 0]), roof(5, 4.4, 1.5, 0xc9b27a, 2), box(0.9, 1.5, 0.1, C.woodDark, [0, 0.75, -1.72]), box(0.8, 0.5, 0.1, 0x2b3a4a, [1.2, 1.3, -1.72]), box(1.2, 0.08, 0.7, C.wood, [-1.3, 1.9, -1.4], [0.5, 0, 0.3]));
  if (level === 1) return grp(box(5, 2.4, 4, C.white, [0, 1.2, 0]), roof(6.2, 5.2, 2, C.red, 2.4), box(1, 1.7, 0.1, C.wood, [0, 0.85, -2.02]), box(0.9, 0.7, 0.1, 0x9fe8ff, [1.5, 1.5, -2.02]), box(0.9, 0.7, 0.1, 0x9fe8ff, [-1.5, 1.5, -2.02]), box(0.6, 1.4, 0.6, C.stone, [1.6, 3.6, 0.8]), box(5.4, 0.2, 4.4, C.stone, [0, 0.1, 0]));
  return grp(box(6, 2.6, 4.4, C.white, [0, 1.3, 0]), roof(7.4, 5.8, 2.2, C.teal, 2.6), box(3, 1.8, 2.6, C.woodPale, [0, 3.4, 0.3]), roof(3.8, 3.4, 1.4, C.teal, 4.3), box(1.1, 1.8, 0.1, C.wood, [0, 0.9, -2.22]), box(1, 0.8, 0.1, 0x9fe8ff, [1.9, 1.6, -2.22]), box(1, 0.8, 0.1, 0x9fe8ff, [-1.9, 1.6, -2.22]), box(6.6, 0.2, 5, C.stone, [0, 0.1, 0]), box(0.5, 1.2, 0.06, mat(C.rune, { emissive: C.rune, ei: 0.6 }), [0, 3.5, -1.02]), place(makeStructure("DEC_LANTERN_01"), [2.2, 0.2, -2.6]), place(makeStructure("DEC_LANTERN_01"), [-2.2, 0.2, -2.6]));
}
const runeStone = (glow: boolean) => grp(box(0.9, 1.5, 0.45, C.stone, [0, 0.75, 0], [0, 0, 0.06]), box(0.4, 0.5, 0.05, mat(C.rune, { emissive: C.rune, ei: glow ? 1.2 : 0.35 }), [0, 0.95, 0.24]), ball(0.25, C.stoneDark, [0.6, 0.15, 0.2]));
const archModel = (c: number, s = 1) => grp(box(1.2 * s, 4 * s, 1.4 * s, c, [-2 * s, 2 * s, 0]), box(1.2 * s, 4 * s, 1.4 * s, c, [2 * s, 2 * s, 0]), box(5.6 * s, 1.1 * s, 1.5 * s, c, [0, 4.4 * s, 0]));

/** Hand-authored landmarks and quest objects. */
export function makeSpecial(kind: string, id: string, extra: { symbol?: number; level?: number; solved?: boolean; active?: boolean } = {}): THREE.Object3D {
  switch (kind) {
    case "boat_wreck": return makeBoat(0, true);
    case "station": return id === "toolbox" ? grp(box(1.1, 0.7, 0.7, C.wood, [0, 0.35, 0]), box(1.15, 0.12, 0.75, C.woodDark, [0, 0.76, 0]), box(0.3, 0.2, 0.05, C.yellow, [0, 0.45, 0.36])) : table();
    case "chart": return grp(post(1.5, [0, 0.75, 0]), box(1.4, 1, 0.1, C.cloth, [0, 1.6, 0], [-0.15, 0, 0]), box(1.5, 0.1, 0.14, C.woodDark, [0, 2.12, -0.07]), place(textSprite("🧭", 0.7), [0, 1.62, 0.12]));
    case "home": return makeHome(extra.level ?? 0);
    case "board": return grp(post(1.8, [-0.8, 0.9, 0]), post(1.8, [0.8, 0.9, 0]), box(2, 1.2, 0.1, C.woodPale, [0, 1.3, 0]), box(0.5, 0.6, 0.02, C.white, [-0.5, 1.35, 0.06]), box(0.5, 0.4, 0.02, C.yellow, [0.2, 1.45, 0.06]), box(0.4, 0.4, 0.02, 0xffb3c1, [0.6, 1.1, 0.06]), roof(2.4, 0.8, 0.5, C.red, 1.9));
    case "sign": return id === "camp" ? grp(cone(1.3, 1.6, 0xc9b27a, [0, 0.8, 0], [0, 0.4, 0], 4), cyl(0.6, 0.6, 0.12, C.stoneDark, [2, 0.06, 0.5], undefined, 8), cyl(0.08, 0.08, 0.7, 0x2b2118, [2, 0.15, 0.5], [0, 0, 1.3], 5), box(0.4, 0.05, 0.3, C.white, [1.2, 0.05, -0.8], [0, 0.4, 0]))
      : id === "station" ? grp(post(4, [0, 2, 0]), post(2.4, [0.8, 1.2, 0.3]), box(1.6, 0.08, 0.08, C.woodDark, [0.3, 3.6, 0]), ...[0, 1, 2, 3].map((i) => ball(0.14, [0x9fe8ff, C.yellow, C.red, 0x9fe8ff][i], [i * 0.4 - 0.3, 3.2 - (i % 2) * 0.3, 0])), box(1, 0.7, 0.08, 0x2b3a4a, [0.4, 1.6, 0.36]))
      : id === "sign_mine" || id === "sign_pmine" ? grp(box(3.4, 3, 1.2, C.stoneDark, [0, 1.5, -0.8]), box(1.8, 2.2, 0.4, 0x1c1a22, [0, 1.1, -0.15]), ...(id === "sign_mine" ? [box(2.2, 0.25, 0.1, C.wood, [0, 1.5, 0.1], [0, 0, 0.3]), box(2.2, 0.25, 0.1, C.woodPale, [0, 0.9, 0.12], [0, 0, -0.25])] : [torus(0.5, 0.06, mat(C.rune, { emissive: C.rune, ei: 0.5 }), [1.3, 2.2, -0.15])]))
      : signpost(id === "plaque" ? "🌙" : "!");
    case "memory": return runeStone(true);
    case "dig": return grp(cyl(0.14, 0.18, 0.5, mat(0x9fe8ff, { emissive: 0x9fe8ff, ei: 0.5, opacity: 0.85 }), [0, 0.2, 0], [0.9, 0, 0.4], 7), ball(0.09, C.wood, [0.22, 0.34, 0.12]));
    case "trunk": return grp(cyl(0.8, 0.9, 6, 0x5a3d28, [0, 0.8, 0], [0, 0, Math.PI / 2], 8), leafBlob(0.8, C.leafDark, [2.4, 1.4, 0.4]), leafBlob(0.6, 0x3d9960, [-2, 1.5, -0.3]));
    case "rune": return id === "hollow" ? grp(ball(0.5, mat(C.rune, { emissive: C.rune, ei: 1.4 }), [0, 0.8, 0], 1), torus(0.9, 0.08, mat(C.rune, { emissive: C.rune, ei: 0.8, opacity: 0.6 }), [0, 0.8, 0]))
      : id === "arch" ? grp(place(archModel(0x7fa8a0, 0.6), [0, -2.4, 0]), ball(0.4, mat(C.rune, { emissive: C.rune, ei: 1.4 }), [0, -0.5, 0], 1), torus(1, 0.06, mat(0xffffff, { opacity: 0.7 }), [0, 0.05, 0], [Math.PI / 2, 0, 0]))
      : grp(cyl(1.2, 1.5, 0.8, C.lava, [0, 0.4, 0], undefined, 8), cyl(0.5, 0.6, 0.7, C.obsidian, [0, 1.1, 0], undefined, 6), ball(0.4, mat(C.rune, { emissive: C.rune, ei: 1.4 }), [0, 1.9, 0], 1), place(crystal(C.ember), [1.6, 0, 0.5]), place(crystal(C.ember), [-1.5, 0, -0.4]));
    case "pedestal": return grp(cyl(0.7, 0.9, 0.5, C.stone, [0, 0.25, 0], undefined, 8), cyl(0.45, 0.5, 0.9, C.stonePale, [0, 0.95, 0], undefined, 8), cyl(0.6, 0.6, 0.14, mat(C.rune, { emissive: C.rune, ei: extra.active ? 1.4 : 0.15 }), [0, 1.47, 0], undefined, 8), place(textSprite(["🌙", "🌊", "⭐", "🐚"][extra.symbol ?? 0], 0.9), [0, 2.3, 0]));
    case "stele": return grp(box(4, 2.6, 0.6, C.stonePale, [0, 1.3, 0]), box(4.4, 0.3, 0.9, C.stone, [0, 0.15, 0]), box(3.4, 0.9, 0.05, mat(C.rune, { emissive: C.rune, ei: 0.4 }), [0, 1.5, 0.32]));
    case "chest": return grp(box(1.3, 0.7, 0.9, C.wood, [0, 0.35, 0]), box(1.36, 0.3, 0.96, C.woodDark, [0, 0.85, 0]), box(0.22, 0.3, 0.06, C.yellow, [0, 0.6, 0.47]), box(1.4, 0.08, 0.1, C.yellow, [0, 0.72, 0.46]));
    case "gate": { const on = !!extra.active, m = mat(C.rune, { emissive: C.rune, ei: on ? 1.6 : 0.2 }); const g = grp(torus(5, 0.7, C.stonePale, [0, 5.4, 0]), torus(5, 0.2, m, [0, 5.4, 0.55]), box(3.4, 1.2, 2.4, C.stone, [-4.6, 0.6, 0]), box(3.4, 1.2, 2.4, C.stone, [4.6, 0.6, 0])); if (on) { const disc = mesh(geo("gatedisc", () => new THREE.CircleGeometry(4.4, 20)), mat(C.rune, { emissive: C.rune, ei: 1, opacity: 0.35, side: THREE.DoubleSide }), [0, 5.4, 0]); disc.name = "gateglow"; g.add(disc); } return g; }
    case "warp": return grp(torus(1.2, 0.1, mat(C.rune, { emissive: C.rune, ei: 1.2 }), [0, 0.1, 0], [Math.PI / 2, 0, 0]), torus(0.7, 0.07, mat(0xb9f1ff, { emissive: C.rune, ei: 1 }), [0, 0.12, 0], [Math.PI / 2, 0, 0]));
    default: return signpost("?");
  }
}

/** Scenery that makes each island recognisable from the sea. */
export function makeLandmark(id: string): THREE.Object3D | null {
  switch (id) {
    case "LM_LIGHTHOUSE": return grp(cyl(1.6, 2.2, 7, C.white, [0, 3.5, 0], undefined, 10), cyl(1.7, 1.7, 1, C.red, [0, 3, 0], undefined, 10), cyl(1.9, 1.9, 0.3, C.stoneDark, [0, 7.1, 0], undefined, 10), cyl(1, 1, 1.4, mat(0xfff2a8, { emissive: 0xffe066, ei: 0.5 }), [0, 7.9, 0], undefined, 8), cone(1.5, 1.4, C.red, [0, 9.3, 0], undefined, 8));
    case "LM_WATCHTOWER": return grp(cyl(1.3, 1.6, 4, C.stone, [0, 2, 0], undefined, 8), cyl(1.6, 1.4, 0.8, C.stoneDark, [0, 4.4, 0], undefined, 8), box(0.5, 0.8, 0.5, C.stone, [1.2, 5.1, 0]), box(0.5, 0.8, 0.5, C.stone, [-1.2, 5.1, 0.3]), ball(0.6, C.stoneDark, [2, 0.3, 1]), ball(0.5, C.stone, [-1.8, 0.25, -1.4]));
    case "LM_ARCH": return place(archModel(0xc9b89a, 0.7), undefined, [0, 0.5, 0]);
    case "LM_GIANT": return grp(cyl(2, 3.2, 12, 0x5a3d28, [0, 6, -2.5], undefined, 9), leafBlob(7, 0x2c7a4b, [0, 15, -2.5]), leafBlob(5, 0x3d9960, [4, 17, -1]), leafBlob(4.6, 0x2c7a4b, [-4, 16.5, -4]), leafBlob(4, C.leaf, [0.5, 19, -3]), box(1.6, 2.2, 0.6, 0x1c1a22, [0, 1.1, -0.2]), torus(1.1, 0.12, mat(C.rune, { emissive: C.rune, ei: 0.8 }), [0, 1.4, 0.1]));
    case "LM_SEAARCH": return archModel(C.stoneDark, 1.2);
    case "LM_OVERLOOK": return grp(box(0.2, 1, 3, C.woodDark, [0, 0.5, 0]), post(1.2, [0, 0.6, 1.5]), post(1.2, [0, 0.6, -1.5]), box(0.6, 0.4, 0.06, C.red, [0, 1.5, 1.5]));
    case "LM_TURTLE": return grp(rockPile(0xd8c9a8, 1.4), place(palm(), [1.5, 0, -1]));
    case "LM_RIM": return grp(torus(4, 1.1, C.lava, [0, 0.2, 0], [Math.PI / 2, 0, 0]), cyl(3.4, 3.4, 0.2, mat(0xff5a2a, { emissive: 0xff5a2a, ei: 0.9 }), [0, 0.3, 0], undefined, 12));
    case "LM_TOWER": return place(grp(cyl(2, 2.6, 9, C.stonePale, [0, 4.5, 0], undefined, 8), cyl(2.3, 2, 1, C.stone, [0, 9.4, 0], undefined, 8), torus(2.2, 0.15, mat(0x49e0c8, { emissive: 0x49e0c8, ei: 0.9 }), [0, 4, 0], [Math.PI / 2, 0, 0]), torus(2.1, 0.15, mat(0x49e0c8, { emissive: 0x49e0c8, ei: 0.9 }), [0, 6.6, 0], [Math.PI / 2.2, 0, 0])), undefined, [0.08, 0, 0.1]);
    default: return null;
  }
}

/* ───────────────────────── Player-built structures ───────────────────────── */

const lamp = (c: number) => grp(post(1.5, [0, 0.75, 0]), box(0.4, 0.45, 0.4, mat(c, { emissive: c, ei: 1 }), [0, 1.7, 0]), cone(0.36, 0.25, C.woodDark, [0, 2.05, 0], undefined, 4));
export function makeStructure(type: string, plot?: { prepared?: boolean; crop?: string; frac?: number; ripe?: boolean; watered?: boolean }): THREE.Object3D {
  switch (type) {
    case "BLD_CRATE_01": return grp(box(0.9, 0.8, 0.9, C.woodPale, [0, 0.4, 0]), box(0.95, 0.1, 0.95, C.wood, [0, 0.82, 0]), box(0.96, 0.12, 0.1, C.woodDark, [0, 0.4, 0.42]), box(0.96, 0.12, 0.1, C.woodDark, [0, 0.4, -0.42]));
    case "BLD_WORKBENCH": return table(C.wood);
    case "BLD_PLANTER": case "PLOT_WILD": {
      const wild = type === "PLOT_WILD", s = wild ? 2 : 1, g = grp();
      if (wild && !plot?.prepared) { g.add(box(1.9, 0.12, 1.9, 0x7d8f4e, [0, 0.06, 0])); for (let i = 0; i < 7; i++) g.add(place(tuft(i % 2 ? 0x8a9a52 : 0xa7b765), [Math.cos(i * 2.4) * 0.65, 0.1, Math.sin(i * 2.4) * 0.65])); return g; }
      g.add(box(0.94 * s, wild ? 0.14 : 0.34, 0.94 * s, plot?.watered ? C.soilWet : C.soil, [0, wild ? 0.07 : 0.17, 0]));
      if (!wild) g.add(box(1, 0.3, 0.08, C.woodPale, [0, 0.15, 0.47]), box(1, 0.3, 0.08, C.woodPale, [0, 0.15, -0.47]), box(0.08, 0.3, 1, C.woodPale, [0.47, 0.15, 0]), box(0.08, 0.3, 1, C.woodPale, [-0.47, 0.15, 0]));
      if (plot?.crop) {
        const c = CROPS[plot.crop], f = plot.frac ?? 0, y = wild ? 0.14 : 0.34, n = wild ? 4 : 1;
        for (let i = 0; i < n; i++) {
          const px = n === 1 ? 0 : (i % 2 ? 0.45 : -0.45), pz = n === 1 ? 0 : (i < 2 ? 0.45 : -0.45);
          const h = 0.15 + f * 0.5;
          g.add(cone(0.1 + f * 0.12, h, C.leafLime, [px, y + h / 2, pz], undefined, 5));
          if (f > 0.45) g.add(cone(0.08 + f * 0.1, h * 0.8, C.leaf, [px + 0.12, y + h * 0.4, pz + 0.05], [0, 0, -0.5], 5));
          if (plot.ripe) g.add(ball(0.2, mat(c.color, { emissive: c.color, ei: 0.25 }), [px, y + h + 0.1, pz]));
        }
      }
      return g;
    }
    case "BLD_SPRINKLER": return grp(cyl(0.4, 0.36, 0.9, 0x7a5236, [0, 0.45, 0], undefined, 9), torus(0.4, 0.04, C.copper, [0, 0.25, 0], [Math.PI / 2, 0, 0]), torus(0.41, 0.04, C.copper, [0, 0.7, 0], [Math.PI / 2, 0, 0]), cyl(0.36, 0.36, 0.04, 0x4aa3ff, [0, 0.88, 0], undefined, 9), cyl(0.04, 0.04, 0.5, C.copper, [0.3, 1.1, 0], [0, 0, -0.5], 5));
    case "BLD_SCARECROW": return grp(post(1.8, [0, 0.9, 0]), box(1.4, 0.1, 0.1, C.woodDark, [0, 1.35, 0]), box(0.6, 0.7, 0.3, C.red, [0, 1.15, 0]), ball(0.26, 0xf3dfa2, [0, 1.85, 0]), cone(0.36, 0.3, 0xc9a227, [0, 2.15, 0]));
    case "BLD_SAWMILL": return grp(box(1.9, 0.5, 1.9, C.woodPale, [0, 0.25, 0]), box(1.9, 0.1, 0.5, C.wood, [0, 0.9, 0]), post(1, [-0.8, 0.7, 0]), post(1, [0.8, 0.7, 0]), cyl(0.5, 0.5, 0.06, C.stonePale, [0, 1.1, 0], [Math.PI / 2, 0, 0], 12), cyl(0.2, 0.2, 1.4, C.wood, [0.3, 0.65, 0.6], [0, 0, Math.PI / 2], 6));
    case "BLD_SMELTER": return grp(cyl(0.85, 0.95, 1.5, C.stoneDark, [0, 0.75, 0], undefined, 8), cyl(0.4, 0.6, 0.9, C.stone, [0, 1.9, 0], undefined, 7), box(0.6, 0.5, 0.2, mat(0xff7a2e, { emissive: 0xff5a1a, ei: 1.2 }), [0, 0.5, 0.86]), box(0.5, 0.3, 0.5, C.copper, [0.7, 0.15, 0.8]));
    case "BLD_LOOM": return grp(post(1.6, [-0.8, 0.8, 0]), post(1.6, [0.8, 0.8, 0]), box(1.8, 0.1, 0.12, C.wood, [0, 1.55, 0]), box(1.8, 0.1, 0.12, C.wood, [0, 0.4, 0]), box(1.5, 1, 0.04, C.cloth, [0, 0.98, 0]), box(1.5, 0.12, 0.05, C.red, [0, 1.2, 0.02]), box(1.5, 0.12, 0.05, C.teal, [0, 0.85, 0.02]));
    case "BLD_KITCHEN": return grp(box(1.9, 0.9, 0.9, C.stonePale, [0, 0.45, 0]), box(2, 0.1, 1, C.wood, [0, 0.95, 0]), cyl(0.28, 0.24, 0.3, 0x2b3a4a, [-0.5, 1.15, 0], undefined, 8), box(0.5, 0.3, 0.1, mat(0xff7a2e, { emissive: 0xff5a1a, ei: 1 }), [-0.5, 0.4, 0.46]), cyl(0.2, 0.2, 0.04, C.white, [0.5, 1.02, 0], undefined, 8), cyl(0.14, 0.18, 0.9, C.stone, [0.8, 1.45, -0.3], undefined, 6));
    case "BLD_BENCH": return grp(box(1.8, 0.1, 0.5, C.woodPale, [0, 0.5, 0]), box(1.8, 0.5, 0.08, C.woodPale, [0, 0.85, -0.22], [-0.15, 0, 0]), post(0.5, [-0.8, 0.25, 0]), post(0.5, [0.8, 0.25, 0]));
    case "BLD_STALL": return grp(box(1.9, 0.8, 1, C.woodPale, [0, 0.4, 0.3]), post(2.2, [-0.9, 1.1, -0.8]), post(2.2, [0.9, 1.1, -0.8]), post(2.2, [-0.9, 1.1, 0.8]), post(2.2, [0.9, 1.1, 0.8]), box(2.2, 0.1, 2.1, C.red, [0, 2.25, 0], [0.12, 0, 0]), box(0.7, 0.1, 2.12, C.white, [0, 2.27, 0], [0.12, 0, 0]), ball(0.16, C.ember, [-0.5, 0.95, 0.3]), ball(0.16, C.yellow, [0, 0.95, 0.4]), ball(0.16, 0x5b6ee1, [0.5, 0.95, 0.3]));
    case "BLD_BOARD": return grp(post(1.6, [0, 0.8, 0]), box(0.9, 0.7, 0.08, C.woodPale, [0, 1.3, 0.08]), box(0.3, 0.3, 0.02, C.white, [-0.15, 1.35, 0.13]), box(0.25, 0.2, 0.02, C.yellow, [0.2, 1.2, 0.13]));
    case "DEC_PATH": return grp(box(0.96, 0.08, 0.96, C.stonePale, [0, 0.04, 0]), box(0.4, 0.1, 0.4, C.stone, [-0.2, 0.05, 0.2]), box(0.35, 0.1, 0.35, 0xb3babf, [0.22, 0.05, -0.2]));
    case "DEC_LANTERN_01": return lamp(0xffd27a);
    case "DEC_FENCE": return grp(post(0.8, [-0.4, 0.4, 0]), post(0.8, [0.4, 0.4, 0]), box(1, 0.1, 0.08, C.woodPale, [0, 0.6, 0]), box(1, 0.1, 0.08, C.woodPale, [0, 0.3, 0]));
    case "DEC_FLOWERS": return grp(box(0.9, 0.12, 0.9, C.soil, [0, 0.06, 0]), ...[0, 1, 2, 3, 4].map((i) => place(flower([C.red, C.yellow, C.white, 0xb48cff, 0xff9fb0][i]), [Math.cos(i * 1.26) * 0.28, 0.1, Math.sin(i * 1.26) * 0.28])));
    case "DEC_STATUE": return grp(box(0.8, 0.3, 0.8, C.stone, [0, 0.15, 0]), box(0.45, 1, 0.35, C.obsidian, [0, 0.8, 0]), ball(0.28, C.obsidian, [0, 1.5, 0]), ball(0.07, mat(C.white, { emissive: 0xffffff, ei: 0.6 }), [0.08, 1.55, 0.25]), box(0.9, 0.12, 0.12, C.obsidian, [0, 1.05, 0], [0, 0, 0.5]));
    case "DEC_GLOWLAMP": return grp(post(1, [0, 0.5, 0]), cyl(0.25, 0.25, 0.45, mat(0x7be0d2, { emissive: 0x49e0c8, ei: 1.1, opacity: 0.85 }), [0, 1.2, 0], undefined, 8), cyl(0.27, 0.27, 0.06, C.wood, [0, 1.45, 0], undefined, 8));
    case "DEC_CORAL": return grp(box(0.9, 0.14, 0.9, C.sand, [0, 0.07, 0]), place(makeDecor("coral", 0), [-0.2, 0.1, 0]), place(makeDecor("coral", 1), [0.25, 0.1, 0.2]), ball(0.14, C.stonePale, [0.2, 0.2, -0.28]));
    case "DEC_EMBERLAMP": return grp(cyl(0.3, 0.36, 0.3, C.copper, [0, 0.15, 0], undefined, 7), place(crystal(C.ember, 1.2), [0, 0.25, 0]));
    case "DEC_MOONGARDEN": return grp(torus(0.4, 0.07, C.white, [0, 0.07, 0], [Math.PI / 2, 0, 0]), place(makeNode("moonbloom", true), [0, 0, 0]), place(makeNode("moonbloom", true), [0.2, 0, 0.15]));
    case "DEC_GARLAND": return grp(post(2, [-0.45, 1, 0]), post(2, [0.45, 1, 0]), ...[0, 1, 2, 3, 4].map((i) => cone(0.12, 0.22, [C.red, C.yellow, C.teal, 0xb48cff, C.white][i], [-0.36 + i * 0.18, 1.75 - Math.sin((i / 4) * Math.PI) * 0.15, 0], [Math.PI, 0, 0], 4)));
    default: return box(0.8, 0.8, 0.8, C.woodPale, [0, 0.4, 0]);
  }
}

/* ───────────────────────── Characters and creatures ───────────────────────── */

export interface Character { root: THREE.Group; armL: THREE.Object3D; armR: THREE.Object3D; legL: THREE.Object3D; legR: THREE.Object3D; body: THREE.Object3D; head: THREE.Object3D; tool: THREE.Group }
function hatModel(hat: string): THREE.Object3D | null {
  switch (hat) {
    case "straw": return grp(cyl(0.62, 0.62, 0.05, 0xe8d08a, [0, 0.3, 0], undefined, 10), cyl(0.3, 0.34, 0.28, 0xe8d08a, [0, 0.44, 0], undefined, 8), cyl(0.345, 0.345, 0.07, C.red, [0, 0.36, 0], undefined, 8));
    case "bandana": return grp(cyl(0.37, 0.39, 0.16, C.red, [0, 0.2, 0], undefined, 8), box(0.12, 0.3, 0.05, C.red, [-0.3, 0.05, -0.28], [0, 0, 0.5]));
    case "flower": return grp(torus(0.33, 0.06, C.leaf, [0, 0.26, 0], [Math.PI / 2, 0, 0]), ...[0, 1, 2, 3, 4, 5].map((i) => ball(0.09, [C.red, C.yellow, C.white][i % 3], [Math.cos(i * 1.05) * 0.33, 0.3, Math.sin(i * 1.05) * 0.33])));
    case "explorer": return grp(cyl(0.6, 0.6, 0.05, 0x9c7a4b, [0, 0.28, 0], undefined, 10), cyl(0.3, 0.36, 0.3, 0x9c7a4b, [0, 0.44, 0], undefined, 8), cyl(0.37, 0.37, 0.06, C.woodDark, [0, 0.33, 0], undefined, 8));
    case "captain": return grp(cyl(0.4, 0.36, 0.22, 0x1d3557, [0, 0.36, 0], undefined, 8), box(0.5, 0.04, 0.3, 0x1d3557, [0, 0.27, 0.3]), box(0.16, 0.12, 0.03, C.yellow, [0, 0.38, 0.38]));
    case "crown": return grp(cyl(0.34, 0.34, 0.16, mat(C.yellow, { emissive: C.yellow, ei: 0.4 }), [0, 0.32, 0], undefined, 8), ...[0, 1, 2, 3, 4].map((i) => cone(0.08, 0.2, mat(C.yellow, { emissive: C.yellow, ei: 0.4 }), [Math.cos(i * 1.256) * 0.3, 0.48, Math.sin(i * 1.256) * 0.3], undefined, 4)), ball(0.07, mat(C.rune, { emissive: C.rune, ei: 1 }), [0, 0.36, 0.34]));
    default: return null;
  }
}
/** Chunky, friendly proportions: big head, short limbs. Limbs pivot at the shoulder/hip so they can swing. */
export function makeCharacter(colors: { skin: number; hair: number; shirt: number; hat: string }): Character {
  const limb = (c: number, len: number, w: number, p: V3) => { const pivot = new THREE.Group(); pivot.position.set(...p); pivot.add(box(w, len, w, c, [0, -len / 2, 0])); return pivot; };
  const body = grp(box(0.62, 0.62, 0.4, colors.shirt, [0, 0.95, 0]), box(0.64, 0.14, 0.42, C.ink, [0, 0.62, 0]));
  const head = grp(ball(0.36, colors.skin, [0, 0, 0], 1), ball(0.38, colors.hair, [0, 0.08, -0.06], 1, [1, 0.85, 1]), ball(0.045, 0x1b1b1b, [0.13, 0.02, 0.33]), ball(0.045, 0x1b1b1b, [-0.13, 0.02, 0.33]), ball(0.05, 0xff9fb0, [0.22, -0.08, 0.28]), ball(0.05, 0xff9fb0, [-0.22, -0.08, 0.28]));
  head.position.set(0, 1.62, 0);
  const h = hatModel(colors.hat); if (h) head.add(h);
  const armL = limb(colors.skin, 0.55, 0.16, [-0.4, 1.22, 0]), armR = limb(colors.skin, 0.55, 0.16, [0.4, 1.22, 0]);
  armL.add(box(0.18, 0.2, 0.18, colors.shirt, [0, -0.1, 0])); armR.add(box(0.18, 0.2, 0.18, colors.shirt, [0, -0.1, 0]));
  const legL = limb(C.ink, 0.55, 0.2, [-0.16, 0.56, 0]), legR = limb(C.ink, 0.55, 0.2, [0.16, 0.56, 0]);
  const tool = new THREE.Group(); tool.position.set(0, -0.55, 0.05); armR.add(tool);
  const root = grp(body, head, armL, armR, legL, legR);
  return { root, armL, armR, legL, legR, body, head, tool };
}
export const avatarColors = (a: Avatar) => ({ skin: SKIN_TONES[a.skin], hair: HAIR_COLORS[a.hair], shirt: SHIRT_COLORS[a.shirt], hat: a.hat });
export function makeTool(kind: string): THREE.Object3D {
  switch (kind) {
    case "axe": return grp(cyl(0.04, 0.04, 0.8, C.wood, [0, 0, 0.3], [Math.PI / 2, 0, 0], 5), box(0.06, 0.3, 0.22, C.stonePale, [0, 0.08, 0.62]));
    case "pick": return grp(cyl(0.04, 0.04, 0.8, C.wood, [0, 0, 0.3], [Math.PI / 2, 0, 0], 5), box(0.06, 0.6, 0.1, C.stonePale, [0, 0, 0.66]));
    case "rod": return grp(cyl(0.02, 0.035, 1.8, C.woodPale, [0, 0.3, 0.75], [1.1, 0, 0], 5));
    case "can": return grp(cyl(0.14, 0.14, 0.24, 0x4aa3ff, [0, -0.05, 0.15], undefined, 7), cyl(0.03, 0.03, 0.3, 0x4aa3ff, [0, 0.02, 0.36], [1, 0, 0], 5));
    default: return grp();
  }
}
export function makeCreature(kind: string): THREE.Object3D {
  switch (kind) {
    case "crab": return grp(ball(0.22, 0xff6b57, [0, 0.16, 0], 0, [1.3, 0.6, 1]), ball(0.08, 0xff6b57, [0.3, 0.2, 0.12]), ball(0.08, 0xff6b57, [-0.3, 0.2, 0.12]), ball(0.035, 0x1b1b1b, [0.08, 0.3, 0.14]), ball(0.035, 0x1b1b1b, [-0.08, 0.3, 0.14]));
    case "gull": return grp(ball(0.2, C.white, [0, 0, 0], 0, [1, 0.8, 1.5]), box(0.9, 0.04, 0.26, C.stonePale, [0, 0.04, 0]), cone(0.05, 0.16, C.yellow, [0, 0, 0.34], [Math.PI / 2, 0, 0], 4));
    case "butterfly": return grp(box(0.3, 0.02, 0.22, mat(0xffb347, { side: THREE.DoubleSide }), [0.15, 0, 0], [0, 0, 0.5]), box(0.3, 0.02, 0.22, mat(0xff7a8a, { side: THREE.DoubleSide }), [-0.15, 0, 0], [0, 0, -0.5]), box(0.04, 0.04, 0.24, C.ink));
    case "tuftail": return grp(ball(0.2, 0xb5651d, [0, 0.2, 0], 0, [1, 1, 1.3]), ball(0.14, 0xb5651d, [0, 0.36, 0.22]), ball(0.2, 0xe8a05a, [0, 0.42, -0.3], 0, [0.8, 1.4, 0.8]), ball(0.03, 0x1b1b1b, [0.07, 0.4, 0.33]), ball(0.03, 0x1b1b1b, [-0.07, 0.4, 0.33]));
    case "frog": return grp(ball(0.16, 0x6bcb77, [0, 0.12, 0], 0, [1.2, 0.8, 1.2]), ball(0.06, 0x6bcb77, [0.08, 0.26, 0.08]), ball(0.06, 0x6bcb77, [-0.08, 0.26, 0.08]), ball(0.025, 0x1b1b1b, [0.08, 0.29, 0.12]), ball(0.025, 0x1b1b1b, [-0.08, 0.29, 0.12]));
    case "lizard": case "gecko": { const c = kind === "gecko" ? mat(0xff8a3d, { emissive: 0xff8a3d, ei: 0.35 }) : mat(0x8a9a6b); return grp(ball(0.12, c, [0, 0.08, 0], 0, [1, 0.6, 2.4]), ball(0.09, c, [0, 0.1, 0.3]), cone(0.05, 0.4, c, [0, 0.07, -0.42], [-Math.PI / 2, 0, 0], 4)); }
    case "turtle": return grp(ball(0.45, 0x5d9c6b, [0, 0.22, 0], 0, [1.1, 0.55, 1.3]), ball(0.16, 0x9bd08a, [0, 0.2, 0.6]), box(0.3, 0.06, 0.2, 0x9bd08a, [0.5, 0.08, 0.3]), box(0.3, 0.06, 0.2, 0x9bd08a, [-0.5, 0.08, 0.3]), ball(0.03, 0x1b1b1b, [0.07, 0.24, 0.72]), ball(0.03, 0x1b1b1b, [-0.07, 0.24, 0.72]));
    case "firefly": return grp(ball(0.09, mat(0xe8ff9a, { emissive: 0xd6ff5a, ei: 2 }), [0, 0, 0]));
    default: return ball(0.2, C.red);
  }
}
/** Translucent copy of a model used as the build-mode preview. */
export function ghostify(o: THREE.Object3D, ok: boolean) {
  const m = new THREE.MeshBasicMaterial({ color: ok ? 0x4ade80 : 0xff5d73, transparent: true, opacity: 0.55, depthWrite: false });
  o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { (c as THREE.Mesh).material = m; c.castShadow = false; } else if ((c as THREE.Sprite).isSprite) c.visible = false; });
  return m;
}
