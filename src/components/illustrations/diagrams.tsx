import { Icon, type IconName } from "@/components/icons";
import { cx } from "@/components/ui";

/**
 * Explanatory diagrams in fine-line style. Built from HTML so text stays legible and the
 * layout reflows from a horizontal flow on desktop to a vertical one on phones.
 */

function Node({ title, sub, icon, tone = "plain", className }: { title: string; sub?: string; icon?: IconName; tone?: "plain" | "navy" | "teal"; className?: string }) {
  return (
    <div
      className={cx(
        "relative flex min-w-0 items-start gap-3 rounded-lg border px-4 py-3.5",
        tone === "navy" ? "border-navy-900 bg-navy-900 text-white" : tone === "teal" ? "border-signal-400 bg-white" : "border-line-strong bg-white",
        className,
      )}
    >
      {icon && <Icon name={icon} className={cx("mt-0.5 size-[18px] shrink-0", tone === "navy" ? "text-signal-300" : tone === "teal" ? "text-signal-500" : "text-navy-400")} strokeWidth={1.4} />}
      <div className="min-w-0">
        <div className={cx("text-[15px] leading-snug", tone === "navy" ? "text-white" : "text-navy-900")}>{title}</div>
        {sub && <div className={cx("mt-0.5 text-[13px] leading-5", tone === "navy" ? "text-navy-200" : "text-ink-soft")}>{sub}</div>}
      </div>
    </div>
  );
}

function Connector({ vertical = false }: { vertical?: boolean }) {
  return vertical ? (
    <div className="mx-auto h-6 w-px bg-line-strong" aria-hidden />
  ) : (
    <div className="flex items-center justify-center py-2 lg:px-1 lg:py-0" aria-hidden>
      <span className="h-6 w-px bg-line-strong lg:h-px lg:w-8" />
    </div>
  );
}

/** Product family → variant → batch → cartons → units. */
export function ProductHierarchyDiagram() {
  return (
    <figure className="w-full">
      <div className="flex flex-col lg:flex-row lg:items-center">
        <Node className="lg:flex-1" icon="layersStack" title="Product family" sub="A brand's group of related products" />
        <Connector />
        <Node className="lg:flex-1" icon="product" title="Product variant" sub="Sellable item with a permanent product code" />
        <Connector />
        <Node className="lg:flex-1" icon="layers" title="Batch" sub="One production run, dates and packaging snapshot" tone="navy" />
        <Connector />
        <Node className="lg:flex-1" icon="layersStack" title="Cartons" sub="Logistics identities for packed goods" />
        <Connector />
        <div className="rounded-lg border border-line-strong bg-white px-4 py-3.5 lg:flex-1">
          <div className="flex items-start gap-3">
            <Icon name="qr" className="mt-0.5 size-[18px] shrink-0 text-navy-400" strokeWidth={1.4} />
            <div>
              <div className="text-[15px] text-navy-900">Units</div>
              <div className="mt-0.5 text-[13px] leading-5 text-ink-soft">One identity per physical unit</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-8 gap-1" aria-hidden>
            {Array.from({ length: 24 }).map((_, i) => <span key={i} className={cx("aspect-square rounded-[2px]", i === 9 ? "bg-signal-500" : "bg-navy-200")} />)}
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-[13px] text-ink-soft">Every unit identity knows its carton, its batch, its product and the manufacturer that issued it.</figcaption>
    </figure>
  );
}

/** Scan or code entry → credential check → registry and lifecycle → result. */
export function VerificationFlowDiagram() {
  const outcomes: { label: string; tone: string; icon: IconName }[] = [
    { label: "Verified: issued, released, no known alerts", tone: "text-signal-600", icon: "check" },
    { label: "Recalled or expired: do not use", tone: "text-red-700", icon: "alert" },
    { label: "Not released or possibly copied: use caution", tone: "text-amber-700", icon: "alert" },
    { label: "Unable to verify: the identity was not found", tone: "text-navy-500", icon: "search" },
  ];
  return (
    <figure className="w-full">
      <div className="grid gap-0 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1.3fr] lg:items-center">
        <Node icon="scan" title="Scan or enter a code" sub="QR, 16-digit code on the web, or USSD" />
        <Connector />
        <Node icon="shield" title="Credential check" sub="Altered or forged codes reveal nothing" />
        <Connector />
        <Node icon="audit" title="Identity and lifecycle" sub="Released? Recalled? Expired? Seen elsewhere?" tone="navy" />
        <Connector />
        <div className="rounded-lg border border-line-strong bg-white p-4">
          <div className="text-[13px] text-ink-soft">Result shown to the buyer</div>
          <ul className="mt-2.5 space-y-2">
            {outcomes.map((o) => (
              <li key={o.label} className="flex items-start gap-2 text-[13.5px] leading-5 text-navy-800">
                <Icon name={o.icon} className={cx("mt-0.5 size-4 shrink-0", o.tone)} strokeWidth={2} /> {o.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="mt-4 text-[13px] text-ink-soft">Every channel runs the same checks, so the answer is the same however a buyer verifies.</figcaption>
    </figure>
  );
}

/** High-level platform architecture in business terms (no internals). */
export function PlatformArchitectureDiagram() {
  const col = (title: string, items: { t: string; i: IconName }[], tone?: "navy") => (
    <div className={cx("rounded-xl border p-5", tone === "navy" ? "border-navy-900 bg-navy-900 text-white" : "border-line-strong bg-white")}>
      <div className={cx("text-sm", tone === "navy" ? "text-navy-200" : "text-ink-soft")}>{title}</div>
      <ul className="mt-3 space-y-2.5">
        {items.map((x) => (
          <li key={x.t} className={cx("flex items-center gap-2.5 text-[15px]", tone === "navy" ? "text-white" : "text-navy-900")}>
            <Icon name={x.i} className={cx("size-[18px]", tone === "navy" ? "text-signal-300" : "text-navy-400")} strokeWidth={1.4} /> {x.t}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <figure className="w-full">
      <div className="grid gap-4 lg:grid-cols-[1fr_auto_1.15fr_auto_1fr] lg:items-stretch">
        {col("Manufacturer workspace", [{ t: "Products and packaging", i: "product" }, { t: "Batches and approvals", i: "layers" }, { t: "Printing and release", i: "printer" }, { t: "People and roles", i: "users" }])}
        <div className="hidden items-center lg:flex" aria-hidden><span className="h-px w-8 bg-line-strong" /></div>
        {col("Suremark identity platform", [{ t: "Product identity registry", i: "fingerprint" }, { t: "Lifecycle and events", i: "activity" }, { t: "Risk signals and cases", i: "alert" }, { t: "Audit trail", i: "audit" }], "navy")}
        <div className="hidden items-center lg:flex" aria-hidden><span className="h-px w-8 bg-line-strong" /></div>
        {col("Verification and insight", [{ t: "QR scan", i: "qr" }, { t: "Web code entry", i: "scan" }, { t: "USSD on any phone", i: "phone" }, { t: "Dashboards and reports", i: "chart" }])}
      </div>
      <figcaption className="mt-4 text-[13px] text-ink-soft">Identities are issued and verified inside the platform. Workspaces and consumers receive only the result they are entitled to.</figcaption>
    </figure>
  );
}

/** A unit identity and the events recorded against it. */
export function IdentityEventsDiagram() {
  const events: { label: string; sub: string; phase: string; tone?: "teal" }[] = [
    { label: "Identity issued", sub: "After independent approval", phase: "Manufacturing" },
    { label: "Printed and inspected", sub: "On the assigned line", phase: "Manufacturing" },
    { label: "Reconciled", sub: "Counts balance", phase: "Quality" },
    { label: "Released", sub: "Quality approved", phase: "Quality" },
    { label: "In distribution", sub: "Warehouse to retail", phase: "Distribution" },
    { label: "Verified by a buyer", sub: "Outcome and region recorded", phase: "Verification", tone: "teal" },
  ];
  return (
    <figure className="w-full">
      <div className="relative">
        <span className="absolute left-[7px] top-2 bottom-2 w-px bg-line-strong lg:left-0 lg:right-0 lg:top-[7px] lg:bottom-auto lg:h-px lg:w-auto" aria-hidden />
        <ol className="relative grid gap-6 lg:grid-cols-6 lg:gap-4">
          {events.map((e) => (
            <li key={e.label} className="flex gap-4 lg:block">
              <span className={cx("relative z-10 mt-0.5 block size-[15px] shrink-0 rounded-full border-2 bg-white lg:mt-0", e.tone === "teal" ? "border-signal-500" : "border-navy-700")} aria-hidden />
              <div className="lg:mt-4">
                <div className="text-xs text-ink-soft">{e.phase}</div>
                <div className="mt-1 text-[15px] text-navy-900">{e.label}</div>
                <div className="mt-0.5 text-[13px] text-ink-soft">{e.sub}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}

/** Illustrative organization structure: reporting lines and roles are separate from permissions. */
export function OrgHierarchyDiagram() {
  const box = (t: string, tone?: "navy") => (
    <div className={cx("rounded-md border px-3 py-2 text-center text-[13px]", tone === "navy" ? "border-navy-900 bg-navy-900 text-white" : "border-line-strong bg-white text-navy-900")}>{t}</div>
  );
  const branch = (lead: string, reports: string[]) => (
    <div className="flex flex-col items-center">
      <span className="h-5 w-px bg-line-strong" aria-hidden />
      {box(lead)}
      {reports.map((r) => (
        <div key={r} className="flex flex-col items-center">
          <span className="h-4 w-px bg-line-strong" aria-hidden />
          {box(r)}
        </div>
      ))}
    </div>
  );
  return (
    <figure className="w-full">
      <div className="flex flex-col items-center">
        {box("Company administrator", "navy")}
        <span className="h-5 w-px bg-line-strong" aria-hidden />
        <div className="relative w-full max-w-2xl">
          <span className="absolute left-[16.6%] right-[16.6%] top-0 h-px bg-line-strong" aria-hidden />
          <div className="grid grid-cols-3 gap-3">
            {branch("Production manager", ["Production supervisor", "Production operator"])}
            {branch("Quality assurance manager", ["Quality assurance officer"])}
            {branch("Distribution manager", ["Warehouse supervisor", "Logistics officer"])}
          </div>
        </div>
      </div>
      <figcaption className="mt-5 text-center text-[13px] text-ink-soft">An illustrative structure. Each organization builds its own, and permissions are set on each role, not inherited from the chart.</figcaption>
    </figure>
  );
}
