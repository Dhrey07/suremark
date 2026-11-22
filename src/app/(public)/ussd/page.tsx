import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { USSD_SERVICE_CODE } from "@/lib/ussd";
import { Phone } from "./phone";

export const metadata: Metadata = { title: "USSD simulator" };

export default function UssdPage() {
  return (
    <div className="relative overflow-hidden bg-paper">
      <div className="brand-grid absolute inset-y-0 right-0 hidden w-1/2 [mask-image:linear-gradient(to_left,black,transparent)] md:block" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-12 sm:px-6 sm:py-20 md:grid-cols-[1fr_auto] md:items-center lg:px-8">
        <div className="max-w-xl space-y-5">
          <div className="flex items-center gap-2 text-[14px] text-ink-soft">
            <Icon name="phone" className="size-4" /> No mobile data needed
          </div>
          <h1 className="text-[clamp(2.2rem,5vw,3.2rem)] font-light leading-[1.03] tracking-[-0.04em] text-navy-900">Check a product from any phone.</h1>
          <p className="text-[17px] leading-8 text-navy-500">Dial {USSD_SERVICE_CODE}, choose “Verify product”, then enter the 16-digit number on the pack.</p>
          <ol className="grid gap-3 sm:grid-cols-3">
            {[`Dial ${USSD_SERVICE_CODE}`, "Choose 1 · Verify", "Enter the code"].map((s, i) => (
              <li key={s} className="rounded-xl border border-line bg-white p-4">
                <div className="font-mono text-xs font-semibold text-brand-600">0{i + 1}</div>
                <div className="mt-2 text-sm font-semibold text-navy-900">{s}</div>
              </li>
            ))}
          </ol>
          <div className="flex gap-3 rounded-xl border border-line bg-white p-5 text-sm leading-6 text-navy-500">
            <Icon name="sparkle" className="mt-0.5 size-4 shrink-0 text-brand-600" />
            <p><b className="text-navy-900">This is a working simulation.</b> It uses the same verification checks as the website. The shortcode is a placeholder until a licensed telecom provider provisions the live service.</p>
          </div>
        </div>
        <Phone serviceCode={USSD_SERVICE_CODE} />
      </div>
    </div>
  );
}
