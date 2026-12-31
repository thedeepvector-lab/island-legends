import { NextResponse } from "next/server";
import { currentPlayerId } from "@/server/auth";
import { handleAction, unauthorized } from "@/server/http";
import { loadPlayer } from "@/server/repo";

export const dynamic = "force-dynamic";

/** GET /api/player — load profile and the authoritative save. */
export async function GET() {
  const id = await currentPlayerId();
  if (!id) return unauthorized();
  try { return NextResponse.json({ ok: true, ...(await loadPlayer(id)) }); }
  catch (e) { console.error("[island-legends] load failed", e); return NextResponse.json({ ok: false, code: "server_error", message: "Could not load your island. Please try again.", now: Date.now() }, { status: 500 }); }
}
/** POST /api/player — profile, settings, inventory housekeeping, NPC chat and shop. */
export const POST = (req: Request) => handleAction(req, ["profile.", "settings.", "pos.", "inv.", "npc.", "shop.", "home."]);
