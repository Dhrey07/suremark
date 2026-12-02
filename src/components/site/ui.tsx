import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { Reveal } from "@/components/marketing/reveal";
import { cx } from "@/components/ui";

/* Public website building blocks. One editorial system: calm type, open layouts, few cards. */

export function Container({ children, className, narrow = false }: { children: ReactNode; className?: string; narrow?: boolean }) {
  return <div className={cx("mx-auto w-full px-5 sm:px-8", narrow ? "max-w-4xl" : "max-w-[76rem]", className)}>{children}</div>;
}

const BANDS = {
  paper: "bg-paper",
  white: "bg-white",
  sand: "bg-sand",
  navy: "bg-navy-900 text-white",
} as const;

export function Section({ children, tone = "paper", className, id, border = false }: { children: ReactNode; tone?: keyof typeof BANDS; className?: string; id?: string; border?: boolean }) {
  return (
    <section id={id} className={cx(BANDS[tone], "py-20 sm:py-24 lg:py-28", border && "border-t border-line", className)}>
      {children}
    </section>
  );
}

/** Small sentence-case label with an accent dot. */
export function Kicker({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <div className={cx("flex items-center gap-2 text-[14px]", dark ? "text-navy-200" : "text-ink-soft")}>
      <span className="size-1.5 rounded-full bg-signal-500" aria-hidden />
      {children}
    </div>
  );
}

export function H1({ children, className }: { children: ReactNode; className?: string }) {
  return <h1 className={cx("text-[clamp(2.35rem,5.2vw,4.1rem)] font-light leading-[1.04] tracking-[-0.035em] text-navy-900", className)}>{children}</h1>;
}

export function H2({ children, className, dark = false }: { children: ReactNode; className?: string; dark?: boolean }) {
  return <h2 className={cx("text-[clamp(1.85rem,3.3vw,2.75rem)] font-light leading-[1.1] tracking-[-0.03em]", dark ? "text-white" : "text-navy-900", className)}>{children}</h2>;
}

export function H3({ children, className, dark = false }: { children: ReactNode; className?: string; dark?: boolean }) {
  return <h3 className={cx("text-[1.25rem] font-normal leading-snug tracking-[-0.015em]", dark ? "text-white" : "text-navy-900", className)}>{children}</h3>;
}

export function Lead({ children, className, dark = false }: { children: ReactNode; className?: string; dark?: boolean }) {
  return <p className={cx("max-w-2xl text-[1.125rem] leading-[1.7]", dark ? "text-navy-200" : "text-ink-soft", className)}>{children}</p>;
}

export function Body({ children, className, dark = false }: { children: ReactNode; className?: string; dark?: boolean }) {
  return <p className={cx("text-[15.5px] leading-[1.7]", dark ? "text-navy-200" : "text-ink-soft", className)}>{children}</p>;
}

/** Large editorial statement, with an optional highlighted phrase. */
export function Statement({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("max-w-4xl text-[clamp(1.5rem,2.8vw,2.3rem)] font-light leading-[1.3] tracking-[-0.02em] text-navy-900 [&_em]:not-italic [&_em]:text-signal-600", className)}>{children}</p>;
}

export function PrimaryLink({ href, children, className, dark = false }: { href: string; children: ReactNode; className?: string; dark?: boolean }) {
  return (
    <Link
      href={href}
      className={cx(
        "group inline-flex min-h-11 items-center gap-2 rounded-md px-5 text-[15px] font-medium transition-colors duration-200",
        dark ? "bg-white text-navy-900 hover:bg-sand" : "bg-navy-900 text-white hover:bg-navy-700",
        className,
      )}
    >
      {children}
      <Icon name="arrowRight" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
    </Link>
  );
}

export function SecondaryLink({ href, children, className, dark = false }: { href: string; children: ReactNode; className?: string; dark?: boolean }) {
  return (
    <Link
      href={href}
      className={cx(
        "inline-flex min-h-11 items-center rounded-md px-5 text-[15px] font-medium ring-1 ring-inset transition-colors duration-200",
        dark ? "text-white ring-white/25 hover:bg-white/10" : "text-navy-900 ring-line-strong hover:bg-white hover:ring-navy-300",
        className,
      )}
    >
      {children}
    </Link>
  );
}

export function ArrowLink({ href, children, dark = false, className }: { href: string; children: ReactNode; dark?: boolean; className?: string }) {
  return (
    <Link href={href} className={cx("group -my-2.5 inline-flex items-center gap-1.5 py-2.5 text-[15px] font-medium transition-colors", dark ? "text-white hover:text-signal-300" : "text-navy-900 hover:text-brand-600", className)}>
      {children}
      <Icon name="arrowRight" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
    </Link>
  );
}

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-8">
      <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-soft">
        {items.map((it, i) => (
          <li key={it.label} className="flex items-center gap-1.5">
            {i > 0 && <Icon name="chevronRight" className="size-3.5 text-navy-300" />}
            {it.href ? <Link href={it.href} className="-my-3 inline-block py-3 hover:text-navy-900">{it.label}</Link> : <span aria-current="page" className="text-navy-900">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Opening block for inner pages: breadcrumb, label, heading, lead and an optional visual. */
export function PageIntro({ crumbs, kicker, title, lead, actions, visual }: { crumbs?: { href?: string; label: string }[]; kicker?: string; title: ReactNode; lead?: ReactNode; actions?: ReactNode; visual?: ReactNode }) {
  return (
    <section className="border-b border-line bg-paper pb-16 pt-12 sm:pb-20 sm:pt-16">
      <Container>
        {crumbs && <Breadcrumbs items={crumbs} />}
        <div className={cx("grid gap-12", visual ? "lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16" : null)}>
          <div className="animate-fade-up">
            {kicker && <Kicker>{kicker}</Kicker>}
            <H1 className={kicker ? "mt-5" : undefined}>{title}</H1>
            {lead && <Lead className="mt-6">{lead}</Lead>}
            {actions && <div className="mt-9 grid gap-3 sm:flex sm:flex-wrap [&>a]:justify-center">{actions}</div>}
          </div>
          {visual && <div className="animate-fade-in">{visual}</div>}
        </div>
      </Container>
    </section>
  );
}

/** Two-column editorial row: heading on the left, content on the right. */
export function SplitRow({ title, kicker, children, aside }: { title: ReactNode; kicker?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
      <Reveal>
        {kicker && <Kicker>{kicker}</Kicker>}
        <H2 className={kicker ? "mt-4" : undefined}>{title}</H2>
        {aside && <div className="mt-6">{aside}</div>}
      </Reveal>
      <Reveal delay={80}>{children}</Reveal>
    </div>
  );
}

/** Numbered editorial list with hairline dividers (used instead of card grids). */
export function NumberedList({ items }: { items: { title: string; body: string }[] }) {
  return (
    <ol className="divide-y divide-line border-y border-line">
      {items.map((it, i) => (
        <li key={it.title} className="grid gap-2 py-6 sm:grid-cols-[3.5rem_1fr] sm:gap-6">
          <span className="font-mono text-[13px] text-navy-400">{String(i + 1).padStart(2, "0")}</span>
          <div>
            <H3>{it.title}</H3>
            <Body className="mt-2 max-w-2xl">{it.body}</Body>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function CheckList({ items, dark = false }: { items: string[]; dark?: boolean }) {
  return (
    <ul className="space-y-3">
      {items.map((t) => (
        <li key={t} className={cx("flex gap-3 text-[15.5px] leading-7", dark ? "text-navy-100" : "text-navy-800")}>
          <Icon name="check" className={cx("mt-1.5 size-4 shrink-0", dark ? "text-signal-300" : "text-signal-600")} strokeWidth={2} />
          {t}
        </li>
      ))}
    </ul>
  );
}

/** Closing call to action used across pages. */
export function DemoBand({ title = "See how Suremark fits your products and your supply chain.", body = "Book a demo with our team. We will walk through serialization, verification and traceability using your own products as the example." }: { title?: string; body?: string }) {
  return (
    <section className="bg-navy-900 py-20 text-white sm:py-24">
      <Container className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
        <Reveal>
          <H2 dark className="max-w-2xl">{title}</H2>
          <Lead dark className="mt-5">{body}</Lead>
        </Reveal>
        <Reveal delay={80} className="grid gap-3 sm:flex sm:flex-wrap lg:justify-end [&>a]:justify-center">
          <PrimaryLink href="/book-a-demo" dark>Book a demo</PrimaryLink>
          <SecondaryLink href="/platform" dark>Explore the platform</SecondaryLink>
        </Reveal>
      </Container>
    </section>
  );
}
