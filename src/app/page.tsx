import Link from "next/link";
import { ISLANDS, ISLAND_ORDER } from "@/shared/world";

const wave = (fill: string, d: string, cls: string) => <svg className={cls} viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden><path d={d} fill={fill} stroke="#123b4a" strokeWidth="4" /></svg>;

export default function Home() {
  return (
    <main className="landing">
      <section className="hero">
        <div className="sunball" aria-hidden />
        <h1 className="wordmark">Island<br />Legends<small>The Lost Archipelago</small></h1>
        <p className="lede">You have a battered boat and a tiny overgrown island. Mend the boat, plant a garden, build a home, and sail off to find out why the old blue runes are glowing again.</p>
        <div className="cta">
          <Link className="btn big" href="/play">Play now</Link>
          <Link className="btn big plain" href="/help">How to play</Link>
        </div>
        <div className="sea" aria-hidden>
          <div className="isl" style={{ left: "6%", background: "#5fae5a" }} />
          <div className="isl" style={{ right: "4%", background: "#8a6f78", width: "16vw" }} />
          {wave("#59c7d6", "M0 60 Q150 20 300 60 T600 60 T900 60 T1200 60 V200 H0Z", "w1")}
          <div className="skiff">⛵</div>
          {wave("#35b8c9", "M0 100 Q150 60 300 100 T600 100 T900 100 T1200 100 V200 H0Z", "w2")}
          {wave("#1e9aa0", "M0 145 Q150 110 300 145 T600 145 T900 145 T1200 145 V200 H0Z", "w3")}
        </div>
      </section>

      <section className="wrap">
        <h2>Every visit, your island gets a little better</h2>
        <p>Play for five minutes or a whole afternoon. There is always one clear thing to do next, and it always leads somewhere new.</p>
        <ol className="loop">
          <li><i>👀</i><b>Notice</b>The dock is broken. It needs 12 planks.</li>
          <li><i>🪵</i><b>Gather</b>Pick up driftwood, chop trees, mine stone.</li>
          <li><i>🛠️</i><b>Craft</b>Turn wood into planks, rope and tools.</li>
          <li><i>🏡</i><b>Build</b>Place it and watch your island change.</li>
          <li><i>⛵</i><b>Sail</b>Open the sea chart and pick a new shore.</li>
          <li><i>💠</i><b>Discover</b>Find a clue and come home with a story.</li>
        </ol>
      </section>

      <section className="wrap" style={{ paddingTop: 0 }}>
        <h2>Seven islands to find</h2>
        <p>Each one has its own look, its own treasures and one hidden Memory Stone.</p>
        <div className="islands">
          {ISLAND_ORDER.map((id) => <div key={id}><b>{ISLANDS[id].name}</b>{ISLANDS[id].tagline}</div>)}
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div>
            <h2>A calm game, made for children</h2>
            <ul>
              <li>No chat, no strangers, no adverts</li>
              <li>Nothing costs real money</li>
              <li>You can't lose, and nothing runs out of time</li>
              <li>Saves by itself, on computers, tablets and phones</li>
            </ul>
          </div>
          <div>
            <p style={{ fontWeight: 700, marginBottom: 14 }}>Grown-ups can read exactly what the game stores and how it plays in the guide.</p>
            <Link className="btn" href="/help#grownups">Read the grown-ups' page</Link>
          </div>
        </div>
      </section>
      <footer className="foot">Island Legends is an original game. Fair winds, Wayfinder.</footer>
    </main>
  );
}
