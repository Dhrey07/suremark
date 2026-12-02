import Link from "next/link";
import { Children, cloneElement, Fragment, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/* ───────────────────────────── Surfaces ───────────────────────────── */

export function Card({ className, children, ...rest }: ComponentProps<"section">) {
  return (
    <section className={cx("min-w-0 rounded-xl border border-line bg-white", className)} {...rest}>
      {children}
    </section>
  );
}

export function CardHeader({ title, description, action, icon }: { title: ReactNode; description?: ReactNode; action?: ReactNode; icon?: IconName }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-4 sm:px-6" data-icon={icon}>
      <div className="flex min-w-0 items-start gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-medium leading-6 tracking-[-0.005em] text-navy-900">{title}</h2>
          {description && <p className="mt-0.5 text-[13.5px] leading-5 text-navy-500">{description}</p>}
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
  neutral: { pill: "bg-navy-50 text-navy-700", dot: "bg-navy-400" },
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
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", tones[tone].pill)}>
      <span className={cx("size-1.5 rounded-full", tones[tone].dot)} aria-hidden />
      <span className="inline-block first-letter:uppercase">{children}</span>
    </span>
  );
}

export function StatusDot({ tone = "neutral" }: { tone?: Tone }) {
  return <span className={cx("inline-block size-2 rounded-full", tones[tone].dot)} aria-hidden />;
}

/* ───────────────────────────── Metrics ───────────────────────────── */

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-white px-5 py-4">
      <div className="text-xs font-medium text-navy-400">{label}</div>
      <div className="tabular mt-2 text-[1.75rem] font-light tracking-[-0.03em] text-navy-900">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-navy-400">{hint}</div>}
    </div>
  );
}

/** Single KPI tile (kept for compatibility; prefer StatStrip for groups of figures). */
export function MetricCard({ label, value, hint, href }: { label: string; value: ReactNode; hint?: ReactNode; icon?: IconName; tone?: "light" | "dark"; href?: string }) {
  const body = (
    <>
      <div className="text-[13px] text-navy-500">{label}</div>
      <div className="tabular mt-2 text-[1.75rem] font-light leading-none tracking-[-0.03em] text-navy-900">{value}</div>
      {hint && <div className="mt-2 text-xs leading-5 text-navy-400">{hint}</div>}
    </>
  );
  const cls = cx("block min-w-0 rounded-xl border border-line bg-white px-5 py-4 transition-colors", href && "hover:border-line-strong");
  if (href) return <Link href={href} className={cls}>{body}</Link>;
  return <div className={cls}>{body}</div>;
}

export type StatItem = { label: string; value: ReactNode; hint?: ReactNode; href?: string };

/** A row of key figures in one bordered strip, separated by hairlines. No icons, no tinted tiles. */
export function StatStrip({ items, className }: { items: StatItem[]; className?: string }) {
  const cols = items.length >= 4 ? "grid-cols-2 lg:grid-cols-4" : items.length === 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <dl className={cx("grid gap-px overflow-hidden rounded-xl border border-line bg-line", cols, className)}>
      {items.map((it) => {
        const inner = (
          <>
            <dt className="text-[13px] leading-5 text-navy-500">{it.label}</dt>
            <dd className="tabular mt-2 text-[1.6rem] font-light leading-none tracking-[-0.03em] text-navy-900 sm:text-[1.75rem]">{it.value}</dd>
            {it.hint && <dd className="mt-2 text-xs leading-5 text-navy-400">{it.hint}</dd>}
          </>
        );
        return (
          <div key={it.label} className={cx("relative min-w-0 bg-white px-4 py-4 sm:px-6 sm:py-5", it.href && "transition-colors hover:bg-paper")}>
            {inner}
            {it.href && <Link href={it.href} className="absolute inset-0 rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500" aria-label={`${it.label}: open`} />}
          </div>
        );
      })}
    </dl>
  );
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
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50",
    size === "sm" ? "min-h-10 px-3 text-[13px] sm:min-h-9" : size === "lg" ? "min-h-12 px-6 text-[15px]" : "min-h-11 px-4 text-sm sm:min-h-10",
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
  "block min-h-11 w-full rounded-lg border-0 bg-white px-3.5 py-2.5 text-base text-navy-900 sm:text-sm ring-1 ring-inset ring-line-strong transition placeholder:text-navy-300 hover:ring-navy-300 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-500 disabled:bg-navy-50 read-only:bg-navy-50/70";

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
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <Icon name={icon} className="size-5 text-navy-300" />
      {title && <div className="mt-3 text-sm font-medium text-navy-900">{title}</div>}
      <div className={cx("max-w-sm text-sm leading-6 text-navy-500", title ? "mt-1" : "mt-3")}>{children}</div>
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

function headText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(headText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return headText(node.props.children);
  return "";
}

/** Adds each column's label to its cells so rows can stack on small screens (see `.table-stack`). */
function labelRows(children: ReactNode, labels: string[]): ReactNode {
  return Children.map(children, (row) => {
    if (!isValidElement<{ children?: ReactNode }>(row)) return row;
    if (row.type === Fragment) return labelRows(row.props.children, labels);
    if (row.type !== "tr") return row;
    let col = 0;
    const cells = Children.map(row.props.children, (cell) => {
      if (!isValidElement<{ children?: ReactNode; colSpan?: number }>(cell)) return cell;
      const label = labels[col] ?? "";
      col += cell.props.colSpan ?? 1;
      return cloneElement(cell as ReactElement<Record<string, unknown>>, { "data-label": label }, <div className="min-w-0">{cell.props.children}</div>);
    });
    return cloneElement(row, {}, cells);
  });
}

/**
 * Data table. Wide screens get a classic table inside a horizontal scroller; below 640px each row
 * becomes a stacked record (first column as its title). Pass `stack={false}` to keep the table
 * layout with horizontal scrolling instead.
 */
export function Table({ head, children, stack = true }: { head: ReactNode[]; children: ReactNode; stack?: boolean }) {
  const labels = head.map(headText);
  return (
    <div className="scrollbar-thin relative overflow-x-auto">
      <table className={cx("min-w-full text-sm", stack && "table-stack")}>
        <thead>
          <tr className="border-b border-line bg-paper/70 text-left text-xs font-medium text-navy-500">
            {head.map((h, i) => (
              <th key={i} scope="col" className="whitespace-nowrap px-4 py-3 first:pl-6 last:pr-6">
                {h || <span className="sr-only">Actions</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line [&>tr]:transition-colors [&>tr:hover]:bg-paper/60">{stack ? labelRows(children, labels) : children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className, ...rest }: { children: ReactNode; className?: string } & Omit<ComponentProps<"td">, "children" | "className">) {
  return <td className={cx("px-4 py-3.5 align-top text-navy-700 first:pl-6 last:pr-6", className)} {...rest}>{children}</td>;
}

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
    <nav aria-label={label} className="no-scrollbar mb-6 -mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0 [mask-image:linear-gradient(to_right,black_calc(100%_-_2.5rem),transparent)] sm:[mask-image:none]">
      {items.map((item) => {
        const on = item.key === active;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={on ? "page" : undefined}
            className={cx(
              "relative -mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 pb-2.5 pt-2 text-sm font-medium transition-colors last:mr-8 sm:last:mr-0",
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
