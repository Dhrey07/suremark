import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./brand";
import { cx } from "./ui";

/** Centered card layout shared by account-recovery and onboarding pages. */
export function AuthFrame({ eyebrow, title, description, children, aside, wide = false }: { eyebrow: string; title: string; description: ReactNode; children: ReactNode; aside?: ReactNode; wide?: boolean }) {
  return (
    <main className="relative min-h-dvh overflow-hidden bg-paper px-4 py-6 sm:px-6">
      <div className={cx("relative mx-auto", wide ? "max-w-4xl" : "max-w-md")}>
        <div className="flex items-center justify-between gap-4">
          <Logo />
          {aside ?? <Link href="/sign-in" className="text-sm font-semibold text-brand-600 hover:text-brand-800">Sign in</Link>}
        </div>
        <div className={cx("mt-12 animate-fade-up rounded-2xl border border-line bg-white shadow-float", wide ? "p-6 sm:p-10" : "p-6 sm:p-8")}>
          <p className="text-[14px] text-ink-soft">{eyebrow}</p>
          <h1 className="mt-2 text-[clamp(1.9rem,4vw,2.4rem)] font-light leading-[1.08] tracking-[-0.04em] text-navy-900">{title}</h1>
          <div className="mt-3 text-sm leading-6 text-navy-500">{description}</div>
          {children}
        </div>
      </div>
    </main>
  );
}
