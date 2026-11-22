"use client";

import { useRef, type ReactNode } from "react";

/** Pointer-driven 3D tilt with a moving sheen. Static under reduced motion and on touch. */
export function TiltCard({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`;
    el.style.setProperty("--sheen-x", `${(x + 0.5) * 100}%`);
    el.style.setProperty("--sheen-y", `${(y + 0.5) * 100}%`);
  };
  const leave = () => {
    if (ref.current) ref.current.style.transform = "";
  };
  return (
    <div className="[perspective:1000px]" onPointerMove={move} onPointerLeave={leave}>
      <div
        ref={ref}
        className={`relative transition-transform duration-300 ease-out [transform-style:preserve-3d] ${className ?? ""}`}
        style={{ ["--sheen-x" as string]: "30%", ["--sheen-y" as string]: "20%" }}
      >
        {children}
        <span className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-60 [background:radial-gradient(circle_at_var(--sheen-x)_var(--sheen-y),rgba(255,255,255,0.55),transparent_45%)]" aria-hidden />
      </div>
    </div>
  );
}
