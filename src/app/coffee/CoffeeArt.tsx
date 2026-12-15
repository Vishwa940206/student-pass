/* Illustrated takeaway cup: Barista orange lid, university-coloured cup, graduation cap, floating beans. */
export function CoffeeArt({ color, label }: { color: string; label: string }) {
  return (
    <svg className="cup-art" viewBox="0 0 420 470" role="img" aria-label={`Barista coffee cup for ${label} students`}>
      <defs>
        <linearGradient id="ca-body" x1="0" x2="1">
          <stop offset="0" stopColor={color} stopOpacity=".78" />
          <stop offset=".45" stopColor={color} />
          <stop offset="1" stopColor="#000" stopOpacity=".55" />
        </linearGradient>
        <linearGradient id="ca-bodybase" x1="0" x2="1"><stop offset="0" stopColor={color} /><stop offset="1" stopColor={color} /></linearGradient>
        <linearGradient id="ca-lid" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#FF8A62" /><stop offset=".55" stopColor="#F15931" /><stop offset="1" stopColor="#B83E1C" /></linearGradient>
        <linearGradient id="ca-lidside" x1="0" x2="1"><stop offset="0" stopColor="#FF9C78" /><stop offset=".5" stopColor="#F15931" /><stop offset="1" stopColor="#A9381A" /></linearGradient>
        <linearGradient id="ca-sleeve" x1="0" x2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".6" stopColor="#FAF4F2" /><stop offset="1" stopColor="#E9DCD7" /></linearGradient>
        <linearGradient id="ca-board" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#4a4a52" /><stop offset="1" stopColor="#121216" /></linearGradient>
        <radialGradient id="ca-glow"><stop offset="0" stopColor="#F15931" stopOpacity=".35" /><stop offset="1" stopColor="#F15931" stopOpacity="0" /></radialGradient>
        <clipPath id="ca-cupclip"><path d="M95 150 L325 150 L300 420 Q298 432 286 432 L134 432 Q122 432 120 420 Z" /></clipPath>
      </defs>

      <circle cx="210" cy="250" r="200" fill="url(#ca-glow)" />
      <ellipse cx="210" cy="448" rx="120" ry="12" fill="#000" opacity=".14" />

      <g className="cup-float">
        {/* cup body */}
        <path d="M95 150 L325 150 L300 420 Q298 432 286 432 L134 432 Q122 432 120 420 Z" fill="url(#ca-bodybase)" />
        <path d="M95 150 L325 150 L300 420 Q298 432 286 432 L134 432 Q122 432 120 420 Z" fill="url(#ca-body)" />
        <g clipPath="url(#ca-cupclip)">
          <rect x="120" y="150" width="16" height="290" fill="#fff" opacity=".16" />
          <rect x="146" y="150" width="5" height="290" fill="#fff" opacity=".1" />
        </g>
        {/* sleeve */}
        <path d="M99 232 L321 232 L310 336 L110 336 Z" fill="url(#ca-sleeve)" />
        <path d="M99 232 L321 232 L320 240 L100 240 Z" fill="#F15931" opacity=".9" />
        <path d="M110 328 L310 328 L310 336 L110 336 Z" fill="#680007" opacity=".85" />
        <image href="/partners/barista/logo.png" x="150" y="248" width="120" height="63" preserveAspectRatio="xMidYMid meet" />
        {/* university name on the body */}
        <text x="210" y="382" textAnchor="middle" className="cup-label">{label.length > 22 ? label.slice(0, 21) + "…" : label}</text>
        {/* lid */}
        <rect x="84" y="128" width="252" height="28" rx="10" fill="url(#ca-lidside)" />
        <path d="M104 130 Q108 100 142 95 L278 95 Q312 100 316 130 Z" fill="url(#ca-lid)" />
        <path d="M128 112 Q210 102 292 112" stroke="#fff" strokeOpacity=".35" strokeWidth="3" fill="none" strokeLinecap="round" />
        {/* graduation cap */}
        <g transform="rotate(-11 215 70)">
          <path d="M162 78 L268 78 L264 112 Q215 128 166 112 Z" fill="#1d1d22" />
          <polygon points="110,66 215,30 320,66 215,102" fill="url(#ca-board)" />
          <polygon points="110,66 215,102 320,66 320,71 215,107 110,71" fill="#0b0b0e" />
          <circle cx="215" cy="66" r="6" fill="#E7B33C" />
          <path d="M215 66 Q262 70 300 74 L302 126" stroke="#E7B33C" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M294 124 L310 124 L314 166 Q302 172 290 166 Z" fill="#E7B33C" />
          <path d="M297 132 L297 166 M302 132 L302 168 M307 132 L307 166" stroke="#B9871C" strokeWidth="1.5" />
        </g>
      </g>

      {/* beans */}
      <g className="bean b1"><ellipse cx="48" cy="210" rx="17" ry="12" fill="#5B2B1A" transform="rotate(-30 48 210)" /><path d="M38 216 Q48 206 58 204" stroke="#2c130b" strokeWidth="2.5" fill="none" /></g>
      <g className="bean b2"><ellipse cx="372" cy="300" rx="15" ry="10.5" fill="#6B341F" transform="rotate(25 372 300)" /><path d="M362 296 Q372 304 382 306" stroke="#2c130b" strokeWidth="2.2" fill="none" /></g>
      <g className="bean b3"><ellipse cx="80" cy="390" rx="12" ry="8.5" fill="#5B2B1A" transform="rotate(10 80 390)" /><path d="M71 391 Q80 386 89 390" stroke="#2c130b" strokeWidth="2" fill="none" /></g>
      <g className="spark"><path d="M360 150 l5 12 12 5 -12 5 -5 12 -5 -12 -12 -5 12 -5z" fill="#F15931" /></g>
      <g className="spark s2"><path d="M58 92 l3.5 8 8 3.5 -8 3.5 -3.5 8 -3.5 -8 -8 -3.5 8 -3.5z" fill={color} /></g>
    </svg>
  );
}

/** 48 little cups: the student's coffees this year. */
export function YearCups({ used, total }: { used: number; total: number }) {
  return (
    <div className="cups-grid" role="img" aria-label={`${used} of ${total} coffees used this year`}>
      {Array.from({ length: total }, (_, i) => (
        <svg key={i} viewBox="0 0 24 28" className={i < used ? "on" : ""} aria-hidden="true">
          <rect x="3" y="4" width="18" height="4" rx="1.5" className="lid" />
          <path d="M5 8 L19 8 L17.2 25 Q17 26.5 15.6 26.5 L8.4 26.5 Q7 26.5 6.8 25 Z" className="body" />
          <rect x="5.6" y="13" width="12.8" height="5" className="band" />
        </svg>
      ))}
    </div>
  );
}
