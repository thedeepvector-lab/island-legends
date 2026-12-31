import { handleAction } from "@/server/http";
/** POST /api/quests/:id/progress — accept, hand in a step, or cancel a resident request. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handleAction(req, ["quest."], { id: (await ctx.params).id });
}
