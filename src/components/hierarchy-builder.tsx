"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import type { ActionState } from "@/lib/action";
import { PERMISSION_LABEL } from "@/lib/permissions";
import { Icon } from "./icons";
import { buttonClass, cx } from "./ui";

export type HierarchyRole = {
  id: string;
  name: string;
  department: string | null;
  description: string;
  parentId: string | null;
  position: number;
  isRoot: boolean;
  members: { name: string; email: string; status: string }[];
  permissions: string[];
};

type Draft = { rootId: string | null; nodes: Record<string, { parentId: string | null; position: number }> };
type Drop = { mode: "child" | "before" | "after"; targetId: string } | { mode: "unassign" } | null;

const W = 232;
const H = 104;
const GX = 28;
const GY = 72;
const PAD = 48;
const UNPLACED = "__unplaced";

function draftFrom(roles: HierarchyRole[]): Draft {
  return { rootId: roles.find((r) => r.isRoot)?.id ?? null, nodes: Object.fromEntries(roles.map((r) => [r.id, { parentId: r.isRoot ? null : r.parentId, position: r.position }])) };
}

function childrenOf(draft: Draft, byId: Map<string, HierarchyRole>) {
  const map = new Map<string, string[]>();
  for (const [id, n] of Object.entries(draft.nodes)) {
    if (id === draft.rootId) continue;
    const key = n.parentId ?? UNPLACED;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(id);
  }
  for (const list of map.values()) list.sort((a, b) => draft.nodes[a].position - draft.nodes[b].position || byId.get(a)!.name.localeCompare(byId.get(b)!.name));
  return map;
}

export function HierarchyBuilder({ roles, canEdit, save }: { roles: HierarchyRole[]; canEdit: boolean; save: (rootId: string, nodes: { id: string; parentId: string | null; position: number }[]) => Promise<ActionState> }) {
  const router = useRouter();
  const byId = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles]);
  const initial = useMemo(() => draftFrom(roles), [roles]);
  const [draft, setDraft] = useState<Draft>(initial);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const [drop, setDrop] = useState<Drop>(null);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<ActionState | null>(null);
  const [pending, start] = useTransition();
  const canvasRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ id: string; sx: number; sy: number; moved: boolean } | null>(null);
  const pan = useRef<{ sx: number; sy: number; vx: number; vy: number } | null>(null);
  const fitted = useRef(false);
  // "auto" lets CSS pick (list on phones, chart from 768px) until the client knows the screen.
  const [mode, setMode] = useState<"auto" | "chart" | "list">("auto");
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; k: number; gx: number; gy: number } | null>(null);

  useEffect(() => setDraft(initial), [initial]);

  const kids = useMemo(() => childrenOf(draft, byId), [draft, byId]);
  const unplaced = kids.get(UNPLACED) ?? [];

  const descendants = useCallback(
    (id: string) => {
      const out = new Set<string>();
      const walk = (n: string) => (kids.get(n) ?? []).forEach((c) => (out.add(c), walk(c)));
      walk(id);
      return out;
    },
    [kids],
  );

  // Tidy-tree layout from the current draft.
  const layout = useMemo(() => {
    const pos = new Map<string, { x: number; y: number; depth: number }>();
    if (!draft.rootId) return { pos, width: 0, height: 0 };
    const memo = new Map<string, number>();
    const width = (id: string): number => {
      if (memo.has(id)) return memo.get(id)!;
      const c = collapsed.has(id) ? [] : kids.get(id) ?? [];
      const w = c.length ? Math.max(W, c.reduce((s, k) => s + width(k), 0) + GX * (c.length - 1)) : W;
      memo.set(id, w);
      return w;
    };
    let maxDepth = 0;
    const place = (id: string, left: number, depth: number) => {
      const w = width(id);
      pos.set(id, { x: PAD + left + (w - W) / 2, y: PAD + depth * (H + GY), depth });
      maxDepth = Math.max(maxDepth, depth);
      const c = collapsed.has(id) ? [] : kids.get(id) ?? [];
      const total = c.reduce((s, k) => s + width(k), 0) + GX * Math.max(0, c.length - 1);
      let cursor = left + (w - total) / 2;
      for (const k of c) {
        place(k, cursor, depth + 1);
        cursor += width(k) + GX;
      }
    };
    place(draft.rootId, 0, 0);
    return { pos, width: width(draft.rootId) + PAD * 2, height: (maxDepth + 1) * (H + GY) - GY + PAD * 2 };
  }, [draft.rootId, kids, collapsed]);

  const changes = useMemo(
    () =>
      roles.filter((r) => {
        const a = initial.nodes[r.id];
        const b = draft.nodes[r.id];
        return a.parentId !== b.parentId || a.position !== b.position || (initial.rootId === r.id) !== (draft.rootId === r.id);
      }),
    [roles, initial, draft],
  );
  const dirty = changes.length > 0;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const fit = useCallback(() => {
    const el = canvasRef.current;
    if (!el || !layout.width) return;
    const { width, height } = el.getBoundingClientRect();
    const k = Math.min(1, Math.max(0.35, Math.min((width - 24) / layout.width, (height - 24) / layout.height)));
    setView({ k, x: (width - layout.width * k) / 2, y: Math.max(8, (height - layout.height * k) / 2) });
  }, [layout.width, layout.height]);

  useEffect(() => {
    setMode(window.matchMedia("(min-width: 768px)").matches ? "chart" : "list");
  }, []);

  useLayoutEffect(() => {
    const visible = (canvasRef.current?.getBoundingClientRect().width ?? 0) > 0;
    if (!fitted.current && layout.width && visible) {
      fitted.current = true;
      fit();
    }
  }, [fit, layout.width, mode]);

  // Lock page scroll while the mobile role sheet is open.
  useEffect(() => {
    if (!selected || window.matchMedia("(min-width: 768px)").matches) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [selected]);

  // ---------- mutations on the draft
  const relocate = (d: Draft, id: string, parentId: string | null, index: number) => {
    const nodes = structuredClone(d.nodes);
    const oldKey = nodes[id].parentId ?? UNPLACED;
    const siblings = (key: string) =>
      Object.keys(nodes)
        .filter((n) => n !== id && n !== d.rootId && (nodes[n].parentId ?? UNPLACED) === key)
        .sort((a, b) => nodes[a].position - nodes[b].position);
    const newKey = parentId ?? UNPLACED;
    const target = siblings(newKey);
    target.splice(Math.max(0, Math.min(index, target.length)), 0, id);
    nodes[id].parentId = parentId;
    target.forEach((n, i) => (nodes[n].position = i));
    if (oldKey !== newKey) siblings(oldKey).forEach((n, i) => (nodes[n].position = i));
    return { ...d, nodes };
  };

  const applyDrop = (id: string, target: Drop) => {
    if (!target) return;
    setDraft((d) => {
      if (target.mode === "unassign") return relocate(d, id, null, Number.MAX_SAFE_INTEGER);
      if (target.mode === "child") return relocate(d, id, target.targetId, Number.MAX_SAFE_INTEGER);
      const parent = d.nodes[target.targetId].parentId;
      const list = (kids.get(parent ?? UNPLACED) ?? []).filter((n) => n !== id);
      const idx = list.indexOf(target.targetId) + (target.mode === "after" ? 1 : 0);
      return relocate(d, id, parent, idx);
    });
    if (target.mode === "child") setCollapsed((c) => (c.has(target.targetId) ? new Set([...c].filter((x) => x !== target.targetId)) : c));
  };

  const makeRoot = (id: string) =>
    setDraft((d) => {
      if (!d.rootId || d.rootId === id) return d;
      const nodes = structuredClone(d.nodes);
      const old = d.rootId;
      nodes[id] = { parentId: null, position: 0 };
      nodes[old] = { parentId: id, position: 0 };
      const next = { rootId: id, nodes };
      // Renumber the new root's direct reports with the old root first.
      const reports = Object.keys(nodes).filter((n) => nodes[n].parentId === id && n !== old).sort((a, b) => nodes[a].position - nodes[b].position);
      [old, ...reports].forEach((n, i) => (nodes[n].position = i));
      return next;
    });

  const moveWithinSiblings = (id: string, delta: number) =>
    setDraft((d) => {
      const parent = d.nodes[id].parentId;
      const list = (kids.get(parent ?? UNPLACED) ?? []).slice();
      const i = list.indexOf(id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= list.length) return d;
      return relocate(d, id, parent, j);
    });

  // ---------- pointer interactions
  const toCanvas = (clientX: number, clientY: number) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: (clientX - r.left - view.x) / view.k, y: (clientY - r.top - view.y) / view.k };
  };

  const hitTest = (id: string, clientX: number, clientY: number): Drop => {
    const tray = trayRef.current?.getBoundingClientRect();
    if (tray && clientX >= tray.left && clientX <= tray.right && clientY >= tray.top && clientY <= tray.bottom) return { mode: "unassign" };
    const { x, y } = toCanvas(clientX, clientY);
    const blocked = descendants(id);
    blocked.add(id);
    for (const [nid, p] of layout.pos) {
      if (blocked.has(nid)) continue;
      if (x >= p.x - 8 && x <= p.x + W + 8 && y >= p.y - 8 && y <= p.y + H + 8) {
        if (nid === draft.rootId) return { mode: "child", targetId: nid };
        const rel = (x - p.x) / W;
        return { mode: rel < 0.2 ? "before" : rel > 0.8 ? "after" : "child", targetId: nid };
      }
    }
    return null;
  };

  const onCardDown = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0 || pinch.current) return;
    e.stopPropagation();
    pointer.current = { id, sx: e.clientX, sy: e.clientY, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onCardMove = (e: React.PointerEvent) => {
    const p = pointer.current;
    if (!p) return;
    if (!p.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 6) {
      if (!canEdit || p.id === draft.rootId) return;
      p.moved = true;
    }
    if (p.moved) {
      setDrag({ id: p.id, x: e.clientX, y: e.clientY });
      setDrop(hitTest(p.id, e.clientX, e.clientY));
    }
  };
  const onCardUp = (e: React.PointerEvent) => {
    const p = pointer.current;
    pointer.current = null;
    if (!p) return;
    if (p.moved) {
      applyDrop(p.id, hitTest(p.id, e.clientX, e.clientY));
      setDrag(null);
      setDrop(null);
    } else {
      setSelected((s) => (s === p.id ? null : p.id));
    }
  };

  const onCanvasDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || pinch.current) return;
    pan.current = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onCanvasMove = (e: React.PointerEvent) => {
    const p = pan.current;
    if (p) setView((v) => ({ ...v, x: p.vx + e.clientX - p.sx, y: p.vy + e.clientY - p.sy }));
  };
  const onCanvasUp = () => (pan.current = null);

  // Two-finger pinch to zoom (touch). Cancels any drag or pan in progress.
  const onTouchPointDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.current.size === 2) {
      pointer.current = null;
      pan.current = null;
      setDrag(null);
      setDrop(null);
      const [a, b] = [...touches.current.values()];
      const r = canvasRef.current!.getBoundingClientRect();
      const mx = (a.x + b.x) / 2 - r.left;
      const my = (a.y + b.y) / 2 - r.top;
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: view.k, gx: (mx - view.x) / view.k, gy: (my - view.y) / view.k };
    }
  };
  const onTouchPointMove = (e: React.PointerEvent) => {
    if (!touches.current.has(e.pointerId)) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = pinch.current;
    if (!p || touches.current.size < 2) return;
    const [a, b] = [...touches.current.values()];
    const r = canvasRef.current!.getBoundingClientRect();
    const k = Math.min(1.6, Math.max(0.3, (p.k * Math.hypot(a.x - b.x, a.y - b.y)) / p.d));
    const mx = (a.x + b.x) / 2 - r.left;
    const my = (a.y + b.y) / 2 - r.top;
    setView({ k, x: mx - p.gx * k, y: my - p.gy * k });
  };
  const onTouchPointUp = (e: React.PointerEvent) => {
    touches.current.delete(e.pointerId);
    if (touches.current.size < 2) pinch.current = null;
  };

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        setView((v) => {
          const k = Math.min(1.6, Math.max(0.3, v.k * Math.exp(-e.deltaY * 0.004)));
          const cx = e.clientX - r.left;
          const cy = e.clientY - r.top;
          return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
        });
      } else {
        setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  const zoom = (factor: number) =>
    setView((v) => {
      const el = canvasRef.current!.getBoundingClientRect();
      const k = Math.min(1.6, Math.max(0.3, v.k * factor));
      const cx = el.width / 2;
      const cy = el.height / 2;
      return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
    });

  const doSave = () =>
    start(async () => {
      if (!draft.rootId) return;
      const res = await save(draft.rootId, roles.map((r) => ({ id: r.id, parentId: draft.nodes[r.id].parentId, position: draft.nodes[r.id].position })));
      setResult(res);
      setConfirming(false);
      if (res.ok) router.refresh();
    });

  // ---------- rendering helpers
  const sel = selected ? byId.get(selected) : null;
  const dragBlocked = drag ? new Set([drag.id, ...descendants(drag.id)]) : null;
  const parentName = (id: string) => {
    const p = draft.nodes[id]?.parentId;
    return id === draft.rootId ? "Top of organization" : p ? byId.get(p)?.name ?? "" : "Not placed";
  };
  const dropLabel =
    drop && drag
      ? drop.mode === "unassign"
        ? "Move to unplaced roles"
        : drop.mode === "child"
          ? `Will report to ${byId.get(drop.targetId)?.name}`
          : `Place ${drop.mode} ${byId.get(drop.targetId)?.name}, reporting to ${parentName(drop.targetId)}`
      : null;

  const edges: { from: string; to: string }[] = [];
  for (const [id] of layout.pos) {
    const p = draft.nodes[id]?.parentId;
    if (p && layout.pos.has(p)) edges.push({ from: p, to: id });
  }

  if (!roles.length) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong bg-white px-6 py-16 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon name="network" className="size-6" /></span>
        <h2 className="mt-4 text-lg font-medium text-navy-900">Start your organizational structure</h2>
        <p className="mt-1 max-w-md text-sm leading-6 text-navy-500">Create your first role. It becomes the top of your hierarchy, and every other role can report into it.</p>
        {canEdit && <Link href="/app/organization/roles?new=1" className={cx(buttonClass("primary"), "mt-5")}><Icon name="plus" className="size-4" /> Create first role</Link>}
      </div>
    );
  }

  const card = (id: string, compact = false) => {
    const r = byId.get(id)!;
    const p = layout.pos.get(id);
    const isRoot = id === draft.rootId;
    const childCount = (kids.get(id) ?? []).length;
    const isTarget = drop && drop.mode !== "unassign" && drop.targetId === id;
    const blocked = dragBlocked?.has(id) && drag?.id !== id;
    const activeMembers = r.members.filter((m) => m.status === "active").length;
    return (
      <div
        key={id}
        role="button"
        tabIndex={0}
        aria-label={`${r.name}, ${parentName(id)}${childCount ? `, ${childCount} direct reports` : ""}`}
        aria-pressed={selected === id}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelected(id))}
        onPointerDown={(e) => onCardDown(e, id)}
        onPointerMove={onCardMove}
        onPointerUp={onCardUp}
        style={compact ? undefined : { left: p!.x, top: p!.y, width: W, height: H }}
        className={cx(
          "group select-none rounded-xl border text-left shadow-card outline-none transition-[left,top,box-shadow,opacity,border-color] duration-300 ease-out focus-visible:ring-2 focus-visible:ring-brand-500",
          compact ? "relative w-full p-3" : "absolute p-3.5",
          canEdit && !isRoot ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
          isRoot ? "border-navy-900 bg-navy-900 text-white" : "border-line bg-white hover:border-brand-200 hover:shadow-raised",
          selected === id && "ring-2 ring-brand-500",
          drag?.id === id && "opacity-30",
          blocked && "opacity-35",
          isTarget && drop?.mode === "child" && "border-brand-500 shadow-raised ring-4 ring-brand-200",
        )}
      >
        {isTarget && drop?.mode === "before" && <span className="absolute -left-[17px] top-2 bottom-2 w-1 rounded-full bg-brand-500" aria-hidden />}
        {isTarget && drop?.mode === "after" && <span className="absolute -right-[17px] top-2 bottom-2 w-1 rounded-full bg-brand-500" aria-hidden />}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className={cx("truncate text-[13.5px] font-semibold", isRoot ? "text-white" : "text-navy-900")}>{r.name}</div>
            <div className={cx("truncate text-xs", isRoot ? "text-navy-200" : "text-navy-400")}>{r.department ?? "No department"}</div>
          </div>
          {isRoot ? <Icon name="building" className="size-4 shrink-0 text-signal-300" /> : canEdit && <Icon name="menu" className="size-4 shrink-0 text-navy-200 transition group-hover:text-navy-400" />}
        </div>
        <div className={cx("mt-3 flex items-center gap-3 text-[11px]", isRoot ? "text-navy-200" : "text-navy-400")}>
          <span className="flex items-center gap-1"><Icon name="users" className="size-3.5" />{activeMembers}</span>
          {!compact && p && <span>Level {p.depth + 1}</span>}
          <span>{r.permissions.length} permissions</span>
        </div>
        {!compact && childCount > 0 && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setCollapsed((c) => {
                const n = new Set(c);
                if (n.has(id)) n.delete(id);
                else n.add(id);
                return n;
              });
            }}
            className={cx("absolute -bottom-3 left-1/2 flex h-6 min-w-6 -translate-x-1/2 items-center justify-center gap-1 rounded-full border px-1.5 text-[11px] font-semibold shadow-card transition", isRoot ? "border-navy-700 bg-navy-800 text-white" : "border-line bg-white text-navy-600 hover:border-brand-300")}
            aria-label={collapsed.has(id) ? `Expand ${childCount} reports` : `Collapse ${childCount} reports`}
          >
            {collapsed.has(id) ? <>{childCount}<Icon name="chevronDown" className="size-3" /></> : <Icon name="chevronDown" className="size-3 rotate-180" />}
          </button>
        )}
      </div>
    );
  };

  // Outline order for the list view: depth-first from the top role, respecting collapsed branches.
  const listRows: { id: string; depth: number }[] = [];
  const walk = (id: string, depth: number) => {
    listRows.push({ id, depth });
    if (!collapsed.has(id)) (kids.get(id) ?? []).forEach((c) => walk(c, depth + 1));
  };
  if (draft.rootId) walk(draft.rootId, 0);
  const changedIds = new Set(changes.map((c) => c.id));
  const toggleCollapse = (id: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const chartClass = mode === "auto" ? "hidden md:block" : mode === "chart" ? "block" : "hidden";
  const listClass = mode === "auto" ? "md:hidden" : mode === "list" ? "block" : "hidden";

  const listRow = (id: string, depth: number) => {
    const r = byId.get(id)!;
    const childCount = (kids.get(id) ?? []).length;
    const isRoot = id === draft.rootId;
    const activeMembers = r.members.filter((m) => m.status === "active").length;
    const open = !collapsed.has(id);
    return (
      <li key={id} className={cx("flex items-stretch transition-colors", selected === id ? "bg-brand-50/70" : "bg-white")}>
        <div className="flex min-w-0 flex-1 items-stretch" style={{ paddingLeft: `${Math.min(depth, 6) * 0.875}rem` }}>
          <div className={cx("flex min-w-0 flex-1 items-stretch", depth > 0 && "border-l border-line")}>
            {childCount > 0 ? (
              <button
                type="button"
                onClick={() => toggleCollapse(id)}
                aria-expanded={open}
                aria-label={`${open ? "Collapse" : "Expand"} ${childCount} ${childCount === 1 ? "role" : "roles"} reporting to ${r.name}`}
                className="flex w-11 shrink-0 items-center justify-center text-navy-400 hover:text-navy-900"
              >
                <Icon name="chevronDown" className={cx("size-4 transition-transform duration-200", !open && "-rotate-90")} />
              </button>
            ) : (
              <span className="w-11 shrink-0" aria-hidden />
            )}
            <button
              type="button"
              onClick={() => setSelected(id)}
              aria-pressed={selected === id}
              aria-label={`${r.name}, level ${depth + 1}, ${parentName(id)}${childCount ? `, ${childCount} direct reports` : ""}`}
              className="flex min-h-14 min-w-0 flex-1 flex-col justify-center py-2.5 pr-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-[15px] font-medium text-navy-900">{r.name}</span>
                {isRoot && <span className="shrink-0 rounded-md bg-navy-900 px-1.5 py-px text-[11px] font-medium text-white">Top</span>}
                {changedIds.has(id) && <span className="size-1.5 shrink-0 rounded-full bg-amber-500" title="Unsaved change" aria-label="Unsaved change" />}
              </span>
              <span className="mt-0.5 truncate text-[12.5px] text-navy-400">
                {[r.department ?? "No department", `${activeMembers} ${activeMembers === 1 ? "person" : "people"}`, childCount ? `${childCount} ${childCount === 1 ? "report" : "reports"}` : null].filter(Boolean).join(" · ")}
              </span>
            </button>
          </div>
        </div>
      </li>
    );
  };

  const details = (inSheet: boolean) => {
    if (!sel) return null;
    const parent = draft.nodes[sel.id].parentId;
    const siblings = kids.get(parent ?? UNPLACED) ?? [];
    const index = siblings.indexOf(sel.id);
    const editable = canEdit && sel.id !== draft.rootId;
    return (
      <div className="animate-fade-in">
        <div className="border-b border-line p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 id={inSheet ? "role-sheet-title" : undefined} className="text-base font-medium text-navy-900">{sel.name}</h2>
              <div className="text-xs text-navy-400">{sel.department ?? "No department"}</div>
            </div>
            <button type="button" onClick={() => setSelected(null)} className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-navy-400 hover:bg-navy-50" aria-label="Close details"><Icon name="close" className="size-4" /></button>
          </div>
          {sel.description && <p className="mt-3 text-sm leading-6 text-navy-500">{sel.description}</p>}
        </div>
        <div className="space-y-5 p-5 text-sm">
          <div>
            <label htmlFor={inSheet ? "reports-to-sheet" : "reports-to"} className="text-xs font-medium text-navy-400">Reports to</label>
            {editable ? (
              <select
                id={inSheet ? "reports-to-sheet" : "reports-to"}
                className="mt-1.5 block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-base text-navy-900 ring-1 ring-inset ring-line-strong focus:ring-2 focus:ring-brand-500 sm:min-h-10 sm:text-sm"
                value={parent ?? ""}
                onChange={(e) => applyDrop(sel.id, e.target.value ? { mode: "child", targetId: e.target.value } : { mode: "unassign" })}
              >
                <option value="">Not placed yet</option>
                {roles.filter((r) => r.id !== sel.id && !descendants(sel.id).has(r.id)).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            ) : (
              <div className="mt-1 font-medium text-navy-900">{parentName(sel.id)}</div>
            )}
            {editable && parent && siblings.length > 1 && (
              <div className="mt-3">
                <div className="text-xs text-navy-400">Position among {byId.get(parent)?.name}&apos;s reports: <span className="tabular font-medium text-navy-700">{index + 1} of {siblings.length}</span></div>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:flex">
                  <button type="button" disabled={index <= 0} onClick={() => moveWithinSiblings(sel.id, -1)} className={buttonClass("secondary", "sm")}><Icon name="chevronLeft" className="size-3.5" /> Earlier</button>
                  <button type="button" disabled={index >= siblings.length - 1} onClick={() => moveWithinSiblings(sel.id, 1)} className={buttonClass("secondary", "sm")}>Later <Icon name="chevronRight" className="size-3.5" /></button>
                </div>
              </div>
            )}
            {editable && (
              <button type="button" onClick={() => makeRoot(sel.id)} className="-mb-2 mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-brand-600 hover:text-brand-800 sm:min-h-8">Make this the top role</button>
            )}
          </div>
          <div>
            <div className="text-xs font-medium text-navy-400">Direct reports</div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {(kids.get(sel.id) ?? []).length === 0 ? <span className="text-xs text-navy-400">None</span> : (kids.get(sel.id) ?? []).map((c) => <button key={c} type="button" onClick={() => setSelected(c)} className="min-h-9 rounded-md bg-navy-50 px-2.5 text-xs text-navy-700 ring-1 ring-inset ring-line hover:ring-brand-300 sm:min-h-0 sm:py-0.5">{byId.get(c)?.name}</button>)}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-navy-400">People · {sel.members.length}</div>
            <ul className="mt-1.5 space-y-1.5">
              {sel.members.length === 0 && <li className="text-xs text-navy-400">Nobody holds this role yet.</li>}
              {sel.members.map((m) => (
                <li key={m.email} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-navy-800">{m.name}</span>
                  {m.status !== "active" && <span className="text-[11px] text-amber-700">{m.status}</span>}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="text-xs font-medium text-navy-400">Permissions · {sel.permissions.length}</div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {sel.permissions.length === 0 && <span className="text-xs text-navy-400">Dashboard and product catalog only</span>}
              {sel.permissions.map((p) => <span key={p} className="rounded-md bg-white px-2 py-0.5 text-[11px] text-navy-600 ring-1 ring-inset ring-line">{PERMISSION_LABEL[p] ?? p}</span>)}
            </div>
            <p className="mt-2 text-[11px] leading-4 text-navy-400">Permissions are set on the role, not inherited from the hierarchy.</p>
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <Link href={`/app/organization/roles?edit=${sel.id}`} className={buttonClass("secondary", "sm")}>Edit role</Link>
              <Link href={`/app/organization/roles?new=1&parent=${sel.id}`} className={buttonClass("ghost", "sm")}><Icon name="plus" className="size-3.5" /> Add report</Link>
            </div>
          )}
          {inSheet && (
            <button type="button" onClick={() => setSelected(null)} className={cx(buttonClass(dirty ? "primary" : "secondary"), "w-full")}>Done</button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={cx("space-y-4", dirty && canEdit && "pb-20 md:pb-0")}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-2 shadow-card">
        <div className="flex rounded-xl border border-line p-0.5" role="group" aria-label="View">
          {(["list", "chart"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={cx("flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition sm:min-h-8", mode === m ? "bg-navy-900 text-white" : "text-navy-500 hover:text-navy-900")}
            >
              <Icon name={m === "list" ? "layers" : "network"} className="size-4" /> {m === "list" ? "List" : "Chart"}
            </button>
          ))}
        </div>
        <div className={cx("items-center gap-2", mode === "list" ? "hidden" : mode === "auto" ? "hidden md:flex" : "flex")}>
          <div className="flex items-center rounded-xl border border-line">
            <button type="button" onClick={() => zoom(1 / 1.2)} className="flex size-10 items-center justify-center text-lg leading-none text-navy-500 hover:text-navy-900 sm:size-8" aria-label="Zoom out">−</button>
            <span className="tabular w-12 text-center text-xs font-medium text-navy-500" aria-live="polite">{Math.round(view.k * 100)}%</span>
            <button type="button" onClick={() => zoom(1.2)} className="flex size-10 items-center justify-center text-navy-500 hover:text-navy-900 sm:size-8" aria-label="Zoom in"><Icon name="plus" className="size-4" /></button>
          </div>
          <button type="button" onClick={fit} className={buttonClass("ghost", "sm")}><Icon name="scan" className="size-4" /> Fit</button>
        </div>
        <button type="button" onClick={() => setCollapsed(new Set())} className={buttonClass("ghost", "sm")}>Expand all</button>
        <span className="hidden text-xs text-navy-400 xl:inline">
          {canEdit ? (mode === "list" ? "Select a role to change who it reports to or its position." : "Drag a role onto another to change who it reports to. Drop on an edge to reorder.") : "Read only. You can explore the structure."}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {dirty && (
            <span className="hidden items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200 md:flex" role="status">
              <span className="size-1.5 animate-pulse rounded-full bg-amber-500" /> {changes.length} unsaved change{changes.length === 1 ? "" : "s"}
            </span>
          )}
          {canEdit && (
            <>
              <Link href="/app/organization/roles?new=1" className={buttonClass("secondary", "sm")}><Icon name="plus" className="size-4" /> Add role</Link>
              <div className="hidden items-center gap-2 md:flex">
                <button type="button" disabled={!dirty || pending} onClick={() => (setDraft(initial), setResult(null))} className={buttonClass("ghost", "sm")}>Cancel changes</button>
                <button type="button" disabled={!dirty || pending} onClick={() => setConfirming(true)} className={buttonClass("primary", "sm")}>Save changes</button>
              </div>
            </>
          )}
        </div>
      </div>

      {result && (
        <p role={result.error ? "alert" : "status"} className={cx("flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm", result.error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-900")}>
          <Icon name={result.error ? "alert" : "check"} className="size-4 shrink-0" /> {result.error ?? result.message}
        </p>
      )}

      <div className={cx("grid gap-4", mode === "list" ? "md:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]" : "xl:grid-cols-[minmax(0,1fr)_20rem]")}>
        {/* Chart (drag and drop, pan, zoom, pinch) */}
        <div className={cx("min-w-0", chartClass)}>
          <div
            ref={canvasRef}
            onPointerDownCapture={onTouchPointDown}
            onPointerMoveCapture={onTouchPointMove}
            onPointerUpCapture={onTouchPointUp}
            onPointerCancelCapture={onTouchPointUp}
            onPointerDown={onCanvasDown}
            onPointerMove={onCanvasMove}
            onPointerUp={onCanvasUp}
            className="brand-grid relative h-[min(68vh,44rem)] min-h-[26rem] cursor-default touch-none overflow-hidden rounded-2xl border border-line bg-mist"
            aria-label="Organizational chart"
          >
            <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, width: layout.width, height: layout.height }}>
              <svg className="pointer-events-none absolute inset-0 overflow-visible" width={layout.width} height={layout.height} aria-hidden>
                {edges.map(({ from, to }) => {
                  const a = layout.pos.get(from)!;
                  const b = layout.pos.get(to)!;
                  const x1 = a.x + W / 2;
                  const y1 = a.y + H;
                  const x2 = b.x + W / 2;
                  const y2 = b.y;
                  const my = y1 + GY / 2;
                  const faded = dragBlocked?.has(to);
                  return <path key={to} d={`M${x1},${y1 + 12} V${my - 10} Q${x1},${my} ${x1 + Math.sign(x2 - x1) * 10},${my} H${x2 - Math.sign(x2 - x1) * 10} Q${x2},${my} ${x2},${my + 10} V${y2}`} fill="none" stroke={faded ? "#d3dae6" : "#9fb0d6"} strokeWidth={1.5} className="transition-all duration-300" />;
                })}
                {drag && drop?.mode === "child" && layout.pos.get(drop.targetId) && (() => {
                  const a = layout.pos.get(drop.targetId)!;
                  const r = canvasRef.current!.getBoundingClientRect();
                  const gx = (drag.x - r.left - view.x) / view.k;
                  const gy = (drag.y - r.top - view.y) / view.k;
                  return <path d={`M${a.x + W / 2},${a.y + H} C${a.x + W / 2},${a.y + H + 60} ${gx},${gy - 60} ${gx},${gy - 20}`} fill="none" stroke="#3a62f5" strokeWidth={2} strokeDasharray="6 6" className="animate-dash" />;
                })()}
              </svg>
              {[...layout.pos.keys()].map((id) => card(id))}
            </div>

            {dropLabel && (
              <div className="pointer-events-none absolute left-1/2 top-4 max-w-[calc(100%-2rem)] -translate-x-1/2 truncate rounded-full bg-navy-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-float">{dropLabel}</div>
            )}
            {drag && !drop && (
              <div className="pointer-events-none absolute left-1/2 top-4 max-w-[calc(100%-2rem)] -translate-x-1/2 truncate rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-navy-500 shadow-raised ring-1 ring-line">Drop on a role to change reporting</div>
            )}

            {/* Unplaced roles tray */}
            <div
              ref={trayRef}
              onPointerDown={(e) => e.stopPropagation()}
              className={cx("absolute left-3 top-3 max-h-[40%] w-52 overflow-y-auto rounded-xl border bg-white/95 p-3 shadow-raised backdrop-blur transition sm:w-60", drop?.mode === "unassign" ? "border-brand-500 ring-4 ring-brand-200" : "border-line")}
            >
              <div className="mb-2 flex items-center justify-between text-xs font-medium text-navy-400">
                Not placed yet <span className="tabular rounded-full bg-navy-50 px-1.5 text-navy-500">{unplaced.length}</span>
              </div>
              {unplaced.length === 0 ? <p className="text-xs leading-5 text-navy-400">{canEdit ? "Drag a role here to take it out of the structure." : "Every role is placed."}</p> : <div className="space-y-2">{unplaced.map((id) => card(id, true))}</div>}
            </div>
          </div>
          <p className="mt-2 text-xs text-navy-400 md:hidden">Drag a role onto another to move it. Pinch or use the zoom buttons to resize.</p>
        </div>

        {/* List (works with touch, keyboard and screen readers) */}
        <div className={cx("min-w-0", listClass)}>
          <div className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
            <div className="border-b border-line px-4 py-3 text-xs text-navy-400">
              {canEdit ? "Select a role to change who it reports to or its position, then save." : "Select a role to see its people and permissions."}
            </div>
            <ul className="divide-y divide-line" aria-label="Roles by reporting line">{listRows.map(({ id, depth }) => listRow(id, depth))}</ul>
          </div>
          <div className="mt-4 overflow-hidden rounded-xl border border-line bg-white shadow-card">
            <div className="flex items-center justify-between border-b border-line px-4 py-3 text-xs font-medium text-navy-400">
              Not placed yet <span className="tabular rounded-full bg-navy-50 px-1.5 text-navy-500">{unplaced.length}</span>
            </div>
            {unplaced.length === 0 ? (
              <p className="px-4 py-3 text-xs leading-5 text-navy-400">Every role is placed in the structure.</p>
            ) : (
              <ul className="divide-y divide-line">{unplaced.map((id) => listRow(id, 0))}</ul>
            )}
          </div>
        </div>

        {/* Details panel (tablet and desktop) */}
        <aside className={cx("hidden rounded-2xl border border-line bg-white shadow-card md:block", mode === "list" ? "md:sticky md:top-20 md:max-h-[calc(100dvh-6rem)] md:self-start md:overflow-y-auto" : "xl:max-h-[min(68vh,44rem)] xl:overflow-y-auto")}>
          {!sel ? (
            <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
              <Icon name="network" className="size-6 text-navy-300" />
              <p className="mt-3 text-sm font-medium text-navy-700">Select a role</p>
              <p className="mt-1 text-xs leading-5 text-navy-400">See its responsibilities, people and permissions, or change its reporting line.</p>
            </div>
          ) : (
            details(false)
          )}
        </aside>
      </div>

      {/* Role sheet (phones) */}
      {sel && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-labelledby="role-sheet-title">
          <button type="button" tabIndex={-1} className="absolute inset-0 animate-fade-in bg-navy-950/40" onClick={() => setSelected(null)} aria-label="Close details" />
          <div className="absolute inset-x-0 bottom-0 max-h-[88dvh] animate-[fade-up_0.3s_var(--ease-out-soft)_both] overflow-y-auto overscroll-contain rounded-t-2xl bg-white pb-safe shadow-float">
            <div className="sticky top-0 z-10 flex justify-center bg-white pb-1 pt-2.5" aria-hidden><span className="h-1 w-10 rounded-full bg-line-strong" /></div>
            {details(true)}
          </div>
        </div>
      )}

      {/* Save bar (phones) */}
      {canEdit && dirty && (
        <div className="fixed inset-x-0 z-30 border-t border-line bg-white/95 px-4 py-3 backdrop-blur-xl md:hidden" style={{ bottom: "var(--app-bottom-nav, 0px)" }}>
          <div className="mx-auto flex max-w-xl items-center gap-2">
            <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] font-medium text-amber-800" role="status">
              <span className="size-1.5 shrink-0 rounded-full bg-amber-500" /> <span className="truncate">{changes.length} unsaved</span>
            </span>
            <button type="button" disabled={pending} onClick={() => (setDraft(initial), setResult(null))} className={buttonClass("ghost", "sm")}>Discard</button>
            <button type="button" disabled={pending} onClick={() => setConfirming(true)} className={buttonClass("primary", "sm")}>Review and save</button>
          </div>
        </div>
      )}

      {/* Drag ghost */}
      {drag && (
        <div className="pointer-events-none fixed z-50 w-56 -translate-x-1/2 -translate-y-1/2 rotate-2 rounded-xl border border-brand-300 bg-white/95 p-3 shadow-float" style={{ left: drag.x, top: drag.y }}>
          <div className="truncate text-sm font-semibold text-navy-900">{byId.get(drag.id)?.name}</div>
          <div className="text-xs text-navy-400">{(descendants(drag.id).size && `${descendants(drag.id).size} roles move with it`) || byId.get(drag.id)?.department || "Moving role"}</div>
        </div>
      )}

      {/* Confirmation: bottom sheet on phones, dialog on larger screens */}
      {confirming && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <button type="button" tabIndex={-1} className="absolute inset-0 bg-navy-950/40 backdrop-blur-[2px]" onClick={() => setConfirming(false)} aria-label="Cancel" />
          <div className="relative flex max-h-[90dvh] w-full max-w-lg animate-fade-up flex-col rounded-t-2xl border border-line bg-white shadow-float sm:rounded-2xl">
            <div className="overflow-y-auto p-5 sm:p-6">
              <h2 id="confirm-title" className="text-lg font-medium text-navy-900">Apply structural changes?</h2>
              <p className="mt-1 text-sm leading-6 text-navy-500">Reporting lines change for {changes.length} role{changes.length === 1 ? "" : "s"}. Permissions are not affected.</p>
              <ul className="scrollbar-thin mt-4 max-h-60 space-y-2 overflow-y-auto rounded-xl bg-navy-50/60 p-3 text-sm">
                {changes.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-2 text-navy-700">
                    <span className="font-semibold text-navy-900">{r.name}</span>
                    <Icon name="arrowRight" className="size-3.5 text-navy-300" />
                    <span>{r.id === draft.rootId ? "Top of organization" : draft.nodes[r.id].parentId ? `reports to ${byId.get(draft.nodes[r.id].parentId!)?.name}` : "not placed"}</span>
                    {initial.nodes[r.id].parentId === draft.nodes[r.id].parentId && initial.rootId !== r.id && draft.rootId !== r.id && <span className="text-xs text-navy-400">(order changed)</span>}
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid gap-2 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:border-0 sm:px-6 sm:pb-6 sm:pt-0">
              <button type="button" onClick={doSave} disabled={pending} className={cx(buttonClass("primary"), "sm:order-2")}>{pending ? "Saving…" : "Save structure"}</button>
              <button type="button" onClick={() => setConfirming(false)} className={cx(buttonClass("secondary"), "sm:order-1")}>Keep editing</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
