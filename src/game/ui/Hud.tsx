"use client";
import { useEffect, useRef } from "react";
import { G, useG } from "../core/store";
import { gameRef, keyName } from "../engine/game";
import { drawIslandMap } from "../engine/island";
import { BOATS, HATS, MAX_ENERGY, QUESTS, SHIRT_COLORS, TIERS, energyNow, gameHour, isNight, tierOf, weatherAt } from "@/shared/content";
import { ITEMS, itemName } from "@/shared/items";
import { currentObjective, objectiveProgress } from "@/shared/rules";
import { ISLANDS, isActive } from "@/shared/world";
import { click } from "./bits";

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

export function Hud() {
  const g = useG(), s = g.state, ui = g.ui, p = s.player, game = gameRef.current;
  const now = g.now(), en = energyNow(s, now), tier = tierOf(s), k = p.settings.keys;
  const sea = ui.mode === "sea";
  return (
    <div className="hud" style={{ ["--ui" as string]: p.settings.uiScale }} onPointerUp={() => requestAnimationFrame(() => { const a = document.activeElement; if (a instanceof HTMLElement && a.closest(".hud")) a.blur(); })}>
      <div className="status chip">
        <div className="face" style={{ background: hex(SHIRT_COLORS[p.avatar.shirt]) }}>{HATS[p.avatar.hat]?.icon ?? "🙂"}</div>
        <div>
          <div className="who">{p.name}</div>
          <div className="tier">{TIERS[tier].name}{en >= 50 ? <span className="tag" style={{ marginLeft: 6 }}>Well-fed</span> : null}</div>
          <div className={`energy${en < 50 ? " low" : ""}`} role="img" aria-label={`Energy ${Math.round(en)} of ${MAX_ENERGY}`} title={`Energy ${Math.round(en)}/${MAX_ENERGY}. Above 50 you gather faster. Eat food to top up.`}><i style={{ width: `${en}%` }} /></div>
        </div>
      </div>
      {ui.zone && !ui.panel ? <div className="zone">{ui.zone}</div> : null}
      <div className="purse chip">
        <span title="Shells: everyday money">🐚 {p.shells}</span>
        <span title="Star Shards: for special hats">⭐ {p.shards}</span>
        <span className="rep" title="Reputation: how much islanders trust you">🤝 {p.reputation}</span>
        <span className={`net${ui.online ? "" : " off"}`} role="status">{ui.online ? <>● <i>Saved online</i></> : <>○ <i>Reconnecting…</i></>}</span>
        <button className="iconbtn" aria-label="Menu" onClick={() => { click(); G.open("menu"); }}>☰</button>
      </div>
      {!sea ? <Minimap /> : null}
      {!sea ? <Tracker /> : <SeaHud />}
      <div className="toasts" aria-live="polite">
        {ui.toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`}><span aria-hidden>{t.icon ?? (t.tone === "good" ? "✅" : t.tone === "warn" ? "⚠️" : "💡")}</span>{t.msg}</div>)}
      </div>
      {ui.prompt && !g.busy && !ui.build && !ui.fishing ? (
        <div className="prompt">
          <div className={`main chip${ui.prompt.blocked ? " blocked" : ""}`}>
            {ui.touch ? <span aria-hidden>{ui.prompt.icon ?? "👆"}</span> : <span className="kbd">{keyName(k.interact)}</span>}
            <span>{ui.prompt.verb}</span><span style={{ fontWeight: 600 }}>{ui.prompt.name}</span>
            {ui.prompt.blocked ? <span aria-label="not possible yet">🔒</span> : null}
          </div>
          {ui.prompt.note ? <div className="note">{ui.prompt.note}</div> : null}
        </div>
      ) : null}
      <ProgressBar />
      {ui.fishing ? <Fishing /> : null}
      {ui.build ? <BuildBar /> : null}
      {!ui.build && !sea ? (
        <div className="bottom">
          <div className="quick chip" role="toolbar" aria-label="Quick slots">
            {p.quick.map((it, i) => {
              const d = it ? ITEMS[it] : null, n = it ? s.inv.pack[it] ?? 0 : 0;
              return (
                <button key={i} className={`slot${d ? "" : " empty"}`} onClick={() => game?.useQuick(i)} aria-label={d ? `Quick slot ${i + 1}: ${d.name}` : `Quick slot ${i + 1}, empty`} title={d ? `${d.name}. ${d.desc}` : "Empty. Pick an item in your backpack and choose a quick slot."}>
                  <em>{i + 1}</em>{d?.icon}{d && d.type !== "Tool" ? <u>{n}</u> : null}
                </button>
              );
            })}
          </div>
          <div className="dockbar chip" role="toolbar" aria-label="Menus">
            {([["inventory", "🎒", "Backpack", k.inventory], ["craft", "🛠️", "Crafting", k.craft], ["build", "🏗️", "Build", k.build], ["journal", "📖", "Journal", k.journal], ["map", "🗺️", "Map", k.map], ["collection", "🦋", "Collection", k.collection], ["help", "❓", "Help", k.help]] as const).map(([id, icon, label, key]) => (
              <button key={id} className="iconbtn" aria-label={label} title={`${label} (${keyName(key)})`} onClick={() => { click(); if (id === "build" && p.island !== "hearthhome") G.toast("You can only build on your home island, Hearthhome.", "warn"); else G.open(id); }}>
                {icon}{!ui.touch ? <small>{keyName(key)}</small> : null}
                {id === "inventory" && Object.keys(s.inv.overflow).length ? <b>!</b> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {ui.touch ? <Touch /> : null}
    </div>
  );
}

function ProgressBar() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => { const el = ref.current, v = G.live.progress; if (el) { el.style.display = v > 0 ? "block" : "none"; (el.firstChild as HTMLElement).style.width = `${v * 100}%`; } raf = requestAnimationFrame(tick); };
    tick(); return () => cancelAnimationFrame(raf);
  }, []);
  return <div className="progress" ref={ref} role="progressbar" aria-label="Working"><i /></div>;
}

function Tracker() {
  const g = useG(), s = g.state, id = g.ui.tracked, q = id ? QUESTS[id] : null;
  if (!q || s.quests[q.id]?.st !== "active") {
    return <div className="tracker chip"><h4>🌴 Free time</h4><div className="hint">No quest is tracked. Explore, decorate, fish, or look for islanders with a 💬 above their head. Open the Journal to pick a goal.</div></div>;
  }
  const cur = currentObjective(s, q), from = Math.max(0, Math.min(cur - 1, q.objectives.length - 3));
  const shown = q.objectives.map((o, i) => ({ o, i })).slice(from, from + 3);
  return (
    <div className="tracker chip" role="region" aria-label="Current quest">
      {q.chapter ? <div className="chap">{q.chapter}</div> : <div className="chap">{q.type} request</div>}
      <h4>{q.name}</h4>
      <ul>
        {shown.map(({ o, i }) => {
          const v = objectiveProgress(s, q, i), done = v >= o.n;
          return <li key={i} className={done ? "done" : i === cur ? "cur" : ""}><span aria-hidden>{done ? "✔" : i === cur ? "➜" : "○"}</span><span>{o.text}</span>{o.n > 1 ? <span className="n">{v}/{o.n}</span> : <span />}</li>;
        })}
      </ul>
      {g.ui.hint === "move" ? <div className="hint">{g.ui.touch ? "Drag the round stick to walk. Drag anywhere else to look around." : <>Walk with <span className="kbd">W</span> <span className="kbd">A</span> <span className="kbd">S</span> <span className="kbd">D</span> or the arrow keys. Drag the mouse to look around. Follow the yellow beam of light.</>}</div> : null}
    </div>
  );
}

function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null), g = useG(), island = g.state.player.island, now = g.now();
  useEffect(() => {
    let raf = 0, last = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 180) return; last = t;
      const cv = ref.current, ctx = cv?.getContext("2d"); if (!cv || !ctx) return;
      paintMap(ctx, cv.width, G.state.player.island, true);
    };
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf);
  }, [island]);
  const h = gameHour(now), w = weatherAt(now);
  return (
    <button className="minimap chip" onClick={() => { click(); G.open("map"); }} aria-label="Open the map" style={{ cursor: "pointer" }}>
      <canvas ref={ref} width={128} height={128} />
      <div className="sky">{isNight(now) ? "🌙" : h < 8 ? "🌅" : h > 17.5 ? "🌇" : "☀️"} {String(Math.floor(h)).padStart(2, "0")}:{String(Math.floor((h % 1) * 60)).padStart(2, "0")} {w === "rain" ? "🌧️" : w === "cloudy" ? "⛅" : ""}</div>
    </button>
  );
}

/** Draws an island with fog of war and pins. The minimap shows the area around you; the big map shows everything. */
export function paintMap(ctx: CanvasRenderingContext2D, size: number, islandId: string, mini: boolean) {
  const def = ISLANDS[islandId as keyof typeof ISLANDS], s = G.state, img = drawIslandMap(def, 128);
  const span = mini ? 110 : def.size, cx = mini ? G.live.x : def.size / 2, cz = mini ? G.live.z : def.size / 2, k = size / span;
  const X = (x: number) => (x - (cx - span / 2)) * k, Y = (z: number) => size - (z - (cz - span / 2)) * k;
  ctx.fillStyle = "#2a8fa6"; ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = false; ctx.drawImage(img, X(0), Y(def.size), def.size * k, def.size * k);
  const bits = gameRef.current?.fogBits(islandId), cell = def.size / 16;
  ctx.fillStyle = "rgba(18, 52, 74, 0.94)";
  if (bits) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) if (!bits[z * 16 + x]) ctx.fillRect(X(x * cell), Y((z + 1) * cell), cell * k + 0.6, cell * k + 0.6);
  const seen = (x: number, z: number) => !bits || bits[Math.min(15, Math.floor((z / def.size) * 16)) * 16 + Math.min(15, Math.floor((x / def.size) * 16))];
  const edge = (v: number) => Math.max(8, Math.min(size - 8, v));
  const pin = (x: number, z: number, glyph: string, r = mini ? 13 : 16, clamp = false) => { ctx.font = `${r}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(glyph, clamp ? edge(X(x)) : X(x), clamp ? edge(Y(z)) : Y(z)); };
  if (islandId === s.player.island) for (const st of s.structures) if (st.island === islandId && st.type !== "PLOT_WILD" && st.type !== "DEC_PATH") { ctx.fillStyle = "#ff5d73"; ctx.fillRect(X(st.x) - 1, Y(st.z) - 3, mini ? 3 : 4, mini ? 3 : 4); }
  ctx.fillStyle = "#123b4a";
  for (const n of def.npcs) if (isActive(n, s.player.flags) && seen(n.x, n.z)) pin(n.x, n.z, "🙂");
  const chart = def.specials.find((x) => x.kind === "chart"); if (chart) pin(chart.x, chart.z, "⚓");
  if (!mini) for (const lm of def.landmarks) if (s.disc[lm.id]) pin(lm.x, lm.z, "📍");
  if (islandId === "hearthhome" && seen(143, 160)) pin(143, 160, "🏠");
  const tq = G.ui.tracked ? QUESTS[G.ui.tracked] : null;
  if (tq && s.quests[tq.id]?.st === "active") { const i = currentObjective(s, tq), at = i >= 0 ? tq.objectives[i].at : null; if (at && at.island === islandId) pin(at.x, at.z, "⭐", mini ? 15 : 20, true); }
  if (islandId === s.player.island && G.ui.mode === "island") {
    const a = G.live.heading, r = mini ? 7 : 9;
    ctx.save(); ctx.translate(X(G.live.x), Y(G.live.z)); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.7, r * 0.7); ctx.lineTo(0, r * 0.3); ctx.lineTo(-r * 0.7, r * 0.7); ctx.closePath();
    ctx.fillStyle = "#ffc93c"; ctx.fill(); ctx.lineWidth = mini ? 2 : 2.5; ctx.strokeStyle = "#123b4a"; ctx.stroke(); ctx.restore();
  }
}

function Fishing() {
  const g = useG(), st = g.ui.fishing, safe = useRef<HTMLDivElement>(null), fish = useRef<HTMLDivElement>(null), fill = useRef<HTMLElement>(null);
  const key = keyName(g.state.player.settings.keys.interact);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const L = G.live.fish;
      if (safe.current) { safe.current.style.bottom = `${(L.zone - L.zoneSize / 2) * 100}%`; safe.current.style.height = `${L.zoneSize * 100}%`; }
      if (fish.current) fish.current.style.bottom = `${L.marker * 100}%`;
      if (fill.current) fill.current.style.width = `${Math.max(0, L.fill) * 100}%`;
      raf = requestAnimationFrame(tick);
    };
    tick(); return () => cancelAnimationFrame(raf);
  }, []);
  const how = g.ui.touch ? "the red button" : `${key} or the mouse button`;
  return (
    <div className="fishing chip" role="status">
      {st === "casting" ? <div>Casting…</div> : null}
      {st === "waiting" ? <><div style={{ fontSize: "2rem" }}>🎣</div><div>Waiting for a bite… Watch the float. Don't press anything yet!</div></> : null}
      {st === "bite" ? <><div className="bite">❗ A bite!</div><div>Press {how} NOW!</div></> : null}
      {st === "reeling" ? (
        <>
          <div className="reel"><div className="safe" ref={safe} /><div className="fishy" ref={fish}>🐟</div></div>
          <div className="fillbar" aria-label="Catch progress"><i ref={fill} /></div>
          <div>Hold {how} to lift the fish, let go to let it sink. Keep it in the striped zone!</div>
        </>
      ) : null}
      <button className="btn small plain" onClick={() => gameRef.current?.escape()}>Stop fishing</button>
    </div>
  );
}

function BuildBar() {
  const g = useG(), b = g.ui.build!, game = gameRef.current, touch = g.ui.touch;
  const owned = b.type ? g.state.inv.pack[b.type] ?? 0 : 0;
  return (
    <div className="buildbar chip" role="region" aria-label="Build mode">
      {b.type ? (
        <>
          <div className="row"><strong>{b.moveId ? "Moving" : "Placing"}: {ITEMS[b.type].icon} {itemName(b.type)}</strong>{!b.moveId ? <span className="tag">{owned} left</span> : null}</div>
          <div className={b.valid ? "ok" : "bad"} role="status">{b.valid ? "✔ It fits here (green)" : `✖ ${b.reason ?? "It doesn't fit here"} (red)`}</div>
          <div className="row">
            <button className="btn small plain" onClick={() => game?.rotateBuild()}>{touch ? "" : <span className="kbd">R</span>} Rotate</button>
            <button className="btn small" disabled={!b.valid} onClick={() => game?.confirmBuild()}>{touch ? "" : <span className="kbd">{keyName(g.state.player.settings.keys.interact)}</span>} Place</button>
            {b.moveId ? <button className="btn small pink" onClick={() => game?.removeTarget()}>Pick up</button> : null}
            <button className="btn small plain" onClick={() => game?.enterBuild(null)}>Move things</button>
            <button className="btn small teal" onClick={() => game?.exitBuild()}>Done</button>
          </div>
          <div className="muted">{touch ? "Walk to choose the spot. The preview sits just in front of you." : "Point with the mouse, or walk and it sits in front of you. Snaps to a 1-step grid."}</div>
        </>
      ) : (
        <>
          <div className="row"><strong>🏗️ Move or pick up</strong></div>
          <div role="status">{b.target ? `Selected: ${itemName(g.state.structures.find((x) => x.id === b.target)?.type ?? "")}` : touch ? "Walk up to something you built." : "Point at something you built."}</div>
          <div className="row">
            <button className="btn small" disabled={!b.target} onClick={() => game?.confirmBuild()}>Move it</button>
            <button className="btn small pink" disabled={!b.target} onClick={() => game?.removeTarget()}>Pick up</button>
            <button className="btn small plain" onClick={() => { game?.exitBuild(); G.open("build"); }}>Build menu</button>
            <button className="btn small teal" onClick={() => game?.exitBuild()}>Done</button>
          </div>
        </>
      )}
    </div>
  );
}

function SeaHud() {
  const g = useG(), v = g.state.player.voyage, boat = useRef<HTMLElement>(null);
  useEffect(() => { let raf = 0; const tick = () => { if (boat.current) boat.current.style.left = `${G.live.sea.t * 100}%`; raf = requestAnimationFrame(tick); }; tick(); return () => cancelAnimationFrame(raf); }, []);
  if (!v) return null;
  return (
    <div className="seahud chip" role="status">
      <div className="ends"><span>{ISLANDS[v.from].name}</span><span>{BOATS[g.state.player.boatTier].name}</span><span>{ISLANDS[v.to].name}</span></div>
      <div className="track"><i ref={boat}>⛵</i></div>
      <div className="muted" style={{ fontWeight: 800 }}>
        {v.weather === "rain" ? "🌧️ Storm warning: just a shower, hold on to your hat. " : ""}
        {v.mode === "steer" ? (g.ui.touch ? "Steer with the stick. Sail into crates, bottles and fish to scoop them up!" : "Steer with A and D (or ← →). Sail into crates, bottles and fish to scoop them up!") : "Guided voyage: sit back and enjoy the view."}
      </div>
    </div>
  );
}

/** Touch controls: virtual stick in the left thumb zone, context action button in the right thumb zone. */
function Touch() {
  const g = useG(), game = gameRef.current, knob = useRef<HTMLElement>(null), ui = g.ui;
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
    if (game) game.input.stick = { x, y: -y };
    if (knob.current) knob.current.style.transform = `translate(${x * 36}px, ${y * 36}px)`;
  };
  const end = () => { if (game) game.input.stick = { x: 0, y: 0 }; if (knob.current) knob.current.style.transform = ""; };
  const pr = ui.prompt, label = ui.fishing ? "Reel" : ui.build ? "Place" : pr ? pr.verb : "—";
  return (
    <>
      <div className="stick" onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } game?.audio.unlock(); move(e); }} onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") move(e); }} onPointerUp={end} onPointerCancel={end} aria-label="Move"><i ref={knob} /></div>
      {ui.mode === "island" ? (
        <button className="actbtn" disabled={!pr && !ui.fishing && !ui.build} aria-label={label}
          onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } game?.setHolding(true); if (ui.build) game?.confirmBuild(); else game?.interact(); }}
          onPointerUp={() => game?.setHolding(false)} onPointerCancel={() => game?.setHolding(false)}>
          <span aria-hidden>{ui.fishing ? "🎣" : pr?.icon ?? "✋"}</span>{label}
        </button>
      ) : null}
    </>
  );
}
