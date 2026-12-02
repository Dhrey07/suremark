import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";

export const metadata: Metadata = { title: "Privacy" };

const SECTIONS: { icon: IconName; title: string; body: React.ReactNode }[] = [
  {
    icon: "scan",
    title: "When you verify a product",
    body: (
      <>
        A check records the code you scanned or entered, the channel (QR, web or USSD), the outcome you were shown, and the time. We do not ask for an account, your name or your phone number on the web.
      </>
    ),
  },
  {
    icon: "pin",
    title: "Location",
    body: <>Location is stored only at the level of a Nigerian state, derived from coarse network information. We never record precise location.</>,
  },
  {
    icon: "fingerprint",
    title: "Device and phone identifiers",
    body: (
      <>
        Your browser receives an anonymous, random device cookie used only to spot unusual scan patterns, for example one code checked on many devices. Device and phone identifiers are never stored in a readable form.
      </>
    ),
  },
  {
    icon: "flag",
    title: "Reports",
    body: <>A report stores the code (if you provide one), your description, and a state: the one you choose or, if you prefer not to say, the coarse state derived from your network. It is shared with the relevant manufacturer&apos;s compliance team to investigate.</>,
  },
  {
    icon: "alert",
    title: "How signals are used",
    body: <>Verification patterns may open a case for the manufacturer to investigate. A signal is evidence, not a verdict, and is never used to identify you.</>,
  },
  {
    icon: "users",
    title: "Business accounts",
    body: <>Manufacturer, platform and regulator users sign in with a work email. Their actions inside Suremark are recorded for accountability.</>,
  },
];

export default function PrivacyPage() {
  return (
    <div className="bg-paper">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-20">
        <div className="flex items-center gap-2 text-[14px] text-ink-soft">
          <Icon name="lock" className="size-4" /> Privacy
        </div>
        <h1 className="mt-3 text-[clamp(2.2rem,5vw,3.2rem)] font-light leading-[1.03] tracking-[-0.04em] text-navy-900">What a verification check records.</h1>
        <p className="mt-4 text-[15px] leading-7 text-navy-500">
          Suremark is designed so anyone can check a product without giving up personal information. This page summarizes how this prototype handles data; it is not a substitute for the formal privacy policy a production deployment would publish.
        </p>
        <div className="mt-10 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          {SECTIONS.map((s) => (
            <section key={s.title} className="flex gap-4 p-6">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                <Icon name={s.icon} className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-medium text-navy-900">{s.title}</h2>
                <p className="mt-1.5 text-sm leading-6 text-navy-500">{s.body}</p>
              </div>
            </section>
          ))}
        </div>
        <p className="mt-8 text-sm text-navy-500">
          Ready to check a product? <Link href="/verify" className="font-semibold text-brand-600 hover:text-brand-800">Verify it now →</Link>
        </p>
      </div>
    </div>
  );
}
