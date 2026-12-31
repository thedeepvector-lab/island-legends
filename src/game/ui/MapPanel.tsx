"use client";
import { useEffect, useRef, useState } from "react";
import { G, useG } from "../core/store";
import { gameRef } from "../engine/game";
import { BOATS, routeBlock, routeKnown, weatherAt } from "@/shared/content";
import { ISLANDS, ISLAND_ORDER, chartDistance } from "@/shared/world";
import type { IslandId } from "@/shared/types";
import { Panel, Tabs, click } from "./bits";
import { paintMap } from "./Hud";

const ICON: Record<IslandId, string> = { hearthhome: "🏠", sandbar: "🏖️", whisperwood: "🌳", pebblebreak: "⛰️", coralveil: "🪸", emberkey: "🌋", moonlit: "🌙" };
const FILL: Record<IslandId, string> = { hearthhome: "#8fce6a", sandbar: "#f6e6b0", whisperwood: "#5fae5a", pebblebreak: "#a9b0b5", coralveil: "#ffb3a8", emberkey: "#8a6f78", moonlit: "#9db8e8" };

export function MapPanel() {
  const g = useG(), s = g.state, here = s.player.island, atChart = g.ui.panelArg === "sail";
  const [tab, setTab] = useState<"sea" | "island">(atChart ? "sea" : "island"), [sel, setSel] = useState<IslandId | null>(null);
  const unlocked = !!s.player.flags.mapUnlocked;
  const d = sel ? ISLANDS[sel] : null, block = sel && sel !== here ? routeBlock(s, sel) : null, w = weatherAt(g.now());
  return (
    <Panel title={atChart ? "Sea chart" : "Map"} icon="🗺️">
      <Tabs value={tab} onChange={setTab} options={[{ id: "island", label: `📍 ${ISLANDS[here].name}` }, { id: "sea", label: "🧭 Sea chart" }]} />
      {tab === "island" ? <LocalMap island={here} /> : !unlocked ? (
        <p className="muted" style={{ fontSize: "1.05rem" }}>The Sea Chart is on the dock, but it is no use until your boat floats. Finish “A Boat Worth Saving” first.</p>
      ) : (
        <div className="cols">
          <div className="chart">
            <svg viewBox="0 0 100 69" preserveAspectRatio="none" aria-hidden>
              {ISLAND_ORDER.filter((i) => i !== here && routeKnown(s, i)).map((i) => <line key={i} x1={ISLANDS[here].chart.x} y1={ISLANDS[here].chart.y} x2={ISLANDS[i].chart.x} y2={ISLANDS[i].chart.y} stroke={routeBlock(s, i) ? "#ffffff66" : "#fff"} strokeWidth={sel === i ? 0.9 : 0.5} strokeDasharray="1.6 1.4" />)}
            </svg>
            {ISLAND_ORDER.map((i) => {
              const known = routeKnown(s, i), c = ISLANDS[i].chart;
              return (
                <button key={i} className={`isle${known ? "" : " unknown"}${sel === i ? " sel" : ""}`} style={{ left: `${c.x}%`, top: `${(c.y / 69) * 100}%` }} onClick={() => { click(); setSel(known ? i : null); if (!known) G.toast("Uncharted waters. Keep following the story to learn the way.", "info", "🌫️"); }} aria-label={known ? ISLANDS[i].name : "Unknown island"}>
                  <div className="blob" style={known ? { background: FILL[i] } : undefined}>{known ? ICON[i] : "?"}</div>
                  <span>{known ? ISLANDS[i].name : "? ? ?"}{i === here ? " (you)" : ""}</span>
                </button>
              );
            })}
          </div>
          <aside className="detail" aria-live="polite">
            {d && sel ? (
              <>
                <h3>{ICON[sel]} {d.name}</h3>
                <p>{s.player.flags[`seen_${sel}`] || sel === "hearthhome" ? d.tagline : "You haven't landed here yet. Who knows what is waiting?"}</p>
                {sel !== here ? (
                  <>
                    <div className="row"><span className="tag">Sea: {d.difficulty}</span><span className="tag">Weather: {w}</span><span className="tag">About {Math.round(14 + chartDistance(here, sel) * 0.4)} seconds</span></div>
                    <p className="muted">Needs: {BOATS[Math.max(1, d.boatTier)].name}. You have: {BOATS[s.player.boatTier].name}.</p>
                    {block ? <p className="warnline" role="status">🔒 {block}</p> : atChart ? (
                      <div style={{ display: "grid", gap: 8 }}>
                        <button className="btn" onClick={() => gameRef.current?.sail(sel, "guided")}>⛵ Sail (guided)</button>
                        <button className="btn teal" onClick={() => gameRef.current?.sail(sel, "steer")}>🧭 Sail (I'll steer)</button>
                        <p className="muted">Steering lets you scoop up floating crates and bottles on the way.</p>
                      </div>
                    ) : <p className="okline">Ready! Go to the Sea Chart ⚓ on the dock to set sail.</p>}
                  </>
                ) : <p className="okline">You are here.</p>}
              </>
            ) : <p className="muted">{atChart ? "Pick an island to sail to." : "Pick an island to read about it. To sail, use the Sea Chart ⚓ on any dock."}</p>}
          </aside>
        </div>
      )}
    </Panel>
  );
}

function LocalMap({ island }: { island: IslandId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const t = setInterval(() => { const cv = ref.current, ctx = cv?.getContext("2d"); if (cv && ctx) paintMap(ctx, cv.width, island, false); }, 250); return () => clearInterval(t); }, [island]);
  return (
    <div>
      <div className="localmap"><canvas ref={ref} width={512} height={512} /></div>
      <div className="legend"><span>🔶 You</span><span>⭐ Quest</span><span>⚓ Dock</span><span>🙂 Islander</span><span>📍 Landmark</span><span>🟥 Things you built</span><span>⬛ Not explored yet</span></div>
      <p className="muted" style={{ textAlign: "center", marginTop: 6 }}>North is up. Dark squares clear as you explore.</p>
    </div>
  );
}
