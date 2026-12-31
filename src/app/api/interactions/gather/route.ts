import { handleAction } from "@/server/http";
/** POST /api/interactions/gather — validates range, node state, tool tier and cooldown. */
export const POST = (req: Request) => handleAction(req, ["gather"]);
