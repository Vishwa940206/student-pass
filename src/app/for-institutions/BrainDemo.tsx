"use client";
import { useRef, useState } from "react";
import { ROLES } from "./brain-data";

/** Role picker: each role sees an example recommendation from Inspire Brain. */
export function BrainDemo() {
  const [n, setN] = useState(0);
  const tabs = useRef<HTMLDivElement>(null);
  const pick = (i: number, focus = false) => {
    setN(i);
    if (focus) (tabs.current?.children[i] as HTMLElement | undefined)?.focus({ preventScroll: true });
  };
  return (
    <div className="bos-demo">
      <div
        className="bos-roles" role="tablist" aria-label="Roles" ref={tabs}
        onKeyDown={(e) => {
          const d = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key];
          if (d) { e.preventDefault(); pick((n + d + ROLES.length) % ROLES.length, true); }
        }}
      >
        {ROLES.map(([r], i) => (
          <button key={r} type="button" role="tab" aria-selected={i === n} tabIndex={i === n ? 0 : -1} onClick={() => pick(i)}>{r}</button>
        ))}
      </div>
      <div className="bos-rec" role="tabpanel" aria-live="polite" key={n}>
        <span className="bos-rec-k"><i aria-hidden="true" /> Inspire Brain recommends</span>
        <b>{ROLES[n][1]}</b>
        <p><span>Why:</span> {ROLES[n][2]}</p>
        <small>Example recommendation for {ROLES[n][0].toLowerCase()}</small>
      </div>
    </div>
  );
}
