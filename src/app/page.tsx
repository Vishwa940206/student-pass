import type { Metadata } from "next";
import { COMING_SOON } from "@/lib/site";
import { HomePage } from "./home/HomePage";
import { ComingSoon } from "./ComingSoon";

export const metadata: Metadata = COMING_SOON
  ? { title: "Student Pass · Coming soon", description: "Sri Lanka’s student super app: one verified pass for student offers, campus life, fees and rewards. Join the waitlist." }
  : {};

/** "/" is the coming-soon page until launch (see src/lib/site.ts), then the full home. */
export default function Root() {
  return COMING_SOON ? <ComingSoon /> : <HomePage />;
}
