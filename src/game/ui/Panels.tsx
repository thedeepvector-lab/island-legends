"use client";
import { useState } from "react";
import { G, useG } from "../core/store";
import { send } from "../core/api";
import { gameRef, keyName } from "../engine/game";
import {
  BUILD_CATS, COLLECTIONS, COLLECTION_TOTAL, HAIR_COLORS, HATS, HOME_LEVELS, MILESTONES, QUEST_LIST, RECIPE_CATS, RECIPE_LIST, SHIRT_COLORS, SKIN_TONES,
  STATION_NAMES, STRUCTURE_LIST, TIERS, activeEvents, friendLevel, FRIEND_LEVELS, NPCS, packCapacity, recipeFor, skillLevel, storageCapacity, tierOf, type QuestDef, type RecipeCat, type BuildCat,
} from "@/shared/content";
import { ITEMS, RARITY_ORDER, TYPE_ORDER, isProtected, itemName } from "@/shared/items";
import { islandRating } from "@/shared/rating";
import { DEFAULT_SETTINGS, currentObjective, objectiveProgress, questAvailable, recipeBlock, rewardLines, slotsUsed, stationsNear, tagCount } from "@/shared/rules";
import type { Avatar, Bag, Container, Settings } from "@/shared/types";
import { ItemTile, Panel, Stepper, Tabs, Toggle, click } from "./bits";

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const sfx = (n: "craft" | "pop" | "good" | "place") => gameRef.current?.sfx(n);

/* ───────────────────────── Backpack ───────────────────────── */

type Sort = "type" | "recent" | "rarity" | "name";
function sorted(bag: Bag, sort: Sort): [string, number][] {
  const e = Object.entries(bag);
  if (sort === "recent") return e.reverse();
  if (sort === "name") return e.sort((a, b) => itemName(a[0]).localeCompare(itemName(b[0])));
  if (sort === "rarity") return e.sort((a, b) => RARITY_ORDER.indexOf(ITEMS[b[0]].rarity) - RARITY_ORDER.indexOf(ITEMS[a[0]].rarity) || itemName(a[0]).localeCompare(itemName(b[0])));
  return e.sort((a, b) => TYPE_ORDER.indexOf(ITEMS[a[0]].type) - TYPE_ORDER.indexOf(ITEMS[b[0]].type) || itemName(a[0]).localeCompare(itemName(b[0])));
}
/** Split a bag into backpack slots: a stack of 150 Wood shows as 99 + 51. */
const stacks = (list: [string, number][]) => list.flatMap(([id, q]) => { const st = ITEMS[id].stack, out: [string, number][] = []; for (let left = q; left > 0; left -= st) out.push([id, Math.min(st, left)]); return isProtected(id) ? [[id, q] as [string, number]] : out; });

export function Inventory() {
  const g = useG(), s = g.state, [tab, setTab] = useState<"pack" | "overflow" | "tools">("pack"), [sort, setSort] = useState<Sort>("type"), [sel, setSel] = useState<string | null>(null), [qty, setQty] = useState(1);
  const bag = tab === "tools" ? {} : s.inv[tab], cap = packCapacity(s), used = slotsUsed(s.inv.pack), tiles = stacks(sorted(bag, sort));
  const d = sel ? ITEMS[sel] : null, have = sel ? (tab === "tools" ? 1 : bag[sel] ?? 0) : 0, over = Object.keys(s.inv.overflow).length;
  const discard = () => {
    const go = () => void send("inv.discard", { item: sel, qty: Math.min(qty, have) }).then(() => setQty(1));
    if (d && RARITY_ORDER.indexOf(d.rarity) >= 2) G.set({ confirm: { title: `Throw away ${d.name}?`, text: `${d.name} is ${d.rarity.toLowerCase()} and hard to find. Thrown-away items are gone for good.`, yes: "Throw away", onYes: go } }); else go();
  };
  return (
    <Panel title="Backpack" icon="🎒">
      <Tabs value={tab} onChange={(t) => { setTab(t); setSel(null); }} options={[{ id: "pack", label: `Backpack ${used}/${cap}` }, { id: "overflow", label: `Overflow${over ? ` (${over})` : ""}` }, { id: "tools", label: "Tool belt" }]} />
      <div className="cols">
        <div>
          {tab !== "tools" ? (
            <div className="row" style={{ marginBottom: 10 }}>
              <label className="muted" htmlFor="sort" style={{ fontWeight: 800 }}>Sort by</label>
              <select id="sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ font: "inherit", fontWeight: 800, borderRadius: 10, border: "2.5px solid var(--ink)", padding: "2px 8px" }}>
                <option value="type">Type</option><option value="recent">Newest first</option><option value="rarity">Rarity</option><option value="name">Name</option>
              </select>
              {tab === "overflow" ? <span className="muted">Things that didn't fit wait here safely. Move them back when you have room.</span> : null}
            </div>
          ) : <p className="muted" style={{ marginBottom: 10 }}>Tools never take up backpack space, and the game always picks the best one for the job.</p>}
          <div className="grid">
            {tab === "tools" ? s.player.tools.map((t) => <ItemTile key={t} item={t} selected={sel === t} onClick={() => setSel(t)} />) : tiles.map(([id, q], i) => <ItemTile key={id + i} item={id} qty={q} selected={sel === id} onClick={() => { click(); setSel(id); setQty(1); }} />)}
            {tab === "pack" ? Array.from({ length: Math.max(0, cap - used) }, (_, i) => <div key={`e${i}`} className="tile empty" aria-hidden />) : null}
          </div>
          {tab === "overflow" && !over ? <p className="muted" style={{ marginTop: 10 }}>Nothing here. When your backpack is full, extra items land here instead of being lost.</p> : null}
        </div>
        <aside className="detail" aria-live="polite">
          {d ? (
            <>
              <div className="row"><span className="big">{d.icon}</span><div><h3>{d.name}</h3><span className="tag">{d.type}</span> <span className="tag">{d.rarity}</span></div></div>
              <p>{d.desc}</p>
              {tab !== "tools" ? <p className="muted">You have {have}.{d.sell ? ` Mira pays ${d.sell} 🐚 each.` : ""}</p> : null}
              {tab === "pack" && d.energy ? <button className="btn small" onClick={() => void send("inv.use", { item: sel }).then((r) => r.ok && sfx("good"))}>Eat (+{d.energy} energy)</button> : null}
              {tab === "pack" || tab === "tools" ? (
                <div><div className="muted" style={{ fontWeight: 800 }}>Put in quick slot</div><div className="row">{[0, 1, 2, 3, 4].map((i) => <button key={i} className="stepper" style={{ border: 0, background: "none", padding: 0 }} onClick={() => void send("inv.quick", { slot: i, item: s.player.quick[i] === sel ? null : sel })}><span className="kbd" style={s.player.quick[i] === sel ? { background: "var(--sun)" } : undefined}>{i + 1}</span></button>)}</div></div>
              ) : null}
              {tab === "overflow" ? <button className="btn small" onClick={() => void send("inv.move", { item: sel, qty: 9999, from: "overflow", to: "pack" })}>Move to backpack</button> : null}
              {tab === "pack" && !isProtected(sel!) ? (
                <div className="row"><Stepper value={Math.min(qty, have)} max={have} onChange={setQty} /><button className="btn small pink" onClick={discard}>Throw away</button></div>
              ) : null}
              {isProtected(sel!) ? <p className="okline">🔒 Quest item: it can't be lost, sold or thrown away.</p> : null}
            </>
          ) : <p className="muted">Pick an item to see what it is for.</p>}
        </aside>
      </div>
    </Panel>
  );
}

export function Storage() {
  const g = useG(), s = g.state, [all, setAll] = useState(true);
  const cap = storageCapacity(s), used = slotsUsed(s.inv.storage), pcap = packCapacity(s), pused = slotsUsed(s.inv.pack);
  const col = (c: Container, to: Container, title: string, u: number, cp: number) => (
    <div>
      <h3 style={{ marginBottom: 8 }}>{title} <span className="tag">{u}/{cp} slots</span></h3>
      <div className="grid">
        {stacks(sorted(s.inv[c], "type")).filter(([id]) => !isProtected(id)).map(([id, q], i) => <ItemTile key={id + i} item={id} qty={q} onClick={() => void send("inv.move", { item: id, qty: all ? q : 1, from: c, to }).then((r) => r.ok && sfx("pop"))} />)}
        {Array.from({ length: Math.max(0, Math.min(12, cp - u)) }, (_, i) => <div key={i} className="tile empty" aria-hidden />)}
      </div>
    </div>
  );
  return (
    <Panel title="Home storage" icon="📦">
      <div className="row" style={{ marginBottom: 12 }}><span style={{ fontWeight: 800 }}>Tap an item to move it across.</span><Toggle on={all} onChange={setAll} label="Move whole stack" /><span className="muted">{all ? "Whole stack" : "One at a time"}</span></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>{col("pack", "storage", "🎒 Backpack", pused, pcap)}{col("storage", "pack", "📦 Storage", used, cap)}</div>
      <p className="muted" style={{ marginTop: 12 }}>Every Storage Crate you place adds 12 slots, and all crates share the same storage. If storage is full, items simply stay in your backpack.</p>
    </Panel>
  );
}

/* ───────────────────────── Crafting ───────────────────────── */

export function Crafting() {
  const g = useG(), s = g.state, [cat, setCat] = useState<RecipeCat>("Tools"), [qtys, setQtys] = useState<Record<string, number>>({});
  const near = stationsNear(s, { x: g.live.x, z: g.live.z }), now = g.now();
  const list = RECIPE_LIST.filter((r) => r.cat === cat && !(r.locked && !s.player.recipes.includes(r.id)) && !(r.event && !activeEvents(now).some((e) => e.id === r.event)));
  const hidden = RECIPE_LIST.filter((r) => r.cat === cat).length - list.length;
  return (
    <Panel title="Crafting" icon="🛠️">
      <div className="row" style={{ marginBottom: 10 }}>
        <span style={{ fontWeight: 800 }}>Stations in reach:</span>
        {near.length ? near.map((n) => <span key={n} className="ing">✔ {STATION_NAMES[n]}</span>) : <span className="ing no">none: stand near a workbench or a dock toolbox</span>}
      </div>
      <Tabs value={cat} onChange={setCat} options={RECIPE_CATS.map((c) => ({ id: c, label: c }))} />
      <div className="list">
        {list.map((r) => {
          const out = ITEMS[r.out], isTool = out.type === "Tool", q = isTool ? 1 : qtys[r.id] ?? 1;
          const max = Math.max(1, Math.min(20, ...r.ing.map((i) => Math.floor((i.item ? s.inv.pack[i.item] ?? 0 : tagCount(s, i.tag!)) / i.qty))));
          const block = recipeBlock(s, r.id, q, now), noStation = r.station !== "none" && !near.includes(r.station);
          const reason = block ?? (noStation ? `Stand near a ${STATION_NAMES[r.station]} to craft this.` : null);
          return (
            <div key={r.id} className={`card${reason ? " locked" : ""}`}>
              <h4><span style={{ fontSize: "1.6rem" }}>{out.icon}</span>{out.name}{r.qty > 1 ? ` ×${r.qty}` : ""}<span className="tag" style={{ marginLeft: "auto" }}>{r.station === "none" ? "No station needed" : STATION_NAMES[r.station]}</span></h4>
              <p className="muted">{out.desc}</p>
              <div className="row">
                {r.ing.map((i, k) => { const have = i.item ? s.inv.pack[i.item] ?? 0 : tagCount(s, i.tag!), need = i.qty * q; return <span key={k} className={`ing${have < need ? " no" : ""}`}>{i.item ? ITEMS[i.item].icon : "🐟"} {i.item ? itemName(i.item) : `Any ${i.tag}`} {have}/{need}</span>; })}
              </div>
              <div className="row">
                {!isTool ? <Stepper value={Math.min(q, 20)} max={Math.min(20, max)} onChange={(v) => setQtys({ ...qtys, [r.id]: v })} /> : null}
                <button className="btn small" disabled={!!reason} onClick={() => void send("craft", { recipe: r.id, qty: q }).then((res) => { if (res.ok) { sfx("craft"); setQtys({ ...qtys, [r.id]: 1 }); } })}>Craft</button>
                {reason ? <span className="warnline" role="status">{reason}</span> : <span className="okline">Ready to craft</span>}
              </div>
            </div>
          );
        })}
        {hidden ? <p className="muted">🔒 {hidden} more {cat.toLowerCase()} recipe{hidden > 1 ? "s" : ""} to learn. Follow the story and watch for festivals.</p> : null}
      </div>
    </Panel>
  );
}

/* ───────────────────────── Build menu ───────────────────────── */

export function BuildMenu() {
  const g = useG(), s = g.state, [cat, setCat] = useState<BuildCat>("Essentials"), rating = islandRating(s);
  return (
    <Panel title="Build" icon="🏗️">
      <div className="cols">
        <div>
          <Tabs value={cat} onChange={setCat} options={BUILD_CATS.map((c) => ({ id: c, label: c }))} />
          <div className="list">
            {STRUCTURE_LIST.filter((d) => d.cat === cat && !d.fixed).map((d) => {
              const it = ITEMS[d.type], n = s.inv.pack[d.type] ?? 0, r = recipeFor(d.type), known = r && !(r.locked && !s.player.recipes.includes(r.id));
              return (
                <div key={d.type} className={`card${n ? "" : " locked"}`}>
                  <h4><span style={{ fontSize: "1.6rem" }}>{it.icon}</span>{it.name}<span className="tag" style={{ marginLeft: "auto" }}>{d.w}×{d.d} steps</span></h4>
                  <p className="muted">{it.desc}</p>
                  <div className="row">
                    <button className="btn small" disabled={!n} onClick={() => { click(); gameRef.current?.enterBuild(d.type); }}>Place{n ? ` (${n})` : ""}</button>
                    {!n && known ? <><span className="muted" style={{ fontWeight: 800 }}>Craft one first ({STATION_NAMES[r!.station]}):</span>{r!.ing.map((i, k) => <span key={k} className={`ing${(s.inv.pack[i.item!] ?? 0) < i.qty ? " no" : ""}`}>{ITEMS[i.item!].icon} {s.inv.pack[i.item!] ?? 0}/{i.qty}</span>)}</> : null}
                    {!n && !known ? <span className="warnline">Recipe not learned yet</span> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <aside className="detail">
          <h3>Island rating</h3>
          <div style={{ fontSize: "1.6rem" }} aria-label={`${rating.stars} out of 5 stars`}>{"★".repeat(rating.stars)}<span style={{ opacity: 0.25 }}>{"★".repeat(5 - rating.stars)}</span></div>
          {rating.parts.map((p) => <div key={p.name}><div className="row" style={{ justifyContent: "space-between", fontWeight: 800, fontSize: ".86rem" }}><span>{p.name}</span><span>{Math.round(p.value * 100)}%</span></div><div className="bar"><i style={{ width: `${p.value * 100}%` }} /></div>{p.tip ? <div className="muted">{p.tip}</div> : null}</div>)}
          <button className="btn small teal" onClick={() => gameRef.current?.enterBuild(null)}>Move or pick up things</button>
          <p className="muted">Picking something up gives the whole item back. Nothing is wasted.</p>
        </aside>
      </div>
    </Panel>
  );
}

/* ───────────────────────── Journal ───────────────────────── */

function QuestCard({ q }: { q: QuestDef }) {
  const g = useG(), s = g.state, st = s.quests[q.id], done = st?.st === "done", cur = done ? -1 : currentObjective(s, q), rewards = rewardLines(q.rewards);
  return (
    <div className="card">
      <h4>{done ? "✅" : q.type === "Main" ? "⭐" : "💬"} {q.name}{g.ui.tracked === q.id && !done ? <span className="tag">Tracking</span> : null}</h4>
      <p>{done ? q.done : q.desc}</p>
      {!done ? (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 3 }}>
          {q.objectives.map((o, i) => { const v = objectiveProgress(s, q, i), ok = v >= o.n; return <li key={i} style={{ fontWeight: 700, opacity: ok ? 0.6 : 1 }}>{ok ? "✔" : i === cur ? "➜" : "○"} {o.text}{o.n > 1 ? <b> {v}/{o.n}</b> : null}</li>; })}
        </ul>
      ) : null}
      {rewards.length ? <div className="row"><span className="muted" style={{ fontWeight: 800 }}>{done ? "You got:" : "Reward:"}</span>{rewards.map((r) => <span key={r} className="ing">{r}</span>)}</div> : null}
      {!done ? (
        <div className="row">
          <button className="btn small" disabled={g.ui.tracked === q.id} onClick={() => { click(); G.set({ tracked: q.id }); }}>{g.ui.tracked === q.id ? "Tracking" : "Track this"}</button>
          {q.type !== "Main" ? <button className="btn small plain" onClick={() => G.set({ confirm: { title: `Cancel “${q.name}”?`, text: "You keep everything in your backpack. You can accept the request again later, but its counters start over.", yes: "Cancel request", onYes: () => void send("quest.abandon", { id: q.id }) } })}>Cancel request</button> : <span className="muted">Story quests can't be cancelled, and they never run out of time.</span>}
        </div>
      ) : null}
    </div>
  );
}
export function Journal() {
  const g = useG(), s = g.state, [tab, setTab] = useState<"main" | "resident" | "other" | "done">("main");
  const active = QUEST_LIST.filter((q) => s.quests[q.id]?.st === "active"), done = QUEST_LIST.filter((q) => s.quests[q.id]?.st === "done");
  const pick = tab === "main" ? active.filter((q) => q.type === "Main") : tab === "resident" ? active.filter((q) => q.type === "Resident") : tab === "other" ? active.filter((q) => ["Discovery", "Collection", "Challenge"].includes(q.type)) : done.slice().reverse();
  const open = QUEST_LIST.filter((q) => q.type !== "Main" && questAvailable(s, q));
  const tier = tierOf(s), next = TIERS[tier + 1];
  return (
    <Panel title="Journal" icon="📖">
      <Tabs value={tab} onChange={setTab} options={[{ id: "main", label: "Main story" }, { id: "resident", label: "Resident requests" }, { id: "other", label: "Discovery & challenge" }, { id: "done", label: `Finished (${done.length})` }]} />
      <div className="list">
        {pick.map((q) => <QuestCard key={q.id} q={q} />)}
        {!pick.length ? <p className="muted">{tab === "done" ? "Nothing finished yet. Your adventure is just beginning!" : tab === "main" ? (s.player.flags.storyDone ? "You finished the story. You are a Legend! The islands are yours to enjoy." : "No story quest right now.") : "Nothing here at the moment."}</p> : null}
        {tab !== "main" && tab !== "done" && open.length ? <div className="card"><h4>💬 Islanders who could use a hand</h4>{open.map((q) => <div key={q.id} style={{ fontWeight: 700 }}>{NPCS[q.giver!].name}: {q.name} <span className="muted">({q.type})</span></div>)}<p className="muted">Talk to them to accept.</p></div> : null}
        {tab === "main" ? (
          <div className="card">
            <h4>🏅 Your rank: {TIERS[tier].name}</h4>
            {next ? <p><b>Next: {next.name}.</b> {next.proof}. Unlocks: {next.unlock}.</p> : <p>You have reached the highest rank there is.</p>}
            <div className="row">{(["gather", "craft", "wayfind", "fish"] as const).map((k) => <span key={k} className="ing">{{ gather: "Gathering", craft: "Crafting", wayfind: "Wayfinding", fish: "Fishing" }[k]} level {skillLevel(s.player.skills[k])}</span>)}</div>
            <div className="row">{(Object.keys(NPCS) as (keyof typeof NPCS)[]).filter((n) => s.friends[n]).map((n) => <span key={n} className="tag">{NPCS[n].name}: {FRIEND_LEVELS[friendLevel(s.friends[n].pts)].name}</span>)}</div>
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

/* ───────────────────────── Collection ───────────────────────── */

export function Collection() {
  const g = useG(), s = g.state, [cat, setCat] = useState(COLLECTIONS[0].id), [sel, setSel] = useState<string | null>(null), [only, setOnly] = useState<"all" | "found" | "missing">("all");
  const c = COLLECTIONS.find((x) => x.id === cat)!, total = Object.keys(s.disc).filter((d) => COLLECTIONS.some((x) => x.entries.some((e) => e.id === d))).length;
  const next = MILESTONES.find((m) => total < m.at), e = c.entries.find((x) => x.id === sel), found = e ? s.disc[e.id] : null;
  const crafted = RECIPE_LIST.filter((r) => s.player.counters[`craft:${r.out}`]).length;
  return (
    <Panel title="Collection" icon="🦋">
      <div className="row" style={{ marginBottom: 8 }}><b>{total} of {COLLECTION_TOTAL} discovered.</b>{next ? <span className="muted">Next reward at {next.at}: {next.shells} 🐚{next.shards ? ` + ${next.shards} ⭐` : ""}</span> : <span className="okline">Every reward earned!</span>}<span className="tag">Recipes made: {crafted}/{RECIPE_LIST.length}</span></div>
      <div className="bar" style={{ marginBottom: 12 }}><i style={{ width: `${(total / COLLECTION_TOTAL) * 100}%` }} /></div>
      <Tabs value={cat} onChange={(v) => { setCat(v); setSel(null); }} options={COLLECTIONS.map((x) => ({ id: x.id, label: `${x.icon} ${x.name} ${x.entries.filter((en) => s.disc[en.id]).length}/${x.entries.length}` }))} />
      <div className="row" style={{ marginBottom: 10 }}>{(["all", "found", "missing"] as const).map((o) => <button key={o} className="tab" aria-selected={only === o} onClick={() => setOnly(o)}>{o === "all" ? "Show all" : o === "found" ? "Found" : "Still to find"}</button>)}</div>
      <div className="cols">
        <div className="grid">
          {c.entries.filter((en) => only === "all" || (only === "found") === !!s.disc[en.id]).map((en) => s.disc[en.id]
            ? <button key={en.id} className={`tile${sel === en.id ? " sel" : ""}`} onClick={() => setSel(en.id)} aria-label={en.name}>{en.icon}</button>
            : <button key={en.id} className={`tile unknown${sel === en.id ? " sel" : ""}`} onClick={() => setSel(en.id)} aria-label="Not found yet">?</button>)}
        </div>
        <aside className="detail" aria-live="polite">
          {e ? (found ? (
            <><div className="big">{e.icon}</div><h3>{e.name}</h3><p>{e.hint}</p>{found.d?.size ? <p className="okline">Biggest catch: {found.d.size} cm</p> : null}<p className="muted">Found on {found.loc ? (found.loc.charAt(0).toUpperCase() + found.loc.slice(1)) : "your travels"}.</p></>
          ) : <><div className="big">❔</div><h3>Not found yet</h3><p className="muted">{c.id === "fish" ? "Try fishing in different places, and at night." : c.id === "landmarks" ? "Walk right up to interesting buildings and places." : c.id === "creatures" ? "Sneak close to animals and press the action key to look." : c.id === "stories" ? "Become friends with an islander by helping and giving gifts they like." : "Explore every island and gather everything you see."}</p></>) : <p className="muted">Pick an entry to read about it.</p>}
        </aside>
      </div>
    </Panel>
  );
}

/* ───────────────────────── Settings ───────────────────────── */

const KEY_LABELS: Record<string, string> = { up: "Walk forward", down: "Walk back", left: "Walk left", right: "Walk right", run: "Run", interact: "Interact / gather", inventory: "Backpack", journal: "Journal", map: "Map", build: "Build", craft: "Crafting", collection: "Collection", help: "Help" };
export function SettingsPanel() {
  const g = useG(), [st, setSt] = useState<Settings>(() => structuredClone(g.state.player.settings)), [listen, setListen] = useState<string | null>(null);
  const apply = (patch: Partial<Settings>) => { const n = { ...st, ...patch }; setSt(n); G.state.player.settings = n; gameRef.current?.applySettings(n); G.emit(); };
  const save = () => { void send("settings.save", { settings: st }, { quiet: true }); G.close(); G.toast("Settings saved.", "good"); };
  const range = (k: "master" | "music" | "ambience" | "effects" | "camSensitivity" | "uiScale", label: string, min = 0, max = 1, step = 0.05) => (
    <div className="setting"><label htmlFor={k}>{label}</label><input id={k} type="range" min={min} max={max} step={step} value={st[k]} onChange={(e) => apply({ [k]: Number(e.target.value) })} /></div>
  );
  return (
    <Panel title="Settings" icon="⚙️" narrow onClose={save}>
      <h3>Sound</h3>
      {range("master", "Everything")}{range("music", "Music")}{range("ambience", "Waves, wind and birds")}{range("effects", "Sound effects")}
      <h3 style={{ marginTop: 16 }}>Picture</h3>
      <div className="setting"><label htmlFor="q">Graphics quality</label><select id="q" value={st.quality} onChange={(e) => apply({ quality: e.target.value as Settings["quality"] })}><option value="low">Low (fastest)</option><option value="medium">Medium</option><option value="high">High (shadows)</option></select></div>
      <div className="setting"><span>Reduced motion and effects<div className="muted">Stops waves, rain, clouds and bouncy menus.</div></span><Toggle on={st.reducedMotion} onChange={(v) => apply({ reducedMotion: v })} label="Reduced motion" /></div>
      {range("uiScale", "Size of buttons and text", 0.8, 1.4)}
      <h3 style={{ marginTop: 16 }}>Controls</h3>
      {range("camSensitivity", "Camera speed", 0.3, 2)}
      <div className="setting"><span>Flip camera up and down</span><Toggle on={st.invertY} onChange={(v) => apply({ invertY: v })} label="Invert camera" /></div>
      <div className="setting"><span>Show the yellow guide beam and arrows<div className="muted">Turn off if you would rather find things yourself.</div></span><Toggle on={st.hints} onChange={(v) => apply({ hints: v })} label="Guide beam" /></div>
      <h4 style={{ marginTop: 12 }}>Change keys</h4>
      <p className="muted">Press a button, then press the key you want. Arrow keys always walk too.</p>
      {Object.keys(DEFAULT_SETTINGS.keys).map((k) => (
        <div className="setting" key={k}><span>{KEY_LABELS[k]}</span>
          <button className="btn small plain" onKeyDown={(e) => { if (listen !== k) return; e.preventDefault(); e.stopPropagation(); if (e.code !== "Escape") { const keys = { ...st.keys }; for (const o of Object.keys(keys)) if (keys[o] === e.code) keys[o] = st.keys[k]; keys[k] = e.code; apply({ keys }); } setListen(null); }} onClick={() => setListen(k)} onBlur={() => listen === k && setListen(null)}>{listen === k ? "Press a key…" : keyName(st.keys[k])}</button>
        </div>
      ))}
      <div className="row" style={{ marginTop: 14 }}><button className="btn" onClick={save}>Save settings</button><button className="btn plain" onClick={() => apply(structuredClone(DEFAULT_SETTINGS))}>Reset everything</button></div>
      <p className="muted" style={{ marginTop: 10 }}>Everyone in the game talks in written speech bubbles, so nothing is missed with the sound off.</p>
    </Panel>
  );
}

/* ───────────────────────── Look (avatar) ───────────────────────── */

export function Doll({ a }: { a: Avatar }) {
  return (
    <div className="doll" aria-hidden>
      <div className="bd" style={{ background: hex(SHIRT_COLORS[a.shirt]) }} /><div className="hd" style={{ background: hex(SKIN_TONES[a.skin]) }} />
      <div className="hr" style={{ background: hex(HAIR_COLORS[a.hair]) }} /><div className="ey" style={{ left: 46 }} /><div className="ey" style={{ left: 67 }} />
      {a.hat !== "none" ? <div className="ht">{HATS[a.hat].icon}</div> : null}
    </div>
  );
}
export function AvatarPicker({ a, set, hats, shards, onBuy }: { a: Avatar; set: (a: Avatar) => void; hats: string[]; shards?: number; onBuy?: (hat: string) => void }) {
  const sw = (key: "skin" | "hair" | "shirt", colors: number[], label: string) => (
    <div><div style={{ fontWeight: 800 }}>{label}</div><div className="swatches">{colors.map((c, i) => <button key={i} className="swatch" style={{ background: hex(c) }} aria-pressed={a[key] === i} aria-label={`${label} ${i + 1}`} onClick={() => { click(); set({ ...a, [key]: i }); }} />)}</div></div>
  );
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {sw("skin", SKIN_TONES, "Skin")}{sw("hair", HAIR_COLORS, "Hair")}{sw("shirt", SHIRT_COLORS, "Shirt")}
      <div><div style={{ fontWeight: 800 }}>Hat</div>
        <div className="swatches">
          {Object.entries(HATS).map(([id, h]) => hats.includes(id)
            ? <button key={id} className="swatch" aria-pressed={a.hat === id} aria-label={h.name} title={h.name} onClick={() => { click(); set({ ...a, hat: id }); }}>{h.icon}</button>
            : onBuy ? <button key={id} className="swatch" style={{ opacity: 0.6, width: "auto", borderRadius: 99, padding: "0 10px", fontWeight: 800, fontSize: ".85rem" }} title={h.how ?? `${h.name}: ${h.cost} Star Shards`} disabled={h.cost < 0 || (shards ?? 0) < h.cost} onClick={() => onBuy(id)}>{h.icon} {h.cost < 0 ? "🔒" : `${h.cost}⭐`}</button> : null)}
        </div>
      </div>
    </div>
  );
}
export function AvatarPanel() {
  const g = useG(), p = g.state.player, [a, setA] = useState<Avatar>(p.avatar);
  const save = (n: Avatar) => { setA(n); void send("profile.avatar", { avatar: n }, { quiet: true }).then(() => gameRef.current?.refreshAvatar()); };
  return (
    <Panel title="Change your look" icon="🪞" narrow>
      <div style={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: 16, alignItems: "center" }}>
        <Doll a={a} />
        <AvatarPicker a={a} set={save} hats={p.hats} shards={p.shards} onBuy={(hat) => void send("shop.hat", { hat }).then((r) => { if (r.ok) { sfx("good"); setA(G.state.player.avatar); gameRef.current?.refreshAvatar(); } })} />
      </div>
      <p className="muted" style={{ marginTop: 12 }}>Hats are just for fun. You earn Star Shards ⭐ by playing: quests, discoveries and rare finds. Nothing in this game costs real money.</p>
    </Panel>
  );
}

/* ───────────────────────── Home, notice board, menu ───────────────────────── */

export function HomePanel() {
  const g = useG(), s = g.state, lvl = s.player.homeLevel, next = HOME_LEVELS[lvl + 1], rating = islandRating(s);
  return (
    <Panel title={`Your home: ${HOME_LEVELS[lvl].name}`} icon="🏠" narrow>
      <div className="list">
        <div className="card"><h4>Island rating {"★".repeat(rating.stars)}</h4><p className="muted">{rating.parts.find((p) => p.tip)?.tip ?? "Your island is a five-star paradise!"}</p></div>
        {next ? (
          <div className="card">
            <h4>🔨 Upgrade to {next.name}</h4>
            <p className="muted">Adds 3 backpack slots and 12 storage slots, and makes the whole village look grander.</p>
            <div className="row">{next.cost.map(([it, n]) => <span key={it} className={`ing${(s.inv.pack[it] ?? 0) < n ? " no" : ""}`}>{ITEMS[it].icon} {itemName(it)} {s.inv.pack[it] ?? 0}/{n}</span>)}</div>
            {lvl === 1 && tierOf(s) < 5 ? <p className="warnline">Unlocks at rank Islander: {TIERS[5].proof}.</p> : null}
            <button className="btn small" onClick={() => void send("home.upgrade").then((r) => { if (r.ok) { sfx("place"); gameRef.current?.cheer(); } })}>Upgrade home</button>
          </div>
        ) : <div className="card"><h4>🏆 Fully upgraded</h4><p>The Wayfinder Lodge is the finest home in the archipelago.</p></div>}
        <div className="row"><button className="btn small teal" onClick={() => G.open("avatar")}>Change your look</button>{lvl > 0 ? <button className="btn small plain" onClick={() => G.open("storage")}>Open storage</button> : null}<button className="btn small plain" onClick={() => G.open("build")}>Build menu</button></div>
      </div>
    </Panel>
  );
}
export function BoardPanel() {
  const g = useG(), s = g.state, ev = activeEvents(g.now()), open = QUEST_LIST.filter((q) => q.type !== "Main" && questAvailable(s, q));
  return (
    <Panel title="Notice board" icon="📋" narrow>
      <div className="list">
        <h3>Happening now</h3>
        {ev.length ? ev.map((e) => <div key={e.id} className="card"><h4>{e.icon} {e.name}</h4><p>{e.desc}</p></div>) : <div className="card"><p>No festival today. The <b>Driftwood Festival</b> 🎏 comes every weekend, and <b>Rare Fish Season</b> 🐉 visits every third week.</p></div>}
        <h3>Islanders asking for help</h3>
        {open.length ? open.map((q) => <div key={q.id} className="card"><h4>💬 {NPCS[q.giver!].name}: {q.name}</h4><p className="muted">{q.desc}</p></div>) : <p className="muted">Nobody needs anything right now. Check back as your story moves on.</p>}
        <p className="muted">Visiting friends, guestbooks and trading are planned for a future update.</p>
      </div>
    </Panel>
  );
}
export function MenuPanel({ signOut }: { signOut: React.ReactNode }) {
  return (
    <Panel title="Paused" icon="🌴" narrow>
      <div className="list" style={{ justifyItems: "stretch" }}>
        <button className="btn big" onClick={() => G.close()}>Keep playing</button>
        <button className="btn plain" onClick={() => G.open("help")}>❓ How to play</button>
        <button className="btn plain" onClick={() => G.open("settings")}>⚙️ Settings</button>
        <button className="btn plain" onClick={() => G.open("avatar")}>🪞 Change your look</button>
        {signOut}
        <p className="muted" style={{ textAlign: "center" }}>Your island saves by itself after everything you do. It is safe to close the game at any time.</p>
      </div>
    </Panel>
  );
}
