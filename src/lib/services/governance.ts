import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { getDb, schema, type Tx } from "@/db";
import { appendAudit } from "../audit";
import { authorize, memberPermissions, type Actor, type Permission } from "../authz";
import { isUniqueViolation } from "../db-errors";
import { conflict, forbidden, invalid, notFound } from "../errors";
import { isPermissionKey } from "../permissions";
import { DEFAULT_POLICY, getPolicy, notifyHolders, type Policy } from "./support";

function tenantOf(actor: Actor) {
  if (!actor.membership) throw forbidden();
  return actor.membership.manufacturerId;
}
const org = (manufacturerId: string) => ({ manufacturerId });

/** Permissions that can never be delegated: delegation must not become a route to administration. */
const NON_DELEGABLE: Permission[] = ["delegation:manage", "roles:manage", "team:manage", "team:invite", "policy:manage", "org:manage"];
const MAX_DELEGATION_DAYS = 30;

async function assertActiveMember(tx: Tx, manufacturerId: string, userId: string, what: string) {
  const [m] = await tx
    .select({ id: schema.organizationMemberships.id })
    .from(schema.organizationMemberships)
    .where(and(eq(schema.organizationMemberships.userId, userId), eq(schema.organizationMemberships.manufacturerId, manufacturerId), eq(schema.organizationMemberships.active, true)));
  if (!m) throw invalid(`The ${what} must be an active member of your organization.`);
}

// ---------------------------------------------------------------- delegation

export type DelegationInput = { delegateUserId: string; permissions: string[]; factoryId?: string | null; startsAt: Date; expiresAt: Date; reason: string };

/**
 * Named, time-bound delegation, typically for small sites without enough people for every control.
 * The authoriser can only delegate permissions they hold through their own role, never to
 * themselves, never administrative permissions, and delegation never relaxes independence checks.
 */
export async function createDelegation(actor: Actor, input: DelegationInput) {
  const manufacturerId = tenantOf(actor);
  await authorize(actor, "delegation:manage", org(manufacturerId));
  const permissions = [...new Set(input.permissions)];
  if (!permissions.length || !permissions.every(isPermissionKey)) throw invalid("Choose at least one permission to delegate.");
  if (permissions.some((p) => NON_DELEGABLE.includes(p as Permission))) throw invalid("Administrative permissions cannot be delegated.");
  const own = memberPermissions(actor.membership);
  const missing = permissions.filter((p) => !own.has(p as Permission));
  if (missing.length) throw forbidden("You can only delegate permissions your own role holds.");
  if (input.delegateUserId === actor.userId) throw invalid("You cannot delegate permissions to yourself.");
  if (input.reason.trim().length < 15) throw invalid("Explain why the delegation is needed (at least 15 characters).");
  if (!(input.expiresAt > input.startsAt)) throw invalid("The delegation must end after it starts.");
  if (input.expiresAt.getTime() - input.startsAt.getTime() > MAX_DELEGATION_DAYS * 86_400_000) throw invalid(`A delegation can last at most ${MAX_DELEGATION_DAYS} days.`);
  if (input.expiresAt.getTime() <= Date.now()) throw invalid("The delegation would already have expired.");
  return getDb().transaction(async (tx) => {
    await assertActiveMember(tx, manufacturerId, input.delegateUserId, "delegate");
    if (input.factoryId) {
      const [f] = await tx.select({ id: schema.factories.id }).from(schema.factories).where(and(eq(schema.factories.id, input.factoryId), eq(schema.factories.manufacturerId, manufacturerId)));
      if (!f) throw invalid("Choose one of your factories.");
    }
    const [row] = await tx
      .insert(schema.delegations)
      .values({ manufacturerId, delegateUserId: input.delegateUserId, permissions, factoryId: input.factoryId ?? null, startsAt: input.startsAt, expiresAt: input.expiresAt, reason: input.reason.trim(), authorisedBy: actor.userId })
      .returning();
    await appendAudit(tx, { manufacturerId, actorType: "user", actorId: actor.userId, action: "delegation.create", resourceType: "delegation", resourceId: row.id, decision: "allow", detail: { delegateUserId: input.delegateUserId, permissions, factoryId: input.factoryId ?? null, startsAt: input.startsAt.toISOString(), expiresAt: input.expiresAt.toISOString(), reason: input.reason.trim() } });
    await tx.insert(schema.notifications).values({ userId: input.delegateUserId, manufacturerId, kind: "delegation_granted", title: "You have been given a temporary delegation", body: `${actor.name} delegated ${permissions.length} permission(s) until ${input.expiresAt.toUTCString()}: ${input.reason.trim()}`, href: "/app/organization/governance" });
    return row;
  });
}

export async function revokeDelegation(actor: Actor, delegationId: string) {
  const manufacturerId = tenantOf(actor);
  await authorize(actor, "delegation:manage", org(manufacturerId));
  return getDb().transaction(async (tx) => {
    const [d] = await tx.select().from(schema.delegations).where(and(eq(schema.delegations.id, delegationId), eq(schema.delegations.manufacturerId, manufacturerId))).for("update");
    if (!d) throw notFound("Delegation not found");
    if (d.revokedAt) throw conflict("This delegation was already revoked.");
    await tx.update(schema.delegations).set({ revokedAt: new Date(), revokedBy: actor.userId }).where(eq(schema.delegations.id, d.id));
    await appendAudit(tx, { manufacturerId, actorType: "user", actorId: actor.userId, action: "delegation.revoke", resourceType: "delegation", resourceId: d.id, decision: "allow", detail: { delegateUserId: d.delegateUserId } });
  });
}

// ---------------------------------------------------------------- policy & inspection profiles

export async function updatePolicy(actor: Actor, input: Partial<Policy>) {
  const manufacturerId = tenantOf(actor);
  await authorize(actor, "policy:manage", org(manufacturerId));
  const n = (v: unknown, min: number, max: number, label: string) => {
    const x = Number(v);
    if (!Number.isFinite(x) || x < min || x > max) throw invalid(`${label} must be between ${min} and ${max}.`);
    return x;
  };
  return getDb().transaction(async (tx) => {
    const before = await getPolicy(tx, manufacturerId);
    const next: Policy = {
      spareAllowancePercent: input.spareAllowancePercent === undefined ? before.spareAllowancePercent : n(input.spareAllowancePercent, 0, 10, "Spare allowance"),
      cameraMinSample: input.cameraMinSample === undefined ? before.cameraMinSample : Math.round(n(input.cameraMinSample, 1, 100000, "Minimum camera sample")),
      cameraFailureThresholdPercent: input.cameraFailureThresholdPercent === undefined ? before.cameraFailureThresholdPercent : n(input.cameraFailureThresholdPercent, 0.01, 100, "Camera failure threshold"),
      approvalSlaHours: input.approvalSlaHours === undefined ? before.approvalSlaHours : Math.round(n(input.approvalSlaHours, 1, 720, "Approval SLA")),
      qaSlaHours: input.qaSlaHours === undefined ? before.qaSlaHours : Math.round(n(input.qaSlaHours, 1, 720, "QA SLA")),
      holdSlaHours: input.holdSlaHours === undefined ? before.holdSlaHours : Math.round(n(input.holdSlaHours, 1, 720, "Hold SLA")),
      requireDestructionRecord: input.requireDestructionRecord ?? before.requireDestructionRecord,
    };
    await tx
      .insert(schema.manufacturerPolicies)
      .values({ manufacturerId, ...next, updatedBy: actor.userId, updatedAt: new Date() })
      .onConflictDoUpdate({ target: schema.manufacturerPolicies.manufacturerId, set: { ...next, updatedBy: actor.userId, updatedAt: new Date() } });
    await appendAudit(tx, { manufacturerId, actorType: "user", actorId: actor.userId, action: "policy.update", resourceType: "manufacturer", resourceId: manufacturerId, decision: "allow", detail: { before, after: next } });
    return next;
  });
}

export async function createInspectionProfile(actor: Actor, input: { name: string; samplingMethod: string; sampleSize: number; acceptanceDefects: number; appliesTo?: string; riskLevel: "low" | "medium" | "high" }) {
  const manufacturerId = tenantOf(actor);
  await authorize(actor, "policy:manage", org(manufacturerId));
  if (input.name.trim().length < 3) throw invalid("Name the profile.");
  if (input.samplingMethod.trim().length < 5) throw invalid("Describe the sampling method and the quality policy it follows.");
  if (!Number.isInteger(input.sampleSize) || input.sampleSize < 1) throw invalid("Sample size must be a whole number of at least 1.");
  if (!Number.isInteger(input.acceptanceDefects) || input.acceptanceDefects < 0) throw invalid("Acceptance number must be 0 or more.");
  if (!["low", "medium", "high"].includes(input.riskLevel)) throw invalid("Choose a risk level.");
  return getDb().transaction(async (tx) => {
    try {
      const [p] = await tx
        .insert(schema.inspectionProfiles)
        .values({ manufacturerId, name: input.name.trim(), samplingMethod: input.samplingMethod.trim(), sampleSize: input.sampleSize, acceptanceDefects: input.acceptanceDefects, appliesTo: input.appliesTo?.trim() || null, riskLevel: input.riskLevel, createdBy: actor.userId })
        .returning();
      await appendAudit(tx, { manufacturerId, actorType: "user", actorId: actor.userId, action: "inspection_profile.create", resourceType: "inspection_profile", resourceId: p.id, decision: "allow", detail: { ...input } });
      return p;
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict("A profile with this name already exists.");
      throw err;
    }
  });
}

export async function archiveInspectionProfile(actor: Actor, profileId: string) {
  const manufacturerId = tenantOf(actor);
  await authorize(actor, "policy:manage", org(manufacturerId));
  return getDb().transaction(async (tx) => {
    const rows = await tx.update(schema.inspectionProfiles).set({ active: false }).where(and(eq(schema.inspectionProfiles.id, profileId), eq(schema.inspectionProfiles.manufacturerId, manufacturerId))).returning({ id: schema.inspectionProfiles.id });
    if (!rows.length) throw notFound("Profile not found");
    await appendAudit(tx, { manufacturerId, actorType: "user", actorId: actor.userId, action: "inspection_profile.archive", resourceType: "inspection_profile", resourceId: profileId, decision: "allow" });
  });
}

// ---------------------------------------------------------------- label stock

export type StockKind = "received" | "issued" | "returned" | "destroyed" | "adjusted";

export async function stockBalance(tx: Tx, factoryId: string) {
  const [row] = await tx
    .select({
      balance: sql<number>`coalesce(sum(case when ${schema.labelStockMovements.kind} in ('received','returned') then ${schema.labelStockMovements.quantity} when ${schema.labelStockMovements.kind} in ('issued','destroyed') then -${schema.labelStockMovements.quantity} else ${schema.labelStockMovements.quantity} end), 0)::int`,
    })
    .from(schema.labelStockMovements)
    .where(eq(schema.labelStockMovements.factoryId, factoryId));
  return Number(row?.balance ?? 0);
}

/** Physical blank-label stock. Destruction needs a different witness; stock can never go negative. */
export async function recordStockMovement(actor: Actor, input: { factoryId: string; kind: StockKind; quantity: number; reference?: string; note?: string; witnessUserId?: string | null; batchId?: string | null }) {
  const manufacturerId = tenantOf(actor);
  if (!["received", "issued", "returned", "destroyed", "adjusted"].includes(input.kind)) throw invalid("Choose a movement type.");
  if (!Number.isInteger(input.quantity) || input.quantity === 0 || (input.kind !== "adjusted" && input.quantity < 0)) throw invalid("Enter a whole, non-zero quantity.");
  if (input.kind === "adjusted" && (input.note ?? "").trim().length < 10) throw invalid("Explain the stock adjustment (at least 10 characters).");
  return getDb().transaction(async (tx) => {
    const [factory] = await tx.select().from(schema.factories).where(and(eq(schema.factories.id, input.factoryId), eq(schema.factories.manufacturerId, manufacturerId)));
    if (!factory) throw notFound("Factory not found");
    await authorize(actor, "label_stock:manage", { manufacturerId, factoryId: factory.id }, { type: "factory", id: factory.id });
    if (input.kind === "destroyed") {
      if (!input.witnessUserId || input.witnessUserId === actor.userId) throw invalid("Destruction of labels needs a witness who is a different person.");
      await assertActiveMember(tx, manufacturerId, input.witnessUserId, "witness");
    }
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"label_stock:" + factory.id}))`);
    const balance = await stockBalance(tx, factory.id);
    const delta = input.kind === "received" || input.kind === "returned" ? input.quantity : input.kind === "adjusted" ? input.quantity : -input.quantity;
    if (balance + delta < 0) throw conflict(`Only ${balance.toLocaleString()} labels are in stock at ${factory.name}.`);
    const [row] = await tx
      .insert(schema.labelStockMovements)
      .values({ manufacturerId, factoryId: factory.id, kind: input.kind, quantity: input.quantity, batchId: input.batchId ?? null, reference: input.reference?.trim().slice(0, 80) || null, note: input.note?.trim() || null, recordedBy: actor.userId, witnessedBy: input.witnessUserId ?? null })
      .returning();
    await appendAudit(tx, { manufacturerId, actorType: "user", actorId: actor.userId, action: `label_stock.${input.kind}`, resourceType: "factory", resourceId: factory.id, decision: "allow", detail: { movementId: row.id, quantity: input.quantity, balanceAfter: balance + delta, witnessedBy: input.witnessUserId ?? null } });
    return { balance: balance + delta };
  });
}

// ---------------------------------------------------------------- escalations

/**
 * Escalation sweep (run on a schedule). Overdue identity approvals, QA inspections, discrepancy
 * holds and recall approvals notify the people who can act. It never approves, releases or
 * changes any state: a timeout is a reason to ask, not a decision.
 */
export async function runEscalations(now = new Date()) {
  const db = getDb();
  let sent = 0;
  const manufacturers = await db.select({ id: schema.manufacturers.id }).from(schema.manufacturers).where(eq(schema.manufacturers.operationalStatus, "active"));
  for (const m of manufacturers) {
    await db.transaction(async (tx) => {
      const policy = await getPolicy(tx, m.id);
      const once = async (kind: string, resourceId: string) => {
        const inserted = await tx.insert(schema.escalations).values({ manufacturerId: m.id, kind, resourceId, level: 1 }).onConflictDoNothing().returning({ id: schema.escalations.id });
        return inserted[0]?.id;
      };
      const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000);

      const approvals = await tx
        .select({ req: schema.approvalRequests, batch: schema.batches })
        .from(schema.approvalRequests)
        .innerJoin(schema.batches, eq(schema.batches.id, schema.approvalRequests.resourceId))
        .where(and(eq(schema.approvalRequests.manufacturerId, m.id), eq(schema.approvalRequests.status, "pending"), eq(schema.approvalRequests.action, "identity_allocation"), lt(schema.approvalRequests.createdAt, hoursAgo(policy.approvalSlaHours))));
      for (const { req, batch } of approvals) {
        const id = await once("identity_request_overdue", req.id);
        if (!id) continue;
        const n = await notifyHolders(tx, { manufacturerId: m.id, permission: "identity:allocate:approve", scope: { manufacturerId: m.id, factoryId: batch.factoryId, lineId: batch.lineId }, kind: "escalation", title: `Overdue: identity request for ${batch.lot}`, body: `Waiting more than ${policy.approvalSlaHours} hours for an independent approval.`, href: "/app/approvals", also: [req.requesterId], exclude: [] });
        await tx.update(schema.escalations).set({ notifiedCount: n }).where(eq(schema.escalations.id, id));
        sent += n;
      }

      const recallsPending = await tx
        .select({ recall: schema.recalls, batch: schema.batches })
        .from(schema.recalls)
        .innerJoin(schema.batches, eq(schema.batches.id, schema.recalls.batchId))
        .where(and(eq(schema.recalls.manufacturerId, m.id), eq(schema.recalls.status, "pending_approval"), lt(schema.recalls.createdAt, hoursAgo(1))));
      for (const { recall, batch } of recallsPending) {
        const id = await once("recall_overdue", recall.id);
        if (!id) continue;
        const n = await notifyHolders(tx, { manufacturerId: m.id, permission: "recall:approve", scope: { manufacturerId: m.id, factoryId: batch.factoryId, lineId: batch.lineId }, kind: "escalation", title: `Urgent: recall of ${batch.lot} still awaiting approval`, body: "A proposed recall has waited more than an hour. Consumers are not warned until it is approved.", href: "/app/approvals", exclude: [recall.initiatedBy] });
        await tx.update(schema.escalations).set({ notifiedCount: n }).where(eq(schema.escalations.id, id));
        sent += n;
      }

      const awaitingQa = await tx
        .select({ batch: schema.batches })
        .from(schema.batches)
        .where(and(eq(schema.batches.manufacturerId, m.id), inArray(schema.batches.status, ["reconciled", "rework"]), lt(schema.batches.updatedAt, hoursAgo(policy.qaSlaHours))));
      for (const { batch } of awaitingQa) {
        const id = await once(`qa_overdue_${batch.status}`, batch.id);
        if (!id) continue;
        const n = await notifyHolders(tx, { manufacturerId: m.id, permission: "qa:inspect", scope: { manufacturerId: m.id, factoryId: batch.factoryId, lineId: batch.lineId }, kind: "escalation", title: `Overdue: QA inspection for ${batch.lot}`, body: `Waiting more than ${policy.qaSlaHours} hours for a QA inspection.`, href: `/app/batches/${batch.id}?tab=quality` });
        await tx.update(schema.escalations).set({ notifiedCount: n }).where(eq(schema.escalations.id, id));
        sent += n;
      }

      const holds = await tx
        .select({ hold: schema.reconciliationHolds, batch: schema.batches })
        .from(schema.reconciliationHolds)
        .innerJoin(schema.batches, eq(schema.batches.id, schema.reconciliationHolds.batchId))
        .where(and(eq(schema.reconciliationHolds.manufacturerId, m.id), eq(schema.reconciliationHolds.status, "open"), lt(schema.reconciliationHolds.createdAt, hoursAgo(policy.holdSlaHours))));
      for (const { hold, batch } of holds) {
        const id = await once("hold_overdue", hold.id);
        if (!id) continue;
        const n = await notifyHolders(tx, { manufacturerId: m.id, permission: "batch:hold_resolve", scope: { manufacturerId: m.id, factoryId: batch.factoryId, lineId: batch.lineId }, kind: "escalation", title: `Overdue: ${batch.lot} has been on hold`, body: `A count discrepancy has been open more than ${policy.holdSlaHours} hours.`, href: `/app/batches/${batch.id}?tab=quality`, exclude: [hold.raisedBy] });
        await tx.update(schema.escalations).set({ notifiedCount: n }).where(eq(schema.escalations.id, id));
        sent += n;
      }
    });
  }
  return { notified: sent };
}

export { DEFAULT_POLICY };
