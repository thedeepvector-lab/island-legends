"use client";
import { useEffect, useRef, useState } from "react";
import { G, useG } from "../core/store";
import { loadSave, send } from "../core/api";
import { Game, gameRef } from "../engine/game";
import { HELP } from "./HelpContent";
import { Hud } from "./Hud";
import { AvatarPanel, AvatarPicker, BoardPanel, BuildMenu, Collection, Crafting, Doll, HomePanel, Inventory, Journal, MenuPanel, SettingsPanel, Storage } from "./Panels";
import { MapPanel } from "./MapPanel";
import { Dialogue } from "./Dialogue";
import { Cards, Confirm } from "./Cards";
import { Panel } from "./bits";
import ClerkSignOut from "./ClerkSignOut";
import type { Avatar } from "@/shared/types";

function webglOk() { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } }

export default function PlayClient({ clerk }: { clerk: boolean }) {
  const g = useG(), ui = g.ui, holder = useRef<HTMLDivElement>(null);

  // 1. Check the browser, then fetch the authoritative save.
  useEffect(() => {
    let dead = false;
    G.set({ phase: "loading", loadStep: "Checking your browser…", touch: window.matchMedia("(pointer: coarse)").matches });
    if (!webglOk()) { G.set({ phase: "error", error: "This browser can't show 3D pictures (WebGL is switched off). Try the newest Chrome, Edge, Firefox or Safari." }); return; }
    G.set({ loadStep: "Fetching your island…" });
    loadSave().then((s) => {
      if (dead) return;
      G.state = s;
      G.set({ phase: s.player.created ? "playing" : "create", loadStep: "Painting the sea…", hint: s.quests.HH_PROLOGUE_001?.st === "active" || !s.player.created ? "move" : null });
    }).catch((e: Error) => { if (!dead) G.set({ phase: "error", error: e.message }); });
    return () => { dead = true; };
  }, []);

  // 2. Start the 3D game once there is a Wayfinder to play.
  useEffect(() => {
    if (ui.phase !== "playing" || !holder.current) return;
    const canvas = document.createElement("canvas"); canvas.className = "world"; canvas.tabIndex = 0; canvas.setAttribute("aria-label", "Game world");
    holder.current.prepend(canvas);
    let game: Game | null = null;
    try { game = new Game(canvas); gameRef.current = game; game.start(); canvas.focus(); }
    catch (e) { console.error(e); G.set({ phase: "error", error: "The 3D world could not start. Try reloading the page." }); }
    return () => { game?.dispose(); if (gameRef.current === game) gameRef.current = null; canvas.remove(); };
  }, [ui.phase]);

  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.code === "Escape" && (ui.phase === "playing")) { const t = e.target as HTMLElement; if (t?.tagName === "INPUT" || t?.tagName === "SELECT") gameRef.current?.escape(); } }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [ui.phase]);

  const reduced = ui.phase === "playing" && g.state?.player.settings.reducedMotion;
  return (
    <div className={`game${reduced ? " reduced" : ""}`} ref={holder} style={{ ["--ui" as string]: g.state?.player.settings.uiScale ?? 1 }}>
      {ui.phase === "loading" ? <div className="loading"><div><div className="bob">⛵</div><h1>Island Legends</h1><p>{ui.loadStep}</p></div></div> : null}
      {ui.phase === "error" ? <div className="loading"><div className="pop"><div className="emoji">🌊</div><h2>A wave got in the way</h2><p className="story">{ui.error}</p><button className="btn" onClick={() => window.location.reload()}>Try again</button></div></div> : null}
      {ui.phase === "create" ? <Creator /> : null}
      {ui.phase === "playing" ? (
        <>
          <Hud />
          {ui.dialogue ? <Dialogue key={ui.dialogue.npc} /> : null}
          {ui.panel === "inventory" ? <Inventory /> : null}
          {ui.panel === "storage" ? <Storage /> : null}
          {ui.panel === "craft" ? <Crafting /> : null}
          {ui.panel === "build" ? <BuildMenu /> : null}
          {ui.panel === "journal" ? <Journal /> : null}
          {ui.panel === "collection" ? <Collection /> : null}
          {ui.panel === "map" ? <MapPanel /> : null}
          {ui.panel === "settings" ? <SettingsPanel /> : null}
          {ui.panel === "avatar" ? <AvatarPanel /> : null}
          {ui.panel === "home" ? <HomePanel /> : null}
          {ui.panel === "board" ? <BoardPanel /> : null}
          {ui.panel === "help" ? <HelpPanel /> : null}
          {ui.panel === "menu" ? <MenuPanel signOut={clerk ? <ClerkSignOut /> : <a className="btn plain" href="/">🏝️ Back to the title page</a>} /> : null}
          <Cards />
          <Confirm />
        </>
      ) : null}
    </div>
  );
}

function HelpPanel() {
  const [id, setId] = useState(HELP[0].id), sec = HELP.find((s) => s.id === id)!;
  return (
    <Panel title="How to play" icon="❓">
      <div className="guide-nav" role="tablist">{HELP.map((s) => <button key={s.id} role="tab" aria-selected={s.id === id} onClick={() => setId(s.id)}>{s.icon} {s.title}</button>)}</div>
      <div className="help"><section><h3>{sec.icon} {sec.title}</h3>{sec.body}</section></div>
    </Panel>
  );
}

/** First visit: choose a display name and a look. Any play style is welcome; this is only cosmetic. */
function Creator() {
  const [name, setName] = useState(""), [a, setA] = useState<Avatar>({ skin: 1, hair: 1, shirt: 3, hat: "straw" }), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const ok = /^[\p{L}\p{N} _'-]{2,16}$/u.test(name.trim());
  const go = () => {
    setBusy(true); setErr("");
    void send("profile.create", { name: name.trim(), avatar: a }, { quiet: true }).then((r) => { setBusy(false); if (r.ok) G.set({ phase: "playing" }); else setErr(r.message); });
  };
  return (
    <div className="loading" style={{ overflow: "auto" }}>
      <form className="pop" style={{ width: "min(560px, 100%)", textAlign: "left", justifyItems: "stretch" }} onSubmit={(e) => { e.preventDefault(); if (ok && !busy) go(); }}>
        <h2 style={{ textAlign: "center" }}>Who is the new Wayfinder?</h2>
        <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 14, alignItems: "center" }}>
          <Doll a={a} />
          <div style={{ display: "grid", gap: 10 }}>
            <label className="field">Your island name<input type="text" value={name} maxLength={16} autoFocus placeholder="Type a name" onChange={(e) => setName(e.target.value)} aria-describedby="namehelp" /></label>
            <span id="namehelp" className="muted">2 to 16 letters or numbers. Don't use your real full name.</span>
          </div>
        </div>
        <AvatarPicker a={a} set={setA} hats={["none", "straw", "bandana"]} />
        {err ? <p className="warnline" role="alert">{err}</p> : null}
        <button className="btn big" type="submit" disabled={!ok || busy}>{busy ? "Setting sail…" : "Start my adventure"}</button>
      </form>
    </div>
  );
}
