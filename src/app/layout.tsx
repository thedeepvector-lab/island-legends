import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "@fontsource/baloo-2/700.css";
import "@fontsource/baloo-2/800.css";
import "@fontsource-variable/nunito";
import "./globals.css";
import { authMode } from "@/server/mode";

export const metadata: Metadata = {
  title: "Island Legends: The Lost Archipelago",
  description: "A cozy island adventure. Restore your island, craft, farm, fish and sail to uncover the mystery of the Great Shattering.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#1e9aa0" };
export const dynamic = "force-dynamic";

function Setup() {
  return (
    <main className="authpage">
      <div className="pop" style={{ textAlign: "left", justifyItems: "start" }}>
        <h2>Almost ready to sail</h2>
        <p className="story">This site needs its sign-in keys. Add <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and <code>CLERK_SECRET_KEY</code> from your Clerk dashboard to the environment, then redeploy. See README.md for the full steps.</p>
      </div>
    </main>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const mode = authMode();
  const page = mode === "unconfigured" ? <Setup /> : children;
  return (
    <html lang="en">
      <body>{mode === "clerk" ? <ClerkProvider afterSignOutUrl="/">{page}</ClerkProvider> : page}</body>
    </html>
  );
}
