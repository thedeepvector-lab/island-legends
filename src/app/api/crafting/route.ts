import { handleAction } from "@/server/http";
/** POST /api/crafting — validates recipe, station range, ingredients and capacity. */
export const POST = (req: Request) => handleAction(req, ["craft"]);
