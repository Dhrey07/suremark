"use client";

import { useEffect, useState } from "react";
import { Carton, PALETTE, QrMark } from "./iso";
import { GroundGrid, STAGES, StageArt, VIEW_H, VIEW_Y, W } from "./journey-world";

/*
 * The connected logistics journey: origin, manufacturing, serialization, quality, warehouse,
 * distribution, retail and verification. A shipment travels the route; each checkpoint records an
 * event. Pure SVG and CSS. Static, fully labelled frame under reduced motion.
 */

const segs = STAGES.slice(1).map((s, i) => Math.hypot(s.at[0] - STAGES[i].at[0], s.at[1] - STAGES[i].at[1]));
const TOTAL = segs.reduce((a, b) => a + b, 0);
const FRACTIONS = STAGES.map((_, i) => segs.slice(0, i).reduce((a, b) => a + b, 0) / TOTAL);
const ROUTE = `M${STAGES.map((s) => s.at.join(",")).join(" L")}`;

// Timeline: constant travel speed, a short dwell at each checkpoint, a longer pause on arrival.
const TRAVEL = 15;
const DWELL = 0.7;
const FINAL = 3;
const DURATION = TRAVEL + DWELL * (STAGES.length - 1) + FINAL;
const ARRIVALS: number[] = [];
const KEY_TIMES: number[] = [];
const KEY_POINTS: number[] = [];
{
  let t = 0;
  STAGES.forEach((_, i) => {
    if (i > 0) t += (segs[i - 1] / TOTAL) * TRAVEL;
    ARRIVALS.push(t);
    KEY_TIMES.push(t / DURATION);
    KEY_POINTS.push(FRACTIONS[i]);
    t += i === STAGES.length - 1 ? FINAL : DWELL;
    KEY_TIMES.push(Math.min(1, t / DURATION));
    KEY_POINTS.push(FRACTIONS[i]);
  });
  KEY_TIMES[KEY_TIMES.length - 1] = 1;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

export function LogisticsJourney({ className }: { className?: string }) {
  const reduced = usePrefersReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const animate = mounted && !reduced;
  const order = STAGES.map((s, i) => ({ s, i })).sort((a, b) => a.s.at[1] - b.s.at[1]);

  return (
    <svg viewBox={`0 ${VIEW_Y} ${W} ${VIEW_H}`} className={className} role="img" aria-labelledby="journey-title journey-desc">
      <title id="journey-title">A product&apos;s journey through the supply chain</title>
      <desc id="journey-desc">
        A shipment travels from origin through manufacturing, serialization, quality inspection, warehousing, distribution and retail to a consumer verification. Each checkpoint records an event linked to the product&apos;s digital identity.
      </desc>
      <defs>
        <linearGradient id="journey-fade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f7f6f2" stopOpacity="1" />
          <stop offset="0.12" stopColor="#f7f6f2" stopOpacity="0" />
          <stop offset="0.86" stopColor="#f7f6f2" stopOpacity="0" />
          <stop offset="1" stopColor="#f7f6f2" stopOpacity="1" />
        </linearGradient>
        <linearGradient id="journey-side" x1="0" x2="1">
          <stop offset="0" stopColor="#f7f6f2" stopOpacity="1" />
          <stop offset="0.05" stopColor="#f7f6f2" stopOpacity="0" />
          <stop offset="0.95" stopColor="#f7f6f2" stopOpacity="0" />
          <stop offset="1" stopColor="#f7f6f2" stopOpacity="1" />
        </linearGradient>
      </defs>

      <GroundGrid />
      <rect y={VIEW_Y} width={W} height={VIEW_H} fill="url(#journey-fade)" />
      <rect y={VIEW_Y} width={W} height={VIEW_H} fill="url(#journey-side)" />

      {/* Route: quiet base line, then the travelled line drawn once. */}
      <path d={ROUTE} fill="none" stroke="#d9d4c8" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
      <path d={ROUTE} fill="none" stroke="#ffffff" strokeWidth={1.4} strokeDasharray="6 7" strokeLinejoin="round" />
      <path d={ROUTE} fill="none" stroke={PALETTE.navy} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray="1" className={animate ? "journey-route" : undefined} style={{ opacity: 0.55 }} />

      {order.map(({ i }) => <StageArt key={i} index={i} />)}

      {/* Checkpoints */}
      {STAGES.map((s, i) => (
        <g key={s.n}>
          {animate && (
            <circle cx={s.at[0]} cy={s.at[1]} r={7} fill="none" stroke={s.tone === "teal" ? PALETTE.teal : PALETTE.blue} strokeWidth={1.4} className="journey-pulse" style={{ animationDuration: `${DURATION}s`, animationDelay: `${ARRIVALS[i]}s`, transformOrigin: `${s.at[0]}px ${s.at[1]}px` }} />
          )}
          <circle cx={s.at[0]} cy={s.at[1]} r={4.2} fill="#ffffff" stroke={s.tone === "teal" ? PALETTE.teal : PALETTE.navy} strokeWidth={1.6} />
          <text x={s.at[0]} y={s.at[1] + 26} textAnchor="middle" fontSize={11.5} fill={PALETTE.muted} fontFamily="var(--font-inter), sans-serif">
            <tspan fontFamily="var(--font-mono-face), monospace" fontSize={10}>{s.n}</tspan>
            <tspan dx={6} fill={PALETTE.ink}>{s.name}</tspan>
          </text>
        </g>
      ))}

      {/* Serialization mark appears as each unit is identified */}
      <g className={animate ? "journey-tag" : undefined} style={animate ? { animationDuration: `${DURATION}s`, animationDelay: `${ARRIVALS[2]}s` } : undefined}>
        <QrMark cx={STAGES[2].at[0] - 46} cy={STAGES[2].at[1] - 98} size={16} />
      </g>

      {/* Moving shipment */}
      {animate && (
        <g>
          <g transform="translate(-7,-14)">
            <Carton iso={{ k: 24, ox: 0, oy: 0 }} x={0} y={0} s={0.5} />
          </g>
          <animateMotion dur={`${DURATION}s`} repeatCount="indefinite" path={ROUTE} keyPoints={KEY_POINTS.join(";")} keyTimes={KEY_TIMES.map((t) => t.toFixed(4)).join(";")} calcMode="linear" />
        </g>
      )}

      {/* Event markers */}
      {STAGES.map((s, i) => {
        if (!animate && !s.key) return null;
        const teal = s.tone === "teal";
        const width = s.event.length * 6.1 + 30;
        const x = Math.min(W - width - 8, Math.max(8, s.at[0] - width / 2));
        const y = s.at[1] - (i % 2 ? 132 : 120);
        return (
          <g key={s.n} className={animate ? "journey-tag" : undefined} style={animate ? { animationDuration: `${DURATION}s`, animationDelay: `${ARRIVALS[i]}s` } : undefined}>
            <line x1={s.at[0]} y1={y + 26} x2={s.at[0]} y2={s.at[1] - 8} stroke={teal ? PALETTE.teal : "#b9b3a6"} strokeWidth={0.8} strokeDasharray="2 3" />
            <rect x={x} y={y} width={width} height={26} rx={5} fill="#ffffff" stroke={teal ? PALETTE.teal : "#d8d3c7"} strokeWidth={0.8} />
            <circle cx={x + 13} cy={y + 13} r={3.2} fill={teal ? PALETTE.teal : PALETTE.blue} />
            <text x={x + 23} y={y + 17} fontSize={11.5} fill={PALETTE.ink} fontFamily="var(--font-inter), sans-serif">{s.event}</text>
          </g>
        );
      })}
    </svg>
  );
}
