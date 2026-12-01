"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { api, ApiFailure } from "@/lib/client";

/** "Notify me at launch". After joining, optionally ask for the institution. */
export function WaitlistForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "joined" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function join(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("busy"); setError(null);
    try {
      await api("/public/waitlist", { method: "POST", json: { email: email.trim(), website: String(f.get("website") ?? "") } });
      setState("joined");
    } catch (err) {
      const fe = err as ApiFailure;
      setError(fe.issues ? Object.values(fe.issues).flat()[0] ?? fe.message : fe.message);
      setState("idle");
    }
  }

  if (state === "joined" || state === "done") {
    return (
      <div className="cs-joined" role="status">
        <span className="cs-tick"><Icon name="i-check" size={18} /></span>
        <div style={{ flex: 1 }}>
          <b>You’re on the list.</b>
          <div className="small muted">We’ll email you once, on launch day.</div>
          {state === "joined" && (
            <form className="cs-inst" onSubmit={async (e) => {
              e.preventDefault();
              const institution = String(new FormData(e.currentTarget).get("institution") ?? "").trim();
              if (institution) await api("/public/waitlist", { method: "POST", json: { email: email.trim(), institution } }).catch(() => {});
              setState("done");
            }}>
              <label className="sr" htmlFor="cs-inst">Where do you study?</label>
              <input id="cs-inst" name="institution" className="input" placeholder="Where do you study? (optional)" maxLength={120} autoComplete="organization" />
              <button className="btn btn-ghost btn-sm">Save</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <form className="home-search cs-form" onSubmit={join} noValidate>
        <Icon name="i-gift" size={20} />
        <label className="sr" htmlFor="cs-email">Email address</label>
        <input id="cs-email" type="email" inputMode="email" autoComplete="email" placeholder="Your email address" required value={email} onChange={(e) => setEmail(e.target.value)} />
        {/* Honeypot: hidden from people, filled in by bots. */}
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} />
        <button className="btn btn-mint btn-sm" disabled={state === "busy"}>{state === "busy" ? "Joining…" : "Notify me"}</button>
      </form>
      {error ? <div className="form-error" role="alert" style={{ maxWidth: 560 }}>{error}</div>
        : <span className="tiny cs-note">Be first to get your pass. One email at launch, nothing else.</span>}
    </>
  );
}
