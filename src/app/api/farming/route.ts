import { handleAction } from "@/server/http";
/** POST /api/farming — prepare, plant, water, harvest. Growth uses server timestamps. */
export const POST = (req: Request) => handleAction(req, ["farm."]);
