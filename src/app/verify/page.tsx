import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { CodeCheck } from "@/components/code-check";
import { Icon } from "@/components/icons";
import { USSD_SERVICE_CODE } from "@/lib/ussd";

export const metadata: Metadata = { title: "Verify a product" };

export default function VerifyPage() {
  return (
    <main className="relative min-h-dvh bg-paper">
      <div className="relative mx-auto max-w-xl px-4 pb-16 pt-6 sm:px-6">
        <div className="flex items-center justify-between">
          <Logo />
          <Link href="/" className="text-[13px] font-medium text-navy-500 hover:text-navy-900">About Suremark</Link>
        </div>
        <div className="mt-12 sm:mt-16">
          <div className="flex items-center gap-2 text-[14px] text-ink-soft">
            <Icon name="shield" className="size-4" /> Product check
          </div>
          <h1 className="mt-3 text-[clamp(2.2rem,6vw,3rem)] font-light leading-[1.02] tracking-[-0.04em] text-navy-900">Verify a product.</h1>
          <p className="mt-3 text-[15px] leading-7 text-navy-500">Enter the 16-digit number printed on the packaging. No account is required, and we never ask for your name or phone number.</p>
        </div>
        <div className="mt-8 rounded-2xl border border-line bg-white p-5 shadow-float sm:p-7">
          <CodeCheck />
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link href="/ussd" className="flex items-center gap-3 rounded-xl border border-line bg-white p-4 text-sm transition hover:border-brand-200 hover:shadow-raised">
            <Icon name="phone" className="size-5 text-brand-600" />
            <span><span className="block font-semibold text-navy-900">No mobile data?</span><span className="text-xs text-navy-400">Dial {USSD_SERVICE_CODE} from any phone</span></span>
          </Link>
          <Link href="/report" className="flex items-center gap-3 rounded-xl border border-line bg-white p-4 text-sm transition hover:border-brand-200 hover:shadow-raised">
            <Icon name="flag" className="size-5 text-brand-600" />
            <span><span className="block font-semibold text-navy-900">Something looks wrong?</span><span className="text-xs text-navy-400">Report it privately</span></span>
          </Link>
        </div>
      </div>
    </main>
  );
}
