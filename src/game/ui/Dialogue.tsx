"use client";
import { useEffect, useState } from "react";
import { G, useG } from "../core/store";
import { send } from "../core/api";
import { gameRef } from "../engine/game";
import { FRIEND_LEVELS, NPCS, QUEST_LIST, SHOP, TIERS, friendLevel, tierOf, type QuestDef } from "@/shared/content";
import { ITEMS, isProtected, itemName } from "@/shared/items";
import { giveOptions, questAvailable, rewardLines } from "@/shared/rules";
import { ItemTile, Stepper } from "./bits";

type View = { k: "main" } | { k: "offer"; q: QuestDef } | { k: "gift" } | { k: "shop"; tab: "buy" | "sell" };

/** NPC dialogue: opening line → context → exact request → accept → completion → reward. */
export function Dialogue() {
  const g = useG(), s = g.state, npc = g.ui.dialogue!.npc, def = NPCS[npc];
  const [view, setView] = useState<View>({ k: "main" }), [line, setLine] = useState<string>(() => (s.friends[npc] ? def.chat[Math.floor(Math.random() * def.chat.length)] : def.intro)), [qty, setQty] = useState(1);
  useEffect(() => { setView({ k: "main" }); }, [npc]);
  const gives = giveOptions(s, npc), offers = QUEST_LIST.filter((q) => q.type !== "Main" && q.giver === npc && questAvailable(s, q));
  const fr = s.friends[npc], lvl = friendLevel(fr?.pts ?? 0), nextLvl = FRIEND_LEVELS[lvl + 1];
  const close = () => G.close();
  const say = (t: string) => { setLine(t); setView({ k: "main" }); };
  return (
    <div className="talk" role="dialog" aria-label={`Talking to ${def.name}`}>
      <div className="talk-wrap">
        <div className="name">{def.name}<small>{def.role}</small></div>
        <div className="box">
          {view.k === "main" ? (
            <>
              <p className="say">{line}</p>
              <div className="choices">
                {gives.map(({ quest, o, ready }) => (
                  <button key={quest.id} className={`choice${ready ? " gold" : ""}`} disabled={!ready}
                    onClick={() => void send("quest.give", { id: quest.id }).then((r) => { if (r.ok) { gameRef.current?.sfx("good"); if (G.state.quests[quest.id]?.st === "done") close(); else say(o.say ?? "“Thank you!”"); } })}>
                    ❗ {o.label}
                    <small>{ready ? quest.name : `Still needed: ${o.items.filter(([it, n]) => (s.inv.pack[it] ?? 0) < n).map(([it, n]) => `${n - (s.inv.pack[it] ?? 0)} ${itemName(it)}`).join(", ")}`}</small>
                  </button>
                ))}
                {offers.map((q) => <button key={q.id} className="choice" onClick={() => setView({ k: "offer", q })}>💬 “{q.name}” <small>{q.type} request</small></button>)}
                {npc === "mira" ? <button className="choice" disabled={!s.player.flags.shopOpen} onClick={() => setView({ k: "shop", tab: "buy" })}>🛒 Mira's shop <small>{s.player.flags.shopOpen ? "Buy seeds and decorations, sell your finds" : "Opens after the story “Good Neighbours”"}</small></button> : null}
                <button className="choice" onClick={() => setView({ k: "gift" })}>🎁 Give a gift <small>{FRIEND_LEVELS[lvl].name}{nextLvl ? `, ${Math.max(0, nextLvl.at - (fr?.pts ?? 0))} more to ${nextLvl.name}` : ""}</small></button>
                <button className="choice" onClick={() => say(def.chat[Math.floor(Math.random() * def.chat.length)])}>🗨️ Chat</button>
                <button className="choice" onClick={close}>👋 Goodbye</button>
              </div>
            </>
          ) : null}
          {view.k === "offer" ? (
            <>
              <p className="say">{view.q.offer ?? view.q.desc}</p>
              <ul style={{ margin: "8px 0", paddingLeft: "1.2em", fontWeight: 700 }}>{view.q.objectives.map((o, i) => <li key={i}>{o.text}</li>)}</ul>
              <div className="row"><span className="muted" style={{ fontWeight: 800 }}>Reward:</span>{rewardLines(view.q.rewards).map((r) => <span key={r} className="ing">{r}</span>)}</div>
              <div className="choices">
                <button className="choice gold" onClick={() => void send("quest.accept", { id: view.q.id }).then((r) => { if (r.ok) close(); })}>✔ I'll help!</button>
                <button className="choice" onClick={() => setView({ k: "main" })}>Maybe later</button>
              </div>
            </>
          ) : null}
          {view.k === "gift" ? (
            <>
              <p className="say">Pick something from your backpack. {def.name} can accept one gift every few hours. Gifts they love make you friends faster.</p>
              <div className="grid" style={{ margin: "10px 0" }}>
                {Object.entries(s.inv.pack).filter(([id]) => !isProtected(id)).map(([id, n]) => <ItemTile key={id} item={id} qty={n} onClick={() => void send("npc.gift", { npc, item: id }).then((r) => { if (r.ok) { gameRef.current?.sfx("good"); setView({ k: "main" }); setLine(def.likes.includes(id) ? `“${itemName(id)}! My favourite. Thank you!”` : "“For me? That's very kind of you.”"); } })} />)}
              </div>
              {!Object.keys(s.inv.pack).length ? <p className="muted">Your backpack is empty.</p> : null}
              <div className="choices"><button className="choice" onClick={() => setView({ k: "main" })}>Back</button></div>
            </>
          ) : null}
          {view.k === "shop" ? (
            <>
              <div className="row" style={{ marginBottom: 8 }}>
                <button className="tab" aria-selected={view.tab === "buy"} onClick={() => setView({ k: "shop", tab: "buy" })}>Buy</button>
                <button className="tab" aria-selected={view.tab === "sell"} onClick={() => setView({ k: "shop", tab: "sell" })}>Sell</button>
                <b style={{ marginLeft: "auto" }}>You have 🐚 {s.player.shells}</b>
                <span className="muted">Amount</span><Stepper value={qty} max={20} onChange={setQty} />
              </div>
              <div className="list" style={{ maxHeight: "36vh", overflow: "auto" }}>
                {view.tab === "buy" ? SHOP.map((e) => {
                  const locked = !!e.tier && tierOf(s) < e.tier, cost = e.price * qty;
                  return <button key={e.item} className="choice" disabled={locked || s.player.shells < cost} onClick={() => void send("shop.buy", { item: e.item, qty }).then((r) => r.ok && gameRef.current?.sfx("pop"))}>{ITEMS[e.item].icon} {qty} × {itemName(e.item)} <small>{locked ? `For ${TIERS[e.tier!].name}s` : `🐚 ${cost}${s.player.shells < cost ? " (not enough Shells)" : ""}`}</small></button>;
                }) : Object.entries(s.inv.pack).filter(([id]) => ITEMS[id].sell && !isProtected(id)).map(([id, n]) => {
                  const k = Math.min(qty, n);
                  return <button key={id} className="choice" onClick={() => void send("shop.sell", { item: id, qty: k }).then((r) => r.ok && gameRef.current?.sfx("pop"))}>{ITEMS[id].icon} Sell {k} × {itemName(id)} <small>+🐚 {ITEMS[id].sell! * k} (you have {n})</small></button>;
                })}
                {view.tab === "sell" && !Object.keys(s.inv.pack).some((id) => ITEMS[id].sell) ? <p className="muted">Nothing to sell right now.</p> : null}
              </div>
              <div className="choices"><button className="choice" onClick={() => setView({ k: "main" })}>Back</button></div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
