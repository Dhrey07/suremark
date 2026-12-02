"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Box, Carton, Cylinder, GableRoof, Pallet, PALETTE, Plate, project, QrMark, SawRoof, Truck, WallLeft, WallRight, type Iso, type Vec } from "./iso";

/*
 * The connected logistics journey: origin, manufacturing, serialization, quality, warehouse,
 * distribution, retail and verification. A shipment travels the route; each checkpoint records an
 * event. Pure SVG and CSS. Static, fully labelled frame under reduced motion.
 */

const W = 1280;
const VIEW_Y = 140;
const VIEW_H = 340;
const ISO: Iso = { k: 26, ox: 640, oy: 0 };
const C = Math.cos(Math.PI / 6);

type Stage = { n: string; name: string; at: Vec; event: string; key?: boolean; tone?: "teal" };

const STAGES: Stage[] = [
  { n: "01", name: "Origin", at: [118, 418], event: "Materials received" },
  { n: "02", name: "Manufacturing", at: [272, 318], event: "Batch started" },
  { n: "03", name: "Serialization", at: [430, 404], event: "Unit identity issued", key: true },
  { n: "04", name: "Quality", at: [585, 318], event: "Quality approved" },
  { n: "05", name: "Warehouse", at: [742, 400], event: "Received at warehouse" },
  { n: "06", name: "Distribution", at: [905, 316], event: "In transit", key: true },
  { n: "07", name: "Retail", at: [1058, 404], event: "Delivered to retailer" },
  { n: "08", name: "Verification", at: [1192, 314], event: "Verified as genuine", key: true, tone: "teal" },
];

/** Screen point back to ground-plane iso coordinates. */
function toIso([sx, sy]: Vec): Vec {
  const a = (sx - ISO.ox) / (C * ISO.k);
  const b = (sy - ISO.oy) / (0.5 * ISO.k);
  return [(a + b) / 2, (b - a) / 2];
}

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

function GroundGrid() {
  const lines: ReactNode[] = [];
  for (let i = -30; i <= 30; i += 2) {
    const a = project(ISO, i, -30);
    const b = project(ISO, i, 30);
    const c = project(ISO, -30, i);
    const d = project(ISO, 30, i);
    lines.push(<line key={`a${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />, <line key={`b${i}`} x1={c[0]} y1={c[1]} x2={d[0]} y2={d[1]} />);
  }
  return <g stroke="#e8e5dd" strokeWidth={0.6}>{lines}</g>;
}

function StageArt({ index }: { index: number }) {
  const [ax, ay] = toIso(STAGES[index].at);
  const iso = ISO;
  switch (index) {
    case 0: // Origin: fields, silo and sacks
      return (
        <g>
          {[0, 1, 2, 3, 4].map((r) => <Plate key={r} iso={iso} x={ax - 4.2} y={ay - 3.2 + r * 0.5} w={3} d={0.42} fill={r % 2 ? PALETTE.sage : PALETTE.sageDeep} stroke="#c3ccb8" sw={0.5} />)}
          <Cylinder iso={iso} x={ax - 0.7} y={ay - 3.4} r={0.5} h={2.1} fill="#e9e6de" top="#f8f6f1" />
          <Pallet iso={iso} x={ax - 1.6} y={ay - 1.2} w={1.1} d={0.9} />
          {[[0, 0], [0.5, 0], [0, 0.42], [0.5, 0.42]].map(([dx, dy], i) => <Box key={i} iso={iso} x={ax - 1.55 + dx} y={ay - 1.15 + dy} z={0.16} w={0.46} d={0.38} h={0.28} faces={{ top: "#f4efe2", left: "#e7dfcc", right: "#d9cfb6", stroke: "#c8bb9c" }} sw={0.5} />)}
        </g>
      );
    case 1: // Manufacturing: factory with sawtooth roof and chimney
      return (
        <g>
          <Cylinder iso={iso} x={ax - 3.3} y={ay - 3.6} r={0.24} h={3} fill="#e4e0d6" top="#f4f2ec" />
          <Box iso={iso} x={ax - 3.8} y={ay - 3.2} w={3.1} d={2.3} h={1.35} />
          <SawRoof iso={iso} x={ax - 3.8} y={ay - 3.2} z={1.35} w={3.1} d={2.3} teeth={4} rise={0.55} />
          {[0, 1, 2, 3].map((i) => <WallLeft key={i} iso={iso} x={ax - 3.55 + i * 0.72} y={ay - 0.9} z={0.6} w={0.48} h={0.42} fill="#dce3ee" />)}
          <WallRight iso={iso} x={ax - 0.7} y={ay - 2.4} z={0} d={0.9} h={0.85} fill="#d2cbbd" />
        </g>
      );
    case 2: // Serialization: conveyor, print and scan gate, labelled cartons
      return (
        <g>
          <Box iso={iso} x={ax - 3.6} y={ay - 1.2} w={3.2} d={0.62} h={0.42} faces={{ top: "#d9d7d1", left: "#e7e4dc", right: "#d3cfc4" }} />
          <Carton iso={iso} x={ax - 3.35} y={ay - 1.12} z={0.42} s={0.48} />
          <Carton iso={iso} x={ax - 1.25} y={ay - 1.12} z={0.42} s={0.48} />
          <Box iso={iso} x={ax - 2.3} y={ay - 1.35} w={0.14} d={0.14} h={1.25} faces={{ top: "#f2f3f6", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
          <Box iso={iso} x={ax - 2.3} y={ay - 0.45} w={0.14} d={0.14} h={1.25} faces={{ top: "#f2f3f6", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
          <Box iso={iso} x={ax - 2.36} y={ay - 1.4} z={1.25} w={0.26} d={1.12} h={0.2} faces={{ top: "#eef0f5", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
          <Carton iso={iso} x={ax - 2.0} y={ay - 1.12} z={0.42} s={0.48} />
        </g>
      );
    case 3: // Quality: inspection bench with monitor
      return (
        <g>
          <Box iso={iso} x={ax - 3.0} y={ay - 2.4} w={2.2} d={1.5} h={0.12} faces={{ top: "#f1eee7" }} />
          <Box iso={iso} x={ax - 2.7} y={ay - 2.0} z={0.12} w={1.6} d={0.8} h={0.55} />
          <Box iso={iso} x={ax - 2.55} y={ay - 1.95} z={0.67} w={0.08} d={0.7} h={0.5} faces={{ top: "#e9ecf3", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
          <WallRight iso={iso} x={ax - 2.47} y={ay - 1.9} z={0.72} d={0.6} h={0.4} fill="#eaf5f2" stroke="#101830" sw={0.5} />
          <Carton iso={iso} x={ax - 1.75} y={ay - 1.9} z={0.67} s={0.44} />
          <Cylinder iso={iso} x={ax - 1.2} y={ay - 1.4} z={0.67} r={0.12} h={0.4} fill="#dfe5ef" top="#f5f7fa" />
        </g>
      );
    case 4: // Warehouse: gabled shed, loading doors, pallets
      return (
        <g>
          <Box iso={iso} x={ax - 4.4} y={ay - 3.4} w={3.4} d={2.4} h={1.55} />
          <GableRoof iso={iso} x={ax - 4.4} y={ay - 3.4} z={1.55} w={3.4} d={2.4} rise={0.6} />
          {[0, 1].map((i) => <WallLeft key={i} iso={iso} x={ax - 4.05 + i * 1.2} y={ay - 1.0} z={0} w={0.9} h={0.95} fill="#d8d3c7" />)}
          <Pallet iso={iso} x={ax - 0.9} y={ay - 2.6} w={0.9} d={0.9} />
          <Carton iso={iso} x={ax - 0.82} y={ay - 2.52} z={0.16} s={0.4} label={false} />
          <Carton iso={iso} x={ax - 0.38} y={ay - 2.52} z={0.16} s={0.4} label={false} />
          <Carton iso={iso} x={ax - 0.82} y={ay - 2.08} z={0.16} s={0.4} label={false} />
        </g>
      );
    case 5: // Distribution: road and truck
      return (
        <g>
          <Plate iso={iso} x={ax - 4.6} y={ay - 2.0} w={4.4} d={1.4} fill="#e6e3db" stroke="#d6d1c5" />
          {[0, 1, 2, 3].map((i) => <Plate key={i} iso={iso} x={ax - 4.3 + i * 1.1} y={ay - 1.34} w={0.55} d={0.08} fill="#ffffff" stroke="none" />)}
          <Truck iso={iso} x={ax - 4.0} y={ay - 1.95} />
        </g>
      );
    case 6: // Retail: storefront with awning
      return (
        <g>
          <Box iso={iso} x={ax - 3.4} y={ay - 2.8} w={2.6} d={1.9} h={1.3} />
          <Box iso={iso} x={ax - 3.4} y={ay - 2.8} z={1.3} w={2.6} d={1.9} h={0.16} faces={{ top: "#f5f3ee", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
          <WallLeft iso={iso} x={ax - 3.2} y={ay - 0.9} z={0.35} w={1.4} h={0.7} fill="#e3e9f2" />
          <WallLeft iso={iso} x={ax - 1.6} y={ay - 0.9} z={0} w={0.55} h={0.95} fill="#d3cdbf" />
          {[0, 1, 2, 3, 4].map((i) => <WallLeft key={i} iso={iso} x={ax - 3.35 + i * 0.5} y={ay - 0.9} z={1.05} w={0.5} h={0.22} fill={i % 2 ? "#ffffff" : PALETTE.blue} stroke="#c9c4b8" sw={0.4} />)}
        </g>
      );
    case 7: { // Verification: phone scanning a product
      const [px, py] = project(iso, ax - 1.2, ay - 1.0, 1.0);
      const [cx, cy] = project(iso, ax - 2.15, ay - 1.6, 0.55);
      return (
        <g>
          <Box iso={iso} x={ax - 2.5} y={ay - 2.0} w={0.8} d={0.8} h={0.3} />
          <Carton iso={iso} x={ax - 2.4} y={ay - 1.9} z={0.3} s={0.55} />
          <path d={`M${px},${py - 6} L${cx + 8},${cy - 2} L${cx + 2},${cy + 8} Z`} fill={PALETTE.teal} opacity={0.12} />
          <Box iso={iso} x={ax - 1.3} y={ay - 1.15} z={0.2} w={0.75} d={0.1} h={1.35} faces={{ top: "#e9ecf3", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
          <WallLeft iso={iso} x={ax - 1.24} y={ay - 1.05} z={0.32} w={0.63} h={1.1} fill="#ffffff" stroke="#101830" sw={0.5} />
          {(() => {
            const [sx, sy] = project(iso, ax - 0.93, ay - 1.05, 0.95);
            return (
              <g>
                <circle cx={sx} cy={sy} r={6.5} fill={PALETTE.tealSoft} />
                <path d={`M${sx - 3},${sy} l2.2,2.3 l4,-4.4`} fill="none" stroke={PALETTE.teal} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
              </g>
            );
          })()}
        </g>
      );
    }
  }
  return null;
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

/* Per-stage framing for the small-screen journey: [x, y, width, height] in scene coordinates. */
const FRAME_TUNING: Record<number, [number, number, number]> = {
  // stage index: [left offset, top offset, width]; height keeps a 25:18 ratio
  1: [-128, -176, 256],
  2: [-110, -146, 220],
  3: [-80, -104, 160],
  4: [-122, -150, 236],
  7: [-74, -96, 148],
};
const FRAMES: [number, number, number, number][] = STAGES.map((s, i) => {
  const [dx, dy, w] = FRAME_TUNING[i] ?? [-104, -132, 208];
  return [s.at[0] + dx, s.at[1] + dy, w, Math.round((w * 18) / 25)];
});

/**
 * Small-screen journey: the same eight checkpoints as swipeable cards, each with its own scene at
 * a readable size, plus a tappable progress track. No auto-scrolling; nothing moves under the
 * reader's finger. Reduced motion only affects the smooth scroll.
 */
export function JourneyCarousel() {
  const reduced = usePrefersReducedMotion();
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const onScroll = () => {
      const cards = [...el.children] as HTMLElement[];
      const anchor = el.scrollLeft + el.clientWidth * 0.3;
      let current = 0;
      cards.forEach((c, i) => c.offsetLeft - cards[0].offsetLeft <= anchor && (current = i));
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) current = cards.length - 1;
      setActive(current);
    };
    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const go = (i: number) => {
    const el = list.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (!el || !card) return;
    const first = el.children[0] as HTMLElement;
    el.scrollTo({ left: card.offsetLeft - first.offsetLeft, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <section aria-labelledby="journey-carousel-title">
      <h2 id="journey-carousel-title" className="sr-only">A product&apos;s journey through the supply chain</h2>
      <div className="mx-auto max-w-[76rem] px-5 sm:px-8">
        <div className="relative flex items-center justify-between">
          <span className="absolute inset-x-[1.1rem] top-1/2 h-px -translate-y-1/2 bg-line-strong" aria-hidden />
          <span className="absolute left-[1.1rem] top-1/2 h-px -translate-y-1/2 bg-navy-900 transition-[width] duration-500" style={{ width: `calc((100% - 2.2rem) * ${active / (STAGES.length - 1)})` }} aria-hidden />
          {STAGES.map((s, i) => (
            <button
              key={s.n}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show stage ${Number(s.n)}, ${s.name}`}
              aria-current={i === active ? "step" : undefined}
              className="relative flex size-[2.2rem] items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <span
                className={[
                  "block rounded-full border transition-all duration-300",
                  i === active ? "size-3 border-transparent" : "size-2.5 bg-paper",
                  i <= active ? (s.tone === "teal" ? "border-signal-500 bg-signal-500" : "border-navy-900 bg-navy-900") : "border-navy-300",
                ].join(" ")}
              />
            </button>
          ))}
        </div>
      </div>

      <ol ref={list} className="no-scrollbar mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain scroll-px-5 px-5 pb-1 sm:scroll-px-8 sm:px-8" aria-label="Journey stages">
        {STAGES.map((s, i) => {
          const [x, y, w, h] = FRAMES[i];
          const teal = s.tone === "teal";
          return (
            <li key={s.n} className="w-[78%] max-w-[19rem] shrink-0 snap-start overflow-hidden rounded-lg border border-line bg-white" aria-label={`Stage ${Number(s.n)} of ${STAGES.length}: ${s.name}`}>
              <svg viewBox={`${x} ${y} ${w} ${h}`} className="block h-auto w-full bg-mist" aria-hidden>
                <GroundGrid />
                <StageArt index={i} />
                {i === 2 && <QrMark cx={s.at[0] - 46} cy={s.at[1] - 98} size={16} />}
                <circle cx={s.at[0]} cy={s.at[1]} r={4.2} fill="#ffffff" stroke={teal ? PALETTE.teal : PALETTE.navy} strokeWidth={1.6} />
              </svg>
              <div className="border-t border-line px-4 py-3.5">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-[12px] text-navy-400">{s.n}</span>
                  <span className="text-[15px] text-navy-900">{s.name}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[13.5px] text-ink-soft">
                  <span className={`size-1.5 shrink-0 rounded-full ${teal ? "bg-signal-500" : s.key ? "bg-brand-500" : "bg-navy-300"}`} aria-hidden />
                  {s.event}
                </div>
              </div>
            </li>
          );
        })}
        <li aria-hidden className="w-1 shrink-0" />
      </ol>
      <p className="mx-auto mt-3 flex max-w-[76rem] items-center justify-between px-5 text-[13px] text-ink-soft sm:px-8" aria-live="polite">
        <span>Swipe to follow the journey</span>
        <span className="tabular">{String(active + 1).padStart(2, "0")} of {String(STAGES.length).padStart(2, "0")}</span>
      </p>
    </section>
  );
}
