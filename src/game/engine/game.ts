import * as THREE from "three";
import { G, type Prompt } from "../core/store";
import { beacon, position, send } from "../core/api";
import { GameAudio } from "./audio";
import { Input } from "./input";
import { IslandView, biomeColors, type Target } from "./island";
import { avatarColors, ball, box, cone, cyl, ghostify, grp, makeBoat, makeCharacter, makeStructure, makeTool, mat, textSprite, type Character } from "./assets";
import { CROPS, NPCS, QUESTS, MAIN_QUESTS, STRUCTURES, gameHour, isNight, weatherAt } from "@/shared/content";
import { ITEMS, itemName } from "@/shared/items";
import { currentObjective, footprint, gatherBlock, gatherSeconds, hasTool, placeBlock, plotInfo } from "@/shared/rules";
import { ISLANDS, NODE_TYPES, platformAt, terrainHeight, walkHeight, wallAt, zoneAt, SYMBOL_ORDER } from "@/shared/world";
import type { GameEvent, IslandId, Settings } from "@/shared/types";

type Anim = "idle" | "walk" | "run" | "gather" | "chop" | "mine" | "fish" | "cheer" | "sit" | "water";
interface Act { target: Target; dur: number; t: number; anim: Anim; done: () => void; sfx?: "chop" | "mine" | "gather" | "water"; sfxT: number }

const SKY: { h: number; top: number; bot: number; sun: number; sunI: number; amb: number }[] = [
  { h: 0, top: 0x16285c, bot: 0x35588f, sun: 0x9db8ff, sunI: 0.45, amb: 0.75 },
  { h: 5, top: 0x1c3168, bot: 0x4a6aa0, sun: 0x9db8ff, sunI: 0.45, amb: 0.75 },
  { h: 6.5, top: 0x6aa8e8, bot: 0xffc9a3, sun: 0xffc48a, sunI: 0.9, amb: 0.85 },
  { h: 9, top: 0x4fb6ff, bot: 0xc8eeff, sun: 0xfff3d6, sunI: 1.35, amb: 1.0 },
  { h: 16.5, top: 0x4fb6ff, bot: 0xc8eeff, sun: 0xfff3d6, sunI: 1.35, amb: 1.0 },
  { h: 18.5, top: 0x7a7fd6, bot: 0xffb38a, sun: 0xff9d6a, sunI: 0.95, amb: 0.85 },
  { h: 20, top: 0x1c3168, bot: 0x4a6aa0, sun: 0x9db8ff, sunI: 0.5, amb: 0.75 },
  { h: 24, top: 0x16285c, bot: 0x35588f, sun: 0x9db8ff, sunI: 0.45, amb: 0.75 },
];

export class Game {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  /** Everything lives in this group. Its Z axis is flipped so game coordinates (X east, Z north) match the map on screen. */
  world = new THREE.Group();
  camera = new THREE.PerspectiveCamera(55, 1, 0.3, 1500);
  audio = new GameAudio();
  input: Input;
  view: IslandView | null = null;
  private clock = new THREE.Clock();
  private raf = 0; private disposed = false; private t = 0;
  private sun = new THREE.DirectionalLight(0xffffff, 1.3); private hemi = new THREE.HemisphereLight(0xffffff, 0x88aa77, 1);
  private glow = new THREE.PointLight(0xffd9a0, 0, 16, 1.6);
  private sky!: THREE.Mesh; private skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
  private water!: THREE.Mesh; private waterBase!: Float32Array;
  private cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false });
  private stars!: THREE.Points; private clouds = new THREE.Group(); private rain: THREE.LineSegments | null = null;
  private ch!: Character; private toolKind = "";
  private p = { x: 0, z: 0, y: 0, rot: 0, anim: "idle" as Anim, animT: 0, moved: 0 };
  private cam = { yaw: Math.PI, pitch: 0.5, dist: 8.5, tx: 0, ty: 0, tz: 0 };
  private target: Target | null = null; private act: Act | null = null; private cooldown = 0;
  private ring: THREE.Mesh; private beaconObj: THREE.Group; private hintArrows: THREE.Sprite[] = [];
  private slow = 0; private syncDue = true; private lastSyncAt = 0; private unsub: () => void;
  private fog = new Map<string, Uint8Array>(); private fogDirty = false; private saveT = 0; private lastSaved = { x: 0, z: 0 };
  private discovering = new Set<string>();
  private settings: Settings;
  // build mode
  private ghost: THREE.Object3D | null = null; private ghostMat: THREE.MeshBasicMaterial | null = null; private ghostType = ""; private bcell = { x: 0, z: 0, rot: 0, key: "" };
  private editBox: THREE.Mesh;
  // fishing
  private fish = { vel: 0, zoneT: 0, zoneFrom: 0.5, zoneTo: 0.5, zoneK: 1, out: 0, left: false, biteUntil: 0 }; private bobber: THREE.Object3D;
  // sea
  private seaG: THREE.Group | null = null; private seaBoat: THREE.Object3D | null = null; private seaDest: THREE.Object3D | null = null; private seaFrom: THREE.Object3D | null = null;
  private seaEv = new Map<number, THREE.Object3D>(); private seaPending = new Set<number>(); private arriving = false; private streaks: THREE.Mesh[] = [];
  private frames = 0; private fpsT = 0; private celebrate = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.settings = G.state.player.settings;
    const q = this.settings.quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q !== "low", powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.fog = new THREE.Fog(0xc8eeff, 90, 520);
    this.world.scale.z = -1; this.scene.add(this.world);
    this.world.add(this.hemi, this.sun, this.sun.target, this.glow, this.clouds);
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
    this.sun.shadow.bias = -0.0015;
    this.buildSky(); this.buildWater();
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, depthWrite: false }));
    this.ring.rotation.x = Math.PI / 2; this.ring.visible = false; this.world.add(this.ring);
    this.beaconObj = grp(cyl(0.7, 0.7, 40, new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.22, depthWrite: false }) as unknown as THREE.Material, [0, 20, 0], undefined, 10), cone(0.5, 0.9, new THREE.MeshBasicMaterial({ color: 0xffc93c }) as unknown as THREE.Material, [0, 3.4, 0], [Math.PI, 0, 0], 4));
    this.beaconObj.traverse((o) => { o.castShadow = false; }); this.beaconObj.visible = false; this.world.add(this.beaconObj);
    for (let i = 0; i < 4; i++) { const s = textSprite("▼", 0.7, { fg: "#ffc93c" }); s.visible = false; this.world.add(s); this.hintArrows.push(s); }
    this.editBox = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.5, depthWrite: false }));
    this.editBox.visible = false; this.world.add(this.editBox);
    this.bobber = grp(ball(0.14, 0xff5d73, [0, 0.1, 0]), ball(0.1, 0xffffff, [0, 0.2, 0])); this.bobber.visible = false; this.world.add(this.bobber);
    this.makePlayer();
    this.input = new Input(canvas, this.settings.keys, { key: (a, c) => this.onKey(a, c), tap: () => this.onTap(), any: () => this.audio.unlock() });
    this.audio.setVolumes(this.settings);
    this.applyQuality();
    position.get = () => (G.ui.mode === "island" && this.view ? { x: this.p.x, z: this.p.z } : undefined);
    G.onEvents = (ev) => this.onEvents(ev);
    this.unsub = G.subscribe(() => { this.syncDue = true; });
    window.addEventListener("resize", this.resize);
    document.addEventListener("visibilitychange", this.onHide);
    window.addEventListener("pagehide", this.onHide);
    this.resize();
    for (const [k, v] of Object.entries(G.state.player.fog)) this.fog.set(k, hexToBits(v));
  }

  /* ───────────────────────── Setup ───────────────────────── */

  private buildSky() {
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 20, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: "varying vec3 vp; void main(){ vp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 bot; varying vec3 vp; void main(){ float h = clamp(normalize(vp).y * 1.6 + 0.08, 0.0, 1.0); gl_FragColor = vec4(mix(bot, top, pow(h, 0.7)), 1.0); }",
    }));
    this.world.add(this.sky);
    const pos = new Float32Array(300 * 3);
    for (let i = 0; i < 300; i++) { const a = Math.random() * 6.283, e = Math.random() * 1.3 + 0.12; pos.set([Math.cos(a) * Math.cos(e) * 1100, Math.sin(e) * 1100, Math.sin(a) * Math.cos(e) * 1100], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.world.add(this.stars);
    const cm = this.cloudMat;
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Group();
      for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(14 + Math.random() * 10, 0), cm); b.position.set(k * 16 - 16, Math.random() * 5, Math.random() * 8); b.scale.y = 0.45; c.add(b); }
      c.position.set((Math.random() - 0.5) * 900, 150 + Math.random() * 60, (Math.random() - 0.5) * 900); this.clouds.add(c);
    }
  }
  private buildWater() {
    const g = new THREE.PlaneGeometry(1800, 1800, 60, 60); g.rotateX(-Math.PI / 2);
    this.waterBase = (g.attributes.position.array as Float32Array).slice();
    this.water = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x35b8c9, transparent: true, opacity: 0.8, flatShading: true }));
    this.water.receiveShadow = true; this.water.renderOrder = 2; this.world.add(this.water);
  }
  private makePlayer() {
    if (this.ch) this.ch.root.removeFromParent();
    this.ch = makeCharacter(avatarColors(G.state.player.avatar));
    this.ch.root.traverse((o) => { o.castShadow = true; });
    this.world.add(this.ch.root); this.toolKind = "";
  }
  refreshAvatar() { const pos = this.ch.root.position.clone(), r = this.ch.root.rotation.y; this.makePlayer(); this.ch.root.position.copy(pos); this.ch.root.rotation.y = r; }
  private setTool(kind: string) { if (kind === this.toolKind) return; this.toolKind = kind; this.ch.tool.clear(); if (kind) this.ch.tool.add(makeTool(kind)); }

  applySettings(s: Settings) {
    const rebuild = s.quality !== this.settings.quality;
    this.settings = s; this.input.bindings = s.keys; this.audio.setVolumes(s);
    this.applyQuality();
    if (rebuild && this.view) { const id = this.view.id; this.loadIsland(id, false); }
  }
  private applyQuality() {
    const q = this.settings.quality, dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(q === "low" ? Math.min(dpr, 1) : q === "medium" ? Math.min(dpr, 1.5) : Math.min(dpr, 2));
    this.renderer.shadowMap.enabled = q === "high"; this.sun.castShadow = q === "high";
    (this.scene.fog as THREE.Fog).far = q === "low" ? 380 : 560;
    this.resize();
  }
  private resize = () => {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix();
  };
  private onHide = () => { if (document.visibilityState === "hidden" || !document.hasFocus()) this.savePos(true); };

  start() {
    const s = G.state.player;
    if (s.voyage) this.enterSea();
    else {
      this.loadIsland(s.island, false);
      const def = ISLANDS[s.island], pos = s.pos && walkHeight(def, s.pos.x, s.pos.z, s.flags) !== null && !wallAt(def, s.pos.x, s.pos.z, s.flags, 0.4) ? s.pos : def.spawn;
      this.place(pos.x, pos.z);
    }
    this.clock.start();
    const loop = () => { if (this.disposed) return; this.raf = requestAnimationFrame(loop); this.frame(); };
    loop();
  }
  dispose() {
    this.disposed = true; cancelAnimationFrame(this.raf); this.savePos(true);
    this.unsub(); this.input.dispose(); this.audio.dispose(); this.view?.dispose();
    window.removeEventListener("resize", this.resize); document.removeEventListener("visibilitychange", this.onHide); window.removeEventListener("pagehide", this.onHide);
    G.onEvents = null; position.get = () => undefined;
    this.renderer.dispose();
  }

  private loadIsland(id: IslandId, toSpawn: boolean) {
    this.view?.dispose();
    this.view = new IslandView(id, this.settings.quality);
    this.world.add(this.view.group);
    (this.water.material as THREE.MeshLambertMaterial).color.setHex(biomeColors(this.view.def.biome).water);
    this.water.position.set(this.view.def.size / 2, 0, this.view.def.size / 2);
    this.view.sync(G.state, G.now());
    if (toSpawn) { const sp = this.view.def.spawn; this.place(sp.x, sp.z); this.cam.yaw = Math.PI; }
    if (!this.fog.has(id)) this.fog.set(id, new Uint8Array(256));
    this.ch.root.visible = true;
    this.zone = "";
  }
  private zone = "";
  private place(x: number, z: number) {
    this.p.x = x; this.p.z = z; this.p.y = walkHeight(this.view!.def, x, z, G.state.player.flags) ?? 0;
    this.cam.tx = x; this.cam.ty = this.p.y + 1.4; this.cam.tz = z; this.lastSaved = { x, z };
  }

  /* ───────────────────────── Main loop ───────────────────────── */

  private frame() {
    const dt = Math.min(0.1, this.clock.getDelta());
    this.t += dt; this.frames++; this.fpsT += dt;
    if (this.fpsT >= 1) { G.live.fps = this.frames / this.fpsT; this.frames = 0; this.fpsT = 0; }
    const now = G.now();
    this.updateSky(now, dt);
    if (G.ui.mode === "sea") this.updateSea(dt, now);
    else if (this.view) {
      if (this.syncDue || now - this.lastSyncAt > 2000) { this.view.sync(G.state, now); this.syncDue = false; this.lastSyncAt = now; }
      this.updatePlayer(dt);
      this.view.update(dt, this.t, this.p.x, this.p.z, isNight(now), this.settings.reducedMotion);
      this.updateAction(dt);
      this.updateFishing(dt, now);
      this.updateBuild();
      this.slow -= dt;
      if (this.slow <= 0) { this.slow = 0.15; this.updateTarget(now); this.updateGuides(); this.checkWorld(); }
      this.updateHazards();
      this.saveT += dt; if (this.saveT > 25) { this.saveT = 0; this.savePos(false); }
    }
    this.animate(dt);
    this.updateCamera(dt);
    this.updateWater();
    this.renderer.render(this.scene, this.camera);
  }

  private updateSky(now: number, dt: number) {
    const h = gameHour(now); let i = 0; while (i < SKY.length - 2 && SKY[i + 1].h <= h) i++;
    const a = SKY[i], b = SKY[i + 1], k = (h - a.h) / (b.h - a.h), w = weatherAt(now), dim = w === "rain" ? 0.72 : w === "cloudy" ? 0.9 : 1;
    const top = this.skyU.top.value.setHex(a.top).lerp(tmpC.setHex(b.top), k), bot = this.skyU.bot.value.setHex(a.bot).lerp(tmpC.setHex(b.bot), k);
    if (dim < 1) { top.lerp(tmpC.setHex(0x8e9db0), 1 - dim + 0.1); bot.lerp(tmpC.setHex(0xb7c2cc), 1 - dim + 0.1); }
    (this.scene.fog as THREE.Fog).color.copy(bot);
    this.sun.color.setHex(a.sun).lerp(tmpC.setHex(b.sun), k); this.sun.intensity = (a.sunI + (b.sunI - a.sunI) * k) * dim * 2.3;
    this.hemi.intensity = (a.amb + (b.amb - a.amb) * k) * dim * 2.5; this.hemi.color.copy(top).lerp(tmpC.setHex(0xffffff), 0.6); this.hemi.groundColor.setHex(0x7a8f6a);
    const night = h < 5.5 || h >= 19.5, ang = ((h - 6) / 12) * Math.PI;
    const cx = G.ui.mode === "sea" ? 0 : this.p.x, cz = G.ui.mode === "sea" ? 0 : this.p.z;
    const sx = night ? 0.4 : Math.cos(ang), sy = night ? 0.8 : Math.max(0.25, Math.sin(ang));
    this.sun.position.set(cx + sx * 80, sy * 90 + 10, cz + 45); this.sun.target.position.set(cx, 0, cz);
    (this.stars.material as THREE.PointsMaterial).opacity += ((night && w !== "rain" ? 0.9 : 0) - (this.stars.material as THREE.PointsMaterial).opacity) * Math.min(1, dt * 2);
    this.glow.intensity += ((night ? 30 : 0) - this.glow.intensity) * Math.min(1, dt * 2);
    this.sky.position.set(cx, 0, cz); this.stars.position.set(cx, 0, cz);
    if (!this.settings.reducedMotion) this.clouds.children.forEach((c) => { c.position.x += dt * 2; if (c.position.x > 600) c.position.x = -600; });
    this.cloudMat.color.setScalar(night ? 0.35 : dim);
    this.audio.isNight = night; this.audio.atSea = G.ui.mode === "sea";
    const wantRain = w === "rain" && !this.settings.reducedMotion && this.settings.quality !== "low";
    if (wantRain && !this.rain) {
      const n = 700, pos = new Float32Array(n * 6);
      for (let j = 0; j < n; j++) { const x = (Math.random() - 0.5) * 60, y = Math.random() * 30, z = (Math.random() - 0.5) * 60; pos.set([x, y, z, x + 0.12, y + 0.9, z], j * 6); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xe4f3ff, transparent: true, opacity: 0.55, depthWrite: false })); this.world.add(this.rain);
    } else if (!wantRain && this.rain) { this.world.remove(this.rain); this.rain.geometry.dispose(); this.rain = null; }
    if (this.rain) {
      const pa = this.rain.geometry.attributes.position as THREE.BufferAttribute;
      for (let j = 0; j < pa.count; j += 2) { let y = pa.getY(j) - dt * 26; if (y < 0) y += 30; pa.setY(j, y); pa.setY(j + 1, y + 0.9); }
      pa.needsUpdate = true; this.rain.position.set(this.cam.tx, 0, this.cam.tz);
    }
  }
  private updateWater() {
    if (this.settings.reducedMotion || this.settings.quality === "low") return;
    const pa = this.water.geometry.attributes.position as THREE.BufferAttribute, b = this.waterBase, t = this.t;
    for (let i = 0; i < pa.count; i++) { const x = b[i * 3], z = b[i * 3 + 2]; pa.setY(i, Math.sin(x * 0.05 + t * 0.9) * 0.1 + Math.cos(z * 0.06 + t * 0.7) * 0.1); }
    pa.needsUpdate = true;
  }

  /* ───────────────────────── Player and camera ───────────────────────── */

  private updatePlayer(dt: number) {
    const v = this.view!, def = v.def, flags = G.state.player.flags, p = this.p;
    const m = G.busy || G.ui.fishing ? { x: 0, y: 0, run: false } : this.input.move();
    const moving = Math.hypot(m.x, m.y) > 0.15;
    if (moving && this.act && this.act.t > 0.25) this.cancelAct();
    if (moving && !this.act) {
      const fx = -Math.sin(this.cam.yaw), fz = -Math.cos(this.cam.yaw), rx = fz, rz = -fx;
      let dx = fx * m.y + rx * m.x, dz = fz * m.y + rz * m.x; const len = Math.hypot(dx, dz); dx /= len; dz /= len;
      const wade = terrainHeight(def, p.x, p.z) < -0.15 && !platformAt(def, p.x, p.z, flags);
      const speed = (m.run ? 8.2 : 5.2) * Math.min(1, Math.hypot(m.x, m.y) + 0.2) * (wade ? 0.62 : 1), step = speed * dt;
      const can = (x: number, z: number) => walkHeight(def, x, z, flags) !== null && !wallAt(def, x, z, flags, 0.35) && !this.blocked(x, z);
      const nx = p.x + dx * step, nz = p.z + dz * step;
      if (can(nx, nz)) { p.x = nx; p.z = nz; } else if (can(nx, p.z)) p.x = nx; else if (can(p.x, nz)) p.z = nz;
      let dr = Math.atan2(dx, dz) - p.rot; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI;
      p.rot += dr * Math.min(1, dt * 12);
      p.anim = m.run ? "run" : "walk"; p.moved += step;
      if (G.ui.hint === "move" && p.moved > 4) G.set({ hint: null });
    } else if (!this.act && !G.ui.fishing && this.celebrate <= 0) p.anim = "idle";
    const y = walkHeight(def, p.x, p.z, flags) ?? p.y;
    p.y += (Math.max(y, -0.75) - p.y) * Math.min(1, dt * 14);
    G.live.x = p.x; G.live.z = p.z; G.live.heading = p.rot; G.live.camYaw = this.cam.yaw;
    // fog of war: reveal the 16×16 map cell we are in and its neighbours
    const bits = this.fog.get(def.id)!, cx = Math.floor((p.x / def.size) * 16), cz = Math.floor((p.z / def.size) * 16);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const ix = cx + a, iz = cz + b; if (ix >= 0 && iz >= 0 && ix < 16 && iz < 16 && !bits[iz * 16 + ix]) { bits[iz * 16 + ix] = 1; this.fogDirty = true; } }
    const zn = zoneAt(def, p.x, p.z)?.name ?? def.name;
    if (zn !== this.zone) { this.zone = zn; G.set({ zone: zn }); }
  }
  fogBits(id: string) { return this.fog.get(id); }
  private blocked(x: number, z: number) {
    const v = this.view!, R = 0.38;
    for (const c of v.circles) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + R) ** 2) { if ((c.x - this.p.x) ** 2 + (c.z - this.p.z) ** 2 < (c.x - x) ** 2 + (c.z - z) ** 2) continue; return true; }
    for (const c of v.nodeCircles.values()) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + R) ** 2) { if ((c.x - this.p.x) ** 2 + (c.z - this.p.z) ** 2 < (c.x - x) ** 2 + (c.z - z) ** 2) continue; return true; }
    for (const r of v.rects) if (x > r.x0 - R && x < r.x1 + R && z > r.z0 - R && z < r.z1 + R) { if (this.p.x > r.x0 - R && this.p.x < r.x1 + R && this.p.z > r.z0 - R && this.p.z < r.z1 + R) continue; return true; }
    for (const t of v.targets) if (t.kind === "npc" && (t.x - x) ** 2 + (t.z - z) ** 2 < 0.7 ** 2 && (t.x - this.p.x) ** 2 + (t.z - this.p.z) ** 2 >= (t.x - x) ** 2 + (t.z - z) ** 2) return true;
    return false;
  }

  private animate(dt: number) {
    const p = this.p, c = this.ch, t = (p.animT += dt), sea = G.ui.mode === "sea";
    if (this.celebrate > 0) { this.celebrate -= dt; p.anim = "cheer"; }
    const a: Anim = sea ? "sit" : p.anim;
    let la = 0, ra = 0, ll = 0, rl = 0, bob = 0, raz = 0, laz = 0;
    if (a === "walk" || a === "run") { const f = a === "run" ? 13 : 9, s = Math.sin(t * f) * (a === "run" ? 0.9 : 0.6); la = s; ra = -s; ll = -s; rl = s; bob = Math.abs(Math.cos(t * f)) * 0.06; if (Math.sin(t * f) * Math.sin((t - dt) * f) < 0) this.audio.sfx("step"); }
    else if (a === "gather") { const s = Math.sin(t * 9); la = -1.1 + s * 0.3; ra = -1.1 - s * 0.3; bob = -0.18 + s * 0.03; }
    else if (a === "chop" || a === "mine") { const s = (t * 1.9) % 1; ra = s < 0.6 ? -2.6 * (s / 0.6) : -2.6 + 3.4 * ((s - 0.6) / 0.4); la = -0.4; }
    else if (a === "water") { ra = -1.2 + Math.sin(t * 6) * 0.15; raz = -0.2; }
    else if (a === "fish") { ra = -1.3 + Math.sin(t * 2) * 0.05; la = -0.9; }
    else if (a === "cheer") { la = ra = Math.PI; laz = 0.4; raz = -0.4; bob = Math.abs(Math.sin(t * 9)) * 0.3; }
    else if (a === "sit") { ll = rl = -1.4; la = ra = -0.5; bob = -0.35; }
    else { bob = Math.sin(t * 2) * 0.02; la = Math.sin(t * 1.5) * 0.06; ra = -la; }
    const k = Math.min(1, dt * 18);
    c.armL.rotation.x += (la - c.armL.rotation.x) * k; c.armR.rotation.x += (ra - c.armR.rotation.x) * k;
    c.armL.rotation.z += (laz - c.armL.rotation.z) * k; c.armR.rotation.z += (raz - c.armR.rotation.z) * k;
    c.legL.rotation.x += (ll - c.legL.rotation.x) * k; c.legR.rotation.x += (rl - c.legR.rotation.x) * k;
    if (!sea) { c.root.position.set(p.x, p.y + bob, p.z); c.root.rotation.y = p.rot; this.glow.position.set(p.x, p.y + 3, p.z); }
    this.setTool(a === "chop" ? "axe" : a === "mine" ? "pick" : a === "fish" ? "rod" : a === "water" ? "can" : "");
  }

  private updateCamera(dt: number) {
    const cam = this.cam, inp = this.input, s = this.settings.camSensitivity;
    if (!G.busy) {
      cam.yaw += inp.dragDX * 0.005 * s; cam.pitch += inp.dragDY * 0.004 * s * (this.settings.invertY ? -1 : 1);
      cam.dist += inp.wheel * 0.9;
    }
    inp.dragDX = inp.dragDY = inp.wheel = 0;
    cam.pitch = Math.min(1.3, Math.max(0.12, cam.pitch)); cam.dist = Math.min(G.ui.build ? 24 : 18, Math.max(4, cam.dist));
    const sea = G.ui.mode === "sea";
    const fx = sea ? G.live.sea.x : this.p.x, fy = sea ? 1.6 : this.p.y + 1.4, fz = sea ? 0 : this.p.z;
    const k = Math.min(1, dt * 9); cam.tx += (fx - cam.tx) * k; cam.ty += (fy - cam.ty) * k; cam.tz += (fz - cam.tz) * k;
    const dist = sea ? Math.max(cam.dist, 10) : cam.dist;
    const ox = Math.sin(cam.yaw) * Math.cos(cam.pitch), oy = Math.sin(cam.pitch), oz = Math.cos(cam.yaw) * Math.cos(cam.pitch);
    // Collision-aware: pull the camera in when terrain, walls or big scenery would hide the player.
    let d = dist;
    if (!sea && this.view) {
      const def = this.view.def, flags = G.state.player.flags;
      for (let i = 1; i <= 10; i++) {
        const q = (dist * i) / 10, x = cam.tx + ox * q, y = cam.ty + oy * q, z = cam.tz + oz * q;
        const ground = Math.max(terrainHeight(def, x, z), 0) + 0.5, w = wallAt(def, x, z, flags, 0.3);
        if (y < ground || (w && y < ground + w.h)) { d = Math.max(2.2, (dist * (i - 1)) / 10); break; }
      }
    }
    this.camDist += (d - this.camDist) * Math.min(1, dt * (d < this.camDist ? 20 : 4));
    const cx = cam.tx + ox * this.camDist, cz = cam.tz + oz * this.camDist; let cy = cam.ty + oy * this.camDist;
    if (!sea && this.view) cy = Math.max(cy, Math.max(terrainHeight(this.view.def, cx, cz), 0) + 0.6);
    this.camera.position.set(cx, cy, -cz); // game space → screen space (Z flipped)
    this.camera.lookAt(cam.tx, cam.ty, -cam.tz);
  }
  private camDist = 8.5;

  /* ───────────────────────── Interaction state machine ───────────────────────── */
  // Idle → Candidate (nearest valid target shows a prompt) → Focused (key pressed, validated) → Active (animation + progress)
  // → Completed (server applies the change) → Cooldown → Idle.

  private updateTarget(now: number) {
    if (G.busy || G.ui.build || G.ui.fishing || this.act) { if (!this.act) this.setPrompt(null, null); return; }
    const v = this.view!, p = this.p; let best: Target | null = null, bd = 1e9;
    for (const t of v.targets) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d <= t.range && d < bd) { best = t; bd = d; } }
    for (const c of v.creatures) {
      if (G.state.disc[`CRE_${c.kind}`] || !c.obj.visible) continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d <= 4.2 && d < bd - 1) { best = { key: `k:${c.kind}`, kind: "creature", id: c.kind, x: c.x, z: c.z, range: 5 }; bd = d; }
    }
    this.setPrompt(best, best ? this.describe(best, now) : null);
  }
  private setPrompt(t: Target | null, pr: Prompt | null) {
    this.target = t;
    this.ring.visible = !!t;
    if (t) { const y = Math.max(walkHeight(this.view!.def, t.x, t.z, G.state.player.flags) ?? 0, 0) + 0.12; this.ring.position.set(t.x, y, t.z); const r = t.kind === "npc" ? 0.7 : t.kind === "plot" && t.struct?.type === "PLOT_WILD" ? 1.4 : 0.9; this.ring.scale.set(r, r, 1); }
    const a = G.ui.prompt;
    if ((a?.key ?? "") + a?.verb + a?.note !== (pr?.key ?? "") + pr?.verb + pr?.note) G.set({ prompt: pr });
  }
  private preferredSeed: string | null = null;
  private seed(): string | null {
    const pack = G.state.inv.pack;
    if (this.preferredSeed && pack[this.preferredSeed]) return this.preferredSeed;
    const q = G.state.player.quick.find((i) => i && ITEMS[i]?.type === "Seed" && pack[i]);
    return q ?? Object.keys(pack).find((i) => ITEMS[i]?.type === "Seed") ?? null;
  }
  private describe(t: Target, now: number): Prompt {
    const s = G.state, f = s.player.flags;
    if (t.kind === "node") { const nt = NODE_TYPES[t.node!.type], b = gatherBlock(s, t.node!.type); return { key: t.key, name: nt.name, verb: nt.verb, note: b ?? undefined, blocked: !!b }; }
    if (t.kind === "npc") return { key: t.key, name: NPCS[t.npc!].name, verb: "Talk", icon: "💬" };
    if (t.kind === "crate") return { key: t.key, name: "Storage Crate", verb: "Open", icon: "📦" };
    if (t.kind === "station") return { key: t.key, name: itemName(t.struct!.type), verb: "Craft", icon: "🛠️" };
    if (t.kind === "creature") return { key: t.key, name: "Something is moving…", verb: "Look", icon: "👀" };
    if (t.kind === "fish") { const ok = hasTool(s, "rod") > 0; return { key: t.key, name: "Fishing spot", verb: "Fish", icon: "🎣", note: ok ? undefined : "You need a Fishing Rod (5 Wood + 3 Plant Fibre).", blocked: !ok }; }
    if (t.kind === "plot") {
      const st = t.struct!, i = plotInfo(s, st, now);
      if (!st.s?.prepared) return { key: t.key, name: "Overgrown plot", verb: "Prepare", icon: "🌱" };
      if (!st.s.crop) { const seed = this.seed(); return { key: t.key, name: "Empty plot", verb: "Plant", icon: "🌱", note: seed ? itemName(seed) : "You have no seeds. Ask Mira!", blocked: !seed }; }
      const c = CROPS[st.s.crop];
      if (i.ripe) return { key: t.key, name: c.name, verb: "Harvest", icon: "🧺" };
      const mins = Math.max(1, Math.ceil((c.growMs - i.progress) / (i.watered ? 1 : 0.4) / 60000));
      if (!i.watered) return { key: t.key, name: c.name, verb: "Water", icon: "💧", note: hasTool(s, "can") ? `Thirsty! About ${mins} min left if you don't water it.` : "You need Mira's watering can.", blocked: !hasTool(s, "can") };
      return { key: t.key, name: c.name, verb: "Check", icon: "⏳", note: `Growing nicely. About ${mins} min to go.` };
    }
    const sp = t.special!; let note: string | undefined, blocked = false;
    if (sp.kind === "trunk" && hasTool(s, "axe") < 2) { note = "Needs a Stone Axe (4 Wood + 5 Stone)."; blocked = true; }
    if (sp.id === "arch" && !hasTool(s, "dive")) { note = "Needs a Diving Kit."; blocked = true; }
    if (sp.kind === "chart" && !f.boatRepaired) { note = "Repair the boat first."; blocked = true; }
    if (sp.kind === "gate" && !f.symbolsSolved) { note = "Wake the four stones first."; blocked = true; }
    return { key: t.key, name: sp.name, verb: sp.verb, icon: sp.icon, note, blocked };
  }

  private onKey(action: string, code: string) {
    if (G.ui.phase !== "playing") return;
    if (code === "Escape") return this.escape();
    if (G.ui.mode === "sea") return;
    if (G.ui.build) {
      if (code === "KeyR") this.rotateBuild();
      else if (action === "interact" || code === "Enter") this.confirmBuild();
      else if (code === "KeyX" || code === "Delete") this.removeTarget();
      else if (action === "build") this.exitBuild();
      return;
    }
    if (G.busy) { if (PANEL_KEYS[action] && PANEL_KEYS[action] === G.ui.panel) G.close(); return; }
    if (action === "interact") return this.interact();
    if (/^Digit[1-5]$/.test(code)) return this.useQuick(Number(code.slice(5)) - 1);
    if (action === "build") { if (G.state.player.island !== "hearthhome") G.toast("You can only build on your home island, Hearthhome.", "warn"); else G.open("build"); return; }
    if (PANEL_KEYS[action]) { this.audio.sfx("open"); G.open(PANEL_KEYS[action]); }
  }
  private onTap() { if (G.ui.build) this.confirmBuild(); else if (!G.busy && G.ui.mode === "island") this.interact(); }
  escape() {
    if (G.ui.confirm) return G.set({ confirm: null });
    if (G.ui.cards.length) return G.nextCard();
    if (G.ui.panel || G.ui.dialogue) return G.close();
    if (G.ui.build) return this.exitBuild();
    if (G.ui.fishing) return this.stopFishing("cancel");
    if (this.act) return this.cancelAct();
    G.open("menu");
  }
  useQuick(i: number) {
    const item = G.state.player.quick[i], def = item ? ITEMS[item] : null;
    if (!item || !def) return;
    if (def.energy) { if (!G.state.inv.pack[item]) return G.toast(`You're out of ${def.name}.`, "warn"); void send("inv.use", { item }).then((r) => r.ok && this.audio.sfx("good")); }
    else if (def.type === "Seed") { this.preferredSeed = item; G.toast(`${def.name} will be planted next. Walk to an empty plot and press ${keyName(this.settings.keys.interact)}.`, "info", def.icon); }
    else G.toast(`${def.name}: ${def.desc}`, "info", def.icon);
  }

  private cancelAct() { this.act = null; G.live.progress = 0; this.p.anim = "idle"; }
  private begin(t: Target, dur: number, anim: Anim, done: () => void, sfx?: Act["sfx"]) {
    this.face(t.x, t.z); this.act = { target: t, dur, t: 0, anim, done, sfx, sfxT: 0 }; this.p.anim = anim; this.p.animT = 0;
  }
  private face(x: number, z: number) { this.p.rot = Math.atan2(x - this.p.x, z - this.p.z); }
  private updateAction(dt: number) {
    this.cooldown -= dt;
    const a = this.act; if (!a) return;
    a.t += dt; a.sfxT -= dt; G.live.progress = Math.min(1, a.t / a.dur);
    if (a.sfx && a.sfxT <= 0) { this.audio.sfx(a.sfx); a.sfxT = a.sfx === "gather" ? 0.4 : 0.53; }
    if (Math.hypot(a.target.x - this.p.x, a.target.z - this.p.z) > a.target.range + 1.5) return this.cancelAct();
    if (a.t >= a.dur) { this.act = null; G.live.progress = 0; this.p.anim = "idle"; this.cooldown = 0.3; a.done(); }
  }

  /** The interact key / action button. */
  interact() {
    this.audio.unlock();
    if (G.ui.mode !== "island") return;
    if (G.ui.fishing) return this.fishPress();
    if (this.act || this.cooldown > 0 || G.busy) return;
    const t = this.target, s = G.state;
    if (!t) return;
    const pr = this.describe(t, G.now());
    if (pr.blocked) { this.audio.sfx("error"); G.toast(pr.note ?? "You can't do that yet.", "warn"); return; }
    this.setPrompt(t, pr);
    switch (t.kind) {
      case "node": {
        const nt = NODE_TYPES[t.node!.type], anim: Anim = nt.tool === "axe" ? "chop" : nt.tool === "pick" ? "mine" : "gather";
        this.begin(t, gatherSeconds(s, t.node!.type, G.now()), anim, () => void send("gather", { nodeId: t.id }).then((r) => { if (r.ok) this.audio.sfx("pop"); }), anim === "gather" ? "gather" : anim);
        break;
      }
      case "npc": this.face(t.x, t.z); void send("npc.talk", { npc: t.npc }, { quiet: true }); this.audio.sfx("open"); G.set({ dialogue: { npc: t.npc! } }); break;
      case "crate": this.audio.sfx("open"); G.open("storage"); break;
      case "station": this.audio.sfx("open"); G.open("craft"); break;
      case "creature": void send("discover", { id: `CRE_${t.id}` }); break;
      case "fish": this.startFishing(t); break;
      case "plot": {
        const st = t.struct!, i = plotInfo(s, st, G.now());
        if (!st.s?.prepared) this.begin(t, 1.6, "gather", () => void send("farm.prepare", { id: st.id }).then((r) => r.ok && this.audio.sfx("place")), "gather");
        else if (!st.s.crop) this.begin(t, 0.8, "gather", () => void send("farm.plant", { id: st.id, seed: this.seed() }).then((r) => r.ok && this.audio.sfx("pop")));
        else if (i.ripe) this.begin(t, 1, "gather", () => void send("farm.harvest", { id: st.id }).then((r) => r.ok && this.audio.sfx("pop")), "gather");
        else if (!i.watered) this.begin(t, 1.3, "water", () => void send("farm.water", { id: st.id }), "water");
        else G.toast(pr.note ?? "Growing…");
        break;
      }
      case "special": this.special(t); break;
    }
  }
  private special(t: Target) {
    const sp = t.special!, go = (ok?: () => void) => void send("interact", { id: sp.id }).then((r) => { if (r.ok) ok?.(); });
    const read = () => G.card({ k: "text", title: sp.name, icon: sp.icon ?? "🪧", text: sp.text ?? "" });
    this.face(sp.x, sp.z);
    if (sp.hold) return this.begin(t, sp.hold, sp.kind === "trunk" ? "chop" : "gather", () => go(() => this.audio.sfx(sp.kind === "gate" ? "gate" : "discover")), sp.kind === "trunk" ? "chop" : "gather");
    switch (sp.kind) {
      case "boat_wreck": go(() => G.card({ k: "text", title: "Damaged Boat", icon: "⛵", text: "A sturdy little skiff… with a crack right through the hull. Somebody is hammering near the dock. Maybe they can help!" })); break;
      case "chart": go(() => { this.audio.sfx("open"); G.open("map", "sail"); }); break;
      case "station": this.audio.sfx("open"); G.open("craft"); break;
      case "home": G.open("home"); break;
      case "board": G.open("board"); break;
      case "sign": read(); void send("interact", { id: sp.id }, { quiet: true }); break;
      case "memory": go(); read(); break;
      case "stele": G.card({ k: "stele" }); break;
      case "pedestal": go(); break;
      case "warp": { const d = this.view!.def; this.place(d.spawn.x, d.spawn.z); this.audio.sfx("discover"); G.toast("The circle hums… and you are back at the landing.", "good"); break; }
      default: go();
    }
  }

  private updateGuides() {
    const s = G.state, v = this.view!, tracked = G.ui.tracked && s.quests[G.ui.tracked]?.st === "active" ? G.ui.tracked : MAIN_QUESTS.find((q) => s.quests[q]?.st === "active") ?? Object.keys(s.quests).find((q) => s.quests[q].st === "active") ?? null;
    if (tracked !== G.ui.tracked) G.set({ tracked });
    let pin: { x: number; z: number } | null = null, nodes: string | undefined;
    if (tracked && s.player.settings.hints !== false) {
      const q = QUESTS[tracked], i = currentObjective(s, q), o = i >= 0 ? q.objectives[i] : null;
      if (o) {
        nodes = "nodes" in o ? o.nodes : undefined;
        let at = o.at ?? null;
        if (o.k === "give" && !o.at) { const np = v.npcPos(o.npc); at = np ? { island: v.id, ...np } : null; }
        if (at && at.island === v.id) pin = at;
        else if (at && s.player.boatTier > 0) { const c = v.def.specials.find((x) => x.kind === "chart"); if (c) pin = c; }
      }
    }
    const far = pin && Math.hypot(pin.x - this.p.x, pin.z - this.p.z) > 5;
    this.beaconObj.visible = !!far && !G.ui.build;
    if (pin) this.beaconObj.position.set(pin.x, Math.max(walkHeight(v.def, pin.x, pin.z, s.player.flags) ?? 0, 0), pin.z);
    const near = nodes ? v.targets.filter((t) => t.kind === "node" && t.node!.type === nodes).sort((a, b) => Math.hypot(a.x - this.p.x, a.z - this.p.z) - Math.hypot(b.x - this.p.x, b.z - this.p.z)).slice(0, 4) : [];
    this.hintArrows.forEach((a, i) => { const t = near[i]; a.visible = !!t; if (t) a.position.set(t.x, Math.max(v.groundY(t.x, t.z), 0) + 2.6 + Math.sin(this.t * 4 + i) * 0.2, t.z); });
    (this.beaconObj.children[1] as THREE.Mesh).position.y = 3.4 + Math.sin(this.t * 3) * 0.3;
  }
  /** Landmarks are discovered just by walking up to them. */
  private checkWorld() {
    const v = this.view!, s = G.state;
    for (const lm of v.def.landmarks) {
      if (s.disc[lm.id] || this.discovering.has(lm.id) || Math.hypot(lm.x - this.p.x, lm.z - this.p.z) > lm.r) continue;
      this.discovering.add(lm.id);
      void send("discover", { id: lm.id }, { quiet: true }).finally(() => setTimeout(() => this.discovering.delete(lm.id), 4000));
    }
  }
  private updateHazards() {
    for (const h of this.view!.hazards) {
      if (!h.on || Math.hypot(h.x - this.p.x, h.z - this.p.z) > h.def.r) continue;
      this.cancelAct(); this.place(h.def.reset.x, h.def.reset.z);
      this.audio.sfx(h.def.kind === "vent" ? "steam" : "puzzle");
      G.toast(h.def.kind === "vent" ? "WHOOSH! A puff of steam bounces you back to the start. Watch for the little puff before each blast." : "The moonbeam gently lifts you back to the doorway. Slip past while it is far away.", "info", h.def.kind === "vent" ? "💨" : "🌙");
      break;
    }
  }
  private savePos(now: boolean) {
    if (G.ui.mode !== "island" || !this.view) return;
    const moved = Math.hypot(this.p.x - this.lastSaved.x, this.p.z - this.lastSaved.z) > 2;
    if (!moved && !this.fogDirty) return;
    const fog: Record<string, string> = {}; for (const [k, v] of this.fog) fog[k] = bitsToHex(v);
    this.lastSaved = { x: this.p.x, z: this.p.z }; this.fogDirty = false;
    if (now) beacon({ fog }); else void send("pos.save", { fog }, { quiet: true });
  }

  /* ───────────────────────── Fishing ───────────────────────── */

  private startFishing(t: Target) {
    this.face(t.x, t.z); G.set({ fishing: "casting", prompt: null }); this.ring.visible = false; this.p.anim = "fish";
    void send("fish.cast", { spot: t.id }).then((r) => {
      if (!r.ok || !G.state.player.cast) { G.set({ fishing: null }); this.p.anim = "idle"; return; }
      this.audio.sfx("splash"); this.bobber.position.set(t.x, 0.05, t.z); this.bobber.visible = true; G.set({ fishing: "waiting" });
    });
  }
  private fishPress() {
    const st = G.ui.fishing;
    if (st === "waiting") { this.stopFishing("cancel"); G.toast("You pulled the line in before a bite. Wait for the splash and the ❗", "info"); }
    else if (st === "bite") {
      const c = G.state.player.cast!;
      Object.assign(this.fish, { vel: 0, zoneT: 0, zoneFrom: 0.5, zoneTo: 0.5, zoneK: 1, out: 0, left: false });
      G.live.fish = { marker: 0.5, zone: 0.5, zoneSize: c.zone, fill: 0.35 }; G.set({ fishing: "reeling" });
    }
  }
  private stopFishing(result: "cancel" | "miss" | "ok" | "clean") {
    this.bobber.visible = false; this.p.anim = "idle"; G.set({ fishing: null });
    void send("fish.reel", { result }, { quiet: result === "cancel" }).then((r) => { if (r.ok && (result === "ok" || result === "clean")) { this.audio.sfx("splash"); this.celebrate = 1.2; } });
  }
  private updateFishing(dt: number, now: number) {
    const st = G.ui.fishing; if (!st) return;
    const c = G.state.player.cast, f = this.fish, L = G.live.fish;
    this.bobber.position.y = 0.05 + Math.sin(this.t * 3) * 0.04 - (st === "bite" || st === "reeling" ? 0.12 + Math.sin(this.t * 22) * 0.06 : 0);
    if (st === "waiting" && c && now >= c.biteAt) { f.biteUntil = now + 4500; this.audio.sfx("bite"); G.set({ fishing: "bite" }); }
    else if (st === "bite" && now > f.biteUntil) this.stopFishing("miss");
    else if (st === "reeling") {
      // Hold the button to lift the marker, let go to let it sink. Keep it inside the moving safe zone.
      f.vel += (this.input.holding ? 2.6 : -2.2) * dt; f.vel *= 1 - dt * 2.2;
      L.marker += f.vel * dt; if (L.marker < 0) { L.marker = 0; f.vel = 0; } if (L.marker > 1) { L.marker = 1; f.vel = 0; }
      f.zoneT += dt * f.zoneK;
      if (f.zoneT >= 1) { f.zoneT = 0; f.zoneFrom = f.zoneTo; f.zoneTo = L.zoneSize / 2 + Math.random() * (1 - L.zoneSize); f.zoneK = 0.55 + Math.random() * 0.5; }
      const e = f.zoneT * f.zoneT * (3 - 2 * f.zoneT); L.zone = f.zoneFrom + (f.zoneTo - f.zoneFrom) * e;
      if (Math.abs(L.marker - L.zone) <= L.zoneSize / 2) { L.fill += dt / 3.4; f.out = 0; } else { L.fill -= dt / 5.5; f.out += dt; if (f.out > 0.3) f.left = true; }
      if (L.fill >= 1) this.stopFishing(f.left ? "ok" : "clean"); else if (L.fill <= 0) this.stopFishing("miss");
    }
  }
  /** Mobile action button and mouse button count as "holding" for the reel. */
  setHolding(v: boolean) { this.input.holding = v; }

  /* ───────────────────────── Build mode ───────────────────────── */

  enterBuild(type: string | null, moveId: string | null = null) {
    G.ui.panel = null;
    G.set({ build: { type, moveId, edit: !type, valid: false, reason: null, target: null }, prompt: null });
    this.ring.visible = false; this.bcell.key = "";
    if (moveId) { const st = G.state.structures.find((x) => x.id === moveId); if (st) this.bcell.rot = st.rot; }
  }
  exitBuild() { if (this.ghost) { this.world.remove(this.ghost); this.ghost = null; this.ghostType = ""; } this.editBox.visible = false; G.set({ build: null }); }
  rotateBuild() { this.bcell.rot = (this.bcell.rot + 1) % 4; this.bcell.key = ""; this.audio.sfx("click"); }
  private cursor(): { x: number; z: number } {
    if (!G.ui.touch && performance.now() - this.input.pointer.moved < 4000) {
      ray.setFromCamera(new THREE.Vector2(this.input.pointer.x, this.input.pointer.y), this.camera);
      const o = ray.ray.origin, d = ray.ray.direction, def = this.view!.def;
      for (let q = 2; q < 80; q += 0.5) { const x = o.x + d.x * q, y = o.y + d.y * q, z = -(o.z + d.z * q); if (y <= Math.max(terrainHeight(def, x, z), 0)) { if (Math.hypot(x - this.p.x, z - this.p.z) < 26) return { x, z }; break; } }
    }
    return { x: this.p.x + Math.sin(this.p.rot) * 2.4, z: this.p.z + Math.cos(this.p.rot) * 2.4 };
  }
  private updateBuild() {
    const b = G.ui.build; if (!b || !this.view) return;
    const cur = this.cursor(), s = G.state;
    if (b.type) {
      if (this.ghostType !== b.type) { if (this.ghost) this.world.remove(this.ghost); this.ghost = makeStructure(b.type, STRUCTURES[b.type].plot ? { prepared: true } : undefined); this.ghostMat = ghostify(this.ghost, false); this.world.add(this.ghost); this.ghostType = b.type; this.bcell.key = ""; }
      const sd = STRUCTURES[b.type], odd = this.bcell.rot % 2 === 1, w = odd ? sd.d : sd.w, d = odd ? sd.w : sd.d;
      const x = Math.round(cur.x - w / 2), z = Math.round(cur.z - d / 2), key = `${x}|${z}|${this.bcell.rot}|${b.type}`;
      if (key !== this.bcell.key) {
        this.bcell.x = x; this.bcell.z = z; this.bcell.key = key;
        const reason = placeBlock(s, b.type, x, z, this.bcell.rot, b.moveId ?? undefined);
        this.ghostMat!.color.setHex(reason ? 0xff5d73 : 0x4ade80);
        const cx = x + w / 2, cz = z + d / 2;
        this.ghost!.position.set(cx, Math.max(terrainHeight(this.view.def, cx, cz), 0) + 0.03, cz); this.ghost!.rotation.y = -this.bcell.rot * Math.PI / 2;
        if (b.valid !== !reason || b.reason !== reason) G.set({ build: { ...b, valid: !reason, reason } });
      }
      this.editBox.visible = false;
    } else {
      if (this.ghost) { this.world.remove(this.ghost); this.ghost = null; this.ghostType = ""; }
      let hit: string | null = null;
      for (const st of s.structures) { if (st.island !== "hearthhome" || STRUCTURES[st.type].fixed) continue; const f = footprint(st.type, st.x, st.z, st.rot); if (cur.x >= f.x0 - 0.3 && cur.x <= f.x1 + 0.3 && cur.z >= f.z0 - 0.3 && cur.z <= f.z1 + 0.3) { hit = st.id; this.editBox.position.set((f.x0 + f.x1) / 2, terrainHeight(this.view.def, (f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2) + 0.1, (f.z0 + f.z1) / 2); this.editBox.scale.set(f.x1 - f.x0 + 0.3, 1, f.z1 - f.z0 + 0.3); break; } }
      this.editBox.visible = !!hit;
      if (hit !== b.target) G.set({ build: { ...b, target: hit } });
    }
  }
  confirmBuild() {
    const b = G.ui.build; if (!b) return;
    if (!b.type) { if (b.target) { const st = G.state.structures.find((x) => x.id === b.target)!; this.enterBuild(st.type, st.id); } return; }
    if (!b.valid) { this.audio.sfx("error"); G.toast(b.reason ?? "It doesn't fit there.", "warn"); return; }
    const { x, z, rot } = this.bcell, type = b.type;
    const p = b.moveId ? send("build.move", { id: b.moveId, x, z, rot }) : send("build.place", { type, x, z, rot });
    void p.then((r) => {
      if (!r.ok) return;
      this.audio.sfx("place"); this.bcell.key = "";
      if (b.moveId || !G.state.inv.pack[type]) this.enterBuild(null); // back to "move or pick up" mode
    });
  }
  removeTarget() {
    const b = G.ui.build, id = b?.moveId ?? b?.target; if (!b || !id) return;
    const st = G.state.structures.find((x) => x.id === id); if (!st) return;
    const crop = st.s?.crop ? " The crop growing in it will be lost." : "";
    G.set({ confirm: { title: `Pick up ${itemName(st.type)}?`, text: `It goes back into your backpack so you can place it again — nothing is lost.${crop}`, yes: "Pick up", onYes: () => void send("build.remove", { id }).then((r) => { if (r.ok) { this.audio.sfx("pop"); this.enterBuild(null); } }) } });
  }

  /* ───────────────────────── Sailing ───────────────────────── */

  sail(to: IslandId, mode: "guided" | "steer") {
    this.savePos(false);
    void send("travel.depart", { to, mode }).then((r) => { if (r.ok) { G.close(); this.audio.sfx("sail"); this.enterSea(); } });
  }
  private enterSea() {
    const v = G.state.player.voyage!; this.view?.dispose(); this.view = null;
    this.setPrompt(null, null); this.ring.visible = false; this.beaconObj.visible = false; this.hintArrows.forEach((a) => (a.visible = false)); this.bobber.visible = false;
    const g = (this.seaG = new THREE.Group()); this.world.add(g);
    this.seaBoat = makeBoat(Math.max(1, G.state.player.boatTier)); g.add(this.seaBoat);
    this.ch.root.position.set(0, 0.3, -0.6); this.ch.root.rotation.y = 0; this.seaBoat.add(this.ch.root);
    const blob = (id: IslandId) => { const d = ISLANDS[id], B = biomeColors(d.biome); return grp(cone(60, 16, B.sand, [0, 3, 0], undefined, 9), cone(46, 30, B.grass, [0, 12, 0], undefined, 8), cone(22, 34, B.high, [14, 20, -6], undefined, 7)); };
    this.seaDest = blob(v.to); this.seaFrom = blob(v.from); g.add(this.seaDest, this.seaFrom);
    this.seaEv.clear(); this.seaPending.clear(); this.arriving = false; this.streaks = [];
    for (const e of v.events) {
      if (e.claimed) continue;
      const o = e.type === "crate" ? box(1.2, 1, 1.2, 0xc9a373, [0, 0.2, 0], [0.2, 0.4, 0.1]) : e.type === "bottle" ? grp(cyl(0.2, 0.25, 0.8, mat(0x9fe8ff, { emissive: 0x9fe8ff, ei: 0.5 }), [0, 0.3, 0], [0.5, 0, 0.4]), ball(0.12, 0x9b6b43, [0.2, 0.62, 0.18])) : grp(ball(0.4, 0xc0d6e4, [0, 0.3, 0], 0, [0.6, 0.6, 1.6]), cone(0.25, 0.5, 0xc0d6e4, [0, 0.3, -0.8], [Math.PI / 2, 0, 0], 4));
      const h = grp(o, textSprite(e.type === "crate" ? "📦" : e.type === "bottle" ? "🍾" : "🐟", 1.4)); h.children[1].position.y = 2.4;
      g.add(h); this.seaEv.set(e.id, h);
    }
    const sm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
    for (let i = 0; i < 26; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.02, 3 + Math.random() * 4), sm); s.position.set((Math.random() - 0.5) * 90, 0.12, Math.random() * 200 - 60); g.add(s); this.streaks.push(s); }
    (this.water.material as THREE.MeshLambertMaterial).color.setHex(0x2a9fb8); this.water.position.set(0, 0, 0);
    G.live.sea = { t: 0, x: 0 }; this.cam.yaw = Math.PI; this.cam.pitch = 0.42; this.cam.dist = 12; this.cam.tx = 0; this.cam.tz = 0; this.cam.ty = 1.6;
    G.set({ mode: "sea", panel: null, dialogue: null, build: null, fishing: null, zone: "Open sea" });
  }
  private updateSea(dt: number, now: number) {
    const v = G.state.player.voyage, g = this.seaG;
    if (!g || !this.seaBoat) return;
    if (!v) { if (!this.arriving) this.leaveSea(); return; }
    const t = Math.min(1, Math.max(0, (now - v.departAt) / (v.duration * 1000))), L = G.live.sea, D = 520;
    L.t = t;
    const m = this.input.move();
    if (v.mode === "steer" && !G.busy) L.x = Math.max(-11, Math.min(11, L.x + m.x * 9 * dt)); else L.x += (0 - L.x) * Math.min(1, dt);
    const lean = v.mode === "steer" ? m.x * 0.25 : 0;
    this.seaBoat.position.set(L.x, Math.sin(this.t * 1.6) * 0.12, 0); this.seaBoat.rotation.z = Math.sin(this.t * 1.1) * 0.05 + lean; this.seaBoat.rotation.x = Math.sin(this.t * 1.6) * 0.03;
    this.seaDest!.position.set(0, -2, (1 - t) * D + 70); this.seaFrom!.position.set(0, -2, -t * D - 70);
    for (const e of v.events) {
      const o = this.seaEv.get(e.id); if (!o) continue;
      const z = (e.t - t) * D; o.position.set(e.lane, Math.sin(this.t * 2 + e.id) * 0.15, z); o.visible = !e.claimed && z > -30 && z < 240;
      if (!e.claimed && !this.seaPending.has(e.id) && Math.abs(z) < 3 && Math.abs(L.x - e.lane) < 3) {
        this.seaPending.add(e.id);
        void send("travel.event", { id: e.id }, { quiet: true }).then((r) => { if (r.ok) { this.audio.sfx("pop"); o.visible = false; } else setTimeout(() => this.seaPending.delete(e.id), 1500); });
      }
    }
    const speed = D / v.duration;
    for (const s of this.streaks) { s.position.z -= speed * dt; if (s.position.z < -60) { s.position.z += 260; s.position.x = (Math.random() - 0.5) * 90; } }
    if (t >= 1 && !this.arriving) {
      this.arriving = true;
      const tryArrive = (n: number) => void send("travel.arrive", {}, { quiet: true }).then((r) => {
        if (r.ok) this.leaveSea(); else if (r.code === "too_soon" && n < 20) setTimeout(() => tryArrive(n + 1), 1000);
        else if (r.code === "not_at_sea") this.leaveSea(); else setTimeout(() => tryArrive(n + 1), 2500);
      });
      tryArrive(0);
    }
  }
  private leaveSea() {
    if (this.seaG) { this.world.remove(this.seaG); this.seaG = null; }
    this.world.add(this.ch.root); this.seaBoat = null; this.arriving = false;
    G.ui.mode = "island"; this.loadIsland(G.state.player.island, true); this.audio.sfx("discover"); this.cam.dist = 8.5; this.cam.pitch = 0.5;
    G.set({ mode: "island" });
  }

  /* ───────────────────────── Server events → sound, cards and toasts ───────────────────────── */

  private onEvents(events: GameEvent[]) {
    for (const e of events) {
      switch (e.t) {
        case "toast": G.toast(e.msg, e.tone ?? "info"); break;
        case "items": for (const it of e.items.slice(0, 5)) G.toast(`+${it.qty} ${itemName(it.item)}`, "good", ITEMS[it.item]?.icon); if (e.overflow) G.toast("Your backpack is full! The extra went to safe Overflow storage (open your backpack to see it).", "warn", "🎒"); break;
        case "quest.started": G.card({ k: "quest.started", id: e.id }); break;
        case "quest.completed": this.audio.sfx("quest"); this.celebrate = 1.6; G.card({ k: "quest.completed", id: e.id, rewards: e.rewards }); break;
        case "discovery": if (e.id.startsWith("LM_") || e.id.startsWith("CRE_") || e.id.startsWith("STORY_") || e.id === "REL_CHEST") { this.audio.sfx("discover"); G.card({ k: "discovery", id: e.id }); } else G.toast("New Collection entry!", "good", "📖"); break;
        case "tier": this.audio.sfx("quest"); G.card({ k: "tier", tier: e.tier }); break;
        case "milestone": this.audio.sfx("good"); G.card({ k: "milestone", title: e.title, rewards: e.rewards }); break;
        case "fish": G.card({ k: "fish", species: e.species, size: e.size, isNew: e.isNew, record: e.record, clean: e.clean }); break;
        case "island.reveal": G.card({ k: "reveal", island: e.island }); break;
        case "level": G.toast(`${{ gather: "Gathering", craft: "Crafting", wayfind: "Wayfinding", fish: "Fishing" }[e.skill] ?? e.skill} skill is now level ${e.level}!`, "good", "⭐"); break;
        case "puzzle":
          if (e.solved) { this.audio.sfx("gate"); G.toast("All four stones sing together. The rune door melts away!", "good", "🔓"); }
          else if (e.ok) { this.audio.sfx("puzzle"); G.toast(`The stone lights up. (${(G.state.player.puzzle.symbols ?? []).length} of ${SYMBOL_ORDER.length})`, "good"); }
          else { this.audio.sfx("error"); G.toast("The stones go dark. That wasn't the right order — check the Carved Wall and start again.", "warn"); }
          break;
        case "ending": G.card({ k: "ending" }); break;
      }
    }
  }
  cheer() { this.celebrate = 1.2; }
  sfx(n: Parameters<GameAudio["sfx"]>[0]) { this.audio.sfx(n); }
}

const PANEL_KEYS: Record<string, "inventory" | "journal" | "map" | "craft" | "collection" | "help"> = { inventory: "inventory", journal: "journal", map: "map", craft: "craft", collection: "collection", help: "help" };
const tmpC = new THREE.Color();
const ray = new THREE.Raycaster();
export const keyName = (code: string) => code.replace(/^Key/, "").replace(/^Digit/, "").replace("ShiftLeft", "Shift").replace("Arrow", "");
function hexToBits(hex: string): Uint8Array { const out = new Uint8Array(256); for (let i = 0; i < 64 && i < hex.length; i++) { const n = parseInt(hex[i], 16); for (let b = 0; b < 4; b++) out[i * 4 + b] = (n >> (3 - b)) & 1; } return out; }
function bitsToHex(bits: Uint8Array): string { let s = ""; for (let i = 0; i < 64; i++) s += ((bits[i * 4] << 3) | (bits[i * 4 + 1] << 2) | (bits[i * 4 + 2] << 1) | bits[i * 4 + 3]).toString(16); return s; }
export { hexToBits };

/** The running game, so UI components can call into it. */
export const gameRef: { current: Game | null } = { current: null };
// Handy for bug reports and automated browser tests. The server validates everything, so this grants no powers.
if (typeof window !== "undefined") (window as unknown as { __il: unknown }).__il = { G, gameRef };
