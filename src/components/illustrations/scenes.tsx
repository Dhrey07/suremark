import type { SceneKey } from "@/content/site";
import { Box, Carton, Cylinder, GableRoof, Pallet, PALETTE, Plate, project, QrMark, SawRoof, Truck, WallLeft, WallRight, type Iso } from "./iso";

/** Small isometric vignettes for solution and industry pages. Original, server-rendered SVG. */

const ISO: Iso = { k: 26, ox: 210, oy: 40 };

function Ground() {
  return <Plate iso={ISO} x={-1} y={-1} w={9} d={7} fill={PALETTE.ground} stroke="#e7e3da" />;
}

function shelf(x: number, y: number) {
  return (
    <g>
      <Box iso={ISO} x={x} y={y} w={0.4} d={2.6} h={1.9} />
      {[0.5, 1.1, 1.7].map((z) => <Box key={z} iso={ISO} x={x + 0.4} y={y} z={z} w={0.7} d={2.6} h={0.06} faces={{ top: "#f6f4ef" }} />)}
    </g>
  );
}

const SCENES: Record<SceneKey, () => React.ReactNode> = {
  factory: () => (
    <>
      <Cylinder iso={ISO} x={1.2} y={0.6} r={0.28} h={3.6} fill="#e4e0d6" top="#f4f2ec" />
      <Box iso={ISO} x={0.6} y={1} w={4.4} d={3} h={1.6} />
      <SawRoof iso={ISO} x={0.6} y={1} z={1.6} w={4.4} d={3} teeth={5} rise={0.6} />
      {[0, 1, 2, 3, 4].map((i) => <WallLeft key={i} iso={ISO} x={0.9 + i * 0.85} y={4} z={0.7} w={0.55} h={0.5} fill="#dce3ee" />)}
      <Pallet iso={ISO} x={5.6} y={3.2} w={1.3} d={1.3} />
      <Carton iso={ISO} x={5.7} y={3.3} z={0.16} s={0.55} />
      <Carton iso={ISO} x={6.3} y={3.3} z={0.16} s={0.55} />
      <Carton iso={ISO} x={5.7} y={3.9} z={0.16} s={0.55} />
    </>
  ),
  conveyor: () => (
    <>
      <Box iso={ISO} x={0.2} y={2.4} w={6.6} d={0.9} h={0.55} faces={{ top: "#d9d7d1", left: "#e7e4dc", right: "#d3cfc4" }} />
      {[0.6, 2.0, 4.4, 5.8].map((x) => <Carton key={x} iso={ISO} x={x} y={2.55} z={0.55} s={0.6} />)}
      <Box iso={ISO} x={3.2} y={2.1} w={0.18} d={0.18} h={1.8} faces={{ top: "#f2f3f6", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
      <Box iso={ISO} x={3.2} y={3.3} w={0.18} d={0.18} h={1.8} faces={{ top: "#f2f3f6", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
      <Box iso={ISO} x={3.15} y={2.05} z={1.8} w={0.3} d={1.5} h={0.26} faces={{ top: "#eef0f5", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
      {(() => {
        const [x, y] = project(ISO, 3.3, 2.8, 3.1);
        return <QrMark cx={x} cy={y} size={16} />;
      })()}
    </>
  ),
  warehouse: () => (
    <>
      <Box iso={ISO} x={0.4} y={0.6} w={4.6} d={3.2} h={1.9} />
      <GableRoof iso={ISO} x={0.4} y={0.6} z={1.9} w={4.6} d={3.2} rise={0.7} />
      {[0, 1, 2].map((i) => <WallLeft key={i} iso={ISO} x={0.8 + i * 1.4} y={3.8} z={0} w={1} h={1.15} fill="#d8d3c7" />)}
      {[[5.5, 2.4], [5.5, 4.0]].map(([x, y]) => (
        <g key={y}>
          <Pallet iso={ISO} x={x} y={y} w={1.3} d={1.3} />
          <Carton iso={ISO} x={x + 0.1} y={y + 0.1} z={0.16} s={0.55} label={false} />
          <Carton iso={ISO} x={x + 0.68} y={y + 0.1} z={0.16} s={0.55} label={false} />
          <Carton iso={ISO} x={x + 0.1} y={y + 0.68} z={0.16} s={0.55} label={false} />
          <Carton iso={ISO} x={x + 0.1} y={y + 0.1} z={0.6} s={0.55} />
        </g>
      ))}
    </>
  ),
  truck: () => (
    <>
      <Plate iso={ISO} x={-0.5} y={2.2} w={8.5} d={1.8} fill="#e6e3db" stroke="#d6d1c5" />
      {[0, 1, 2, 3, 4, 5].map((i) => <Plate key={i} iso={ISO} x={-0.2 + i * 1.4} y={3.05} w={0.7} d={0.1} fill="#ffffff" stroke="none" />)}
      <Truck iso={ISO} x={1.2} y={2.3} />
      <Box iso={ISO} x={5.6} y={0.2} w={1.6} d={1.6} h={1.1} />
      <GableRoof iso={ISO} x={5.6} y={0.2} z={1.1} w={1.6} d={1.6} rise={0.4} />
    </>
  ),
  retail: () => (
    <>
      <Box iso={ISO} x={0.6} y={0.8} w={4.2} d={2.8} h={1.7} />
      <Box iso={ISO} x={0.6} y={0.8} z={1.7} w={4.2} d={2.8} h={0.22} faces={{ top: "#f5f3ee", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
      <WallLeft iso={ISO} x={0.9} y={3.6} z={0.45} w={2.3} h={0.95} fill="#e3e9f2" />
      <WallLeft iso={ISO} x={3.5} y={3.6} z={0} w={0.85} h={1.25} fill="#d3cdbf" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <WallLeft key={i} iso={ISO} x={0.6 + i * 0.525} y={3.6} z={1.4} w={0.525} h={0.28} fill={i % 2 ? "#ffffff" : PALETTE.blue} stroke="#c9c4b8" sw={0.4} />)}
      {[1.1, 1.6, 2.1, 2.6].map((x) => <Box key={x} iso={ISO} x={x} y={3.45} z={0.5} w={0.32} d={0.12} h={0.4} faces={{ top: "#fbfaf7", left: x % 1 ? "#e9dfcf" : "#dfe6f0" }} />)}
      <Carton iso={ISO} x={5.6} y={3.0} s={0.65} />
    </>
  ),
  phone: () => {
    const [px, py] = project(ISO, 4.4, 2.2, 1.8);
    const [cx, cy] = project(ISO, 2.0, 2.2, 0.8);
    const [sx, sy] = project(ISO, 4.5, 2.4, 1.6);
    return (
      <>
        <Box iso={ISO} x={1.3} y={1.4} w={1.4} d={1.4} h={0.5} />
        <Carton iso={ISO} x={1.5} y={1.6} z={0.5} s={1} />
        <path d={`M${px},${py} L${cx + 16},${cy - 10} L${cx + 6},${cy + 14} Z`} fill={PALETTE.teal} opacity={0.12} />
        <Box iso={ISO} x={4} y={2.2} z={0.3} w={1.3} d={0.16} h={2.4} faces={{ top: "#e9ecf3", left: PALETTE.navyLeft, right: PALETTE.navyRight, stroke: "#101830" }} />
        <WallLeft iso={ISO} x={4.1} y={2.36} z={0.5} w={1.1} h={2} fill="#ffffff" stroke="#101830" sw={0.6} />
        <circle cx={sx + 4} cy={sy} r={11} fill={PALETTE.tealSoft} />
        <path d={`M${sx - 1},${sy} l3.5,3.6 l6.5,-7`} fill="none" stroke={PALETTE.teal} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      </>
    );
  },
  farm: () => (
    <>
      {[0, 1, 2, 3, 4, 5, 6].map((r) => <Plate key={r} iso={ISO} x={0} y={0.4 + r * 0.6} w={4.4} d={0.5} fill={r % 2 ? PALETTE.sage : PALETTE.sageDeep} stroke="#c3ccb8" sw={0.5} />)}
      <Cylinder iso={ISO} x={5.4} y={0.8} r={0.75} h={2.8} fill="#e9e6de" top="#f8f6f1" />
      <Pallet iso={ISO} x={5.0} y={3.0} w={1.6} d={1.4} />
      {[[0, 0], [0.75, 0], [0, 0.65], [0.75, 0.65]].map(([dx, dy], i) => <Box key={i} iso={ISO} x={5.05 + dx} y={3.05 + dy} z={0.16} w={0.7} d={0.6} h={0.42} faces={{ top: "#f4efe2", left: "#e7dfcc", right: "#d9cfb6", stroke: "#c8bb9c" }} sw={0.5} />)}
    </>
  ),
  pharmacy: () => (
    <>
      {shelf(0.6, 0.8)}
      {[0.5, 1.1, 1.7].map((z, row) => [0, 1, 2, 3].map((i) => <Box key={`${row}${i}`} iso={ISO} x={1.05} y={1.0 + i * 0.6} z={z + 0.06} w={0.45} d={0.42} h={0.32} faces={{ top: "#ffffff", left: i % 2 ? "#e6ecf5" : "#f1ede4", right: "#dad5ca" }} sw={0.5} />))}
      <Box iso={ISO} x={3.2} y={2.6} w={2.6} d={1.2} h={0.9} />
      <Box iso={ISO} x={3.2} y={2.6} z={0.9} w={2.6} d={1.2} h={0.06} faces={{ top: "#f6f4ef" }} />
      <Box iso={ISO} x={4.2} y={2.8} z={0.96} w={0.7} d={0.5} h={0.38} faces={{ top: "#ffffff", left: "#e6ecf5", right: "#d6dbe5" }} />
      {(() => {
        const [x, y] = project(ISO, 4.55, 3.3, 1.7);
        return <QrMark cx={x} cy={y} size={14} />;
      })()}
    </>
  ),
  cosmetics: () => (
    <>
      <Box iso={ISO} x={0.8} y={1.0} w={4.4} d={2.2} h={0.9} />
      <Box iso={ISO} x={0.8} y={1.0} z={0.9} w={4.4} d={2.2} h={0.06} faces={{ top: "#f6f4ef" }} />
      {[[1.3, 1.6, 0.35, 0.9], [2.3, 1.7, 0.45, 0.55], [3.2, 1.5, 0.3, 1.1], [4.1, 1.8, 0.4, 0.7]].map(([x, y, r, h]) => <Cylinder key={x} iso={ISO} x={x} y={y} z={0.96} r={r} h={h} fill="#f1ece4" top="#ffffff" />)}
      <Cylinder iso={ISO} x={3.2} y={1.5} z={2.06} r={0.18} h={0.3} fill={PALETTE.navy} top="#3a4566" stroke="#101830" />
      <Carton iso={ISO} x={5.8} y={2.8} s={0.75} />
    </>
  ),
  industrial: () => (
    <>
      <Box iso={ISO} x={0.6} y={0.8} w={2.6} d={1.8} h={1.4} faces={{ top: "#eef0f4", left: "#dfe3ea", right: "#cfd5df", stroke: "#b9c0cc" }} />
      <Box iso={ISO} x={1.0} y={1.1} z={1.4} w={1.6} d={1.2} h={0.5} faces={{ top: "#f5f6f8", left: "#e4e8ee", right: "#d4d9e2", stroke: "#b9c0cc" }} />
      <Cylinder iso={ISO} x={3.9} y={1.4} r={0.5} h={1.2} fill="#dfe3ea" top="#f2f4f7" stroke="#b9c0cc" />
      <Cylinder iso={ISO} x={5.1} y={1.6} r={0.5} h={1.2} fill="#dfe3ea" top="#f2f4f7" stroke="#b9c0cc" />
      <Pallet iso={ISO} x={3.4} y={3.0} w={2.4} d={1.4} />
      {[3.5, 4.2, 4.9].map((x) => <Box key={x} iso={ISO} x={x} y={3.1} z={0.16} w={0.6} d={1.2} h={0.55} faces={{ top: "#e3d4b8", left: "#d6c39f", right: "#c8b28a", stroke: "#b49b6e" }} sw={0.6} />)}
      <WallRight iso={ISO} x={3.2} y={1.2} z={0.4} d={0.8} h={0.5} fill="#e9eef6" stroke="#b9c0cc" />
    </>
  ),
  pallet: () => (
    <>
      {[[0.8, 1.2], [3.2, 1.2], [2.0, 3.4]].map(([x, y], n) => (
        <g key={n}>
          <Pallet iso={ISO} x={x} y={y} w={1.9} d={1.9} />
          {[[0, 0], [0.95, 0], [0, 0.95], [0.95, 0.95]].map(([dx, dy], i) => <Carton key={i} iso={ISO} x={x + dx} y={y + dy} z={0.16} s={0.9} label={i === 3} />)}
          {n !== 2 && <Carton iso={ISO} x={x + 0.48} y={y + 0.48} z={0.88} s={0.9} />}
        </g>
      ))}
    </>
  ),
};

export function Scene({ name, className }: { name: SceneKey; className?: string }) {
  return (
    <svg viewBox="0 0 420 300" className={`${className ?? ""} max-lg:-mb-[14%]`} aria-hidden>
      <Ground />
      {SCENES[name]()}
    </svg>
  );
}
