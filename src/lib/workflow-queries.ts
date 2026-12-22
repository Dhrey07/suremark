import "server-only";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import type { Actor } from "./authz";
import { batchParticipants, getPolicy } from "./services/support";

/**
 * Workflow evidence for one batch: holds, inspections, decisions, print runs, destruction and
 * custody records, plus which controls the viewer is disqualified from (so the UI can explain).
 * Call only after getBatchDetail has authorized the viewer for this batch.
 */
export async function getBatchWorkflow(actor: Actor, batchId: string, cartonId?: string) {
  const db = getDb();
  const [batch] = await db.select().from(s.batches).where(eq(s.batches.id, batchId));
  const m = actor.membership!;
  const [policy, holds, inspections, decisions, members, profiles, destructions, rejectedUnits, custody, aggregation] = await Promise.all([
    db.transaction((tx) => getPolicy(tx, batch.manufacturerId)),
    db.select().from(s.reconciliationHolds).where(eq(s.reconciliationHolds.batchId, batchId)).orderBy(desc(s.reconciliationHolds.createdAt)),
    db.select().from(s.qaInspections).where(eq(s.qaInspections.batchId, batchId)).orderBy(desc(s.qaInspections.round)),
    db.select().from(s.qaDecisions).where(eq(s.qaDecisions.batchId, batchId)).orderBy(desc(s.qaDecisions.createdAt)),
    db
      .select({ id: s.users.id, name: s.users.name })
      .from(s.organizationMemberships)
      .innerJoin(s.users, eq(s.users.id, s.organizationMemberships.userId))
      .where(and(eq(s.organizationMemberships.manufacturerId, m.manufacturerId), eq(s.organizationMemberships.active, true)))
      .orderBy(asc(s.users.name)),
    db.select().from(s.inspectionProfiles).where(and(eq(s.inspectionProfiles.manufacturerId, m.manufacturerId), eq(s.inspectionProfiles.active, true))).orderBy(asc(s.inspectionProfiles.name)),
    db
      .select({ d: s.labelDestructions, labelIndex: s.units.labelIndex })
      .from(s.labelDestructions)
      .innerJoin(s.units, eq(s.units.id, s.labelDestructions.unitId))
      .where(eq(s.labelDestructions.batchId, batchId))
      .orderBy(asc(s.units.labelIndex)),
    db
      .select({ labelIndex: s.units.labelIndex })
      .from(s.units)
      .leftJoin(s.labelDestructions, eq(s.labelDestructions.unitId, s.units.id))
      .where(and(eq(s.units.batchId, batchId), eq(s.units.state, "REJECTED"), isNull(s.labelDestructions.id)))
      .orderBy(asc(s.units.labelIndex))
      .limit(200),
    db
      .select({ e: s.custodyEvents, cartonCode: s.cartons.code })
      .from(s.custodyEvents)
      .leftJoin(s.cartons, eq(s.cartons.id, s.custodyEvents.cartonId))
      .where(eq(s.custodyEvents.batchId, batchId))
      .orderBy(desc(s.custodyEvents.occurredAt))
      .limit(100),
    cartonId
      ? db
          .select({ e: s.cartonAggregationEvents, labelIndex: s.units.labelIndex })
          .from(s.cartonAggregationEvents)
          .leftJoin(s.units, eq(s.units.id, s.cartonAggregationEvents.unitId))
          .where(eq(s.cartonAggregationEvents.cartonId, cartonId))
          .orderBy(desc(s.cartonAggregationEvents.createdAt))
          .limit(60)
      : Promise.resolve([]),
  ]);
  const [job] = await db.select().from(s.printJobs).where(eq(s.printJobs.batchId, batchId));
  const runs = job ? await db.select().from(s.printRuns).where(eq(s.printRuns.printJobId, job.id)).orderBy(desc(s.printRuns.runNo)) : [];
  const replacements = job ? await db.select().from(s.labelReplacements).where(eq(s.labelReplacements.printJobId, job.id)) : [];
  const people = await db.transaction((tx) => batchParticipants(tx, batch));
  const blockedBy = (list: { userId: string | null | undefined; why: string }[]) => list.find((p) => p.userId && p.userId === actor.userId)?.why ?? null;
  const lastSuspend = decisions.find((d) => d.decision === "suspend");
  const lastFail = inspections.find((i) => i.outcome === "fail");
  const openHold = holds.find((h) => h.status === "open");
  const extraNames = [...new Set([...holds.flatMap((h) => [h.raisedBy, h.reviewedBy]), ...inspections.map((i) => i.inspectedBy), ...decisions.map((d) => d.decidedBy), ...runs.flatMap((r) => [r.startedBy, r.decidedBy]), ...custody.map((c) => c.e.recordedBy)].filter(Boolean) as string[])];
  const missing = extraNames.filter((id) => !members.some((mm) => mm.id === id));
  const others = missing.length ? await db.select({ id: s.users.id, name: s.users.name }).from(s.users).where(inArray(s.users.id, missing)) : [];
  const name = Object.fromEntries([...members, ...others].map((u) => [u.id, u.name]));
  return {
    policy,
    holds,
    openHold,
    inspections,
    decisions,
    members,
    profiles,
    destructions,
    rejectedUndestroyed: rejectedUnits.map((u) => u.labelIndex),
    custody,
    aggregation,
    runs,
    replacements,
    name,
    blocked: {
      reconcile: blockedBy(people.production),
      inspect: blockedBy(people.production),
      passAfterFail: lastFail && lastFail.inspectedBy === actor.userId ? "failed the previous inspection" : null,
      release: blockedBy(people.release),
      resolveHold: openHold ? blockedBy([{ userId: openHold.raisedBy, why: "raised this discrepancy" }, ...people.production]) : null,
      liftSuspension: lastSuspend?.decidedBy === actor.userId ? "suspended this batch" : null,
      decideRun: runs[0] && (runs[0].status === "held" || runs[0].status === "interrupted") && runs[0].startedBy === actor.userId ? "operated the stopped run" : null,
    },
  };
}
export type BatchWorkflow = Awaited<ReturnType<typeof getBatchWorkflow>>;
