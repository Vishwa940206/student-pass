import type { Metadata } from "next";
import { COMING_SOON } from "@/lib/site";
import { HomePage } from "./HomePage";

// The full home. While the site is "coming soon" it lives here (unlisted) for the team to preview.
export const metadata: Metadata = COMING_SOON ? { title: "Home (preview)", robots: { index: false, follow: false } } : { title: "Home" };

export default function Home() {
  return <HomePage />;
}
