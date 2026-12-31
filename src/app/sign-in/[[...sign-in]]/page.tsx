import { SignIn } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { authMode } from "@/server/mode";

export default function Page() {
  if (authMode() === "guest") redirect("/play");
  return <main className="authpage"><SignIn fallbackRedirectUrl="/play" signUpUrl="/sign-up" /></main>;
}
