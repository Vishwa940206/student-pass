"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { api } from "@/lib/client";
import { CONTACT_PHONE, CONTACT_PHONE_TEL } from "@/lib/contact";

/** Floating Student Pass assistant. Answers only questions about the site. */

interface Msg { role: "user" | "assistant"; content: string; links?: { label: string; href: string }[] }
const STORE = "sp-site-chat";
const SEEN = "sp-site-chat-seen";
const HIDDEN = ["/barista", "/pos", "/admin", "/institution", "/preview"];
const SUGGESTIONS = ["What is Student Pass?", "How do I sign up?", "How does free coffee work?", "What offers are live?", "I’m a merchant. How do I join?"];
const WELCOME: Msg = {
  role: "assistant",
  content: "Hi! 👋 I’m the Student Pass assistant. Ask me anything about the pass, student offers, Barista coffee, the Student Shop, fees or Pass Points.",
};

export function SiteChat() {
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([WELCOME]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [seen, setSeen] = useState(true);
  const [wave, setWave] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORE);
      if (saved) setMsgs(JSON.parse(saved)); // eslint-disable-line react-hooks/set-state-in-effect -- restore once
    } catch { /* ignore */ }
    let first = false;
    try { first = !localStorage.getItem(SEEN); } catch { /* ignore */ }
    setSeen(!first);
    // First visit: a gentle wave (and on desktop a short hint) instead of a lingering message.
    const timers = first ? [setTimeout(() => { setWave(true); setNudge(true); }, 4000), setTimeout(() => setNudge(false), 11000)] : [];
    // While scrolling on phones the button shrinks out of the way.
    let idle: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => { setScrolling(true); clearTimeout(idle); idle = setTimeout(() => setScrolling(false), 700); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { timers.forEach(clearTimeout); clearTimeout(idle); window.removeEventListener("scroll", onScroll); };
  }, []);
  useEffect(() => { try { sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-30))); } catch { /* ignore */ } }, [msgs]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy, open]);
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (HIDDEN.some((p) => path === p || path.startsWith(`${p}/`))) return null;

  function markSeen() {
    setSeen(true); setWave(false);
    try { localStorage.setItem(SEEN, "1"); } catch { /* ignore */ }
  }

  async function send(q: string) {
    const question = q.trim().slice(0, 600);
    if (!question || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: question }];
    setMsgs(next);
    setText("");
    setBusy(true);
    try {
      const history = next.filter((m) => m !== WELCOME && m.content !== WELCOME.content).map(({ role, content }) => ({ role, content }));
      const r = await api<{ answer: string; links: Msg["links"] }>("/public/site-chat", { method: "POST", json: { messages: history.slice(-12) } });
      setMsgs((m) => [...m, { role: "assistant", content: r.answer, links: r.links }]);
    } catch (e) {
      const msg = e instanceof Error && e.message ? e.message : "Something went wrong";
      setMsgs((m) => [...m, { role: "assistant", content: `Sorry, I couldn’t answer just now (${msg}). You can call us on ${CONTACT_PHONE}.` }]);
    } finally {
      setBusy(false);
    }
  }

  const fresh = msgs.length <= 1;
  return (
    <>
      <button
        type="button"
        className={`sc-launch${open ? " is-open" : ""}${!seen && !open ? " has-ring" : ""}${wave && !open ? " wave" : ""}${scrolling && !open ? " is-scrolling" : ""}`}
        aria-label={open ? "Close the Student Pass assistant" : "Open the Student Pass assistant"}
        aria-expanded={open}
        onClick={() => { setOpen((o) => !o); setNudge(false); markSeen(); }}
      >
        <span className="sc-launch-ic" aria-hidden>
          {!seen && !open && <span className="sc-badge" />}
          {open ? (
            <svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 12a8 8 0 1 1 3.2 6.4L4 19.5l1.1-3.1A7.9 7.9 0 0 1 4 12Z" fill="currentColor" /><circle cx="9" cy="12" r="1.2" fill="var(--sc-dot)" /><circle cx="12.5" cy="12" r="1.2" fill="var(--sc-dot)" /><circle cx="16" cy="12" r="1.2" fill="var(--sc-dot)" /></svg>
          )}
        </span>
        <span className="sc-launch-t">{open ? "Close" : "Ask Student Pass"}</span>
      </button>
      {nudge && !open && fresh && (
        <button type="button" className="sc-nudge" onClick={() => { setOpen(true); setNudge(false); markSeen(); }}>
          Questions about Student Pass? Ask me ✨
        </button>
      )}

      {open && (
        <div className="sc-panel" role="dialog" aria-label="Student Pass assistant">
          <header className="sc-head">
            <span className="sc-av" aria-hidden>
              <svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2.5l2.3 5.6 6 .5-4.6 3.9 1.4 5.9L12 15.3l-5.1 3.1 1.4-5.9L3.7 8.6l6-.5L12 2.5Z" fill="currentColor" /></svg>
            </span>
            <div className="sc-head-t">
              <b>Student Pass assistant</b>
              <span><i className="sc-live" aria-hidden /> Here to help with Student Pass</span>
            </div>
            <button type="button" className="sc-x" aria-label="Close" onClick={() => setOpen(false)}>
              <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
            </button>
          </header>

          <div className="sc-list" ref={list} aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={`sc-row ${m.role === "user" ? "me" : "bot"}`}>
                <div className="sc-bubble">{m.content}</div>
                {!!m.links?.length && (
                  <div className="sc-links">
                    {m.links.map((l) => <a key={l.href} href={l.href} className="sc-link">{l.label} <span aria-hidden>→</span></a>)}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="sc-row bot"><div className="sc-bubble sc-typing" aria-label="Typing"><i /><i /><i /></div></div>
            )}
            {fresh && !busy && (
              <div className="sc-sugg">
                {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => send(s)}>{s}</button>)}
              </div>
            )}
          </div>

          <form className="sc-form" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <textarea
              ref={input}
              rows={1}
              value={text}
              maxLength={600}
              placeholder="Ask about Student Pass…"
              aria-label="Your question"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }}
            />
            <button type="submit" className="sc-send" disabled={!text.trim() || busy} aria-label="Send">
              <svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 12l15-7-5.5 15-2.6-6.3L4 12Z" fill="currentColor" /></svg>
            </button>
          </form>
          <p className="sc-foot">
            Answers about Student Pass only · <a href={`tel:${CONTACT_PHONE_TEL}`}>Call {CONTACT_PHONE}</a>
            {!fresh && <> · <button type="button" onClick={() => setMsgs([WELCOME])}>New chat</button></>}
          </p>
        </div>
      )}
    </>
  );
}
