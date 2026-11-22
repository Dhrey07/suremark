"use client";

import { useState } from "react";

// Validated against the light chart surface (CVD ΔE 33, contrast ≥ 3:1). See dataviz validator.
const BLUE = "#3a62f5";
const AMBER = "#d97706";
const GRID = "#e9edf4";
const AXIS = "#cdd4e1";
const MUTED = "#6676a0";

type Tip = { x: number; y: number; title: string; lines: { label: string; value: string; color?: string }[] } | null;

function Tooltip({ tip }: { tip: Tip }) {
  if (!tip) return null;
  return (
    <div
      className="pointer-events-none absolute z-10 min-w-36 -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-raised"
      style={{ left: tip.x, top: tip.y - 10 }}
    >
      <div className="mb-1 font-medium text-navy-400">{tip.title}</div>
      {tip.lines.map((l) => (
        <div key={l.label} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-navy-600">
            {l.color && <span className="size-2 rounded-sm" style={{ background: l.color }} />}
            {l.label}
          </span>
          <span className="tabular font-semibold text-navy-900">{l.value}</span>
        </div>
      ))}
    </div>
  );
}

function compact(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}K` : String(Math.round(n));
}

function niceMax(v: number) {
  if (v <= 5) return 5;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

function TableFallback({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3 text-xs text-navy-400">
      <summary className="cursor-pointer select-none hover:text-navy-700">Show as table</summary>
      <table className="tabular mt-2 w-full max-w-sm">
        <thead>
          <tr className="border-b border-line text-left">
            {head.map((h) => (
              <th key={h} className="py-1 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line/60">
              {r.map((c, j) => (
                <td key={j} className={j ? "py-0.5 text-right" : "py-0.5"}>{typeof c === "number" ? c.toLocaleString() : c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function roundedTop(x: number, top: number, w: number, base: number, r: number) {
  return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${base} Z`;
}

/** Single-series daily columns with a per-column hover/focus tooltip and a table fallback. */
export function DailyColumns({ data, label }: { data: { date: string; label: string; value: number }[]; label: string }) {
  return <StackedDaily label={label} data={data.map((d) => ({ date: d.date, label: d.label, a: d.value, b: 0 }))} series={["Checks", ""]} single />;
}

/**
 * Two-series stacked daily columns (e.g. authenticated vs. warning results).
 * Legend + tooltip + table keep identity off color alone.
 */
export function StackedDaily({ data, label, series, single = false }: { data: { date: string; label: string; a: number; b: number }[]; label: string; series: [string, string]; single?: boolean }) {
  const [tip, setTip] = useState<Tip>(null);
  const [hover, setHover] = useState<string | null>(null);
  const W = 720;
  const H = 220;
  const pad = { l: 34, r: 8, t: 10, b: 24 };
  const max = niceMax(Math.max(1, ...data.map((d) => d.a + d.b)));
  const band = (W - pad.l - pad.r) / Math.max(1, data.length);
  const bw = Math.min(22, Math.max(3, band * 0.62));
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, max / 2, max];
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));
  return (
    <div className="relative">
      {!single && (
        <div className="mb-3 flex flex-wrap gap-4 text-xs text-navy-500" aria-hidden>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: BLUE }} />{series[0]}</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: AMBER }} />{series[1]}</span>
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label} onPointerLeave={() => { setTip(null); setHover(null); }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} strokeWidth={1} />
            <text x={pad.l - 8} y={y(t) + 3.5} textAnchor="end" fontSize={10} fill={MUTED} className="tabular">{compact(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + i * band + (band - bw) / 2;
          const base = y(0);
          const topA = y(d.a);
          const topB = y(d.a + d.b);
          const show = (e: { currentTarget: SVGGElement }) => {
            const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
            const scale = box.width / W;
            setHover(d.date);
            setTip({
              x: (x + bw / 2) * scale,
              y: topB * scale,
              title: d.label,
              lines: single
                ? [{ label: series[0], value: d.a.toLocaleString() }]
                : [
                    { label: series[0], value: d.a.toLocaleString(), color: BLUE },
                    { label: series[1], value: d.b.toLocaleString(), color: AMBER },
                  ],
            });
          };
          const dim = hover && hover !== d.date ? 0.45 : 1;
          return (
            <g key={d.date} tabIndex={0} onPointerEnter={show} onFocus={show} onBlur={() => { setTip(null); setHover(null); }} className="outline-none">
              <rect x={pad.l + i * band} y={pad.t} width={band} height={H - pad.t - pad.b} fill="transparent" />
              {d.a > 0 && <path d={d.b > 0 ? `M${x},${base} V${topA} H${x + bw} V${base} Z` : roundedTop(x, topA, bw, base, Math.min(4, base - topA))} fill={BLUE} opacity={dim} />}
              {d.b > 0 && <path d={roundedTop(x, topB, bw, topA - (d.a > 0 ? 2 : 0), Math.min(4, topA - topB))} fill={AMBER} opacity={dim} />}
              {(i % labelEvery === 0 || i === data.length - 1) && (data.length - 1 - i >= labelEvery / 2 || i === data.length - 1) && (
                <text x={x + bw / 2} y={H - 7} textAnchor="middle" fontSize={10} fill={MUTED}>{d.label}</text>
              )}
            </g>
          );
        })}
      </svg>
      <Tooltip tip={tip} />
      <TableFallback head={single ? ["Day", series[0]] : ["Day", series[0], series[1]]} rows={data.map((d) => (single ? [d.label, d.a] : [d.label, d.a, d.b]))} />
    </div>
  );
}

/** Horizontal bars with the value at the tip; optional per-row color for status breakdowns. */
export function BarList({ rows, unit }: { rows: { key: string; label: string; value: number; color?: string; tag?: string }[]; unit: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5" onPointerLeave={() => setHover(null)}>
      {rows.map((r) => (
        <li
          key={r.key}
          tabIndex={0}
          onPointerEnter={() => setHover(r.key)}
          onFocus={() => setHover(r.key)}
          onBlur={() => setHover(null)}
          title={`${r.label}: ${r.value.toLocaleString()} ${unit}`}
          className="grid grid-cols-[minmax(6rem,11rem)_1fr] items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <span className="truncate text-[13px] text-navy-600">
            {r.tag && <span className="mr-1.5 inline-block w-3 text-center font-semibold text-navy-800">{r.tag}</span>}
            {r.label}
          </span>
          <span className="flex items-center gap-2">
            <span
              className="h-2.5 rounded-r-[4px] transition-opacity"
              style={{ width: `${Math.max(r.value > 0 ? 1.5 : 0, (r.value / max) * 82)}%`, background: r.color ?? BLUE, opacity: hover && hover !== r.key ? 0.45 : 1 }}
            />
            <span className="tabular text-xs font-semibold text-navy-800">{r.value.toLocaleString()}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Proportional segmented meter for a part-to-whole breakdown, with a labelled legend. */
export function SegmentMeter({ segments, unit }: { segments: { key: string; label: string; value: number; color: string }[]; unit: string }) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  const shown = segments.filter((s) => s.value > 0);
  return (
    <div>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-navy-50" role="img" aria-label={shown.map((s) => `${s.label} ${s.value.toLocaleString()}`).join(", ")}>
        {shown.map((s) => (
          <span key={s.key} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(s.value / Math.max(1, total)) * 100}%`, background: s.color }} title={`${s.label}: ${s.value.toLocaleString()} ${unit}`} />
        ))}
      </div>
      <ul className="mt-4 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center justify-between gap-3 text-[13px]">
            <span className="flex min-w-0 items-center gap-2 text-navy-600">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: s.color }} />
              <span className="truncate">{s.label}</span>
            </span>
            <span className="tabular font-semibold text-navy-900">
              {s.value.toLocaleString()}
              <span className="ml-1.5 font-normal text-navy-400">{total ? Math.round((s.value / total) * 100) : 0}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
