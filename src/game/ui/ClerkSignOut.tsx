"use client";
import { useClerk } from "@clerk/nextjs";

export default function ClerkSignOut() {
  const { signOut } = useClerk();
  return <button className="btn plain" onClick={() => void signOut({ redirectUrl: "/" })}>🚪 Sign out</button>;
}
