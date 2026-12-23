import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import {
  ApprovalsArt, AuthenticationArt, CAPABILITY_ART, ConnectArt, ConnectedArt, CopiedArt, HistoryArt, IdentityArt, IndustryArt, OneIdentityArt, PrivacyArt, TraceabilityArt, WorkspacesArt,
} from "@/components/illustrations/story";
import { ArrowLink, DemoBand } from "@/components/site/ui";
import { cx } from "@/components/ui";
import { INDUSTRIES, SOLUTIONS } from "@/content/site";

/*
 * Homepage story for phones and tablets (below the lg breakpoint). It carries the same message as
 * the wide layout, told with product illustrations and short captions instead of paragraphs.
 */

const wrap = "mx-auto w-full max-w-[48rem] px-5 sm:px-8";

function Band({ tone = "bg-paper", title, children }: { tone?: string; title: ReactNode; children: ReactNode }) {
  return (
    <section className={cx("border-t border-line py-14 sm:py-20", tone)}>
      <div className={wrap}>
        <h2 className="text-balance text-[clamp(1.75rem,7.4vw,2.4rem)] font-light leading-[1.1] tracking-[-0.03em] text-navy-900">{title}</h2>
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

/* ---------------- what Suremark does */

function Pillar({ title, line, tone, dark = false, children, className }: { title: string; line: string; tone: string; dark?: boolean; children: ReactNode; className?: string }) {
  return (
    <li className={cx("overflow-hidden rounded-2xl", tone, className)}>
      {children}
      <div className="px-5 pb-5 pt-1">
        <h3 className={cx("text-[1.3rem] tracking-[-0.015em]", dark ? "text-white" : "text-navy-900")}>{title}</h3>
        <p className={cx("mt-1 text-[15px]", dark ? "text-navy-200" : "text-ink-soft")}>{line}</p>
      </div>
    </li>
  );
}

/* ---------------- capabilities */

const CAP_LINE: Record<string, string> = {
  "product-authentication": "One scan, one clear answer.",
  serialization: "A code for every unit.",
  traceability: "Follow the route.",
  "brand-protection": "Unusual checks become cases for your team.",
  "batch-management": "Every stage signed off.",
  "digital-product-records": "All details, linked.",
};

/** Illustrated capability tiles, also used on the Solutions page. */
export function CapabilityTiles() {
  return (
    <ul className="grid grid-cols-2 gap-3">
      {SOLUTIONS.map((s) => {
        const Art = CAPABILITY_ART[s.slug];
        const wide = s.slug === "product-authentication" || s.slug === "brand-protection";
        return (
          <li key={s.slug} className={wide ? "col-span-2" : undefined}>
            <Link href={`/solutions/${s.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white active:bg-mist">
              <span className={cx("block bg-paper", wide ? "p-3" : "p-2 pt-3")}><Art /></span>
              <span className="flex flex-1 items-start justify-between gap-2 p-4">
                <span>
                  <span className="block text-[16px] leading-tight tracking-[-0.01em] text-navy-900">{s.name}</span>
                  <span className="mt-1 block text-[14px] leading-5 text-ink-soft">{CAP_LINE[s.slug]}</span>
                </span>
                {wide && <Icon name="arrowRight" className="mt-0.5 size-4 shrink-0 text-navy-400" />}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------------- industries */

const INDUSTRY_TONE = ["bg-brand-50", "bg-[#eef4ef]", "bg-[#f7efea]", "bg-sand", "bg-navy-50", "bg-[#f1f3ea]", "bg-navy-50"];

/** Illustrated industry tiles, also used on the Industries page. */
export function IndustryTiles() {
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {INDUSTRIES.map((ind, i) => {
        const last = i === INDUSTRIES.length - 1;
        return (
          <li key={ind.slug} className={last ? "col-span-2 md:col-span-3" : undefined}>
            <Link href={`/industries/${ind.slug}`} className={cx("flex h-full overflow-hidden rounded-2xl", INDUSTRY_TONE[i], last ? "items-center" : "flex-col")}>
              <span className={last ? "block w-1/2 max-w-[14rem] p-2" : "block p-2"}><IndustryArt slug={ind.slug} className="block h-auto w-full" /></span>
              <span className="flex flex-1 items-end justify-between gap-2 px-4 pb-4 pt-1 text-[15px] leading-tight text-navy-900">
                {ind.name}
                <Icon name="arrowRight" className="size-4 shrink-0 text-navy-400" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------------- trust */

const TRUST: [() => ReactNode, string, string][] = [
  [WorkspacesArt, "Isolated workspaces", "Your data stays yours."],
  [ApprovalsArt, "Independent approvals", "Nobody approves their own work."],
  [HistoryArt, "Complete history", "Every decision, never edited."],
  [PrivacyArt, "Private for buyers", "No sign-up to check."],
];

export function MobileHome() {
  return (
    <>
      <Band tone="bg-white" title="What Suremark does.">
        <ul className="grid gap-4 md:grid-cols-2">
          <Pillar title="Identity" line="One identity. Every unit." tone="bg-navy-900" dark className="md:col-span-2"><div className="px-3 pt-6"><IdentityArt /></div></Pillar>
          <Pillar title="Authentication" line="Verify with a simple scan." tone="bg-signal-200/50"><div className="px-3"><AuthenticationArt /></div><div className="h-4" aria-hidden /></Pillar>
          <Pillar title="Traceability" line="Follow every product." tone="bg-sand"><div className="mb-4"><TraceabilityArt /></div></Pillar>
        </ul>
      </Band>

      <Band title="One identity, all the way.">
        <div className="mx-auto max-w-lg">
          <OneIdentityArt />
          <ul className="mt-4 grid grid-cols-3 text-center text-[16px] tracking-[-0.01em] text-navy-900">
            <li>Made</li>
            <li>Delivered</li>
            <li>Verified</li>
          </ul>
        </div>
      </Band>

      <Band tone="bg-sand" title="What you can do with it.">
        <CapabilityTiles />
      </Band>

      <Band tone="bg-white" title="Made for your industry.">
        <IndustryTiles />
      </Band>

      <Band title="Packaging can be copied. Product identity shouldn’t be.">
        <div className="grid grid-cols-2 gap-3">
          <figure className="rounded-2xl border border-line-strong bg-white p-3">
            <figcaption className="px-1 pb-2 text-[14px] text-ink-soft">Label only</figcaption>
            <CopiedArt />
          </figure>
          <figure className="rounded-2xl border border-signal-500 bg-white p-3">
            <figcaption className="px-1 pb-2 text-[14px] text-signal-600">With Suremark</figcaption>
            <ConnectedArt />
          </figure>
        </div>
        <p className="mt-5 text-[16px] leading-6 text-ink-soft">Verify against the manufacturer’s own records.</p>
      </Band>

      <Band tone="bg-white" title="You and your customers, connected.">
        <div className="mx-auto max-w-md"><ConnectArt /></div>
        <ArrowLink href="/technology" className="mt-6">How the technology works</ArrowLink>
      </Band>

      <Band title="Built to be trusted.">
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
          {TRUST.map(([Art, t, b]) => (
            <li key={t}>
              <Art />
              <h3 className="mt-3 text-[16px] leading-tight tracking-[-0.01em] text-navy-900">{t}</h3>
              <p className="mt-1 text-[14px] leading-5 text-ink-soft">{b}</p>
            </li>
          ))}
        </ul>
      </Band>

      <DemoBand title="Know what’s behind every product." body="See how Suremark fits your products and supply chain." />
    </>
  );
}
