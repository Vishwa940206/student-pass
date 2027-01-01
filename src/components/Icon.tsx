import type { CSSProperties } from "react";

/** An icon from the prototype sprite (see Sprite.tsx). */
export function Icon({ name, size = 20, style }: { name: string; size?: number; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} aria-hidden="true" style={style}>
      <use href={`#${name}`} />
    </svg>
  );
}

export function Logo({ size = 16, color = "currentColor", stroke }: { size?: number; color?: string; stroke?: string }) {
  return (
    <svg width={size} height={(size * 56) / 48} aria-hidden="true" style={{ color, ["--logo-s" as string]: stroke }}>
      <use href="#logo" />
    </svg>
  );
}

/** The official Student Pass app icon (green rounded square, dark pass, green S). */
export function BrandIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true" style={{ flex: "none", borderRadius: size * 0.3125, boxShadow: "0 2px 8px rgba(0,0,0,.18)" }}>
      <rect width="96" height="96" rx="30" fill="#10C16F" />
      <g transform="translate(24 20)">
        <path fillRule="evenodd" fill="#1C2220" d="M10 2h28a8 8 0 0 1 8 8v36a8 8 0 0 1-8 8H10a8 8 0 0 1-8-8V10a8 8 0 0 1 8-8zM18 8.5h12a2.5 2.5 0 0 1 0 5H18a2.5 2.5 0 0 1 0-5z" />
        <path d="M31 23c0-5.5-14-5.5-14 .5 0 5.5 14 5.5 14 11.5 0 6.5-14 6.5-14 .5" fill="none" stroke="#10C16F" strokeWidth="5.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}
