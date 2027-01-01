"use client";
import { useRef, type ReactNode } from "react";
import { BrandIcon, Icon } from "@/components/Icon";
import { skinById } from "@/lib/skins";

/** The Student Pass card, as designed in the prototype. Gently animated; tilts towards the mouse. */
export function PassCard({ skin, name, meta, middle, maxWidth, edition }: {
  skin: string; name: string; meta: string; middle?: ReactNode; maxWidth?: number; edition?: string;
}) {
  const k = skinById(skin);
  const ref = useRef<HTMLDivElement>(null);
  // A card showing a QR (middle) stays still so it scans cleanly.
  const still = !!middle;

  function tilt(e: React.PointerEvent<HTMLDivElement>) {
    if (still || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const s = ref.current.style;
    s.setProperty("--ry", `${(x - 0.5) * 10}deg`);
    s.setProperty("--rx", `${(0.5 - y) * 8}deg`);
    s.setProperty("--mx", `${x * 100}%`);
    s.setProperty("--my", `${y * 100}%`);
  }
  function reset() {
    const s = ref.current?.style;
    if (!s) return;
    s.setProperty("--rx", "0deg"); s.setProperty("--ry", "0deg");
    s.removeProperty("--mx"); s.removeProperty("--my");
  }

  return (
    <div
      ref={ref}
      className={`pass${k.dark ? " dark" : ""}${still ? " is-still" : " is-live"}`}
      onPointerMove={tilt}
      onPointerLeave={reset}
      style={{
        ["--skin" as string]: k.bg,
        ...(k.ring && { boxShadow: `${k.ring},0 30px 60px rgba(0,0,0,.35)` }),
        ...(maxWidth && { maxWidth }),
      }}
    >
      {!still && <span className="pass-sheen" aria-hidden="true" />}
      <div className="row">
        <span className="wm"><span className="pass-logo"><BrandIcon size={28} /></span>STUDENT PASS</span>
        <span className="edition">{edition ?? k.ed}</span>
      </div>
      {middle}
      <div className="row" style={{ alignItems: "flex-end" }}>
        <div><div className="name">{name}</div><div className="meta">{meta}</div></div>
        <span className="nfc"><Icon name="i-nfc" size={24} /></span>
      </div>
    </div>
  );
}
