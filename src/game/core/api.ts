"use client";
import type { ActionResult, GameState } from "@/shared/types";
import { G } from "./store";

const ROUTES: [string, string][] = [
  ["gather", "/api/interactions/gather"], ["interact", "/api/interactions"], ["discover", "/api/interactions"], ["fish.", "/api/interactions"],
  ["craft", "/api/crafting"], ["build.", "/api/buildings"], ["farm.", "/api/farming"], ["travel.", "/api/travel"],
];
const routeFor = (type: string, payload: Record<string, unknown>) => {
  if (type.startsWith("quest.")) return `/api/quests/${encodeURIComponent(String(payload.id))}/progress`;
  return ROUTES.find(([p]) => (p.endsWith(".") ? type.startsWith(p) : type === p))?.[1] ?? "/api/player";
};
const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let chain: Promise<unknown> = Promise.resolve();

/** Where the player is standing (set by the engine) — sent with every action so the server can check range. */
export const position: { get: () => { x: number; z: number } | undefined } = { get: () => undefined };

/**
 * Sends one action to the server. Requests run one after another, and a failed network call is retried
 * with the SAME idempotency key, so a flaky connection can never grant a reward twice.
 */
export function send(type: string, payload: Record<string, unknown> = {}, opts: { quiet?: boolean } = {}): Promise<ActionResult> {
  const body = JSON.stringify({ type, payload, pos: position.get(), key: newKey() });
  const url = routeFor(type, payload);
  const run = async (): Promise<ActionResult> => {
    G.ui.pending++;
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body });
          if (res.status === 401) { window.location.href = "/sign-in"; return { ok: false, code: "unauthorized", message: "Please sign in again.", now: Date.now() }; }
          if (res.status === 429) { await sleep(700); continue; }
          const data = (await res.json()) as ActionResult;
          if (!G.ui.online) G.set({ online: true });
          if (typeof data.now === "number") G.offset = data.now - Date.now();
          if (data.ok) {
            Object.assign(G.state, data.patch);
            G.onEvents?.(data.events);
            G.emit();
          } else if (!opts.quiet) G.toast(data.message, "warn");
          return data;
        } catch {
          if (G.ui.online) G.set({ online: false });
          await sleep(600 * (attempt + 1));
        }
      }
      if (!opts.quiet) G.toast("Can't reach the island right now. Check your internet and try again.", "warn");
      return { ok: false, code: "offline", message: "Offline", now: Date.now() };
    } finally { G.ui.pending--; }
  };
  const p = chain.then(run, run);
  chain = p.catch(() => undefined);
  return p;
}

export async function loadSave(): Promise<GameState> {
  const res = await fetch("/api/player", { cache: "no-store" });
  if (res.status === 401) { window.location.href = "/sign-in"; throw new Error("Please sign in."); }
  const data = await res.json();
  if (!data.ok) throw new Error(data.message ?? "Could not load your island.");
  G.offset = data.now - Date.now();
  return { v: 1, priv: {}, ...data.state } as GameState;
}

/** Fire-and-forget position save used when the tab is closed or hidden. */
export function beacon(payload: Record<string, unknown>) {
  const body = JSON.stringify({ type: "pos.save", payload, pos: position.get(), key: newKey() });
  try { fetch("/api/player", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {}); } catch { /* ignore */ }
}
