import { Icon, type IconName } from "./icons";
import { cx } from "./ui";

const STEPS: { title: string; body: string; icon: IconName }[] = [
  { title: "Batch details", body: "Product, packaging, site, dates and quantities.", icon: "layers" },
  { title: "Identity allocation", body: "Requested, then approved by a different person.", icon: "qr" },
  { title: "Print & verify", body: "Labels printed on the assigned line and camera-checked.", icon: "printer" },
  { title: "Reconcile & release", body: "Counts balanced, then an independent QA release.", icon: "shield" },
];

/** Stepper for the serialization workflow. `current` is zero-based. */
export function SerializationSteps({ current = 0 }: { current?: number }) {
  return (
    <div>
      <ol className="grid grid-cols-4 gap-2 sm:gap-3" aria-label={`Serialization step ${current + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => {
          const done = i < current;
          const on = i === current;
          return (
            <li key={s.title} aria-current={on ? "step" : undefined} className={cx("relative min-w-0 rounded-xl border p-2.5 transition sm:p-4", on ? "border-navy-900 bg-white" : done ? "border-brand-100 bg-brand-50/60" : "border-line bg-white")}>
              <div className="flex items-center gap-2.5">
                <span className={cx("flex size-6 items-center justify-center rounded-full font-mono text-[11px] font-semibold sm:size-7", on ? "bg-navy-900 text-white" : done ? "bg-brand-600 text-white" : "bg-navy-50 text-navy-400")}>
                  {done ? <><Icon name="check" className="size-3.5" strokeWidth={3} /><span className="sr-only">Done:</span></> : i + 1}
                </span>
                <Icon name={s.icon} className={cx("hidden size-4 sm:block", on ? "text-navy-700" : done ? "text-brand-600" : "text-navy-300")} />
              </div>
              <div className={cx("mt-2 text-[12px] font-semibold leading-4 sm:mt-3 sm:text-sm sm:leading-5", "text-navy-900")}>{s.title}</div>
              <div className={cx("mt-0.5 hidden text-xs leading-5 sm:block", on ? "text-navy-500" : "text-navy-400")}>{s.body}</div>
            </li>
          );
        })}
      </ol>
      <p className="mt-2.5 text-[13px] leading-5 text-navy-500 sm:hidden">
        Step {current + 1} of {STEPS.length}: {STEPS[current]?.body}
      </p>
    </div>
  );
}

/** Side panel explaining what happens after the batch is created. */
export function SerializationGuide() {
  return (
    <aside className="space-y-4 self-start rounded-xl border border-line bg-white p-5 shadow-card">
      <div className="flex items-center gap-2 text-sm font-medium text-navy-900">
        <Icon name="sparkle" className="size-4 text-brand-600" /> What happens next
      </div>
      <ul className="space-y-3 text-[13px] leading-6 text-navy-500">
        <li className="flex gap-2.5"><Icon name="lock" className="mt-1 size-3.5 shrink-0 text-navy-400" />Creating the batch reserves nothing yet. Identities are generated only after a separate approval.</li>
        <li className="flex gap-2.5"><Icon name="users" className="mt-1 size-3.5 shrink-0 text-navy-400" />The person who requests identities can never approve the same request.</li>
        <li className="flex gap-2.5"><Icon name="qr" className="mt-1 size-3.5 shrink-0 text-navy-400" />Each unit and carton receives its own identity; formats and signing are fixed by the identity engine.</li>
        <li className="flex gap-2.5"><Icon name="shield" className="mt-1 size-3.5 shrink-0 text-navy-400" />Units stay inactive, and cannot verify as genuine, until reconciliation and QA release.</li>
      </ul>
    </aside>
  );
}
