import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ProposalForm } from "./ProposalForm";
import { BrainDemo } from "./BrainDemo";
import { ASK, FAQ, MODULES } from "./brain-data";

export const metadata: Metadata = {
  title: "Brain OS for institutions",
  description: "Brain OS is the intelligent system that runs a whole campus: AI recommendations, student and lecturer LMS, CRM, admissions, finance and a management board. By Student Pass.",
};

export default function ForInstitutions() {
  return (
    <div className="bos">
      {/* Hero */}
      <section className="wrap bos-hero">
        <span className="eyebrow">For institutions · by Student Pass</span>
        <h1 className="bos-title" aria-label="Brain OS"><span>Brain</span><em>OS</em></h1>
        <div className="bos-hero-row">
          <p className="bos-lead">The intelligent system that runs a whole campus. It sees what is happening, recommends the next step and explains why. <b>Powered by Inspire Brain.</b></p>
          <div className="bos-ctas">
            <a className="btn btn-primary" href="#demo">Request a demo <Icon name="i-arrow" size={18} /></a>
            <Link className="btn btn-ghost" href="/institution">Institution sign in</Link>
          </div>
        </div>
        <figure className="bos-hero-ph">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/campus.jpg" alt="" />
          <div className="bos-brief" aria-hidden="true">
            <span className="bos-rec-k"><i /> Morning briefing</span>
            <b>2 evening cohorts need attention</b>
            <span className="muted small">Attendance fell after a lecturer change. Suggested: catch-up week.</span>
          </div>
        </figure>
      </section>

      {/* The brain */}
      <section className="wrap bos-sec" id="brain">
        <div className="bos-head">
          <span className="eyebrow">Inspire Brain</span>
          <h2 className="h-sec">It recommends. Your people decide.</h2>
          <p className="muted">Every role gets its own AI recommender. Choose one to see an example.</p>
        </div>
        <BrainDemo />
        <div className="bos-ask">
          <h3 className="h-card">Ask it anything.</h3>
          <div className="faq">
            {ASK.map(([q, a], i) => (
              <details key={q} name="bo-ask" open={i === 0}><summary>{q}<span className="pl" aria-hidden="true">+</span></summary><div className="ans-txt">{a}</div></details>
            ))}
            <p className="muted small" style={{ margin: "12px 0 0" }}>Example answers.</p>
          </div>
        </div>
      </section>

      {/* Modules */}
      <section className="wrap bos-sec" id="modules">
        <div className="bos-head">
          <span className="eyebrow">Modules</span>
          <h2 className="h-sec">One brain. Every part of the campus.</h2>
          <p className="muted">Learning, teaching, admissions, people and money share one record, so the AI sees the whole picture.</p>
        </div>
        <div className="bos-mods">
          {MODULES.map((m, i) => (
            <details key={m.name} name="bo-mod" open={i === 0}>
              <summary>
                <span className="bos-mod-n">{String(i + 1).padStart(2, "0")}</span>
                <h3>{m.name}{m.soon && <span className="bos-soon">Coming soon</span>}</h3>
                <span className="muted">{m.tag}</span>
                <span className="pl" aria-hidden="true">+</span>
              </summary>
              <div className="bos-mod-body">
                {m.img && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <figure className="bos-mod-ph"><img src={`/img/${m.img}.jpg`} alt="" loading="lazy" decoding="async" /></figure>
                )}
                <ul>{m.features.map((f) => <li key={f}><Icon name="i-check" size={16} />{f}</li>)}</ul>
                <div className="bos-win">
                  <div className="bos-win-h">{m.window.title}<small>Example data</small></div>
                  {m.window.kpis && <div className="bos-kpis">{m.window.kpis.map(([v, l]) => <div key={l}><b>{v}</b>{l}</div>)}</div>}
                  {m.window.bars && <div className="bos-bars" role="img" aria-label="Example student growth, rising each month">{m.window.bars.map((h, j) => <i key={j} style={{ height: `${h}%` }} />)}</div>}
                  {m.window.rows.map(([t, s, a, act]) => (
                    <div key={t} className="bos-li"><span>{t}<small>{s}</small></span><span className={act ? "act" : ""}>{a}</span></div>
                  ))}
                </div>
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* Campus Life */}
      <section className="wrap bos-sec">
        <div className="bos-head">
          <span className="eyebrow">For your students</span>
          <h2 className="h-sec">Their campus day, in one place.</h2>
          <p className="muted">When a campus runs on Brain OS, its students get everything they need in Campus Life.</p>
        </div>
        <div className="bos-life">
          {([["i-cal", "Today", "Timetable, next class and room changes."], ["i-book", "Learning", "Lessons, assignments, quizzes and feedback."], ["i-card", "Fees", "Invoices, due dates and card payments."], ["i-qr", "Campus ID", "One verified pass with a QR that keeps refreshing."]] as const).map(([ic, t, d]) => (
            <div key={t} className="card"><span className="bos-life-ic"><Icon name={ic} size={22} /></span><h3 className="h-card">{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div>
          ))}
        </div>
        <div className="bos-ctas start" style={{ marginTop: 24 }}>
          <Link className="btn btn-ghost" href="/campus">Open Campus Life <Icon name="i-arrow" size={18} /></Link>
          <Link className="btn btn-ghost" href="/pathfinder">Student path finder <Icon name="i-arrow" size={18} /></Link>
        </div>
      </section>

      {/* FAQ */}
      <section className="wrap bos-sec">
        <div className="bos-head"><span className="eyebrow">Questions</span><h2 className="h-sec">Good to know.</h2></div>
        <div className="faq">
          {FAQ.map(([q, a]) => (
            <details key={q}><summary>{q}<span className="pl" aria-hidden="true">+</span></summary><div className="ans-txt">{a}</div></details>
          ))}
        </div>
      </section>

      {/* Demo */}
      <section className="wrap bos-sec" id="demo">
        <div className="bos-cta">
          <div>
            <span className="eyebrow">Request a demo</span>
            <h2 className="h-sec">Put a brain behind your campus.</h2>
            <p>Pick the modules you’re interested in and we’ll reply with a demo and pricing.</p>
          </div>
        </div>
        <ProposalForm />
      </section>
    </div>
  );
}
