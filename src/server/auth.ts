import { auth } from "@clerk/nextjs/server";
import { authMode } from "./mode";

/** Returns the signed-in player's id, or null. Only the opaque Clerk user id is stored — never an email address. */
export async function currentPlayerId(): Promise<string | null> {
  const mode = authMode();
  if (mode === "guest") return "guest";
  if (mode === "unconfigured") return null;
  const { userId } = await auth();
  return userId ?? null;
}
