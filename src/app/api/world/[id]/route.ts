import { NextResponse } from "next/server";
import { currentPlayerId } from "@/server/auth";
import { unauthorized } from "@/server/http";
import { worldManifest } from "@/server/repo";

export const dynamic = "force-dynamic";

/** GET /api/world/:id — island manifest. Only islands the player has reached are returned. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const playerId = await currentPlayerId();
  if (!playerId) return unauthorized();
  const m = await worldManifest(playerId, (await ctx.params).id);
  if (!m) return NextResponse.json({ ok: false, code: "forbidden", message: "You haven't discovered that island yet.", now: Date.now() }, { status: 403 });
  return NextResponse.json({ ok: true, world: m });
}
