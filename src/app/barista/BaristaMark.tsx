/* eslint-disable @next/next/no-img-element */
/** Barista's logo, co-branded with Student Pass. */
export function BaristaMark({ size = 46 }: { size?: number }) {
  return (
    <span className="bb-mark">
      <img src="/partners/barista/logo.png" alt="Barista" width={Math.round(size * 1.9)} height={size} />
      <span className="bb-x" aria-hidden>×</span>
      <span className="bb-sp">Student Pass</span>
    </span>
  );
}
