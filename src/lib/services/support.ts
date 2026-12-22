import { and, desc, eq } from "drizzle-orm";
import { schema, type Tx } from "@/db";
import { loadActor } from "../actor";
import { can, type Permission, type Scope } from "../authz";

/** Defaults used when a manufacturer has not configured its own policy. */
export const DEFAULT_POLICY = {
  spareAllowancePercent: 5,
  cameraMinSample: 50,
  cameraFailureThresholdPercent: 5,
  approvalSlaHours: 48,
  qaSlaHours: 48,
  holdSlaHours: 72,
  requireDestructionRecord: false,
};
export type Policy = typeof DEFAULT_POLICY;

export async function getPolicy(tx: Tx, manufacturerId: string): Promise<Policy> {
  const [row] = await tx.select().from(schema.manufacturerPolicies).where(eq(schema.manufacturerPolicies.manufacturerId, manufacturerId));
  if (!row) return { ...DEFAULT_POLICY };
  return {
    spareAllowancePercent: Number(row.spareAllowancePercent),
    cameraMinSample: row.cameraMinSample,
    cameraFailureThresholdPercent: Number(row.cameraFailureThresholdPercent),
    approvalSlaHours: row.approvalSlaHours,
    qaSlaHours: row.qaSlaHours,
    holdSlaHours: row.holdSlaHours,
    requireDestructionRecord: row.requireDestructionRecord,
  };
}

/**
 * Everyone who has already acted on a batch, by immutable user id. Used by every independence
 * check, so a person can never move a batch through two controls on their own.
 */
export async function batchParticipants(tx: Tx, batch: typeof schema.batches.$inferSelect) {
  const [job] = await tx.select().from(schema.printJobs).where(eq(schema.printJobs.batchId, batch.id));
  const [request] = job ? await tx.select().from(schema.approvalRequests).where(eq(schema.approvalRequests.id, job.approvalRequestId)) : [];
  const printers = job
    ? await tx.selectDistinct({ actorId: schema.productionEvents.actorId }).from(schema.productionEvents).where(eq(schema.productionEvents.printJobId, job.id))
    : [];
  const [reconciliation] = await tx.select().from(schema.reconciliations).where(eq(schema.reconciliations.batchId, batch.id));
  const [hold] = await tx
    .select()
    .from(schema.reconciliationHolds)
    .where(and(eq(schema.reconciliationHolds.batchId, batch.id), eq(schema.reconciliationHolds.status, "accepted")))
    .orderBy(desc(schema.reconciliationHolds.createdAt))
    .limit(1);
  const [lastPass] = await tx
    .select()
    .from(schema.qaInspections)
    .where(and(eq(schema.qaInspections.batchId, batch.id), eq(schema.qaInspections.outcome, "pass")))
    .orderBy(desc(schema.qaInspections.round))
    .limit(1);
  const production = [
    { userId: batch.createdBy, why: "created this batch" },
    { userId: request?.requesterId, why: "requested its identities" },
    ...printers.map((p) => ({ userId: p.actorId, why: "reported its production" })),
  ];
  return {
    job,
    request,
    /** People who produced the batch: they may not reconcile, inspect or release it. */
    production,
    /** Everyone who must be independent of the release decision. */
    release: [
      ...production,
      { userId: request?.decidedBy, why: "approved its identities" },
      { userId: reconciliation?.performedBy, why: "reconciled it" },
      { userId: hold?.reviewedBy, why: "resolved its count discrepancy" },
      { userId: lastPass?.inspectedBy, why: "performed its passing QA inspection" },
    ],
    reconciliation,
  };
}

/** Members of an organization who currently hold `permission` for `scope` (roles, grants and delegations). */
export async function permissionHolders(tx: Tx, manufacturerId: string, permission: Permission, scope: Scope) {
  const members = await tx
    .select({ userId: schema.organizationMemberships.userId })
    .from(schema.organizationMemberships)
    .where(and(eq(schema.organizationMemberships.manufacturerId, manufacturerId), eq(schema.organizationMemberships.active, true)));
  const holders: string[] = [];
  for (const m of members) {
    const actor = await loadActor(tx, m.userId, manufacturerId);
    if (actor && can(actor, permission, scope)) holders.push(actor.userId);
  }
  return holders;
}

/** In-app notification to everyone who can act, written in the same transaction as the event. */
export async function notifyHolders(
  tx: Tx,
  input: { manufacturerId: string; permission: Permission; scope: Scope; kind: string; title: string; body: string; href?: string; exclude?: (string | null | undefined)[]; also?: (string | null | undefined)[] },
) {
  const holders = await permissionHolders(tx, input.manufacturerId, input.permission, input.scope);
  const exclude = new Set(input.exclude?.filter(Boolean) as string[]);
  const recipients = [...new Set([...holders, ...((input.also?.filter(Boolean) as string[]) ?? [])])].filter((id) => !exclude.has(id));
  if (!recipients.length) return 0;
  await tx.insert(schema.notifications).values(
    recipients.map((userId) => ({ userId, manufacturerId: input.manufacturerId, kind: input.kind, title: input.title, body: input.body, href: input.href ?? null })),
  );
  return recipients.length;
}

export const RECONCILIATION_REASONS = ["label_lost", "label_miscounted", "extra_units_found", "line_counter_fault", "unreported_damage", "other"] as const;
export const QA_REASONS = ["print_quality", "seal_or_fill_defect", "packaging_defect", "wrong_artwork", "contamination_risk", "documentation_gap", "other"] as const;
export const SUSPENSION_REASONS = ["quality_investigation", "regulatory_query", "suspected_counterfeit", "distribution_issue", "other"] as const;
