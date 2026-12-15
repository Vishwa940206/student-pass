"use client";
import { useState } from "react";
import { api, authChanged } from "@/lib/client";
import { BaristaMark } from "./BaristaMark";

/** Barista's own sign-in, separate from the student login. */
export function CafeSignIn({ onIn }: { onIn: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(null);
    try {
      await api("/auth/login", { method: "POST", json: { email: f.get("email"), password: f.get("password") } });
      authChanged();
      onIn();
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  return (
    <div className="cafe-auth">
      <div className="cafe-auth-brand">
        <BaristaMark size={56} />
        <h1 className="h-sec" style={{ margin: 0 }}>Barista portal</h1>
        <p className="muted" style={{ margin: 0 }}>Redeem student coffees, manage outlets and staff, upload coupons and follow what each university owes.</p>
        <ul className="cafe-auth-list small">
          <li>Scan the student’s Coffee Redeem QR at the till</li>
          <li>Upload coupon codes by university</li>
          <li>Daily settlement, payments and reports</li>
        </ul>
      </div>
      <form className="card panel" onSubmit={submit} noValidate>
        <h2 className="h-card">Sign in</h2>
        <div className="field"><label htmlFor="cf-e">Email</label><input className="input" id="cf-e" name="email" type="email" autoComplete="username" required /></div>
        <div className="field"><label htmlFor="cf-p">Password</label><input className="input" id="cf-p" name="password" type="password" autoComplete="current-password" required /></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <p className="tiny muted" style={{ margin: 0 }}>No account? Your Barista admin creates logins from Outlets &amp; team.</p>
      </form>
    </div>
  );
}
