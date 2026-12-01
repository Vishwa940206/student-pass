// Launch switch. While on, "/" shows the coming-soon page (no site menu or footer) and the
// full home stays reachable at /home. To launch: set NEXT_PUBLIC_COMING_SOON=false in Vercel
// and redeploy. (NEXT_PUBLIC_ values are fixed at build time, so a redeploy is required.)
export const COMING_SOON = process.env.NEXT_PUBLIC_COMING_SOON !== "false";
