// Launch switch. Student Pass launched on 1 Jan 2027, so "/" shows the full home page.
// To bring the coming-soon page back (e.g. for maintenance), set NEXT_PUBLIC_COMING_SOON=true
// in Vercel and redeploy. (NEXT_PUBLIC_ values are fixed at build time, so a redeploy is required.)
export const COMING_SOON = process.env.NEXT_PUBLIC_COMING_SOON === "true";
