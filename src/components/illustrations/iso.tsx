/**
 * Suremark isometric illustration kit.
 * A small set of architectural primitives (boxes, roofs, cylinders, labels) drawn in a light,
 * neutral palette with hairline outlines. Pure functions returning SVG, so scenes render on the
 * server and stay crisp at any size.
 */
import type { ReactNode } from "react";

export const PALETTE = {
  top: "#ffffff",
  left: "#efece5",
  right: "#e1ddd2",
  stroke: "#cfc9bc",
  ground: "#f3f1eb",
  navy: "#1d2a4d",
  navyLeft: "#243259",
  navyRight: "#162140",
  blue: "#5a75ad",
  blueLeft: "#4d68a3",
  blueRight: "#3f5890",
  teal: "#23978a",
  tealSoft: "#d6efe9",
  sage: "#dfe5d6",
  sageDeep: "#c9d3bf",
  ink: "#1c2230",
  muted: "#8a8f9c",
};

export type Vec = [number, number];
export type Iso = { k: number; ox: number; oy: number };

const C = Math.cos(Math.PI / 6);
const S = 0.5;

/** Projects an isometric (x, y, z) point to screen coordinates. */
export function project(iso: Iso, x: number, y: number, z = 0): Vec {
  return [iso.ox + (x - y) * C * iso.k, iso.oy + (x + y) * S * iso.k - z * iso.k];
}

const pts = (list: Vec[]) => list.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");

type Faces = { top?: string; left?: string; right?: string; stroke?: string };

/** Axis-aligned box. Visible faces: top, +y (left) and +x (right). */
export function Box({ iso, x, y, z = 0, w, d, h, faces = {}, sw = 0.75 }: { iso: Iso; x: number; y: number; z?: number; w: number; d: number; h: number; faces?: Faces; sw?: number }) {
  const P = (a: number, b: number, c: number) => project(iso, a, b, c);
  const stroke = faces.stroke ?? PALETTE.stroke;
  return (
    <g strokeLinejoin="round" stroke={stroke} strokeWidth={sw}>
      <polygon points={pts([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)])} fill={faces.left ?? PALETTE.left} />
      <polygon points={pts([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)])} fill={faces.right ?? PALETTE.right} />
      <polygon points={pts([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)])} fill={faces.top ?? PALETTE.top} />
    </g>
  );
}

/** Flat rectangle on a plane (ground tiles, labels, screens). */
export function Plate({ iso, x, y, z = 0, w, d, fill, stroke = PALETTE.stroke, sw = 0.75, opacity }: { iso: Iso; x: number; y: number; z?: number; w: number; d: number; fill: string; stroke?: string; sw?: number; opacity?: number }) {
  const P = (a: number, b: number) => project(iso, a, b, z);
  return <polygon points={pts([P(x, y), P(x + w, y), P(x + w, y + d), P(x, y + d)])} fill={fill} stroke={stroke} strokeWidth={sw} opacity={opacity} />;
}

/** Rectangle painted on the +y (left-facing) wall of a box. */
export function WallLeft({ iso, x, y, z, w, h, fill, stroke = PALETTE.stroke, sw = 0.6 }: { iso: Iso; x: number; y: number; z: number; w: number; h: number; fill: string; stroke?: string; sw?: number }) {
  const P = (a: number, c: number) => project(iso, a, y, c);
  return <polygon points={pts([P(x, z), P(x + w, z), P(x + w, z + h), P(x, z + h)])} fill={fill} stroke={stroke} strokeWidth={sw} />;
}

/** Rectangle painted on the +x (right-facing) wall of a box. */
export function WallRight({ iso, x, y, z, d, h, fill, stroke = PALETTE.stroke, sw = 0.6 }: { iso: Iso; x: number; y: number; z: number; d: number; h: number; fill: string; stroke?: string; sw?: number }) {
  const P = (b: number, c: number) => project(iso, x, b, c);
  return <polygon points={pts([P(y, z), P(y + d, z), P(y + d, z + h), P(y, z + h)])} fill={fill} stroke={stroke} strokeWidth={sw} />;
}

/** Gable roof running along x, sitting on top of a box footprint. */
export function GableRoof({ iso, x, y, z, w, d, rise, faces = {} }: { iso: Iso; x: number; y: number; z: number; w: number; d: number; rise: number; faces?: Faces }) {
  const P = (a: number, b: number, c: number) => project(iso, a, b, c);
  const stroke = faces.stroke ?? PALETTE.stroke;
  const ridgeY = y + d / 2;
  return (
    <g stroke={stroke} strokeWidth={0.75} strokeLinejoin="round">
      <polygon points={pts([P(x, y + d, z), P(x + w, y + d, z), P(x + w, ridgeY, z + rise), P(x, ridgeY, z + rise)])} fill={faces.left ?? PALETTE.left} />
      <polygon points={pts([P(x + w, y, z), P(x + w, y + d, z), P(x + w, ridgeY, z + rise)])} fill={faces.right ?? PALETTE.right} />
      <polygon points={pts([P(x, y, z), P(x + w, y, z), P(x + w, ridgeY, z + rise), P(x, ridgeY, z + rise)])} fill={faces.top ?? "#f7f5f0"} />
    </g>
  );
}

/** Sawtooth (factory) roof: repeated single-slope teeth along x. */
export function SawRoof({ iso, x, y, z, w, d, teeth, rise }: { iso: Iso; x: number; y: number; z: number; w: number; d: number; teeth: number; rise: number }) {
  const P = (a: number, b: number, c: number) => project(iso, a, b, c);
  const tw = w / teeth;
  const out: ReactNode[] = [];
  for (let i = 0; i < teeth; i++) {
    const x0 = x + i * tw;
    out.push(
      <g key={i} stroke={PALETTE.stroke} strokeWidth={0.75} strokeLinejoin="round">
        <polygon points={pts([P(x0 + tw, y, z), P(x0 + tw, y + d, z), P(x0 + tw, y + d, z + rise), P(x0 + tw, y, z + rise)])} fill="#d7e0ee" />
        <polygon points={pts([P(x0, y + d, z), P(x0 + tw, y + d, z), P(x0 + tw, y + d, z + rise)])} fill={PALETTE.left} />
        <polygon points={pts([P(x0, y, z), P(x0 + tw, y, z + rise), P(x0 + tw, y + d, z + rise), P(x0, y + d, z)])} fill="#faf9f6" />
      </g>,
    );
  }
  return <g>{out}</g>;
}

/** Upright cylinder (silos, chimneys, drums, jars). */
export function Cylinder({ iso, x, y, z = 0, r, h, fill = PALETTE.left, top = PALETTE.top, stroke = PALETTE.stroke }: { iso: Iso; x: number; y: number; z?: number; r: number; h: number; fill?: string; top?: string; stroke?: string }) {
  const [cx, cyTop] = project(iso, x, y, z + h);
  const [, cyBot] = project(iso, x, y, z);
  const rx = r * iso.k * C * 1.15;
  const ry = r * iso.k * S * 1.15;
  return (
    <g stroke={stroke} strokeWidth={0.75}>
      <path d={`M${cx - rx},${cyTop} L${cx - rx},${cyBot} A${rx},${ry} 0 0 0 ${cx + rx},${cyBot} L${cx + rx},${cyTop}`} fill={fill} />
      <ellipse cx={cx} cy={cyTop} rx={rx} ry={ry} fill={top} />
    </g>
  );
}

/** Shipping carton with a small identity label on its left face. */
export function Carton({ iso, x, y, z = 0, s = 0.6, label = true }: { iso: Iso; x: number; y: number; z?: number; s?: number; label?: boolean }) {
  return (
    <g>
      <Box iso={iso} x={x} y={y} z={z} w={s} d={s} h={s * 0.8} faces={{ top: "#f3e9d8", left: "#e8dcc5", right: "#dccdb2", stroke: "#cbb999" }} sw={0.6} />
      {label && <WallLeft iso={iso} x={x + s * 0.2} y={y + s} z={z + s * 0.22} w={s * 0.4} h={s * 0.34} fill="#ffffff" stroke="#bfae8f" sw={0.5} />}
    </g>
  );
}

/** Wooden pallet. */
export function Pallet({ iso, x, y, z = 0, w = 1.4, d = 1.4 }: { iso: Iso; x: number; y: number; z?: number; w?: number; d?: number }) {
  return <Box iso={iso} x={x} y={y} z={z} w={w} d={d} h={0.16} faces={{ top: "#ead9bb", left: "#dcc7a3", right: "#cdb68f", stroke: "#bfa67c" }} sw={0.6} />;
}

/** Small QR-style identity mark drawn flat on a plane above a point (decorative, not a real code). */
export function QrMark({ cx, cy, size = 14, color = PALETTE.navy }: { cx: number; cy: number; size?: number; color?: string }) {
  const c = size / 5;
  const cells = [0, 1, 2, 5, 7, 10, 12, 13, 14, 16, 18, 20, 21, 23, 24];
  return (
    <g>
      <rect x={cx - size / 2 - 2} y={cy - size / 2 - 2} width={size + 4} height={size + 4} rx={2} fill="#ffffff" stroke={PALETTE.stroke} strokeWidth={0.6} />
      {cells.map((i) => (
        <rect key={i} x={cx - size / 2 + (i % 5) * c} y={cy - size / 2 + Math.floor(i / 5) * c} width={c} height={c} fill={color} />
      ))}
    </g>
  );
}

/** Delivery truck facing +x. */
export function Truck({ iso, x, y }: { iso: Iso; x: number; y: number }) {
  const wheel = (wx: number) => {
    const [cx, cy] = project(iso, wx, y + 1.02, 0.18);
    return <ellipse key={wx} cx={cx} cy={cy} rx={4.4} ry={5} fill="#2b3242" stroke="#1a1f2a" strokeWidth={0.6} />;
  };
  return (
    <g>
      <Box iso={iso} x={x} y={y} z={0.2} w={2.2} d={1} h={1.05} faces={{ top: "#f6f7fa", left: PALETTE.blueLeft, right: PALETTE.blueRight, stroke: "#3a5288" }} />
      <WallLeft iso={iso} x={x + 0.35} y={y + 1} z={0.55} w={1.1} h={0.35} fill="#ffffff" stroke="#3a5288" sw={0.5} />
      <Box iso={iso} x={x + 2.25} y={y + 0.05} z={0.2} w={0.75} d={0.9} h={0.8} faces={{ top: "#e9ecf3", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
      <WallRight iso={iso} x={x + 3} y={y + 0.15} z={0.62} d={0.7} h={0.3} fill="#a9bad9" stroke="#101830" sw={0.5} />
      {[x + 0.45, x + 1.75, x + 2.7].map(wheel)}
    </g>
  );
}

/** Location pin used for checkpoints. */
export function Pin({ cx, cy, color = PALETTE.navy, r = 5 }: { cx: number; cy: number; color?: string; r?: number }) {
  return (
    <g>
      <ellipse cx={cx} cy={cy + 1} rx={r * 1.2} ry={r * 0.45} fill="#000" opacity={0.08} />
      <path d={`M${cx},${cy} C${cx - r * 1.4},${cy - r * 1.6} ${cx - r * 1.2},${cy - r * 3.4} ${cx},${cy - r * 3.4} C${cx + r * 1.2},${cy - r * 3.4} ${cx + r * 1.4},${cy - r * 1.6} ${cx},${cy} Z`} fill={color} />
      <circle cx={cx} cy={cy - r * 2.3} r={r * 0.55} fill="#ffffff" />
    </g>
  );
}
