import type { ReactNode } from "react";
import { GroundGrid, STAGES, StageArt } from "./journey-world";

/*
 * Phone storytelling illustrations. Flat, front-facing products and Suremark screens drawn with one
 * palette, one corner radius and one line weight. Pure SVG rendered on the server, no images.
 * Codes shown are decorative and do not encode a real identity.
 */

const NAVY = "#0f1b3a";
const TEAL = "#23978a";
const TEAL_SOFT = "#d6efe9";
const LINE = "#d3cfc4";
const SOFT = "#4a5265";
const OK = "#059669";
const FONT = "var(--font-inter), sans-serif";
const MONO = "var(--font-mono-face), monospace";

/* ------------------------------------------------------------------ primitives */

const N = 21;
function qrPath(seed: number) {
  let r = seed * 7919 + 13;
  const rnd = () => (r = (r * 1103515245 + 12345) % 2147483648) / 2147483648;
  const finder = (x: number, y: number) => {
    for (const [fx, fy] of [[0, 0], [N - 7, 0], [0, N - 7]]) {
      const a = x - fx, b = y - fy;
      if (a >= -1 && a <= 7 && b >= -1 && b <= 7) {
        if (a < 0 || b < 0 || a > 6 || b > 6) return 0;
        return a === 0 || b === 0 || a === 6 || b === 6 || (a >= 2 && a <= 4 && b >= 2 && b <= 4) ? 1 : 0;
      }
    }
    return -1;
  };
  let d = "";
  for (let y = 0; y < N; y++) {
    let run = 0;
    for (let x = 0; x <= N; x++) {
      const f = x < N ? finder(x, y) : 0;
      const on = x < N && (f === -1 ? rnd() > 0.5 : f === 1);
      if (on) run++;
      else if (run) {
        d += `M${x - run} ${y}h${run}v1h-${run}z`;
        run = 0;
      }
    }
  }
  return d;
}

/** Decorative QR tile. `seed` changes the pattern; share one seed unless units must look different (each pattern adds page weight). */
function Qr({ x, y, size, seed = 1, color = NAVY, pad = 0.09 }: { x: number; y: number; size: number; seed?: number; color?: string; pad?: number }) {
  const p = size * pad;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={size} height={size} rx={size * 0.08} fill="#fff" stroke={LINE} strokeWidth={0.7} />
      <path transform={`translate(${p} ${p}) scale(${((size - p * 2) / N).toFixed(4)})`} d={qrPath(seed)} fill={color} shapeRendering="crispEdges" />
    </g>
  );
}

function T({ x, y, size = 11, fill = NAVY, weight, anchor, mono, children }: { x: number; y: number; size?: number; fill?: string; weight?: number; anchor?: "middle" | "end"; mono?: boolean; children: ReactNode }) {
  return <text x={x} y={y} fontSize={size} fill={fill} fontWeight={weight} textAnchor={anchor} fontFamily={mono ? MONO : FONT}>{children}</text>;
}

function Tick({ cx, cy, r = 9, fill = OK }: { cx: number; cy: number; r?: number; fill?: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={fill} />
      <path d={`M${cx - r * 0.42} ${cy + r * 0.04}l${r * 0.3} ${r * 0.3} ${r * 0.56}-${r * 0.62}`} fill="none" stroke="#fff" strokeWidth={r * 0.2} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** Bottled product with a paper label. Local box: 100 x 280. */
function Bottle({ x, y, k = 1, seed = 1, qr = true, tint = "#c9e2db", edge = "#9cc5bb", cap = NAVY }: { x: number; y: number; k?: number; seed?: number; qr?: boolean; tint?: string; edge?: string; cap?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M36 26h28v22c0 16 30 24 30 54v160a14 14 0 0 1-14 14H20a14 14 0 0 1-14-14V102c0-30 30-38 30-54z" fill={tint} stroke={edge} strokeWidth={1.2} />
      <path d="M78 74c8 8 12 16 12 28v160c0 5-3 9-7 10V96z" fill="#0f1b3a" opacity={0.07} />
      <path d="M15 104c0-14 6-22 14-29v24c-6 2-7 8-7 14v28h-7z" fill="#fff" opacity={0.5} />
      <rect x={32} y={0} width={36} height={25} rx={4} fill={cap} />
      <path d="M39 4v17M46 4v17M53 4v17M60 4v17" stroke="#fff" strokeWidth={1} opacity={0.18} />
      <rect x={6} y={122} width={88} height={122} fill="#fff" stroke={edge} strokeWidth={0.8} />
      <rect x={6} y={122} width={88} height={9} fill={TEAL} />
      <rect x={20} y={141} width={60} height={5} rx={2.5} fill={NAVY} />
      <rect x={31} y={151} width={38} height={3.5} rx={1.75} fill="#c9cfdc" />
      {qr && <Qr x={22} y={164} size={56} seed={seed} />}
      <rect x={24} y={228} width={52} height={4} rx={2} fill="#9aa3b8" />
    </g>
  );
}

/** Folding carton pack with a visible side panel. Local box: 96 x 120. */
function Pack({ x, y, k = 1, seed = 2, code, qr = true, face = "#ffffff", band = "#4d68a3", ink = NAVY }: { x: number; y: number; k?: number; seed?: number; code?: string; qr?: boolean; face?: string; band?: string; ink?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} strokeLinejoin="round">
      <path d="M80 14 96 4v104l-16 12z" fill="#dcd8cd" stroke={LINE} strokeWidth={0.9} />
      <path d="M0 14 16 4h80L80 14z" fill="#f3f1eb" stroke={LINE} strokeWidth={0.9} />
      <rect y={14} width={80} height={106} fill={face} stroke={LINE} strokeWidth={0.9} />
      <rect y={14} width={80} height={12} fill={band} />
      <rect x={10} y={35} width={44} height={5} rx={2.5} fill={ink} />
      <rect x={10} y={45} width={28} height={3.5} rx={1.75} fill="#c9cfdc" />
      {qr && <Qr x={18} y={56} size={44} seed={seed} />}
      {code && <T x={40} y={112} size={8.5} anchor="middle" mono fill={SOFT}>{code}</T>}
    </g>
  );
}

/** Suremark phone frame. Children draw in a 140 x 290 screen. */
function PhoneFrame({ x, y, k = 1, children, id }: { x: number; y: number; k?: number; children: ReactNode; id: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <rect x={-7} y={-7} width={154} height={304} rx={24} fill={NAVY} />
      <rect x={-5.5} y={-5.5} width={151} height={301} rx={22.5} fill="none" stroke="#4c5672" strokeWidth={0.8} />
      <clipPath id={id}><rect width={140} height={290} rx={18} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width={140} height={290} fill="#f7f6f2" />
        {children}
      </g>
      <rect x={52} y={6} width={36} height={7} rx={3.5} fill={NAVY} />
    </g>
  );
}

function AppBar() {
  return (
    <g>
      <rect width={140} height={42} fill="#fff" />
      <path d="M0 42h140" stroke="#e5e2da" strokeWidth={0.8} />
      <rect x={10} y={21} width={14} height={14} rx={3.5} fill={NAVY} />
      <path d="m14 28 2.3 2.3 4-4.4" fill="none" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
      <T x={29} y={31.5} size={9} weight={600}>Suremark</T>
    </g>
  );
}

/** The consumer result, laid out like the live verification page. */
function ResultScreen() {
  return (
    <g>
      <AppBar />
      <rect x={9} y={52} width={122} height={106} rx={9} fill="#fff" stroke="#a7f3d0" strokeWidth={1} />
      <rect x={9} y={52} width={122} height={50} rx={9} fill="#ecfdf5" />
      <circle cx={70} cy={82} r={19} fill={OK} opacity={0.16} />
      <Tick cx={70} cy={82} r={14.5} />
      <T x={70} y={121} size={12} weight={600} fill="#047857" anchor="middle">Verified</T>
      <T x={70} y={136} size={9} anchor="middle">Code authenticated</T>
      <T x={70} y={149} size={7.8} fill={SOFT} anchor="middle">Issued and released</T>
      <rect x={9} y={166} width={122} height={92} rx={9} fill="#fff" stroke="#e5e2da" />
      {[["Product", "Orange drink"], ["Pack", "50 cl"], ["Batch", "ORG-2417"], ["Expires", "Aug 2027"]].map(([a, b], i) => (
        <g key={a}>
          {i > 0 && <path d={`M17 ${166 + i * 23}h106`} stroke="#efece5" strokeWidth={0.8} />}
          <T x={17} y={181 + i * 23} size={8} fill="#6c7690">{a}</T>
          <T x={123} y={181 + i * 23} size={8.4} weight={500} anchor="end">{b}</T>
        </g>
      ))}
      <rect x={45} y={280} width={50} height={3} rx={1.5} fill={NAVY} opacity={0.25} />
    </g>
  );
}

function ScanScreen({ seed }: { seed: number }) {
  return (
    <g>
      <rect width={140} height={290} fill="#1d2a4d" />
      <rect x={24} y={62} width={92} height={150} rx={4} fill="#fff" opacity={0.96} />
      <rect x={24} y={62} width={92} height={10} fill={TEAL} />
      <rect x={40} y={82} width={60} height={5} rx={2.5} fill={NAVY} />
      <Qr x={36} y={100} size={68} seed={seed} />
      <g stroke="#8fd3c8" strokeWidth={2.6} fill="none" strokeLinecap="round">
        <path d="M27 104V92h12M101 92h12v12M113 164v12h-12M39 176H27v-12" />
      </g>
      <g className="story-scanline"><rect x={30} y={133} width={80} height={2} rx={1} fill="#4fb5a6" /></g>
      <T x={70} y={246} size={10} fill="#fff" anchor="middle">Scanning code</T>
    </g>
  );
}

const Art = ({ box, label, className, children }: { box: string; label: string; className?: string; children: ReactNode }) => (
  <svg viewBox={box} className={className ?? "block h-auto w-full"} role="img" aria-label={label}>{children}</svg>
);

/* ------------------------------------------------------------------ hero */

export function HeroArt() {
  return (
    <Art box="0 0 350 344" label="A phone scans the QR code on a bottle. The result reads: Verified, code authenticated, issued and released.">
      <ellipse cx={175} cy={182} rx={172} ry={150} fill="#efece5" />
      <ellipse cx={88} cy={322} rx={64} ry={9} fill={NAVY} opacity={0.08} />
      <ellipse cx={252} cy={332} rx={86} ry={8} fill={NAVY} opacity={0.1} />
      <path d="M182 146 93 214v62l89-54z" fill={TEAL} opacity={0.13} />
      <Bottle x={24} y={14} k={1.09} seed={5} />
      <g stroke={TEAL} strokeWidth={2.6} fill="none" strokeLinecap="round">
        <path d="M41 201v-9h9M109 192h9v9M118 252v9h-9M50 261h-9v-9" />
      </g>
      <PhoneFrame x={185} y={22} k={1.03} id="hero-phone">
        <g className="story-result"><ResultScreen /></g>
        <g className="story-camera" aria-hidden><ScanScreen seed={5} /></g>
      </PhoneFrame>
    </Art>
  );
}

/* ------------------------------------------------------------------ what Suremark does */

export function IdentityArt() {
  const codes = ["4821", "7306", "1954", "6072"];
  return (
    <Art box="0 0 350 190" label="Four identical packs, each carrying a different code.">
      {codes.map((c, i) => {
        const on = i === 2;
        return (
          <g key={c}>
            <Pack x={12 + i * 84} y={on ? 16 : 26} k={0.8} seed={i + 11} band={on ? "#4fb5a6" : "#4d68a3"} />
            <rect x={16 + i * 84} y={148} width={62} height={24} rx={12} fill={on ? "#4fb5a6" : "none"} stroke={on ? "#4fb5a6" : "#4c5672"} />
            <T x={47 + i * 84} y={164} size={11} mono anchor="middle" fill={on ? "#08112a" : "#c9cfdc"}>··{c}</T>
            <path d={`M${47 + i * 84} ${on ? 118 : 128}V148`} stroke={on ? "#4fb5a6" : "#4c5672"} strokeDasharray="2 3" />
          </g>
        );
      })}
    </Art>
  );
}

export function AuthenticationArt() {
  return (
    <Art box="0 0 350 200" label="A phone reads the code on a pack and shows that it is verified.">
      <path d="M150 76 205 40v120l-55-22z" fill={TEAL} opacity={0.14} />
      <Pack x={42} y={26} k={1.28} seed={5} />
      <g stroke={TEAL} strokeWidth={2.6} fill="none" strokeLinecap="round"><path d="M59 104V94h10M118 94h10v10M128 156v10h-10M69 166H59v-10" /></g>
      <PhoneFrame x={200} y={18} k={0.92} id="auth-phone"><ResultScreen /></PhoneFrame>
    </Art>
  );
}

export function TraceabilityArt() {
  return (
    <svg viewBox="640 186 610 290" className="block h-auto w-full" role="img" aria-label="A product moves from a warehouse, by truck, to a shop and then to a buyer who checks it.">
      <GroundGrid />
      <path d={`M${STAGES.slice(4).map((s) => s.at.join(",")).join(" L")}`} fill="none" stroke="#ffffff" strokeWidth={15} strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${STAGES.slice(4).map((s) => s.at.join(",")).join(" L")}`} fill="none" stroke={TEAL} strokeWidth={3} strokeLinejoin="round" strokeDasharray="6 6" className="story-flow" />
      {[5, 7, 4, 6].map((i) => <StageArt key={i} index={i} />)}
      {[4, 5, 6, 7].map((i) => <circle key={i} cx={STAGES[i].at[0]} cy={STAGES[i].at[1]} r={7} fill="#fff" stroke={TEAL} strokeWidth={3} />)}
    </svg>
  );
}

/** Small code mark that repeats on every picture: the same identity each time. */
function CodeMark({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 20})`}>
      <rect width={20} height={20} rx={3} fill="#fff" stroke={TEAL} strokeWidth={1.4} />
      <path d="M4 4h5v5H4zM11 4h5v5h-5zM4 11h5v5H4z" fill={TEAL} />
      <path d="M11 11h2v2h-2zM14 14h2v2h-2z" fill={TEAL} />
    </g>
  );
}

/** The whole story in one picture: the same code at the maker, on the road and in the buyer's hand. */
export function OneIdentityArt() {
  return (
    <Art box="0 0 350 124" label="The same code appears on a product when it is made, when it is delivered and when a buyer verifies it.">
      <path d="M58 62h234" stroke={TEAL} strokeWidth={3} strokeDasharray="6 6" className="story-flow" />
      {[58, 175, 292].map((x) => <circle key={x} cx={x} cy={62} r={48} fill="#fff" stroke={LINE} strokeWidth={1.2} />)}
      <g>
        <path d="M30 84V52l15 9v-9l15 9v-9l15 9V38h10v46z" fill={NAVY} strokeLinejoin="round" />
        <path d="M37 68h8v6h-8zM51 68h8v6h-8z" fill="#8fd3c8" />
        <CodeMark x={65} y={66} size={22} />
      </g>
      <g>
        <rect x={141} y={42} width={42} height={36} rx={3} fill={NAVY} />
        <path d="M185 52h13l9 12v14h-22z" fill="#4d68a3" />
        <path d="M190 56h7l5 8h-12z" fill="#d9e2f2" />
        {[153, 194].map((x) => <g key={x}><circle cx={x} cy={80} r={6.5} fill={NAVY} stroke="#fff" strokeWidth={2} /><circle cx={x} cy={80} r={2} fill="#fff" /></g>)}
        <CodeMark x={151} y={49} size={22} />
      </g>
      <g>
        <rect x={273} y={28} width={38} height={68} rx={7} fill={NAVY} />
        <rect x={276} y={31} width={32} height={62} rx={4.5} fill="#f7f6f2" />
        <CodeMark x={281} y={38} size={22} />
        <Tick cx={292} cy={77} r={10} />
      </g>
    </Art>
  );
}

/* ------------------------------------------------------------------ capabilities */

export function OutcomesArt() {
  const row = (y: number, c: string, bg: string, label: string, sub: string, mark: ReactNode) => (
    <g>
      <rect x={158} y={y} width={180} height={44} rx={10} fill="#fff" stroke={bg} />
      <circle cx={181} cy={y + 22} r={11} fill={c} />
      {mark}
      <T x={201} y={y + 19} size={11.5} weight={600} fill={c}>{label}</T>
      <T x={201} y={y + 33} size={10.5} fill={SOFT}>{sub}</T>
    </g>
  );
  const bang = (y: number) => <path d={`M181 ${y - 5}v6M181 ${y + 5}v.2`} stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />;
  return (
    <Art box="0 0 350 176" label="One scan returns a clear result: verified, suspicious or recalled.">
      <path d="M90 88C120 88 122 34 158 34M90 88h68M90 88c30 0 32 54 68 54" fill="none" stroke={LINE} strokeWidth={1.4} />
      <Pack x={14} y={20} k={1.08} seed={5} />
      {row(12, "#047857", "#a7f3d0", "Verified", "Issued and released", <Tick cx={181} cy={34} r={11} />)}
      {row(66, "#b45309", "#fde68a", "Suspicious", "Possible copied code", bang(88))}
      {row(120, "#b91c1c", "#fecaca", "Recalled", "Do not use", bang(142))}
    </Art>
  );
}

export function LabelArt() {
  return (
    <Art box="0 0 160 120" label="A product label with its own QR code and 16-digit number.">
      <g transform="rotate(-5 80 60)">
        <rect x={40} y={10} width={92} height={100} rx={6} fill="#efece5" stroke={LINE} />
      </g>
      <rect x={32} y={8} width={96} height={104} rx={6} fill="#fff" stroke={LINE} />
      <Qr x={51} y={16} size={58} seed={5} />
      <T x={80} y={90} size={8.2} mono anchor="middle">4821 7306</T>
      <T x={80} y={102} size={8.2} mono anchor="middle">1954 6072</T>
    </Art>
  );
}

export function RouteArt() {
  const pts: [number, number][] = [[22, 94], [62, 46], [102, 76], [138, 28]];
  return (
    <Art box="0 0 160 120" label="A product route with four checkpoints.">
      <g stroke="#e5e2da" strokeWidth={0.8}>{[20, 44, 68, 92].map((y) => <path key={y} d={`M0 ${y}h160`} />)}{[32, 64, 96, 128].map((x) => <path key={x} d={`M${x} 6v108`} />)}</g>
      <path d="M22 94 62 46l40 30 36-48" fill="none" stroke={TEAL} strokeWidth={2.6} strokeLinejoin="round" strokeDasharray="6 6" className="story-flow" />
      {pts.map(([x, y], i) => i === 3 ? <Tick key={x} cx={x} cy={y} r={12} fill={TEAL} /> : <circle key={x} cx={x} cy={y} r={7} fill="#fff" stroke={NAVY} strokeWidth={2.4} />)}
      <Pack x={91} y={38} k={0.24} qr={false} />
    </Art>
  );
}

export function AlertArt() {
  const bars = [16, 20, 14, 22, 18, 24, 19, 70, 21, 17];
  return (
    <Art box="0 0 350 150" label="Checks on one code rise sharply and a case is opened.">
      <rect x={8} y={8} width={334} height={134} rx={10} fill="#fff" stroke="#e5e2da" />
      <T x={22} y={29} size={11} fill={SOFT}>Checks on one code</T>
      <path d="M22 124h178" stroke={LINE} />
      {bars.map((h, i) => <rect key={i} x={24 + i * 17.5} y={124 - h} width={11} height={h} rx={2} fill={i === 7 ? "#dc2626" : "#c2cde4"} />)}
      <path d="M170 60h34" stroke="#fca5a5" strokeDasharray="3 3" />
      <rect x={204} y={34} width={126} height={76} rx={8} fill="#fef2f2" stroke="#fecaca" />
      <T x={216} y={54} size={11} weight={600} fill="#991b1b">Case opened</T>
      <T x={216} y={72} size={10.5}>Possible copied</T>
      <T x={216} y={86} size={10.5}>code</T>
      <T x={216} y={101} size={9.5} fill={SOFT}>For your team</T>
    </Art>
  );
}

export function BatchArt() {
  const steps = ["Printed", "Reconciled", "Inspected", "Released"];
  return (
    <Art box="0 0 160 120" label="A batch moves through printed, reconciled, inspected and released.">
      <rect x={16} y={6} width={128} height={108} rx={9} fill="#fff" stroke="#e5e2da" />
      <path d="M36 28v66" stroke={LINE} strokeWidth={1.4} />
      {steps.map((t, i) => (
        <g key={t}>
          <Tick cx={36} cy={24 + i * 24} r={7.5} fill={i === 3 ? OK : "#3b5592"} />
          <T x={51} y={28 + i * 24} size={11} weight={i === 3 ? 600 : undefined} fill={i === 3 ? "#047857" : NAVY}>{t}</T>
        </g>
      ))}
    </Art>
  );
}

export function RecordArt() {
  return (
    <Art box="0 0 160 120" label="A code linked to its product, batch and packaging record.">
      <path d="M58 60h20M78 24v72M78 24h12M78 60h12M78 96h12" fill="none" stroke={TEAL} strokeWidth={1.6} />
      <Qr x={12} y={37} size={46} seed={5} />
      {["Product", "Batch", "Packaging"].map((t, i) => (
        <g key={t}>
          <rect x={90} y={10 + i * 36} width={66} height={28} rx={6} fill="#fff" stroke={LINE} />
          <T x={123} y={28 + i * 36} size={10.5} anchor="middle">{t}</T>
        </g>
      ))}
    </Art>
  );
}

export const CAPABILITY_ART: Record<string, () => ReactNode> = {
  "product-authentication": OutcomesArt,
  serialization: LabelArt,
  traceability: RouteArt,
  "brand-protection": AlertArt,
  "batch-management": BatchArt,
  "digital-product-records": RecordArt,
};

/* ------------------------------------------------------------------ industries */

const tag = (x: number, y: number, size = 22) => <Qr x={x} y={y} size={size} seed={5} pad={0.12} />;

const INDUSTRY: Record<string, { label: string; art: ReactNode }> = {
  pharmaceuticals: {
    label: "Medicine carton and blister strip",
    art: (
      <>
        <Pack x={24} y={14} k={0.8} band="#4d68a3" seed={5} />
        <g transform="rotate(9 122 76)">
          <rect x={98} y={36} width={46} height={72} rx={5} fill="#e4e7ee" stroke="#b9c0cc" />
          {[0, 1, 2, 3].map((r) => [0, 1].map((c) => <ellipse key={`${r}${c}`} cx={110.5 + c * 21} cy={48 + r * 16} rx={7.5} ry={5} fill="#fff" stroke="#b9c0cc" strokeWidth={0.8} />))}
        </g>
      </>
    ),
  },
  "food-and-beverage": {
    label: "Bottle and drinks can",
    art: (
      <>
        <Bottle x={34} y={5} k={0.4} seed={72} qr={false} tint="#f3d9b0" edge="#d9b57c" cap="#b45309" />
        {tag(44, 72, 20)}
        <path d="M94 42l5-7h32l5 7v62l-5 6H99l-5-6z" fill="#e4e7ee" stroke="#b9c0cc" />
        <rect x={94} y={48} width={42} height={52} fill={TEAL} />
        <path d="M99 35h32" stroke="#9aa3b8" strokeWidth={2} />
        {tag(104, 62)}
      </>
    ),
  },
  cosmetics: {
    label: "Cream tube and jar",
    art: (
      <>
        <path d="M34 12h40l-5 78H39z" fill="#f1dcd3" stroke="#d9b8a9" />
        <rect x={39} y={90} width={30} height={18} rx={3} fill={NAVY} />
        <rect x={42} y={24} width={24} height={4} rx={2} fill={NAVY} />
        {tag(43, 40)}
        <rect x={86} y={58} width={54} height={14} rx={4} fill={NAVY} />
        <path d="M89 72h48v26a10 10 0 0 1-10 10H99a10 10 0 0 1-10-10z" fill="#fff" stroke="#d9b8a9" />
        {tag(102, 78)}
      </>
    ),
  },
  "consumer-goods": {
    label: "Household pouch and box",
    art: (
      <>
        <path d="M28 20h48l5 80a8 8 0 0 1-8 8H31a8 8 0 0 1-8-8z" fill="#c2cde4" stroke="#98aacf" />
        <path d="M28 20h48l1 10H27z" fill="#6d85b8" />
        <rect x={36} y={40} width={32} height={5} rx={2.5} fill={NAVY} />
        {tag(40, 58, 24)}
        <Pack x={90} y={30} k={0.64} band="#23978a" seed={5} />
      </>
    ),
  },
  manufacturing: {
    label: "Cartons passing under a scanner on a production line",
    art: (
      <>
        <rect x={10} y={84} width={140} height={12} rx={6} fill="#d3cfc4" stroke="#b9b3a6" />
        {[22, 51, 80, 109, 138].map((x) => <circle key={x} cx={x} cy={90} r={3} fill="#8a8f9c" />)}
        <path d="M28 96v14M132 96v14" stroke="#8a8f9c" strokeWidth={4} />
        {[18, 64, 112].map((x, i) => <g key={x}><rect x={x} y={52} width={32} height={32} fill="#e8dcc5" stroke="#cbb999" />{tag(x + 7, 59, 18)}</g>)}
        <path d="M58 84V22h44v62" fill="none" stroke={NAVY} strokeWidth={5} strokeLinejoin="round" />
        <path d="M70 25h20l7 27H63z" fill={TEAL} opacity={0.2} />
      </>
    ),
  },
  agriculture: {
    label: "Sack of farm input with a leaf mark",
    art: (
      <>
        <path d="M46 16c12 6 56 6 68 0l6 12c-4 26 4 50 0 74-16 10-64 10-80 0-4-24 4-48 0-74z" fill="#e7dfcc" stroke="#c8bb9c" />
        <path d="M43 28c16 7 58 7 74 0" fill="none" stroke="#c8bb9c" strokeWidth={1.6} strokeDasharray="4 3" />
        <path d="M80 72c-16-2-20-14-19-27 14 0 22 8 19 27zM80 72c0-14 6-22 18-22 1 13-5 21-18 22z" fill="#7f9b6c" />
        {tag(68, 78, 24)}
      </>
    ),
  },
  industrial: {
    label: "Bearing and hexagonal bolt",
    art: (
      <>
        <circle cx={58} cy={62} r={40} fill="#cfd5df" stroke="#9aa3b8" />
        <circle cx={58} cy={62} r={29} fill="#eef0f4" stroke="#9aa3b8" />
        {Array.from({ length: 9 }).map((_, i) => <circle key={i} cx={(58 + 23.5 * Math.cos((i * Math.PI) / 4.5)).toFixed(1)} cy={(62 + 23.5 * Math.sin((i * Math.PI) / 4.5)).toFixed(1)} r={5.4} fill="#9aa3b8" />)}
        <circle cx={58} cy={62} r={14} fill="#fff" stroke="#9aa3b8" />
        <path d="M112 22h28l7 9-7 9h-28l-7-9z" fill="#6c7690" />
        <path d="M118 40h16v62l-8 6-8-6z" fill="#b9c0cc" stroke="#9aa3b8" />
        <path d="M118 62h16M118 69h16M118 76h16M118 83h16M118 90h16M118 97h16" stroke="#6c7690" />
        {tag(80, 82, 24)}
      </>
    ),
  },
};

export function IndustryArt({ slug, className }: { slug: string; className?: string }) {
  const i = INDUSTRY[slug];
  return i ? <Art box="0 0 160 120" label={i.label} className={className}>{i.art}</Art> : null;
}

/* ------------------------------------------------------------------ problem and answer */

export function CopiedArt() {
  return (
    <Art box="0 0 160 150" label="Three packs with exactly the same label. Nothing shows which one is real.">
      {[[4, 44], [106, 44], [48, 22]].map(([x, y]) => <Pack key={x} x={x} y={y} k={x === 48 ? 0.72 : 0.54} seed={1} qr={false} face="#f1efe9" band="#9aa3b8" ink="#9aa3b8" />)}
      <circle cx={80} cy={72} r={17} fill="#fff" stroke="#d3cfc4" strokeWidth={1.4} />
      <T x={80} y={79} size={20} anchor="middle" fill={SOFT}>?</T>
      <g stroke="#b9b3a6" strokeWidth={1.6} strokeDasharray="3 4"><path d="M26 126h108" /></g>
      <T x={80} y={144} size={11} anchor="middle" fill={SOFT}>Origin unknown</T>
    </Art>
  );
}

export function ConnectedArt() {
  return (
    <Art box="0 0 160 150" label="One pack with its own code, a verified result and a recorded journey.">
      <Pack x={30} y={8} k={0.84} seed={5} band={TEAL} />
      <Tick cx={116} cy={30} r={17} />
      <path d="M26 126h108" stroke={TEAL} strokeWidth={2} />
      {[26, 62, 98, 134].map((x) => <circle key={x} cx={x} cy={126} r={5} fill="#fff" stroke={TEAL} strokeWidth={2.4} />)}
      <T x={80} y={147} size={11} anchor="middle" fill="#167a70">Origin on record</T>
    </Art>
  );
}

/* ------------------------------------------------------------------ technology */

/** A product and the company behind it, joined by its code. */
export function OriginArt() {
  return (
    <Art box="0 0 350 170" label="A pack's code leads to the company that made it.">
      <path d="M128 92h62" stroke={TEAL} strokeWidth={3} strokeDasharray="6 6" className="story-flow" />
      <Pack x={14} y={10} k={1.2} seed={5} />
      <g stroke={TEAL} strokeWidth={2.6} fill="none" strokeLinecap="round"><path d="M30 86V76h10M85 76h10v10M95 126v10H85M40 136H30v-10" /></g>
      <rect x={190} y={42} width={148} height={98} rx={12} fill="#fff" stroke={TEAL} strokeWidth={1.4} />
      <path d="M208 92V68l11 7v-7l11 7v-7l11 7V58h8v34z" fill={NAVY} strokeLinejoin="round" />
      <Tick cx={314} cy={76} r={11} />
      <T x={208} y={111} size={11.5} fill={SOFT}>Made by</T>
      <T x={208} y={128} size={14} weight={600}>Your company</T>
    </Art>
  );
}

/** The platform at its simplest: you, Suremark, your customer. */
export function ConnectArt() {
  return (
    <Art box="0 0 350 150" label="Suremark connects your company with your customers.">
      <path d="M52 62h246" stroke={TEAL} strokeWidth={3} strokeDasharray="6 6" className="story-flow" />
      {[52, 298].map((x) => <circle key={x} cx={x} cy={62} r={42} fill="#fff" stroke={LINE} strokeWidth={1.2} />)}
      <path d="M28 82V55l14 9v-9l14 9v-9l14 9V42h9v40z" fill={NAVY} strokeLinejoin="round" />
      <rect x={129} y={16} width={92} height={92} rx={22} fill={NAVY} />
      <circle cx={175} cy={62} r={26} fill="none" stroke="#fff" strokeWidth={5} />
      <path d="m163 62 9 9 16-18" fill="none" stroke="#8fd3c8" strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
      <g fill={NAVY}><circle cx={290} cy={50} r={10} /><path d="M271 84c0-14 7-21 19-21s19 7 19 21z" /></g>
      <rect x={307} y={54} width={18} height={30} rx={4} fill={TEAL} stroke="#fff" strokeWidth={2} />
      <path d="m312 69 3 3 5-6" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <T x={52} y={134} size={14} anchor="middle">You</T>
      <T x={175} y={134} size={14} anchor="middle" weight={600}>Suremark</T>
      <T x={298} y={134} size={14} anchor="middle">Your customers</T>
    </Art>
  );
}

/* ------------------------------------------------------------------ trust */

const person = (cx: number, cy: number, fill: string) => (
  <g fill={fill}><circle cx={cx} cy={cy - 8} r={7} /><path d={`M${cx - 13} ${cy + 15}c0-10 5-15 13-15s13 5 13 15z`} /></g>
);

export function WorkspacesArt() {
  return (
    <Art box="0 0 160 96" label="Two organization workspaces kept apart.">
      {[14, 90].map((x, i) => (
        <g key={x}>
          <rect x={x} y={14} width={56} height={68} rx={7} fill="#fff" stroke={i ? TEAL : "#4d68a3"} strokeWidth={1.4} />
          <rect x={x + 8} y={23} width={22} height={5} rx={2.5} fill={i ? TEAL : "#4d68a3"} />
          {[36, 48, 60].map((y) => <rect key={y} x={x + 8} y={y} width={40} height={6} rx={3} fill="#e4e7ee" />)}
        </g>
      ))}
      <path d="M80 6v84" stroke={NAVY} strokeWidth={2} strokeDasharray="4 4" />
    </Art>
  );
}
export function ApprovalsArt() {
  return (
    <Art box="0 0 160 96" label="One person requests, a different person approves.">
      {person(36, 44, "#6d85b8")}
      {person(124, 44, NAVY)}
      <path d="M56 42h42" stroke={LINE} strokeWidth={2} strokeDasharray="4 4" className="story-flow" />
      <path d="m94 37 6 5-6 5" fill="none" stroke="#9aa3b8" strokeWidth={2} strokeLinecap="round" />
      <Tick cx={138} cy={26} r={9} />
      <T x={36} y={80} size={11} anchor="middle" fill={SOFT}>Requests</T>
      <T x={124} y={80} size={11} anchor="middle" fill={SOFT}>Approves</T>
    </Art>
  );
}
export function HistoryArt() {
  return (
    <Art box="0 0 160 96" label="A linked list of recorded decisions.">
      <path d="M32 20v56" stroke={TEAL} strokeWidth={2} />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <circle cx={32} cy={20 + i * 28} r={6} fill="#fff" stroke={TEAL} strokeWidth={2.4} />
          <rect x={48} y={9 + i * 28} width={94} height={22} rx={5} fill="#fff" stroke={LINE} />
          <rect x={56} y={17.5 + i * 28} width={[42, 54, 34][i]} height={5} rx={2.5} fill={i === 1 ? "#fca5a5" : "#98aacf"} />
          <path d={`M${128} ${18.5 + i * 28}v-2.5a3 3 0 0 1 6 0v2.5`} fill="none" stroke="#6c7690" strokeWidth={1.4} />
          <rect x={126} y={18.5 + i * 28} width={10} height={7} rx={1.6} fill="#6c7690" />
        </g>
      ))}
    </Art>
  );
}
export function PrivacyArt() {
  return (
    <Art box="0 0 160 96" label="A buyer checks a product without giving any personal details.">
      <rect x={22} y={6} width={48} height={84} rx={9} fill={NAVY} />
      <rect x={26} y={12} width={40} height={72} rx={5} fill="#fff" />
      <Tick cx={46} cy={42} r={12} />
      <rect x={34} y={62} width={24} height={4} rx={2} fill="#c9cfdc" />
      {["Account", "Name", "Phone"].map((t, i) => (
        <g key={t}>
          <T x={102} y={27 + i * 26} size={11} fill={SOFT}>{t}</T>
          <path d={`m84 ${19 + i * 26} 8 8m0-8-8 8`} stroke="#9aa3b8" strokeWidth={2} strokeLinecap="round" />
        </g>
      ))}
    </Art>
  );
}

/* ------------------------------------------------------------------ closing */

/** A pack, its route and its verified result, for the dark closing band. */
export function ClosingArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 350 130" className={className} aria-hidden>
      <path d="M88 74c40-60 60 50 100 10s40-30 74-20" fill="none" stroke="#4fb5a6" strokeWidth={2.4} strokeDasharray="6 6" className="story-flow" />
      {[[132, 53], [188, 84], [226, 62]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={6} fill={NAVY} stroke="#4fb5a6" strokeWidth={2.4} />)}
      <Pack x={8} y={12} k={0.9} seed={5} band="#4fb5a6" />
      <rect x={262} y={6} width={66} height={118} rx={12} fill="#243050" stroke="#4c5672" />
      <rect x={267} y={12} width={56} height={106} rx={8} fill="#f7f6f2" />
      <Tick cx={295} cy={48} r={15} />
      <rect x={277} y={76} width={36} height={5} rx={2.5} fill={NAVY} />
      <rect x={282} y={87} width={26} height={4} rx={2} fill="#c9cfdc" />
    </svg>
  );
}
