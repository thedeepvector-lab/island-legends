import { NextResponse } from "next/server";
import { z } from "zod";
import { currentPlayerId } from "./auth";
import { runAction } from "./repo";

const Envelope = z.object({
  type: z.string().min(1).max(40),
  payload: z.record(z.string(), z.unknown()).optional(),
  pos: z.object({ x: z.number().finite(), z: z.number().finite() }).optional(),
  key: z.string().min(8).max(64),
});

/* Simple per-player token bucket (per server instance) to stop request floods. */
const buckets = new Map<string, { tokens: number; at: number }>();
function allow(id: string): boolean {
  const now = Date.now(), b = buckets.get(id) ?? { tokens: 30, at: now };
  b.tokens = Math.min(30, b.tokens + ((now - b.at) / 1000) * 8); b.at = now;
  if (b.tokens < 1) { buckets.set(id, b); return false; }
  b.tokens -= 1; buckets.set(id, b);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (now - v.at > 60000) buckets.delete(k);
  return true;
}

export const unauthorized = () => NextResponse.json({ ok: false, code: "unauthorized", message: "Please sign in to play.", now: Date.now() }, { status: 401 });

/**
 * Shared POST handler. Each route passes the action types it accepts, so
 * /api/crafting can only craft, /api/buildings can only build, and so on.
 */
export async function handleAction(req: Request, allowed: string[], forced: Record<string, unknown> = {}) {
  const playerId = await currentPlayerId();
  if (!playerId) return unauthorized();
  if (!allow(playerId)) return NextResponse.json({ ok: false, code: "rate_limited", message: "Slow down a little!", now: Date.now() }, { status: 429 });
  let body: unknown;
  try { body = await req.json(); } catch { body = null; }
  const parsed = Envelope.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, code: "bad_request", message: "That request didn't make sense.", now: Date.now() }, { status: 400 });
  const env = parsed.data;
  if (!allowed.some((a) => (a.endsWith(".") ? env.type.startsWith(a) : env.type === a))) {
    return NextResponse.json({ ok: false, code: "wrong_route", message: "That action doesn't belong here.", now: Date.now() }, { status: 400 });
  }
  try {
    const result = await runAction(playerId, { ...env, payload: { ...(env.payload ?? {}), ...forced } });
    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    console.error("[island-legends] action failed", env.type, e);
    return NextResponse.json({ ok: false, code: "server_error", message: "The island hiccupped. Please try again.", now: Date.now() }, { status: 500 });
  }
}
