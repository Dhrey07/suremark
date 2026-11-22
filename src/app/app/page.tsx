import Link from "next/link";
import { BarList, SegmentMeter, StackedDaily } from "@/components/charts";
import { Icon } from "@/components/icons";
import { BatchStatus, UNIT_STATES } from "@/components/status";
import { Card, CardHeader, cx, EmptyState, MetricCard, PageHeader, Table, Td } from "@/components/ui";
import { can, ROLES } from "@/lib/authz";
import { DASHBOARD_RANGES, parseRange, verificationActivity } from "@/lib/dashboard";
import { formatDate } from "@/lib/dates";
import { stateName } from "@/lib/geo";
import { listBatches, operatorJobs, pendingApprovals, tenantCatalog, tenantOverview } from "@/lib/queries";
import { requireActor } from "@/lib/session";

const OUTCOMES: { key: string; label: string; color: string; tag: string }[] = [
  { key: "issued_no_known_alerts", label: "Authenticated", color: "#3a62f5", tag: "✓" },
  { key: "suspicious", label: "Possible copied code", color: "#d97706", tag: "!" },
  { key: "not_released", label: "Unreleased code", color: "#d97706", tag: "!" },
  { key: "recalled", label: "Recalled batch", color: "#dc2626", tag: "✕" },
  { key: "expired", label: "Expired batch", color: "#dc2626", tag: "✕" },
  { key: "unable_to_verify", label: "Unable to verify", color: "#94a3c4", tag: "?" },
];

const UNIT_COLORS: Record<string, string> = {
  RESERVED: "#c3cde2",
  PRINTED_PENDING: "#8eabff",
  QA_PENDING: "#7c6cf0",
  ACTIVE: "#3a62f5",
  REJECTED: "#e8a317",
  VOIDED: "#f3c96b",
  RECALLED: "#dc2626",
};

export default async function Overview({ searchParams }: { searchParams: Promise<{ range?: string; welcome?: string }> }) {
  const [actor, sp] = await Promise.all([requireActor(), searchParams]);
  const m = actor.membership!;
  const range = parseRange(sp.range);
  const [overview, approvals, all, jobs, catalog, activity] = await Promise.all([
    tenantOverview(actor),
    pendingApprovals(actor),
    listBatches(actor),
    operatorJobs(actor),
    tenantCatalog(actor),
    verificationActivity(actor, range),
  ]);
  const batches = all.slice(0, 7);

  const todo: { href: string; text: string; kind: string }[] = [];
  for (const a of approvals) {
    todo.push({
      href: a.request.action === "recall" ? "/app/approvals" : `/app/batches/${a.batch.id}`,
      text: a.request.action === "recall" ? `Approve recall of ${a.batch.lot}` : `Approve ${Number(a.request.payload.quantity).toLocaleString()} identities for ${a.batch.lot}`,
      kind: "Approval",
    });
  }
  for (const j of jobs.filter((j) => j.job.status !== "completed")) todo.push({ href: `/app/print-jobs/${j.job.id}`, text: `Run print job for ${j.batch.lot} on ${j.line.name}`, kind: "Printing" });
  for (const b of all) {
    if (b.status === "draft" && can(actor, "identity:allocate:request")) todo.push({ href: `/app/batches/${b.id}`, text: `Request identities for ${b.lot}`, kind: "Serialization" });
    if (b.status === "allocated" && can(actor, "batch:reconcile")) todo.push({ href: `/app/batches/${b.id}`, text: `Reconcile ${b.lot} once printing finishes`, kind: "Reconciliation" });
    if (b.status === "reconciled" && can(actor, "batch:release")) todo.push({ href: `/app/batches/${b.id}`, text: `QA release for ${b.lot}`, kind: "Quality" });
  }

  const checks30 = Object.values(overview.checks).reduce((a, b) => a + b, 0);
  const totalUnits = Object.values(overview.units).reduce((a, b) => a + b, 0);
  const activeBatches = all.filter((b) => b.status !== "released" && b.status !== "recalled").length;
  const daily = activity.daily.map((d) => ({ date: d.day, label: formatDate(d.day).replace(/ \d{4}$/, ""), a: d.ok, b: d.warn }));
  const rangeTotal = activity.totals.authenticated + activity.totals.warnings;

  return (
    <>
      <PageHeader
        eyebrow={m.manufacturerName}
        title={`Good to see you, ${actor.name.split(" ")[0]}.`}
        description={`${m.orgRole?.name ?? m.roles.map((r) => ROLES[r]?.label ?? r).join(", ")} · Your workspace reflects your role and assigned sites.`}
        action={
          <div className="flex rounded-xl border border-line bg-white p-1 shadow-card" role="group" aria-label="Time range">
            {DASHBOARD_RANGES.map((r) => (
              <Link key={r} href={`?range=${r}`} scroll={false} aria-current={r === range ? "true" : undefined} className={cx("rounded-lg px-3 py-1.5 text-[13px] font-medium transition", r === range ? "bg-navy-900 text-white" : "text-navy-500 hover:text-navy-900")}>
                {r} days
              </Link>
            ))}
          </div>
        }
      />

      {sp.welcome === "1" && (
        <div role="status" className="mb-6 flex animate-fade-up items-center gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4">
          <span className="flex size-10 shrink-0 animate-pop items-center justify-center rounded-full bg-emerald-600 text-white"><Icon name="check" className="size-5" strokeWidth={2.4} /></span>
          <div>
            <div className="font-semibold text-emerald-900">Welcome to {m.manufacturerName} on Truora.</div>
            <div className="text-sm text-emerald-800">Your account is active{m.orgRole ? ` as ${m.orgRole.name}` : ""}. Everything you see is scoped to your organization and your role.</div>
          </div>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard tone="dark" icon="shield" label="Units protected in market" value={(overview.units.ACTIVE ?? 0).toLocaleString()} hint={<><span className="font-semibold text-signal-300">{checks30.toLocaleString()}</span> consumer checks in the last 30 days</>} />
        <MetricCard icon="product" label="Registered products" value={catalog.products.length.toLocaleString()} hint={`${catalog.products.filter((p) => p.status === "approved").length} approved for production`} href="/app/products" />
        <MetricCard icon="layers" label="Active batches" value={activeBatches.toLocaleString()} hint={`${all.length.toLocaleString()} batches in your scope`} href={can(actor, "batch:view") ? "/app/batches" : undefined} />
        <MetricCard icon="qr" label="Serialized unit identities" value={totalUnits.toLocaleString()} hint="Issued across all lifecycle states" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <MetricCard icon="check" label={`Authenticated checks · ${range}d`} value={activity.totals.authenticated.toLocaleString()} hint={rangeTotal ? `${Math.round((activity.totals.authenticated / rangeTotal) * 100)}% of all checks` : "No checks recorded in this range"} />
        <MetricCard icon="alert" label={`Warning results · ${range}d`} value={activity.totals.warnings.toLocaleString()} hint="Copied, unreleased, recalled, expired or unverifiable" />
        <MetricCard icon="flag" label="Open security cases" value={overview.openRisk.toLocaleString()} hint={overview.openRisk ? "Review and assign next steps" : "No unresolved cases"} href={can(actor, "risk:manage") ? "/app/risk" : undefined} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader icon="activity" title="Verification activity" description={`Consumer checks per day across QR, web and USSD · last ${range} days, West Africa Time`} />
          <div className="p-5 sm:p-6">
            {rangeTotal === 0 ? (
              <EmptyState icon="activity" title="No checks yet">Verification results appear here once consumers scan or enter codes from released batches.</EmptyState>
            ) : (
              <StackedDaily label={`Consumer checks per day, last ${range} days`} data={daily} series={["Authenticated", "Warning results"]} />
            )}
          </div>
        </Card>
        <Card>
          <CardHeader icon="bars" title="Results · 30 days" description="What consumers were told" />
          <div className="p-5 sm:p-6">
            <BarList unit="checks" rows={OUTCOMES.map((o) => ({ key: o.key, label: o.label, value: overview.checks[o.key] ?? 0, color: o.color, tag: o.tag }))} />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.6fr]">
        <Card>
          <CardHeader icon="approvals" title="Needs your action" description={todo.length ? `${todo.length} open item${todo.length === 1 ? "" : "s"}` : undefined} />
          {todo.length === 0 ? (
            <EmptyState icon="check" title="All clear">Nothing is waiting for you right now.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {todo.slice(0, 8).map((t, i) => (
                <li key={i}>
                  <Link href={t.href} className="group flex items-center gap-4 px-5 py-3.5 transition hover:bg-navy-50/50 sm:px-6">
                    <span className="w-24 shrink-0 text-xs font-medium text-navy-400">{t.kind}</span>
                    <span className="min-w-0 flex-1 text-sm text-navy-800">{t.text}</span>
                    <Icon name="arrowRight" className="size-4 shrink-0 text-navy-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {can(actor, "batch:view") ? (
          <Card>
            <CardHeader icon="layers" title="Recent batches" action={<Link href="/app/batches" className="text-[13px] font-semibold text-brand-600 hover:text-brand-800">View all</Link>} />
            {batches.length === 0 ? (
              <EmptyState>No batches in your scope yet.</EmptyState>
            ) : (
              <Table head={["Batch", "Product", "Status", "Expiry"]}>
                {batches.map((b) => (
                  <tr key={b.id}>
                    <Td><Link href={`/app/batches/${b.id}`} className="whitespace-nowrap font-mono text-[13px] font-semibold text-brand-700 hover:text-brand-900">{b.lot}</Link></Td>
                    <Td className="text-navy-800">{b.productName} {b.productStrength}</Td>
                    <Td><BatchStatus status={b.status} /></Td>
                    <Td className="tabular whitespace-nowrap">{formatDate(b.expiryDate)}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        ) : (
          <Card>
            <CardHeader icon="layers" title="Batches" />
            <EmptyState icon="lock">Your role does not include batch visibility.</EmptyState>
          </Card>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader icon="qr" title="Unit identity lifecycle" description={`${totalUnits.toLocaleString()} serialized identities by state`} />
          <div className="p-5 sm:p-6">
            {totalUnits === 0 ? (
              <EmptyState icon="qr">Unit identities appear after an allocation is approved.</EmptyState>
            ) : (
              <SegmentMeter unit="units" segments={UNIT_STATES.map((s) => ({ key: s.key, label: s.label, value: overview.units[s.key] ?? 0, color: UNIT_COLORS[s.key] }))} />
            )}
          </div>
        </Card>
        <Card>
          <CardHeader icon="pin" title="Where checks happen" description={`By state (coarse network location) · last ${range} days`} />
          <div className="p-5 sm:p-6">
            {activity.regions.length === 0 ? (
              <EmptyState icon="pin">No location data in this range.</EmptyState>
            ) : (
              <BarList unit="checks" rows={activity.regions.map((r) => ({ key: r.region ?? "unknown", label: r.region ? stateName(r.region) : "Unknown / outside NG", value: r.n }))} />
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
