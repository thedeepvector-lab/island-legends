import { SignUp } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { authMode } from "@/server/mode";

export default function Page() {
  if (authMode() === "guest") redirect("/play");
  return <main className="authpage"><SignUp fallbackRedirectUrl="/play" signInUrl="/sign-in" /></main>;
}
