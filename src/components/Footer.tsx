import Link from "next/link";
import { Logo } from "@/components/Icon";
import { area } from "@/lib/design";
import { COMING_SOON } from "@/lib/site";
import { CONTACT_PHONE, CONTACT_PHONE_TEL } from "@/lib/contact";

const a = (id: string) => area(id).href;

/** Site footer, as in the design prototype. */
export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <Link className="brand" href={COMING_SOON ? "/home" : "/"}><span className="brand-mark"><Logo /></span><span className="brand-word">Student Pass</span></Link>
            <p className="muted small" style={{ margin: "12px 0 0", maxWidth: 280 }}>
              The student super app for Sri Lanka. Offers, shopping, payments, finance and campus life, with one verified pass.
            </p>
            <a className="foot-contact" href={`tel:${CONTACT_PHONE_TEL}`} aria-label={`Call Student Pass on ${CONTACT_PHONE}`}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1l-2.2 2.2Z" fill="currentColor" /></svg>
              {CONTACT_PHONE}
            </a>
          </div>
          <div><b className="foot-h">Students</b>
            <Link href="/offers">Student offers</Link><a href={a("shop")}>Student Shop</a><a href={a("pay")}>Pay</a>
            <a href={a("loans")}>Student loans</a><a href={a("rewards")}>Pass Points</a><Link href="/pass">Student Pass</Link>
          </div>
          <div><b className="foot-h">Study &amp; life</b>
            <a href={a("pathways")}>Offerletter</a><Link href="/campus">Campus Life</Link><a href={a("life")}>Jobs, housing &amp; more</a><a href="/preview#/cards">Card designs</a>
          </div>
          <div><b className="foot-h">Partners</b>
            <Link href="/for-institutions">Institution OS</Link><Link href="/institution">Institution portal</Link>
            <a href={a("merchants")}>For merchants</a><Link href="/pos">Merchant POS</Link>
          </div>
        </div>
        <div className="foot">
          <span>© 2026 Student Pass (Pvt) Ltd · <Link href="/privacy">Privacy</Link></span>
          {process.env.NODE_ENV !== "production" && <span>Development build</span>}
        </div>
      </div>
    </footer>
  );
}
