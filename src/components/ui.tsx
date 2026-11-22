import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/* ───────────────────────────── Surfaces ───────────────────────────── */

export function Card({ className, children, ...rest }: ComponentProps<"section">) {
  return (
    <section className={cx("rounded-xl border border-line bg-white shadow-card", className)} {...rest}>
      {children}
    </section>
  );
}

export function CardHeader({ title, description, action, icon }: { title: ReactNode; description?: ReactNode; action?: ReactNode; icon?: IconName }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-paper text-navy-600 ring-1 ring-inset ring-line">
            <Icon name={icon} className="size-4" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-[15px] font-medium tracking-[-0.005em] text-navy-900">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-navy-400">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

/** Page title block with breadcrumb-style eyebrow. */
export function PageHeader({ title, description, action, eyebrow }: { title: ReactNode; description?: ReactNode; action?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-5 animate-fade-in">
      <div className="min-w-0 max-w-4xl">
        {eyebrow && (
          <div className="mb-2.5 flex items-center gap-2 text-[13px] font-medium text-navy-500 [&_a]:transition-colors [&_a:hover]:text-navy-900">
            <span className="size-1.5 rounded-full bg-signal-500" aria-hidden />
            {eyebrow}
          </div>
        )}
        <h1 className="text-[clamp(1.75rem,2.6vw,2.4rem)] font-light leading-[1.1] tracking-[-0.03em] text-navy-900">{title}</h1>
        {description && <p className="mt-3 max-w-3xl text-[15px] leading-6 text-ink-soft">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("text-[13px] font-medium text-navy-500", className)}>{children}</div>;
}

/* ───────────────────────────── Status ───────────────────────────── */

const tones = {
  neutral: { pill: "bg-navy-50 text-navy-700 ring-navy-100", dot: "bg-navy-400" },
  green: { pill: "bg-emerald-50 text-emerald-800 ring-emerald-200/80", dot: "bg-emerald-500" },
  amber: { pill: "bg-amber-50 text-amber-800 ring-amber-200/80", dot: "bg-amber-500" },
  red: { pill: "bg-red-50 text-red-700 ring-red-200/80", dot: "bg-red-500" },
  blue: { pill: "bg-brand-50 text-brand-800 ring-brand-100", dot: "bg-brand-500" },
  violet: { pill: "bg-violet-50 text-violet-800 ring-violet-200/80", dot: "bg-violet-500" },
} as const;
export type Tone = keyof typeof tones;

/** Status pill. Always carries a text label, so state is never communicated by color alone. */
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset", tones[tone].pill)}>
      <span className={cx("size-1.5 rounded-full", tones[tone].dot)} aria-hidden />
      {children}
    </span>
  );
}

export function StatusDot({ tone = "neutral" }: { tone?: Tone }) {
  return <span className={cx("inline-block size-2 rounded-full", tones[tone].dot)} aria-hidden />;
}

/* ───────────────────────────── Metrics ───────────────────────────── */

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-white px-5 py-4 shadow-card">
      <div className="text-xs font-medium text-navy-400">{label}</div>
      <div className="tabular mt-2 text-[1.75rem] font-light tracking-[-0.03em] text-navy-900">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-navy-400">{hint}</div>}
    </div>
  );
}

/** KPI tile with icon, used on dashboards. `tone="dark"` renders the hero tile. */
export function MetricCard({ label, value, hint, icon, tone = "light", href }: { label: string; value: ReactNode; hint?: ReactNode; icon?: IconName; tone?: "light" | "dark"; href?: string }) {
  const dark = tone === "dark";
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className={cx("text-[13px] font-medium", dark ? "text-navy-200" : "text-navy-500")}>{label}</div>
        {icon && (
          <span className={cx("flex size-8 items-center justify-center rounded-md", dark ? "bg-white/10 text-signal-300" : "bg-paper text-navy-500 ring-1 ring-inset ring-line")}>
            <Icon name={icon} className="size-4" />
          </span>
        )}
      </div>
      <div className={cx("tabular mt-4 text-[2.1rem] font-light leading-none tracking-[-0.035em]", dark ? "text-white" : "text-navy-900")}>{value}</div>
      {hint && <div className={cx("mt-2.5 text-xs leading-5", dark ? "text-navy-200" : "text-navy-400")}>{hint}</div>}
    </>
  );
  const cls = cx(
    "group relative block overflow-hidden rounded-xl p-5 transition duration-300",
    dark ? "bg-navy-900 text-white" : "border border-line bg-white shadow-card",
    href && (dark ? "hover:bg-navy-800" : "hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-raised"),
  );
  if (href) return <Link href={href} className={cls}>{body}</Link>;
  return <div className={cls}>{body}</div>;
}

/* ───────────────────────────── Actions ───────────────────────────── */

const buttonStyles = {
  primary: "bg-navy-900 text-white hover:bg-navy-700 focus-visible:outline-brand-600",
  secondary: "bg-white text-navy-800 ring-1 ring-inset ring-line-strong hover:bg-paper hover:ring-navy-300",
  danger: "bg-red-600 text-white hover:bg-red-700 focus-visible:outline-red-600",
  ghost: "text-navy-700 hover:bg-paper",
  accent: "bg-brand-600 text-white hover:bg-brand-700 focus-visible:outline-brand-600",
} as const;
export type ButtonVariant = keyof typeof buttonStyles;
export type ButtonSize = "sm" | "md" | "lg";

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md") {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50",
    size === "sm" ? "min-h-9 px-3 text-[13px]" : size === "lg" ? "min-h-12 px-6 text-[15px]" : "min-h-10 px-4 text-sm",
    buttonStyles[variant],
  );
}

export function ButtonLink({ href, variant = "primary", size = "md", children, icon, className, ...rest }: { href: string; variant?: ButtonVariant; size?: ButtonSize; children: ReactNode; icon?: IconName; className?: string } & Omit<ComponentProps<typeof Link>, "href" | "className">) {
  return (
    <Link href={href} className={cx(buttonClass(variant, size), className)} {...rest}>
      {icon && <Icon name={icon} className="size-4" />}
      {children}
    </Link>
  );
}

/* ───────────────────────────── Forms ───────────────────────────── */

export const inputClass =
  "block min-h-11 w-full rounded-lg border-0 bg-white px-3.5 py-2.5 text-sm text-navy-900 ring-1 ring-inset ring-line-strong transition placeholder:text-navy-300 hover:ring-navy-300 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-500 disabled:bg-navy-50 read-only:bg-navy-50/70";

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-navy-700">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs leading-5 text-navy-400">{hint}</span>}
    </label>
  );
}

/** Titled group of fields inside a form. */
export function FormSection({ title, description, children, className }: { title: ReactNode; description?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cx("col-span-full border-t border-line pt-6 first:border-t-0 first:pt-0", className)}>
      <h3 className="text-sm font-medium text-navy-900">{title}</h3>
      {description && <p className="mt-1 text-xs leading-5 text-navy-400">{description}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/* ───────────────────────────── Feedback ───────────────────────────── */

export function EmptyState({ children, icon = "layers", title }: { children: ReactNode; icon?: IconName; title?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex size-11 items-center justify-center rounded-xl bg-paper text-navy-400 ring-1 ring-inset ring-line">
        <Icon name={icon} className="size-5" />
      </span>
      {title && <div className="mt-4 text-sm font-medium text-navy-900">{title}</div>}
      <div className={cx("max-w-sm text-sm leading-6 text-navy-400", title ? "mt-1" : "mt-4")}>{children}</div>
    </div>
  );
}

const noticeStyles = {
  neutral: { box: "border-line bg-paper text-navy-700", icon: "help" as IconName, ic: "text-navy-400" },
  green: { box: "border-emerald-200 bg-emerald-50/70 text-emerald-900", icon: "check" as IconName, ic: "text-emerald-600" },
  amber: { box: "border-amber-200 bg-amber-50/70 text-amber-900", icon: "alert" as IconName, ic: "text-amber-600" },
  red: { box: "border-red-200 bg-red-50/70 text-red-900", icon: "alert" as IconName, ic: "text-red-600" },
  blue: { box: "border-brand-100 bg-brand-50/70 text-navy-800", icon: "sparkle" as IconName, ic: "text-brand-600" },
  violet: { box: "border-violet-200 bg-violet-50/70 text-violet-900", icon: "flask" as IconName, ic: "text-violet-600" },
};

export function Notice({ tone = "neutral", title, children }: { tone?: Tone; title?: ReactNode; children?: ReactNode }) {
  const s = noticeStyles[tone];
  return (
    <div className={cx("flex gap-3 rounded-lg border px-4 py-3 text-sm leading-6", s.box)}>
      <Icon name={s.icon} className={cx("mt-0.5 size-4 shrink-0", s.ic)} />
      <div className="min-w-0">
        {title && <div className="font-semibold">{title}</div>}
        {children && <div className={title ? "mt-0.5 opacity-90" : undefined}>{children}</div>}
      </div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton rounded-lg", className)} aria-hidden />;
}

/* ───────────────────────────── Data display ───────────────────────────── */

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-line bg-paper/70 text-left text-xs font-medium text-navy-500">
            {head.map((h, i) => (
              <th key={i} scope="col" className="whitespace-nowrap px-5 py-3 first:pl-6 last:pr-6">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line [&>tr]:transition-colors [&>tr:hover]:bg-paper/60">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children: ReactNode; className?: string }) {
  return <td className={cx("px-5 py-3.5 align-top text-navy-700 first:pl-6 last:pr-6", className)}>{children}</td>;
}

/** Definition grid for record attributes. */
export function KeyValueGrid({ items, columns = 2 }: { items: { label: string; value: ReactNode; mono?: boolean }[]; columns?: 2 | 3 }) {
  return (
    <dl className={cx("grid gap-px bg-line", columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0 bg-white px-5 py-3.5 sm:px-6">
          <dt className="text-xs text-navy-400">{item.label}</dt>
          <dd className={cx("mt-1 break-words text-sm font-medium text-navy-900", item.mono && "font-mono text-[13px]")}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Link-based tab bar (server-friendly). */
export function Tabs({ items, active, label }: { items: { key: string; label: string; href: string; count?: number }[]; active: string; label: string }) {
  return (
    <nav aria-label={label} className="scrollbar-thin mb-6 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((item) => {
        const on = item.key === active;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={on ? "page" : undefined}
            className={cx(
              "relative -mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 pb-3 pt-2 text-sm font-medium transition-colors",
              on ? "border-brand-600 text-navy-900" : "border-transparent text-navy-400 hover:text-navy-800",
            )}
          >
            {item.label}
            {item.count !== undefined && <span className="tabular rounded-full bg-navy-50 px-1.5 text-[11px] text-navy-500">{item.count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function Pagination({ page, pages, total, hrefFor, unit = "records" }: { page: number; pages: number; total?: number; hrefFor: (page: number) => string; unit?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm text-navy-500 sm:px-6">
      <span className="tabular">
        {total !== undefined && <>{total.toLocaleString()} {unit} · </>}Page {page} of {Math.max(1, pages)}
      </span>
      <div className="flex gap-2">
        {page > 1 && (
          <Link className={buttonClass("secondary", "sm")} href={hrefFor(page - 1)}>
            <Icon name="chevronLeft" className="size-4" /> Previous
          </Link>
        )}
        {page < pages && (
          <Link className={buttonClass("secondary", "sm")} href={hrefFor(page + 1)}>
            Next <Icon name="chevronRight" className="size-4" />
          </Link>
        )}
      </div>
    </div>
  );
}
