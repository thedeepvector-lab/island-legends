import { handleAction } from "@/server/http";
/** POST /api/buildings — place, move or pick up a structure. Validates ownership, bounds, collision and cost. */
export const POST = (req: Request) => handleAction(req, ["build."]);
