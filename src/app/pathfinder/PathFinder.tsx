"use client";
import { useRef, useState } from "react";
import Link from "next/link";

/** Career path finder: careers only, no institutions. Runs entirely in the browser. */
type Field = [name: string, blurb: string, careers: string[], skills: string, subjects: string[]];
const F: Record<string, Field> = {
  tech: ["Technology and AI", "Build the apps, systems and AI tools people use.", ["Software engineer", "Data analyst", "AI engineer", "Cybersecurity analyst"], "Basic coding, problem solving, English", ["maths", "tech"]],
  biz: ["Business and finance", "Run teams, money and new ideas.", ["Accountant", "Marketing manager", "HR manager", "Entrepreneur"], "Spreadsheets, communication, selling an idea", ["com", "maths", "arts", "tech", "bio"]],
  design: ["Design and media", "Shape how things look, sound and feel.", ["UX designer", "Graphic designer", "Video editor", "Content creator"], "Drawing, design apps, storytelling", ["arts", "tech", "com", "maths", "bio"]],
  health: ["Health and care", "Help people get well and stay well.", ["Doctor", "Nurse", "Pharmacist", "Physiotherapist"], "Biology, patience, first aid", ["bio"]],
  eng: ["Engineering and building", "Design and build the physical world.", ["Civil engineer", "Mechanical engineer", "Electrical engineer", "Quantity surveyor"], "Maths, technical drawing, teamwork", ["maths", "tech"]],
  law: ["Law and public life", "Argue, explain and stand up for people.", ["Lawyer", "Journalist", "Diplomat", "Policy officer"], "Reading, writing, public speaking", ["arts", "com", "maths", "bio", "tech"]],
  teach: ["Teaching and psychology", "Help others learn, grow and cope.", ["Teacher", "Counsellor", "Psychologist", "Learning designer"], "Listening, explaining clearly, empathy", ["arts", "bio", "com", "maths", "tech"]],
  travel: ["Hospitality and aviation", "Look after people and keep them moving.", ["Hotel manager", "Event manager", "Chef", "Cabin crew"], "Languages, service, staying calm", ["arts", "com", "tech", "maths", "bio"]],
};
type Ans = string | Record<string, number>;
const Q: [string, [string, Ans][]][] = [
  ["Where are you now?", [["Finished O/L", "ol"], ["Finished A/L", "al"], ["Waiting for results", "wait"], ["Already working or studying", "oth"]]],
  ["Which subjects are you strongest in?", [["Maths or physical science", "maths"], ["Biology", "bio"], ["Commerce", "com"], ["Arts and languages", "arts"], ["Technology or ICT", "tech"], ["Not sure yet", "any"]]],
  ["How did your results go?", [["Better than I hoped", "hi"], ["About what I expected", "mid"], ["Lower than I hoped", "lo"], ["I don’t have them yet", "none"]]],
  ["Pick your best Saturday project", [["Build an app or gadget", { tech: 3, eng: 2 }], ["Start a small business", { biz: 3, travel: 1 }], ["Design a poster or edit a video", { design: 3 }], ["Help someone feel better", { health: 3, teach: 2 }], ["Win a debate", { law: 3, biz: 1 }], ["Plan a trip or an event", { travel: 3, biz: 1 }]]],
  ["What matters most in your future job?", [["Solving hard problems", { tech: 2, eng: 2 }], ["Earning and leading", { biz: 2, law: 1 }], ["Creating something new", { design: 2, tech: 1 }], ["Helping people directly", { health: 2, teach: 2 }], ["Meeting people and travelling", { travel: 2, law: 1 }]]],
];
const TIP: Record<string, string> = {
  lo: "Results lower than you hoped don’t close the door. Many people start at a foundation or diploma level and build up from there.",
  hi: "Strong results give you room to aim high. Pick work you would enjoy, not only the path with the highest marks.",
  mid: "You have a solid base. Choose a direction you like, then build the skills for it.",
  none: "Use this time to try one of these skills. It will make choosing easier when your results arrive.",
};

export function PathFinder() {
  const [st, setSt] = useState(0);
  const [A, setA] = useState<Ans[]>([]);
  const head = useRef<HTMLHeadingElement>(null);
  const go = (next: number, ans?: Ans[]) => {
    if (ans) setA(ans);
    setSt(next);
    requestAnimationFrame(() => head.current?.focus({ preventScroll: true }));
  };

  if (st < Q.length) {
    const [q, opts] = Q[st];
    return (
      <div className="pf-q" aria-live="polite">
        <div className="pf-bar" role="progressbar" aria-valuemin={0} aria-valuemax={5} aria-valuenow={st} aria-label="Progress"><i style={{ width: `${(st + 1) * 20}%` }} /></div>
        <span className="muted small">Question {st + 1} of {Q.length}</span>
        <h2 ref={head} tabIndex={-1} className="pf-h" key={st}>{q}</h2>
        <div className="pf-opts">
          {opts.map(([label, v]) => (
            <button key={label} type="button" onClick={() => { const n = [...A]; n[st] = v; go(st + 1, n); }}>{label}<span aria-hidden="true">→</span></button>
          ))}
        </div>
        {st > 0 && <button type="button" className="pf-back" onClick={() => go(st - 1)}>← Back</button>}
      </div>
    );
  }

  const s: Record<string, number> = Object.fromEntries(Object.keys(F).map((k) => [k, 0]));
  for (const o of [A[3], A[4]]) if (o && typeof o === "object") for (const k in o) s[k] += o[k];
  const sub = A[1] as string;
  for (const k in F) if (sub !== "any" && F[k][4][0] === sub) s[k] += 1.5;
  const top = Object.keys(F).sort((a, b) => s[b] - s[a]).slice(0, 3);
  return (
    <div className="pf-q" aria-live="polite">
      <span className="eyebrow">Your results</span>
      <h2 ref={head} tabIndex={-1} className="pf-h">You could become</h2>
      {top.map((k, i) => {
        const x = F[k], miss = sub !== "any" && !x[4].includes(sub);
        return (
          <div key={k} className="pf-rc" style={{ animationDelay: `${i * 0.08}s` }}>
            <h3>{x[0]}</h3>
            <b>{x[2].join(", ")}</b>
            <p>{x[1]} Start building: {x[3].charAt(0).toLowerCase() + x[3].slice(1)}.{miss && ` Many of these careers ask for ${k === "health" ? "science" : "maths or technology"} subjects, so check this early.`}</p>
          </div>
        );
      })}
      <p className="muted">{TIP[A[2] as string]}</p>
      <p className="muted small">This is a guide to help you explore, not a promise of entry or a job.</p>
      <div className="bos-ctas">
        <Link className="btn btn-primary" href="/signup">Get Student Pass</Link>
        <button type="button" className="btn btn-ghost" onClick={() => go(0, [])}>Start again</button>
      </div>
    </div>
  );
}
