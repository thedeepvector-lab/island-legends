/**
 * How sign-in works for this deployment:
 *  - "clerk":        Clerk keys are configured (or we are in development, where Clerk's keyless mode works).
 *  - "guest":        ISLAND_GUEST_MODE=1 and no Clerk key: a single local player, for trying the game on your own computer.
 *  - "unconfigured": production build without Clerk keys. The site shows setup instructions instead of the game.
 */
export type AuthMode = "clerk" | "guest" | "unconfigured";
export function authMode(): AuthMode {
  const hasKey = !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const prod = process.env.NODE_ENV === "production";
  if (!hasKey && process.env.ISLAND_GUEST_MODE === "1" && (!prod || process.env.ISLAND_GUEST_MODE_FORCE === "1")) return "guest";
  if (hasKey || !prod) return "clerk";
  return "unconfigured";
}
