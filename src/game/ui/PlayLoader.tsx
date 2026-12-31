"use client";
import dynamic from "next/dynamic";

// The 3D game only runs in the browser, so it is loaded without server rendering.
const PlayClient = dynamic(() => import("./PlayClient"), { ssr: false, loading: () => <div className="game"><div className="loading"><div><div className="bob">⛵</div><h1>Island Legends</h1><p>Hoisting the sail…</p></div></div></div> });
export default function PlayLoader({ clerk }: { clerk: boolean }) { return <PlayClient clerk={clerk} />; }
