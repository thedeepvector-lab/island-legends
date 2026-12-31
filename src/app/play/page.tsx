import { redirect } from "next/navigation";
import { currentPlayerId } from "@/server/auth";
import { authMode } from "@/server/mode";
import PlayLoader from "@/game/ui/PlayLoader";

export const metadata = { title: "Playing Island Legends" };

export default async function PlayPage() {
  const mode = authMode();
  if (mode === "unconfigured") return null;
  if (!(await currentPlayerId())) redirect("/sign-in");
  return <PlayLoader clerk={mode === "clerk"} />;
}
