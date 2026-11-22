import Link from "next/link";
import { Badge, Card, EmptyState, PageHeader, Table, Td } from "@/components/ui";
import { formatDateTime } from "@/lib/dates";
import { operatorJobs } from "@/lib/queries";
import { requireActor } from "@/lib/session";

export default async function LineJobsPage() {
  const actor = await requireActor();
  const jobs = await operatorJobs(actor);
  return (
    <>
      <PageHeader eyebrow="Operations" title="Printing & reconciliation" description="Print jobs for the production lines you are assigned to. Reconciliation and QA release continue on each batch." />
      <Card>
        {jobs.length === 0 ? (
          <EmptyState icon="printer" title="No print jobs">No print jobs on your lines.</EmptyState>
        ) : (
          <Table head={["Batch", "Product", "Line", "Labels", "Status", "Created"]}>
            {jobs.map(({ job, batch, product, line }) => (
              <tr key={job.id} className="hover:bg-navy-50">
                <Td>
                  <Link href={`/app/print-jobs/${job.id}`} className="whitespace-nowrap font-mono text-[13px] font-semibold text-brand-700 hover:text-brand-900">{batch.lot}</Link>
                </Td>
                <Td>{product.name} {product.strength}</Td>
                <Td>{line.name}</Td>
                <Td className="tabular">{job.quantity.toLocaleString()}</Td>
                <Td>
                  <Badge tone={job.status === "completed" ? "neutral" : job.status === "in_progress" ? "blue" : "amber"}>
                    {job.status === "in_progress" ? "In progress" : job.status === "ready" ? "Ready" : "Completed"}
                  </Badge>
                </Td>
                <Td className="whitespace-nowrap text-navy-500">{formatDateTime(job.createdAt)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
