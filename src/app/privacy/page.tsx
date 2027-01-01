import type { Metadata } from "next";
import { CONTACT_PHONE, CONTACT_PHONE_TEL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Student Pass (Pvt) Ltd collects, uses and protects personal data on Student Pass and the Barista Till app.",
};

const UPDATED = "1 January 2027";
const CONTACT = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

export default function Privacy() {
  return (
    <div className="wrap">
      <section style={{ paddingTop: 40, paddingBottom: 64 }}>
        <div className="sec-head">
          <div className="l"><span className="eyebrow">Legal</span><h1 className="h-sec page-title">Privacy policy</h1></div>
          <p className="r">Last updated {UPDATED}</p>
        </div>

        <article className="legal">
          <p>
            This policy explains how <strong>Student Pass (Pvt) Ltd</strong> (&ldquo;Student Pass&rdquo;, &ldquo;we&rdquo;) handles personal data on the
            Student Pass website and apps, including the <strong>Barista Till</strong> app used at Barista outlets. Student Pass (Pvt) Ltd is the
            data controller.
          </p>

          <h2>What we collect</h2>
          <ul>
            <li><strong>Account details:</strong> your name, email address and password. Passwords are stored only as a one-way hash; nobody, including us, can read them.</li>
            <li><strong>Student verification:</strong> your institution, student number and programme, the verification decision and the date your pass is valid until.</li>
            <li><strong>Activity on your pass:</strong> offers you redeem, free or discounted coffees, Pass Points, shop reservations, event sign-ups, club memberships, and job or housing applications you send.</li>
            <li><strong>Fees and payments:</strong> invoices your institution issues to you and their payment status. Card payments are handled by PayHere; we never see or store your card number.</li>
            <li><strong>Institution and partner staff:</strong> name, work email, role, and the actions you take in the portal (for example approving a student or redeeming a coffee), kept as an audit log.</li>
            <li><strong>Enquiries and waitlist:</strong> details you enter in an institution&rsquo;s enquiry form or the &ldquo;Notify me&rdquo; form.</li>
            <li><strong>Technical data:</strong> a sign-in cookie (or, in the Barista Till app, a sign-in token kept in the phone&rsquo;s secure keychain), and basic server logs such as IP address and time, used for security and to stop abuse.</li>
          </ul>

          <h2>Barista Till app: camera and location</h2>
          <p>
            The Barista Till app asks for camera access only to scan a student&rsquo;s Coffee Redeem QR code. The camera image is processed on the
            phone and is never recorded, stored or uploaded. Only the scanned code is sent to our servers to check and redeem the coffee.
          </p>
          <p>
            The app also asks for the phone&rsquo;s location, to pick the outlet it is at and to confirm that a coffee is redeemed at that outlet.
            Location is read only while the app is open, when it starts and at the moment a code is scanned and confirmed. It is never tracked in
            the background. With each redemption we store the phone&rsquo;s position and its distance from the outlet, so Barista and the
            university can check where the coffee was served. Students&rsquo; locations are never collected. The app does not collect contacts,
            photos or advertising identifiers.
          </p>

          <h2>How we use it</h2>
          <ul>
            <li>To run your account and verify that you are a student.</li>
            <li>To apply student offers and coffees, and to stop the same benefit being used twice.</li>
            <li>To calculate what institutions owe partners such as Barista, and to settle those amounts.</li>
            <li>To let your institution run its portal: notices, events, courses, grades, fees and admissions.</li>
            <li>To keep the service secure, investigate misuse and meet legal obligations.</li>
          </ul>
          <p>We do not sell personal data and we do not use it for third-party advertising.</p>

          <h2>Who can see it</h2>
          <ul>
            <li><strong>Your institution</strong> sees its own students&rsquo; details and activity in its portal.</li>
            <li><strong>Merchants and Barista staff</strong> see only what they need at the till: your first name, your institution and the benefit being redeemed. Barista&rsquo;s administrators see redemption records for billing.</li>
            <li><strong>Service providers</strong> that run Student Pass for us: Vercel (hosting), Supabase (database, stored in Australia), PayHere (card payments) and Anthropic (the AI assistant, which receives the messages you type to it in order to reply). They process data only on our instructions.</li>
            <li><strong>Authorities</strong>, where the law requires it.</li>
          </ul>

          <h2>How long we keep it</h2>
          <p>
            We keep account data while your account is open. Redemption, payment and settlement records are kept for as long as needed for
            accounting and audit, typically seven years. Server logs are kept for a short period for security.
          </p>

          <h2>Security</h2>
          <p>
            Data is encrypted in transit, passwords are hashed, partner coupon codes are encrypted at rest, and access is limited by role. Each
            institution can only see its own data.
          </p>

          <h2>Your choices and rights</h2>
          <p>
            You can see and update your details in your account, change your password, and freeze your pass at any time. You can ask us for a copy
            of your data, or to correct or delete it, subject to records we must keep by law. Students can also contact their institution.
          </p>

          <h2>Changes</h2>
          <p>We will post any changes on this page and update the date above. Significant changes will be shown in the app or website.</p>

          <h2>Contact</h2>
          <p>
            Student Pass (Pvt) Ltd, Sri Lanka. Call <a href={`tel:${CONTACT_PHONE_TEL}`}>{CONTACT_PHONE}</a>
            {CONTACT ? <>, or email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</> : "."}
          </p>
        </article>
      </section>
    </div>
  );
}
