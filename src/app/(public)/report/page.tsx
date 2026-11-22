import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { Field, inputClass } from "@/components/ui";
import { NG_STATES } from "@/lib/geo";
import { reportAction } from "../actions";

export const metadata: Metadata = { title: "Report a suspected fake" };

export default function ReportPage() {
  return (
    <div className="relative bg-paper">
      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.15fr] lg:gap-16 lg:px-8">
        <div>
          <div className="flex items-center gap-2 text-[14px] text-ink-soft">
            <Icon name="lock" className="size-4" /> Safe, private reporting
          </div>
          <h1 className="mt-3 text-[clamp(2.2rem,5vw,3.2rem)] font-light leading-[1.03] tracking-[-0.04em] text-navy-900">Something doesn&apos;t look right?</h1>
          <p className="mt-4 max-w-md text-[15px] leading-7 text-navy-500">Tell the product&apos;s compliance team what you noticed. You do not need to share your name or phone number.</p>
          <ul className="mt-8 space-y-4">
            {[
              ["shield", "Reviewed by the manufacturer", "Reports open a case for the brand's compliance team to investigate."],
              ["eye", "Evidence, not accusations", "Your report is a signal to look closer. It never labels a product on its own."],
              ["lock", "Anonymous by default", "We record only a state-level location, never your identity."],
            ].map(([icon, t, d]) => (
              <li key={t} className="flex gap-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 shadow-card ring-1 ring-inset ring-line">
                  <Icon name={icon as "shield"} className="size-[18px]" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-navy-900">{t}</span>
                  <span className="block text-[13px] leading-6 text-navy-500">{d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <ActionForm action={reportAction} resetOnSuccess className="space-y-5 rounded-2xl border border-line bg-white p-5 shadow-float sm:p-8">
          <Field label="16-digit code (if the pack has one)">
            <input name="code" inputMode="numeric" autoComplete="off" className={`${inputClass} font-mono tracking-wider`} placeholder="0000 0000 0000 0000" />
          </Field>
          <Field label="Where did you buy it?">
            <select name="region" className={inputClass} defaultValue="">
              <option value="">Prefer not to say</option>
              {Object.entries(NG_STATES).map(([code, s]) => (
                <option key={code} value={code}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="What looked wrong?">
            <textarea name="description" required minLength={5} maxLength={1000} rows={5} className={inputClass} placeholder="e.g. seal broken, spelling errors, tablets a different colour" />
          </Field>
          <SubmitButton className="min-h-12 w-full sm:w-auto" pendingText="Sending securely…">Send report securely</SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}
