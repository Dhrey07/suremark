import { count, desc, eq, ne } from "drizzle-orm";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, buttonClass, Card, CardHeader, EmptyState, inputClass, MetricCard, Notice, PageHeader, Table, Td } from "@/components/ui";
import { getDb, schema } from "@/db";
import { formatDate } from "@/lib/dates";
import { env } from "@/lib/env";
import { stateName } from "@/lib/geo";
import { requireActor } from "@/lib/session";
import { governManufacturerAction, resendAdministratorInvitationAction, resetDemoAction, reviewManufacturerAction, reviewProductAction, updateDemoRequestAction } from "./actions";
import { listAdministratorInvitations, listDemoRequests } from "@/lib/services/organization";
import { ButtonLink } from "@/components/ui";
import { formatDateTime } from "@/lib/dates";

function Decide({ action, field, id, approveLabel }: { action: typeof reviewManufacturerAction; field: string; id: string; approveLabel: string }) {
  return (
    <ActionForm action={action} className="flex flex-wrap gap-2">
      <input type="hidden" name={field} value={id} />
      <button name="decision" value="approve" className={buttonClass("accent", "sm")}>
        {approveLabel}
      </button>
      <button name="decision" value="reject" className={buttonClass("secondary", "sm")}>
        Reject
      </button>
    </ActionForm>
  );
}

export default async function PlatformPage() {
  const actor = await requireActor("/admin/login");
  const db = getDb();
  const [manufacturers, pendingProducts, manufacturerStats, productStats, unitStats, verificationStats, riskStats, recallStats] = await Promise.all([
    db.select().from(schema.manufacturers).orderBy(desc(schema.manufacturers.createdAt)),
    db
      .select({ p: schema.products, m: schema.manufacturers.legalName })
      .from(schema.products)
      .innerJoin(schema.manufacturers, eq(schema.manufacturers.id, schema.products.manufacturerId))
      .where(eq(schema.products.status, "pending")),
    db.select({ status: schema.manufacturers.kybStatus, n: count() }).from(schema.manufacturers).groupBy(schema.manufacturers.kybStatus),
    db.select({ n: count() }).from(schema.products),
    db.select({ state: schema.units.state, n: count() }).from(schema.units).groupBy(schema.units.state),
    db.select({ n: count() }).from(schema.verificationEvents),
    db.select({ n: count() }).from(schema.riskCases).where(ne(schema.riskCases.status, "closed")),
    db.select({ n: count() }).from(schema.recalls).where(eq(schema.recalls.status, "active")),
  ]);
  const [demoRequests, adminInvites] = await Promise.all([listDemoRequests(actor), listAdministratorInvitations(actor)]);
  const manufacturerCounts = Object.fromEntries(manufacturerStats.map((row) => [row.status, Number(row.n)]));
  const unitCounts = Object.fromEntries(unitStats.map((row) => [row.state, Number(row.n)]));
  const totalManufacturers = Object.values(manufacturerCounts).reduce((sum, value) => sum + value, 0);
  const totalUnits = Object.values(unitCounts).reduce((sum, value) => sum + value, 0);
  return (
    <>
      <PageHeader
        eyebrow="Trust network"
        title={`Good morning, ${actor.name.split(" ")[0]}.`}
        description="Review organizations, watch identity activity and act on trust signals across the network."
        action={<ButtonLink href="/admin/provision" icon="plus">Provision manufacturer</ButtonLink>}
      />
      <div className="space-y-6">
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr_1fr] [&>*]:min-w-0">
          <MetricCard tone="dark" icon="shield" label="Product identities protected" value={totalUnits.toLocaleString()} hint={<><b className="text-signal-300">{(unitCounts.ACTIVE ?? 0).toLocaleString()}</b> released · <b className="text-white">{Number(verificationStats[0]?.n ?? 0).toLocaleString()}</b> checks</>} />
          <MetricCard icon="building" label="Organizations in the network" value={totalManufacturers.toLocaleString()} hint={`${manufacturerCounts.approved ?? 0} approved · ${manufacturerCounts.pending ?? 0} awaiting review`} />
          <MetricCard icon="alert" label="Attention required" value={Number(riskStats[0]?.n ?? 0).toLocaleString()} hint={`${Number(recallStats[0]?.n ?? 0)} active recalls · ${Number(productStats[0]?.n ?? 0)} registered products`} />
        </div>
        <Card id="demo-requests" className="scroll-mt-24">
          <CardHeader icon="users" title="Demo requests" description="Prospective manufacturers who booked a demo. Provision an organization once business verification is complete." />
          {demoRequests.length === 0 ? (
            <EmptyState icon="users" title="No demo requests yet">Requests from the public Book a demo page appear here.</EmptyState>
          ) : (
            <Table head={["Contact", "Company", "Industry and goal", "Received", "Status", ""]}>
              {demoRequests.map((r) => (
                <tr key={r.id}>
                  <Td><div className="font-medium text-navy-900">{r.name}</div><div className="text-xs text-navy-400">{r.email}{r.jobTitle ? ` · ${r.jobTitle}` : ""}</div></Td>
                  <Td>{r.company}<div className="text-xs text-navy-400">{r.country ?? ""}</div>{r.message && <div className="mt-1 max-w-xs text-xs text-navy-500">{r.message}</div>}</Td>
                  <Td>{r.industry ?? "Not stated"}{r.companySize && <div className="text-xs text-navy-400">{r.companySize}</div>}{r.objective && <div className="mt-1 text-xs text-navy-500">{r.objective}</div>}</Td>
                  <Td className="whitespace-nowrap">{formatDateTime(r.createdAt)}</Td>
                  <Td><Badge tone={r.status === "new" ? "blue" : r.status === "contacted" ? "amber" : "neutral"}>{r.status}</Badge></Td>
                  <Td>
                    {r.status !== "closed" && (
                      <ActionForm action={updateDemoRequestAction} className="flex gap-2">
                        <input type="hidden" name="id" value={r.id} />
                        {r.status === "new" && <button name="status" value="contacted" className={buttonClass("secondary", "sm")}>Mark contacted</button>}
                        <button name="status" value="closed" className={buttonClass("ghost", "sm")}>Close</button>
                      </ActionForm>
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        <Card>
          <CardHeader icon="key" title="Administrator activations" description="Initial administrator invitations for provisioned organizations." />
          {adminInvites.length === 0 ? (
            <EmptyState icon="key">No organizations have been provisioned through invitations yet.</EmptyState>
          ) : (
            <Table head={["Organization", "Administrator", "Status", "Expires", ""]}>
              {adminInvites.map(({ i, org }) => {
                const status = i.status === "pending" && i.expiresAt < new Date() ? "expired" : i.status;
                return (
                  <tr key={i.id}>
                    <Td className="font-medium text-navy-900">{org}</Td>
                    <Td>{i.name}<div className="text-xs text-navy-400">{i.email}</div></Td>
                    <Td><Badge tone={status === "accepted" ? "green" : status === "pending" ? "blue" : "amber"}>{status}</Badge></Td>
                    <Td className="whitespace-nowrap">{status === "accepted" ? "Activated" : formatDateTime(i.expiresAt)}</Td>
                    <Td>
                      {(status === "pending" || status === "expired") && (
                        <ActionForm action={resendAdministratorInvitationAction}>
                          <input type="hidden" name="invitationId" value={i.id} />
                          <SubmitButton variant="secondary" size="sm" pendingText="Sending…">Resend link</SubmitButton>
                        </ActionForm>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
        <Card>
          <CardHeader icon="network" title="Manufacturer network" description="Review onboarding, monitor standing and manage access to the identity network." />
          <Table head={["Organisation", "RC number", "Sector", "HQ", "Applied", "Status", ""]}>
            {manufacturers.map((m) => (
              <tr key={m.id}>
                <Td>
                  <div className="font-medium text-navy-900">{m.legalName}</div>
                  <div className="font-mono text-xs text-navy-400">{m.alias}</div>
                </Td>
                <Td className="font-mono text-xs">{m.rcNumber}</Td>
                <Td>{m.sector}</Td>
                <Td>{stateName(m.hqState)}</Td>
                <Td className="whitespace-nowrap">{formatDate(m.createdAt)}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1"><Badge tone={m.kybStatus === "approved" ? "green" : m.kybStatus === "pending" ? "amber" : "red"}>{m.kybStatus}</Badge>
                  {m.kybStatus === "approved" && <Badge tone={m.operationalStatus === "active" ? "green" : "red"}>{m.operationalStatus}</Badge>}</div>
                </Td>
                <Td>{m.kybStatus === "pending" ? <Decide action={reviewManufacturerAction} field="manufacturerId" id={m.id} approveLabel="Approve" /> : m.kybStatus === "approved" ? (
                  <ActionForm action={governManufacturerAction} className="flex min-w-64 flex-wrap gap-2">
                    <input type="hidden" name="manufacturerId" value={m.id} />
                    <input name="reason" required minLength={10} aria-label="Governance reason" placeholder="Reason (minimum 10 characters)" className={`${inputClass} min-h-9 min-w-48 flex-1 py-1.5`} />
                    <button name="operation" value={m.operationalStatus === "active" ? "suspend" : "reactivate"} className={buttonClass(m.operationalStatus === "active" ? "danger" : "accent", "sm")}>{m.operationalStatus === "active" ? "Suspend" : "Reactivate"}</button>
                  </ActionForm>
                ) : null}</Td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card>
          <CardHeader icon="product" title="Product claims awaiting review" description="Confirms the manufacturer owns or is authorised for the product and its registration." />
          {pendingProducts.length === 0 ? (
            <EmptyState icon="check" title="Nothing to review">No products awaiting review.</EmptyState>
          ) : (
            <Table head={["Product", "Manufacturer", "Registration no.", "GTIN", ""]}>
              {pendingProducts.map(({ p, m }) => (
                <tr key={p.id}>
                  <Td>
                    <div className="font-medium text-navy-900">{p.name} {p.strength}</div>
                    <div className="text-xs text-navy-400">{p.alias} · {p.dosageForm} · {p.packSize}</div>
                  </Td>
                  <Td>{m}</Td>
                  <Td className="font-mono text-xs">{p.nafdacRegNo ?? "Not given"}</Td>
                  <Td className="font-mono text-xs">{p.gtin ?? "Not given"}</Td>
                  <Td><Decide action={reviewProductAction} field="productId" id={p.id} approveLabel="Approve" /></Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        {env.demoMode && (
          <Card>
            <CardHeader icon="settings" title="Demo controls" />
            <div className="space-y-3 p-5">
              <Notice tone="amber">
                Resets the whole demo to its starting state: erases all data, including anything created during a walkthrough, and signs everyone out.
              </Notice>
              <ActionForm action={resetDemoAction}>
                <SubmitButton variant="danger" pendingText="Resetting (about 10 seconds)…">Reset demo data</SubmitButton>
              </ActionForm>
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
