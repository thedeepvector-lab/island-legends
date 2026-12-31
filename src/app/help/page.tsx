import Link from "next/link";
import { HELP } from "@/game/ui/HelpContent";

export const metadata = { title: "How to play Island Legends" };

export default function HelpPage() {
  return (
    <main className="guide">
      <div className="top"><Link className="btn small plain" href="/">Back</Link><Link className="btn small" href="/play">Play</Link></div>
      <h1>How to play Island Legends</h1>
      <p style={{ fontWeight: 700, maxWidth: "40em", marginTop: 8 }}>Everything a new Wayfinder needs to know. You can also open this book inside the game by pressing <span className="kbd">H</span>.</p>
      <nav className="guide-nav" aria-label="Sections">{HELP.map((s) => <a key={s.id} href={`#${s.id}`}>{s.icon} {s.title}</a>)}</nav>
      <div className="help">{HELP.map((s) => <section key={s.id} id={s.id}><h3>{s.icon} {s.title}</h3>{s.body}</section>)}</div>
    </main>
  );
}
