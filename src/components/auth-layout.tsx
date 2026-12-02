import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./brand";
import { Scene } from "./illustrations/scenes";
import type { SceneKey } from "@/content/site";
import { cx } from "./ui";

export type AuthPanelPreset = "manufacturer" | "platform" | "workspace" | "recovery" | "invitation";

const PANELS: Record<AuthPanelPreset, { kicker: string; lines: string[]; body: string; scene: SceneKey; facts: string[] }> = {
  manufacturer: {
    kicker: "Manufacturer workspace",
    lines: ["Every unit accounted for.", "Every check on record."],
    body: "Register products, plan batches, issue unit identities and follow verification activity from one workspace.",
    scene: "conveyor",
    facts: ["Invitation-only access", "Independent approvals", "Every action recorded"],
  },
  platform: {
    kicker: "Platform administration",
    lines: ["Oversight for the", "whole network."],
    body: "Review organizations, provision access and keep identity issuance under control.",
    scene: "warehouse",
    facts: ["Restricted access", "Separate approvals", "Every action recorded"],
  },
  workspace: {
    kicker: "Suremark workspace",
    lines: ["Product identity,", "kept under control."],
    body: "Manufacturers, platform operators and regulators each see only what their role allows.",
    scene: "factory",
    facts: ["Role-based access", "Isolated organizations", "Every action recorded"],
  },
  recovery: {
    kicker: "Account recovery",
    lines: ["Back to work in", "a few minutes."],
    body: "Reset links are single use and expire quickly. We never reveal whether an address has an account.",
    scene: "phone",
    facts: ["Single-use links", "Short expiry", "No account disclosure"],
  },
  invitation: {
    kicker: "Joining your organization",
    lines: ["Your role is set.", "Your access is ready."],
    body: "Your administrator chose your organization, role and sites. You only need to confirm your details and set a password.",
    scene: "factory",
    facts: ["Set by your administrator", "Single-use link", "Company email only"],
  },
};

/** Right-hand panel for authentication pages: one statement, one illustration, three facts. */
function AuthPanel({ preset }: { preset: AuthPanelPreset }) {
  const p = PANELS[preset];
  return (
    <aside className="relative hidden border-l border-line bg-sand lg:sticky lg:top-0 lg:flex lg:h-dvh lg:items-center lg:self-start lg:overflow-y-auto" aria-label="About Suremark">
      <div className="mx-auto w-full max-w-[33rem] px-12 py-16 xl:px-14">
        <p className="flex items-center gap-2 text-[13px] text-navy-500">
          <span className="size-1.5 rounded-full bg-signal-500" aria-hidden />
          {p.kicker}
        </p>
        <h2 className="mt-5 text-[clamp(1.9rem,2.55vw,2.6rem)] font-light leading-[1.12] tracking-[-0.03em] text-navy-900">
          {p.lines.map((line) => (
            <span key={line} className="block whitespace-nowrap">{line}</span>
          ))}
        </h2>
        <p className="mt-5 max-w-[25rem] text-[15px] leading-7 text-ink-soft">{p.body}</p>
        <div className="mt-10 overflow-hidden rounded-lg border border-line bg-white">
          <Scene name={p.scene} className="block h-auto w-full" />
        </div>
        <ul className="mt-8 grid grid-cols-3 border-t border-line-strong/70 pt-5 text-[13px] leading-5 text-navy-600">
          {p.facts.map((f) => (
            <li key={f} className="border-l border-line-strong/70 px-4 first:border-l-0 first:pl-0">{f}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

/**
 * Shared shell for every authentication page: the form on the left (logo, centred form, quiet
 * footer) and the brand panel on the right from 1024px. Phones see the form only.
 */
export function AuthLayout({ children, panel, topRight, width = "narrow" }: { children: ReactNode; panel: AuthPanelPreset; topRight?: ReactNode; width?: "narrow" | "wide" }) {
  return (
    <main className="min-h-dvh bg-paper lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      <div className="flex min-h-dvh flex-col px-5 pb-6 pt-5 sm:px-10 lg:px-12 xl:px-20">
        <header className="flex min-h-11 items-center justify-between gap-4">
          <Logo />
          {topRight}
        </header>
        <div className="flex flex-1 items-center py-10 sm:py-14">
          <div className={cx("mx-auto w-full animate-fade-up", width === "wide" ? "max-w-[28rem]" : "max-w-[24rem]")}>{children}</div>
        </div>
        <footer className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-navy-400">
          <span>© {new Date().getFullYear()} Suremark</span>
          <Link href="/verify" className="-my-2 inline-block py-2 hover:text-navy-800">Verify a product</Link>
          <Link href="/privacy" className="-my-2 inline-block py-2 hover:text-navy-800">Privacy</Link>
        </footer>
      </div>
      <AuthPanel preset={panel} />
    </main>
  );
}

/** Heading block used at the top of every authentication form. */
export function AuthHeading({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: ReactNode }) {
  return (
    <div>
      {eyebrow && <p className="text-[13px] text-navy-500">{eyebrow}</p>}
      <h1 className={cx("text-[1.9rem] font-light leading-[1.15] tracking-[-0.03em] text-navy-900", eyebrow && "mt-2")}>{title}</h1>
      {description && <div className="mt-3 text-[14.5px] leading-6 text-ink-soft">{description}</div>}
    </div>
  );
}
