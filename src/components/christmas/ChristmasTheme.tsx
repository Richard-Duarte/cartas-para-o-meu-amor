import { Link } from "@tanstack/react-router";
import type { CSSProperties } from "react";
import { CHRISTMAS_COPY, isChristmasTheme } from "@/lib/christmas";
import { cn } from "@/lib/utils";

const BULB_TONES = ["rose", "gold", "pine", "blush"] as const;

const FLAKES: Array<{ left: string; size: number; delay: string; duration: string; opacity: number; drift: string }> = [
  { left: "6%", size: 5, delay: "-2s", duration: "18s", opacity: 0.55, drift: "14px" },
  { left: "14%", size: 3, delay: "-9s", duration: "22s", opacity: 0.4, drift: "-10px" },
  { left: "23%", size: 6, delay: "-4s", duration: "16s", opacity: 0.5, drift: "18px" },
  { left: "31%", size: 3, delay: "-14s", duration: "24s", opacity: 0.35, drift: "-8px" },
  { left: "42%", size: 5, delay: "-7s", duration: "19s", opacity: 0.45, drift: "12px" },
  { left: "53%", size: 4, delay: "-11s", duration: "21s", opacity: 0.4, drift: "-16px" },
  { left: "61%", size: 6, delay: "-1s", duration: "17s", opacity: 0.5, drift: "10px" },
  { left: "70%", size: 3, delay: "-16s", duration: "23s", opacity: 0.35, drift: "-12px" },
  { left: "78%", size: 5, delay: "-6s", duration: "18s", opacity: 0.48, drift: "16px" },
  { left: "86%", size: 4, delay: "-12s", duration: "20s", opacity: 0.38, drift: "-6px" },
  { left: "93%", size: 3, delay: "-3s", duration: "15s", opacity: 0.42, drift: "8px" },
  { left: "48%", size: 3, delay: "-18s", duration: "26s", opacity: 0.3, drift: "-14px" },
];

type BannerVariant = "home" | "flow" | "checkout";

export function ChristmasLights({ className }: { className?: string }) {
  if (!isChristmasTheme()) return null;
  return (
    <div className={cn("xmas-wire", className)} aria-hidden="true">
      {BULB_TONES.flatMap((tone, group) =>
        [0, 1, 2].map((n) => {
          const i = group * 3 + n;
          return (
            <span
              key={`${tone}-${n}`}
              className={`xmas-bulb is-${tone}`}
              style={{ animationDelay: `${(i % 5) * 0.35}s` }}
            />
          );
        }),
      )}
    </div>
  );
}

export function ChristmasHat() {
  if (!isChristmasTheme()) return null;
  return (
    <svg className="xmas-hat" viewBox="0 0 64 52" aria-hidden="true">
      <ellipse cx="32" cy="42" rx="24" ry="7.5" fill="#f7f1e8" />
      <path d="M12 40c2-16 10-28 24-31 2 8 8 20 18 31" fill="#9c3d4e" />
      <path d="M14 36.5c10 3.2 26 3.2 38 0" fill="none" stroke="#c4a35a" strokeWidth="3" strokeLinecap="round" />
      <circle cx="37" cy="10" r="6.5" fill="#f7f1e8" />
    </svg>
  );
}

export function ChristmasSnow() {
  if (!isChristmasTheme()) return null;
  return (
    <div className="xmas-snow" aria-hidden="true">
      {FLAKES.map((flake) => (
        <span
          key={flake.left}
          className="xmas-flake"
          style={
            {
              left: flake.left,
              width: flake.size,
              height: flake.size,
              animationDelay: flake.delay,
              animationDuration: flake.duration,
              opacity: flake.opacity,
              "--drift": flake.drift,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function ChristmasBanner({ variant = "home" }: { variant?: BannerVariant }) {
  if (!isChristmasTheme()) return null;
  switch (variant) {
    case "home":
      return (
        <aside className="xmas-banner xmas-banner--home" aria-label="Natal">
          <span className="xmas-seal" aria-hidden="true">
            Natal
          </span>
          <div className="xmas-banner-copy">
            <p className="xmas-banner-title">
              {CHRISTMAS_COPY.headline} <span aria-hidden="true">🎄</span>
            </p>
            <p className="xmas-banner-detail">
              {CHRISTMAS_COPY.detail} {CHRISTMAS_COPY.coupon}
            </p>
          </div>
          <Link to="/escrever" className="xmas-banner-cta">
            {CHRISTMAS_COPY.cta}
          </Link>
        </aside>
      );
    case "flow":
      return (
        <aside className="xmas-banner xmas-banner--flow" aria-label="Natal">
          <p className="xmas-banner-title">
            {CHRISTMAS_COPY.headline} <span aria-hidden="true">🎄</span>
          </p>
          <p className="xmas-banner-detail">{CHRISTMAS_COPY.detail}</p>
        </aside>
      );
    case "checkout":
      return (
        <aside className="xmas-banner xmas-banner--checkout" aria-label="Natal">
          <p>
            <strong>{CHRISTMAS_COPY.headline}</strong> <span aria-hidden="true">🎄</span> {CHRISTMAS_COPY.coupon}
          </p>
        </aside>
      );
    default: {
      const _exhaustive: never = variant;
      return _exhaustive;
    }
  }
}
