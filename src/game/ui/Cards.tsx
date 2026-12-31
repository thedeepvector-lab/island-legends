"use client";
import { useEffect } from "react";
import { G, useG, type Card } from "../core/store";
import { COLLECTIONS, CREATURES, NPCS, QUESTS, TIERS } from "@/shared/content";
import { ITEMS } from "@/shared/items";
import { ISLANDS, ISLAND_ORDER, SYMBOL_ICONS, SYMBOL_NAMES, SYMBOL_ORDER } from "@/shared/world";

const entry = (id: string) => COLLECTIONS.flatMap((c) => c.entries).find((e) => e.id === id);

function body(c: Card) {
  switch (c.k) {
    case "quest.started": { const q = QUESTS[c.id]; return { emoji: q.type === "Main" ? "⭐" : "💬", eyebrow: q.chapter ?? `${q.type} request`, title: q.name, story: q.offer ?? q.desc, extra: <p style={{ fontWeight: 800 }}>First step: {q.objectives[0].text}</p>, btn: "Let's go!" }; }
    case "quest.completed": { const q = QUESTS[c.id]; return { emoji: "🎉", eyebrow: "Quest complete", title: q.name, story: q.done, rewards: c.rewards, btn: "Hooray!" }; }
    case "milestone": return { emoji: "🏅", eyebrow: "Milestone", title: c.title, rewards: c.rewards, btn: "Nice!" };
    case "tier": return { emoji: "🌟", eyebrow: "New rank", title: `You are now a ${TIERS[c.tier].name}`, story: `Unlocked: ${TIERS[c.tier].unlock}.`, btn: "Brilliant!" };
    case "fish": { const it = ITEMS[c.species]; return { emoji: it.icon, eyebrow: c.isNew ? "New fish discovered!" : c.record ? "New record size!" : c.clean ? "A clean catch!" : "Caught!", title: `${it.name}, ${c.size} cm`, story: it.desc, extra: <p className="muted">{it.rarity} fish{c.clean ? ". Clean catch: the marker never left the safe zone!" : ""}</p>, btn: "Great catch" }; }
    case "reveal": { const d = ISLANDS[c.island], lm = d.landmarks[0]; return { emoji: "🏝️", eyebrow: `New island discovered (${ISLAND_ORDER.indexOf(c.island) + 1} of ${ISLAND_ORDER.length})`, title: d.name, story: d.tagline, extra: lm ? <p className="muted">Look out for: {lm.name}.</p> : null, btn: "Explore" }; }
    case "discovery": {
      if (c.id.startsWith("CRE_")) { const cr = CREATURES[c.id.slice(4)]; return { emoji: cr.icon, eyebrow: "New creature spotted", title: cr.name, story: cr.desc, btn: "Lovely" }; }
      if (c.id.startsWith("STORY_")) { const n = NPCS[c.id.slice(6) as keyof typeof NPCS]; return { emoji: "📖", eyebrow: "A story shared between friends", title: `${n.name}'s story`, story: n.story, btn: "Thank you" }; }
      const e = entry(c.id); return { emoji: e?.icon ?? "📍", eyebrow: c.id.startsWith("LM_") ? "Landmark discovered" : "Relic found", title: e?.name ?? "Discovery", story: e?.hint ?? "", btn: "Wonderful" };
    }
    case "text": return { emoji: c.icon, eyebrow: "", title: c.title, story: c.text, btn: "OK" };
    case "stele": return { emoji: "🧱", eyebrow: "The Carved Wall", title: "Four pictures in a row", story: "Each carving shows a stone waking up. Read them from left to right, then touch the stones in the courtyard in the same order.", extra: <div className="symbols" aria-label={`Order: ${SYMBOL_ORDER.map((s) => SYMBOL_NAMES[s]).join(", then ")}`}>{SYMBOL_ORDER.map((s, i) => <span key={i}><b>{i + 1}</b>{SYMBOL_ICONS[s]}</span>)}</div>, btn: "Got it" };
    case "ending": return { emoji: "👑", eyebrow: "The End… and a new beginning", title: "You are a Legend!", story: "The tide-gates are singing again and the islands feel a little closer together. Thank you for looking after the archipelago, Wayfinder. Your island is still yours to build, your Collection still has blanks to fill, and the fish are still biting. The Legend's Crown is waiting in “Change your look”.", btn: "Keep exploring" };
  }
}

/** One pop-up at a time: rewards, discoveries, signs. Enter, Space or Esc closes it. */
export function Cards() {
  const g = useG(), c = g.ui.cards[0];
  useEffect(() => {
    if (!c) return;
    const h = (e: KeyboardEvent) => { if (e.code === "Enter" || e.code === "Space") { e.preventDefault(); G.nextCard(); } };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [c]);
  if (!c) return null;
  const b = body(c);
  return (
    <div className="veil" style={{ zIndex: 30 }}>
      <div className="pop" role="alertdialog" aria-label={b.title} key={g.ui.cards.length + b.title}>
        <div className="emoji" aria-hidden>{b.emoji}</div>
        {b.eyebrow ? <div className="eyebrow">{b.eyebrow}</div> : null}
        <h2>{b.title}</h2>
        {b.story ? <p className="story">{b.story}</p> : null}
        {b.extra}
        {b.rewards?.length ? <ul className="rewards" aria-label="Rewards">{b.rewards.map((r) => <li key={r}>{r}</li>)}</ul> : null}
        <button className="btn" autoFocus onClick={() => G.nextCard()}>{b.btn}</button>
        {g.ui.cards.length > 1 ? <span className="muted">{g.ui.cards.length - 1} more</span> : null}
      </div>
    </div>
  );
}

export function Confirm() {
  const g = useG(), c = g.ui.confirm;
  if (!c) return null;
  return (
    <div className="veil" style={{ zIndex: 35 }}>
      <div className="pop" role="alertdialog" aria-label={c.title}>
        <div className="emoji" aria-hidden>🤔</div><h2>{c.title}</h2><p className="story">{c.text}</p>
        <div className="row"><button className="btn pink" onClick={() => { G.set({ confirm: null }); c.onYes(); }}>{c.yes}</button><button className="btn plain" autoFocus onClick={() => G.set({ confirm: null })}>No, go back</button></div>
      </div>
    </div>
  );
}
