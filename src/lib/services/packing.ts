import { and, desc, eq, gt, inArray, notInArray, sql } from "drizzle-orm";
import { getDb, schema, type Tx } from "@/db";
import { CUSTODY_KINDS, type CustodyKind } from "@/db/schema";
import { appendAudit } from "../audit";
import { authorize, type Actor, type Scope } from "../authz";
import { conflict, forbidden, invalid, notFound } from "../errors";

/** States in which a unit can still be packed (it exists physically and is not retired). */
const PACKABLE = ["PRINTED_PENDING", "ON_HOLD", "QA_PENDING", "REWORK", "ACTIVE"] as const;
const RETIRED = ["REJECTED", "VOIDED"] as const;

function tenantOf(actor: Actor) {
  if (!actor.membership) throw forbidden();
  return actor.membership.manufacturerId;
}

async function loadCarton(tx: Tx, actor: Actor, cartonId: string) {
  const [row] = await tx
    .select({ carton: schema.cartons, batch: schema.batches })
    .from(schema.cartons)
    .innerJoin(schema.batches, eq(schema.batches.id, schema.cartons.batchId))
    .where(and(eq(schema.cartons.id, cartonId), eq(schema.cartons.manufacturerId, tenantOf(actor))))
    .for("update", { of: schema.cartons });
  if (!row) throw notFound("Carton not found");
  const scope: Scope = { manufacturerId: row.batch.manufacturerId, factoryId: row.batch.factoryId, lineId: row.batch.lineId };
  return { ...row, scope };
}

/** Units scanned into a carton since it was last unsealed (the current packing session). */
async function scannedSinceUnseal(tx: Tx, cartonId: string) {
  const [lastUnseal] = await tx
    .select({ at: schema.cartonAggregationEvents.createdAt })
    .from(schema.cartonAggregationEvents)
    .where(and(eq(schema.cartonAggregationEvents.cartonId, cartonId), eq(schema.cartonAggregationEvents.action, "unseal")))
    .orderBy(desc(schema.cartonAggregationEvents.createdAt))
    .limit(1);
  const rows = await tx
    .selectDistinct({ unitId: schema.cartonAggregationEvents.unitId })
    .from(schema.cartonAggregationEvents)
    .where(
      and(
        eq(schema.cartonAggregationEvents.cartonId, cartonId),
        inArray(schema.cartonAggregationEvents.action, ["scan", "move_in"]),
        lastUnseal ? gt(schema.cartonAggregationEvents.createdAt, lastUnseal.at) : undefined,
      ),
    );
  return new Set(rows.map((r) => r.unitId).filter(Boolean) as string[]);
}

/**
 * Scan a unit into a carton. The unit must belong to the same batch and product. A unit already in
 * a different, unsealed carton can be moved only with a reason; a unit in a sealed carton cannot
 * move until that carton is unsealed. A unit can never belong to two cartons.
 */
export async function scanUnitIntoCarton(actor: Actor, cartonId: string, unitId: string, moveReason?: string) {
  return getDb().transaction(async (tx) => {
    const { carton, batch, scope } = await loadCarton(tx, actor, cartonId);
    await authorize(actor, "carton:aggregate", scope, { type: "carton", id: carton.id });
    if (carton.sealedAt) throw conflict(`Carton ${carton.code} is sealed. Unseal it with a reason before changing its contents.`);
    if (carton.status === "voided" || carton.status === "recalled") throw conflict(`Carton ${carton.code} is ${carton.status} and cannot be packed.`);
    const [unit] = await tx.select().from(schema.units).where(and(eq(schema.units.id, unitId), eq(schema.units.manufacturerId, carton.manufacturerId))).for("update");
    if (!unit) throw notFound("Unit not found");
    if (unit.batchId !== carton.batchId || unit.productId !== carton.productId) throw invalid("This unit belongs to a different batch or product and cannot go in this carton.");
    if (!(PACKABLE as readonly string[]).includes(unit.state)) throw conflict(`Unit #${unit.labelIndex} is ${unit.state.toLowerCase().replace("_", " ")} and cannot be packed.`);

    if (unit.cartonId && unit.cartonId !== carton.id) {
      const [current] = await tx.select().from(schema.cartons).where(eq(schema.cartons.id, unit.cartonId)).for("update");
      if (current?.sealedAt) throw conflict(`Unit #${unit.labelIndex} is in sealed carton ${current.code}. Unseal that carton first.`);
      if (!moveReason || moveReason.trim().length < 5) throw invalid(`Unit #${unit.labelIndex} is assigned to carton ${current?.code}. Give a reason to move it.`);
    }
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.units)
      .where(and(eq(schema.units.cartonId, carton.id), notInArray(schema.units.state, [...RETIRED]), sql`${schema.units.id} <> ${unit.id}`));
    if (unit.cartonId !== carton.id && n >= carton.expectedUnits) throw conflict(`Carton ${carton.code} already holds its ${carton.expectedUnits} units.`);

    if (unit.cartonId !== carton.id) {
      const from = unit.cartonId;
      await tx.update(schema.units).set({ cartonId: carton.id }).where(eq(schema.units.id, unit.id));
      if (from) await tx.insert(schema.cartonAggregationEvents).values({ manufacturerId: carton.manufacturerId, cartonId: from, unitId: unit.id, action: "move_out", reason: moveReason!.trim(), actorId: actor.userId });
      await tx.insert(schema.cartonAggregationEvents).values({ manufacturerId: carton.manufacturerId, cartonId: carton.id, unitId: unit.id, action: "move_in", reason: moveReason?.trim() || null, actorId: actor.userId });
      await appendAudit(tx, { manufacturerId: carton.manufacturerId, actorType: "user", actorId: actor.userId, action: "carton.move_unit", resourceType: "unit", resourceId: unit.id, decision: "allow", detail: { from, to: carton.id, reason: moveReason?.trim() ?? null, batchId: batch.id } });
    } else {
      await tx.insert(schema.cartonAggregationEvents).values({ manufacturerId: carton.manufacturerId, cartonId: carton.id, unitId: unit.id, action: "scan", actorId: actor.userId });
    }
    return { cartonCode: carton.code, labelIndex: unit.labelIndex };
  });
}

/** Seal: every unit currently assigned to the carton must have been scanned in this session. */
export async function sealCarton(actor: Actor, cartonId: string) {
  return getDb().transaction(async (tx) => {
    const { carton, scope } = await loadCarton(tx, actor, cartonId);
    await authorize(actor, "carton:aggregate", scope, { type: "carton", id: carton.id });
    if (carton.sealedAt) throw conflict(`Carton ${carton.code} is already sealed.`);
    const contents = await tx
      .select({ id: schema.units.id, labelIndex: schema.units.labelIndex })
      .from(schema.units)
      .where(and(eq(schema.units.cartonId, carton.id), notInArray(schema.units.state, [...RETIRED])));
    if (!contents.length) throw conflict("An empty carton cannot be sealed.");
    const scanned = await scannedSinceUnseal(tx, carton.id);
    const missing = contents.filter((u) => !scanned.has(u.id));
    if (missing.length) {
      throw conflict(`Scan every unit before sealing. ${missing.length} unit(s) not scanned: ${missing.slice(0, 8).map((u) => `#${u.labelIndex}`).join(", ")}${missing.length > 8 ? "…" : ""}.`);
    }
    const now = new Date();
    await tx.update(schema.cartons).set({ sealedAt: now, sealedBy: actor.userId }).where(eq(schema.cartons.id, carton.id));
    await tx.insert(schema.cartonAggregationEvents).values({ manufacturerId: carton.manufacturerId, cartonId: carton.id, action: "seal", actorId: actor.userId });
    await appendAudit(tx, { manufacturerId: carton.manufacturerId, actorType: "user", actorId: actor.userId, action: "carton.seal", resourceType: "carton", resourceId: carton.id, decision: "allow", detail: { units: contents.length } });
    return { units: contents.length };
  });
}

/** Controlled disaggregation: unsealing always needs a reason and is recorded. */
export async function unsealCarton(actor: Actor, cartonId: string, reason: string) {
  if (reason.trim().length < 5) throw invalid("Give a reason for unsealing (at least 5 characters).");
  return getDb().transaction(async (tx) => {
    const { carton, scope } = await loadCarton(tx, actor, cartonId);
    await authorize(actor, "carton:aggregate", scope, { type: "carton", id: carton.id });
    if (!carton.sealedAt) throw conflict(`Carton ${carton.code} is not sealed.`);
    await tx.update(schema.cartons).set({ sealedAt: null, sealedBy: null }).where(eq(schema.cartons.id, carton.id));
    await tx.insert(schema.cartonAggregationEvents).values({ manufacturerId: carton.manufacturerId, cartonId: carton.id, action: "unseal", reason: reason.trim(), actorId: actor.userId });
    await appendAudit(tx, { manufacturerId: carton.manufacturerId, actorType: "user", actorId: actor.userId, action: "carton.unseal", resourceType: "carton", resourceId: carton.id, decision: "allow", detail: { reason: reason.trim() } });
  });
}

const DISPATCH_KINDS: CustodyKind[] = ["dispatch_prepared", "shipment_created", "dispatched"];

export type CustodyInput = {
  kind: CustodyKind;
  cartonId?: string | null;
  unitId?: string | null;
  origin?: string;
  destination?: string;
  reference?: string;
  documentRef?: string;
  /** confirmed = the item was physically scanned; claimed = reported without a scan. */
  custody: "confirmed" | "claimed";
  occurredAt?: Date;
};

/**
 * Distribution event for a released carton or unit. Dispatch requires a sealed carton. Confirmed
 * custody (a physical scan) is kept distinct from an unverified location claim.
 */
export async function recordCustodyEvent(actor: Actor, batchId: string, input: CustodyInput) {
  if (!(CUSTODY_KINDS as readonly string[]).includes(input.kind)) throw invalid("Choose an event type.");
  if (!input.cartonId && !input.unitId) throw invalid("Choose a carton or a unit.");
  if (input.custody !== "confirmed" && input.custody !== "claimed") throw invalid("Say whether custody was confirmed by a scan.");
  const occurredAt = input.occurredAt ?? new Date();
  if (Number.isNaN(occurredAt.getTime()) || occurredAt.getTime() > Date.now() + 5 * 60_000) throw invalid("The event time cannot be in the future.");
  return getDb().transaction(async (tx) => {
    const [batch] = await tx.select().from(schema.batches).where(and(eq(schema.batches.id, batchId), eq(schema.batches.manufacturerId, tenantOf(actor))));
    if (!batch) throw notFound("Batch not found");
    const scope: Scope = { manufacturerId: batch.manufacturerId, factoryId: batch.factoryId, lineId: batch.lineId };
    await authorize(actor, "distribution:record", scope, { type: "batch", id: batch.id });
    const returnsOnly = input.kind === "return" || input.kind === "damaged";
    if (!["released", "suspended", "recalled"].includes(batch.status) || (batch.status !== "released" && !returnsOnly)) {
      throw conflict("Only released products can move through distribution. Returns and damage can also be recorded for suspended or recalled batches.");
    }
    if (input.cartonId) {
      const [carton] = await tx.select().from(schema.cartons).where(and(eq(schema.cartons.id, input.cartonId), eq(schema.cartons.batchId, batch.id)));
      if (!carton) throw invalid("That carton is not part of this batch.");
      if (DISPATCH_KINDS.includes(input.kind) && !carton.sealedAt) throw conflict(`Seal carton ${carton.code} before it is dispatched.`);
    }
    if (input.unitId) {
      const [unit] = await tx.select({ id: schema.units.id }).from(schema.units).where(and(eq(schema.units.id, input.unitId), eq(schema.units.batchId, batch.id)));
      if (!unit) throw invalid("That unit is not part of this batch.");
    }
    const [event] = await tx
      .insert(schema.custodyEvents)
      .values({
        manufacturerId: batch.manufacturerId,
        batchId: batch.id,
        cartonId: input.cartonId ?? null,
        unitId: input.unitId ?? null,
        kind: input.kind,
        origin: input.origin?.trim() || null,
        destination: input.destination?.trim() || null,
        reference: input.reference?.trim().slice(0, 80) || null,
        documentRef: input.documentRef?.trim() || null,
        custody: input.custody,
        recordedBy: actor.userId,
        occurredAt,
      })
      .returning();
    await appendAudit(tx, { manufacturerId: batch.manufacturerId, actorType: "user", actorId: actor.userId, action: `custody.${input.kind}`, resourceType: input.cartonId ? "carton" : "unit", resourceId: (input.cartonId ?? input.unitId)!, decision: "allow", detail: { custodyEventId: event.id, custody: input.custody, origin: event.origin, destination: event.destination, reference: event.reference } });
    return event;
  });
}
