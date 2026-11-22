import Link from "next/link";
import { Icon } from "@/components/icons";
import { BatchStatus } from "@/components/status";
import { ButtonLink, Card, cx, EmptyState, PageHeader, Table, Tabs, Td } from "@/components/ui";
import { can } from "@/lib/authz";
import { formatDate } from "@/lib/dates";
import { listBatches } from "@/lib/queries";
import { requireActor } from "@/lib/session";

const STAGES = [
  { key: "all", label: "All" },
  { key: "draft", label: "Draft" },
  { key: "allocation_pending", label: "Awaiting approval" },
  { key: "allocated", label: "Printing" },
  { key: "reconciled", label: "QA review" },
  { key: "released", label: "Released" },
  { key: "recalled", label: "Recalled" },
];
const ORDER = ["draft", "allocation_pending", "allocated", "reconciled", "released"];

function MiniLifecycle({ status }: { status: string }) {
  const idx = status === "recalled" ? ORDER.length - 1 : ORDER.indexOf(status);
  return (
    <span className="flex items-center gap-1" aria-hidden>
      {ORDER.map((s, i) => (
        <span key={s} className={cx("h-1.5 w-4 rounded-full", i <= idx ? (status === "recalled" ? "bg-red-500" : status === "released" ? "bg-emerald-500" : "bg-brand-500") : "bg-navy-100")} />
      ))}
    </span>
  );
}

export default async function BatchesPage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const [actor, sp] = await Promise.all([requireActor(), searchParams]);
  const batches = await listBatches(actor);
  const stage = STAGES.some((s) => s.key === sp.stage) ? sp.stage! : "all";
  const rows = stage === "all" ? batches : batches.filter((b) => b.status === stage);
  const count = (k: string) => (k === "all" ? batches.length : batches.filter((b) => b.status === k).length);
  return (
    <>
      <PageHeader
        eyebrow="Product management"
        title="Batches"
        description="Follow each production batch from setup and identity allocation through printing, quality review and release."
        action={can(actor, "batch:create") && <ButtonLink href="/app/batches/new" icon="plus">Start production run</ButtonLink>}
      />
      <Tabs label="Batch stage" active={stage} items={STAGES.map((s) => ({ key: s.key, label: s.label, href: s.key === "all" ? "/app/batches" : `?stage=${s.key}`, count: count(s.key) }))} />
      <Card>
        {rows.length === 0 ? (
          <EmptyState icon="layers" title={batches.length ? "Nothing at this stage" : "No batches yet"}>
            {batches.length ? "No batches in your scope are currently at this stage." : "No production runs in your assigned sites yet."}
          </EmptyState>
        ) : (
          <Table head={["Batch", "Product", "Site / line", "Planned units", "Lifecycle", "Status", "Expiry"]}>
            {rows.map((b) => (
              <tr key={b.id}>
                <Td>
                  <Link href={`/app/batches/${b.id}`} className="group inline-flex items-center gap-2 whitespace-nowrap font-mono text-[13px] font-semibold text-brand-700 hover:text-brand-900">
                    {b.lot} <Icon name="arrowRight" className="size-3.5 opacity-0 transition group-hover:opacity-100" />
                  </Link>
                  <div className="mt-0.5 text-xs text-navy-400">Created {formatDate(b.createdAt)}</div>
                </Td>
                <Td><span className="font-medium text-navy-900">{b.productName}</span> <span className="text-navy-400">{b.productStrength}</span><div className="font-mono text-xs text-navy-400">{b.productAlias}</div></Td>
                <Td className="text-navy-500">{b.factoryName}<div className="text-xs text-navy-400">{b.lineName}</div></Td>
                <Td className="tabular font-medium text-navy-900">{b.plannedQuantity.toLocaleString()}</Td>
                <Td><MiniLifecycle status={b.status} /></Td>
                <Td><BatchStatus status={b.status} /></Td>
                <Td className="tabular whitespace-nowrap">{formatDate(b.expiryDate)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
