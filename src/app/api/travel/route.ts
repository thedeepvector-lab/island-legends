import { handleAction } from "@/server/http";
/** POST /api/travel — depart, collect sea events, arrive. Validates boat tier and route. */
export const POST = (req: Request) => handleAction(req, ["travel."]);
