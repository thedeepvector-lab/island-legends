import { handleAction } from "@/server/http";
/** POST /api/interactions — inspect, discover, fish. Validates range, state and tools. */
export const POST = (req: Request) => handleAction(req, ["interact", "discover", "fish."]);
