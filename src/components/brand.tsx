import Link from "next/link";
import { cx } from "./ui";

/**
 * Suremark mark: a verification seal (an open ring, broken by a single scan point) around a
 * check stroke. Original geometry; reads at 16px as a favicon and at 96px as a brand device.
 */
export function BrandMark({ className = "size-9", inverse = false }: { className?: string; inverse?: boolean }) {
  const ink = inverse ? "#0f1b3a" : "#ffffff";
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="10" fill={inverse ? "#ffffff" : "#0f1b3a"} />
      <path d="M30.4 14.2A11.5 11.5 0 1 1 24.9 9.4" fill="none" stroke={ink} strokeWidth="2.3" strokeLinecap="round" />
      <circle cx="28.6" cy="11.1" r="2.2" fill="#2fb5a5" />
      <path d="M14.6 20.4l3.7 3.7 7.2-7.6" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark({ inverse = false, className }: { inverse?: boolean; className?: string }) {
  return <span className={cx("text-[17px] font-semibold tracking-[-0.02em]", inverse ? "text-white" : "text-navy-900", className)}>Suremark</span>;
}

export function Logo({ href = "/", subtitle, inverse = false }: { href?: string; subtitle?: string; inverse?: boolean }) {
  return (
    <Link href={href} aria-label="Suremark home" className="group flex min-w-0 items-center gap-3 rounded-lg">
      <span className="shrink-0 transition-transform duration-500 group-hover:rotate-[-6deg]">
        <BrandMark inverse={inverse} />
      </span>
      <span className="min-w-0 leading-tight">
        <Wordmark inverse={inverse} className="block" />
        {subtitle && <span className={cx("block max-w-44 truncate text-[11px] font-medium", inverse ? "text-navy-200" : "text-navy-400")}>{subtitle}</span>}
      </span>
    </Link>
  );
}

export function PrototypeNotice({ inverse = false }: { inverse?: boolean }) {
  return (
    <p className={cx("text-xs leading-5", inverse ? "text-navy-300" : "text-navy-400")}>
      Pitch prototype. All companies, people, products and registration numbers shown are fictional. This is not an official regulatory service.
    </p>
  );
}
