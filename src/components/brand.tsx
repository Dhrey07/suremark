import Link from "next/link";
import { cx } from "./ui";

/**
 * Truora mark: an identity "aura" ring broken by a single scan point, enclosing the T stem.
 * Original geometry. Reads as a verified seal at 16px and as a brand device at 96px.
 */
export function TruoraMark({ className = "size-9", inverse = false }: { className?: string; inverse?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="11" fill={inverse ? "#ffffff" : "#0b1736"} />
      <path d="M31.2 15.4A12 12 0 1 1 24.6 8.9" fill="none" stroke={inverse ? "#0b1736" : "#ffffff"} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="29" cy="11.2" r="2.3" fill="#4fd8f0" />
      <path d="M14.5 16h11M20 16v11" stroke={inverse ? "#0b1736" : "#ffffff"} strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ inverse = false, className }: { inverse?: boolean; className?: string }) {
  return <span className={cx("text-[17px] font-semibold tracking-[0.16em]", inverse ? "text-white" : "text-navy-900", className)}>TRUORA</span>;
}

export function Logo({ href = "/", subtitle, inverse = false }: { href?: string; subtitle?: string; inverse?: boolean }) {
  return (
    <Link href={href} aria-label="Truora home" className="group flex min-w-0 items-center gap-3 rounded-lg">
      <span className="shrink-0 transition-transform duration-500 group-hover:rotate-[-6deg]">
        <TruoraMark inverse={inverse} />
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
