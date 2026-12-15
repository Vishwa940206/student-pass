/* eslint-disable @next/next/no-img-element */
import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import { Suspense } from "react";
import { connection } from "next/server";
import { TillApp } from "./TillApp";

const poppins = Poppins({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-barista" });

export const metadata: Metadata = {
  title: "Barista Till",
  robots: { index: false },
  manifest: "/barista-till.webmanifest",
  appleWebApp: { capable: true, title: "Barista Till", statusBarStyle: "black-translucent" },
  icons: { icon: "/partners/barista/icon.png", apple: "/partners/barista/apple-touch.png" },
};
export const viewport: Viewport = { themeColor: "#140808", viewportFit: "cover", width: "device-width", initialScale: 1, maximumScale: 1 };

async function Live() {
  await connection();
  return <TillApp />;
}

/** Barista outlets' till app: install it to the phone's home screen. */
export default function TillPage() {
  return (
    <div className={`till-app ${poppins.variable}`}>
      <Suspense fallback={<div className="ta-splash"><img src="/partners/barista/logo.png" alt="Barista" width={120} height={63} /></div>}><Live /></Suspense>
    </div>
  );
}
