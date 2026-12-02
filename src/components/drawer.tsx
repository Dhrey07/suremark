import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icons";

/** URL-driven slide-over panel. Closing navigates to `closeHref`, so it works without client state. */
export function Drawer({ title, description, closeHref, children, wide = false }: { title: ReactNode; description?: ReactNode; closeHref: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
      <Link href={closeHref} scroll={false} aria-label="Close panel" className="absolute inset-0 animate-fade-in bg-navy-950/40 backdrop-blur-[2px]" />
      <div className={`absolute inset-y-0 right-0 flex w-full flex-col bg-white pb-safe shadow-float animate-[fade-up_0.35s_var(--ease-out-soft)_both] ${wide ? "max-w-2xl" : "max-w-xl"}`}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <h2 className="text-lg font-medium tracking-[-0.02em] text-navy-900">{title}</h2>
            {description && <p className="mt-1 text-sm leading-6 text-navy-500">{description}</p>}
          </div>
          <Link href={closeHref} scroll={false} className="-mr-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-lg text-navy-400 transition hover:bg-navy-50 hover:text-navy-900" aria-label="Close">
            <Icon name="close" className="size-5" />
          </Link>
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto overscroll-contain px-6 py-6">{children}</div>
      </div>
    </div>
  );
}
