import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { authMode } from "@/server/mode";

// The game page needs a signed-in player. API routes answer 401 themselves so the game can react nicely.
const clerk = clerkMiddleware(async (auth, req) => { if (req.nextUrl.pathname.startsWith("/play")) await auth.protect(); });

export default function proxy(req: NextRequest, ev: NextFetchEvent) {
  if (authMode() !== "clerk") return NextResponse.next();
  return clerk(req, ev);
}

export const config = {
  matcher: ["/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)", "/(api|trpc)(.*)"],
};
