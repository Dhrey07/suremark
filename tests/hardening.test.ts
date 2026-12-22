import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb, schema } from "@/db";
import { verifyAuditChain } from "@/lib/audit";
import { loadActor } from "@/lib/actor";
import { DomainError } from "@/lib/errors";
import {
  createBatch,
  decideAllocation,
  decideQuarantine,
  decideStoppedRun,
  finishPrintJob,
  getPrintLabels,
  liftSuspension,
  reconcileBatch,
  recordDestruction,
  recordInspection,
  refuseRelease,
  releaseBatch,
  replaceLabel,
  reportInterruption,
  reportProductionEvents,
  requestAllocation,
  resolveHold,
  runLineSimulation,
  startPrintJob,
  suspendBatch,
  unitStateCounts,
} from "@/lib/services/production";
import { createDelegation, recordStockMovement, revokeDelegation, runEscalations, updatePolicy } from "@/lib/services/governance";
import { recordCustodyEvent, scanUnitIntoCarton, sealCarton, unsealCarton } from "@/lib/services/packing";
import { decideRecall, initiateRecall } from "@/lib/services/recalls";
import { verifyCode } from "@/lib/verify";
import { handleUssd } from "@/lib/ussd";
import { makeTenant, resetDb } from "./fixtures";
import { allocatedBatch, draftBatch, releasedBatch } from "./flow";

let t: Awaited<ReturnType<typeof makeTenant>>;
/** Database errors arrive wrapped by the query builder; the trigger's message is on the cause. */
const dbError = (p: Promise<unknown>) => p.then(() => "no error", (e) => String((e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message));
const code = (p: Promise<unknown>) => p.then(() => "ok", (e) => (e instanceof DomainError ? e.code : String(e)));
const ctx = (o: Partial<{ channel: "qr" | "web" | "ussd" }> = {}) => ({ channel: "web" as const, region: "LA", deviceKey: randomUUID(), clientKey: randomUUID(), ...o });
const counts = (batchId: string) => getDb().transaction((tx) => unitStateCounts(tx, batchId));
const batchStatus = async (id: string) => (await getDb().select({ s: schema.batches.status }).from(schema.batches).where(eq(schema.batches.id, id)))[0].s;

beforeEach(async () => {
  await resetDb();
  t = await makeTenant("OKL");
});

/** Allocate, print (with optional camera failures and held-back labels) and finish the run. */
async function printed(quantity = 10, smudged = 0, holdBack = 0) {
  const { batch, printJobId } = await allocatedBatch(t, quantity);
  await startPrintJob(t.actors.operator, printJobId);
  const labels = await getPrintLabels(t.actors.operator, printJobId);
  const sim = await runLineSimulation(t.actors.operator, printJobId, randomUUID(), { smudged, holdBack });
  await finishPrintJob(t.actors.operator, printJobId);
  return { batch, printJobId, labels, sim };
}

async function thirdQa() {
  return t.user("qa3", [{ key: "qa_officer", grants: ["factory"] }]);
}

describe("segregation of duties", () => {
  it("stops production personnel reconciling, inspecting or releasing their own batch", async () => {
    const { batch } = await printed(6);
    expect(await code(reconcileBatch(t.actors.productionManager, batch.id, 6, ""))).toBe("forbidden");
    await reconcileBatch(t.actors.qa, batch.id, 6, "");
    // Reconciler may inspect, but nobody may release what they reconciled or inspected.
    await recordInspection(t.actors.qa, batch.id, { outcome: "pass", sampleSize: 3, samplingMethod: "Random" });
    expect(await code(releaseBatch(t.actors.qa, batch.id, true, "ok"))).toBe("forbidden");
    // The factory manager who approved the identities may not release either (and lacks the permission).
    expect(await code(releaseBatch(t.actors.factoryManager, batch.id, true, "ok"))).toBe("forbidden");
    expect(await code(releaseBatch(t.actors.qaRelease, batch.id, true, "ok"))).toBe("ok");
    expect(await counts(batch.id)).toEqual({ ACTIVE: 6 });
  });

  it("never activates an identity without a passed QA inspection", async () => {
    const { batch } = await printed(4);
    await reconcileBatch(t.actors.qa, batch.id, 4, "");
    expect(await code(releaseBatch(t.actors.qaRelease, batch.id, true, "ok"))).toBe("conflict");
    expect(await counts(batch.id)).toEqual({ QA_PENDING: 4 });
    // The database refuses a direct jump from reconciled to released as well.
    expect(await dbError(getDb().update(schema.batches).set({ status: "released" }).where(eq(schema.batches.id, batch.id)))).toMatch(/invalid batch lifecycle/);
  });
});

describe("identity lifecycle guards (database level)", () => {
  it("rejects illegal unit transitions even with direct database access", async () => {
    const { batch } = await printed(4, 0, 2);
    const db = getDb();
    const units = await db.select().from(schema.units).where(eq(schema.units.batchId, batch.id));
    const voided = units.find((u) => u.state === "VOIDED")!;
    const printedUnit = units.find((u) => u.state === "PRINTED_PENDING")!;
    expect(await dbError(db.update(schema.units).set({ state: "ACTIVE" }).where(eq(schema.units.id, voided.id)))).toMatch(/invalid unit lifecycle/);
    expect(await dbError(db.update(schema.units).set({ state: "ACTIVE" }).where(eq(schema.units.id, printedUnit.id)))).toMatch(/invalid unit lifecycle/);
    expect(await dbError(db.update(schema.units).set({ state: "RESERVED" }).where(eq(schema.units.id, printedUnit.id)))).toMatch(/invalid unit lifecycle/);
  });

  it("never reactivates a recalled unit", async () => {
    const { batch, labels } = await releasedBatch(t, { quantity: 2 });
    const recall = await initiateRecall(t.actors.compliance, batch.id, "Out of specification results", "Return to the pharmacy");
    await decideRecall(t.actors.owner, recall.id, true, "");
    expect(await dbError(getDb().update(schema.units).set({ state: "ACTIVE" }).where(eq(schema.units.id, labels[0].unitId)))).toMatch(/invalid unit lifecycle/);
    expect(await code(releaseBatch(t.actors.qaRelease, batch.id, true, "ok"))).not.toBe("ok");
  });
});

describe("reconciliation discrepancies", () => {
  it("blocks a mismatch until it is recorded, then holds the batch for independent review", async () => {
    const { batch, labels } = await printed(10);
    expect(await code(reconcileBatch(t.actors.qa, batch.id, 9, ""))).toBe("conflict");
    expect(await code(reconcileBatch(t.actors.qa, batch.id, 9, "", { reasonCode: "label_lost", explanation: "x" }))).toBe("invalid");
    const r = await reconcileBatch(t.actors.qa, batch.id, 9, "", { reasonCode: "label_lost", explanation: "One label missing from the roll after packing; line counter checked." });
    expect(r.onHold).toBe(true);
    expect(await batchStatus(batch.id)).toBe("on_hold");
    expect(await counts(batch.id)).toEqual({ ON_HOLD: 10 });
    // A held batch cannot be inspected or released.
    expect(await code(recordInspection(t.actors.qaRelease, batch.id, { outcome: "pass", sampleSize: 1, samplingMethod: "Random" }))).toBe("conflict");
    expect(await code(releaseBatch(t.actors.qaRelease, batch.id, true, "ok"))).toBe("conflict");
    // Held units do not verify as genuine.
    expect((await verifyCode(labels[0].code, ctx())).status).toBe("not_released");

    const [hold] = await getDb().select().from(schema.reconciliationHolds).where(eq(schema.reconciliationHolds.batchId, batch.id));
    // The raiser and production personnel may not resolve; the reviewer must retire exactly the missing label.
    expect(await code(resolveHold(t.actors.qa, hold.id, true, "Reviewed the line counter logs and the roll.", [1]))).toBe("forbidden");
    expect(await code(resolveHold(t.actors.factoryManager, hold.id, true, "Reviewed the line counter logs and the roll.", []))).toBe("invalid");
    await resolveHold(t.actors.factoryManager, hold.id, true, "Reviewed the line counter logs; label 3 was torn and discarded.", [labels[2].labelIndex]);
    expect(await batchStatus(batch.id)).toBe("reconciled");
    expect(await counts(batch.id)).toEqual({ QA_PENDING: 9, REJECTED: 1 });
    // A decided hold is final.
    expect(await code(resolveHold(t.actors.factoryManager, hold.id, false, "Changed my mind about this decision.", []))).toBe("conflict");
    expect(await dbError(getDb().update(schema.reconciliationHolds).set({ status: "open" }).where(eq(schema.reconciliationHolds.id, hold.id)))).toMatch(/final/);
    // The reviewer is disqualified from releasing.
    await recordInspection(t.actors.qaRelease, batch.id, { outcome: "pass", sampleSize: 5, samplingMethod: "Random" });
    const qa3 = await thirdQa();
    expect(await code(releaseBatch(qa3, batch.id, true, "ok"))).toBe("ok");
    expect(await counts(batch.id)).toEqual({ ACTIVE: 9, REJECTED: 1 });
  });

  it("rejects a batch whose discrepancy cannot be explained", async () => {
    const { batch } = await printed(5);
    await reconcileBatch(t.actors.qa, batch.id, 7, "", { reasonCode: "extra_units_found", explanation: "Two more labelled units found than printed; source unknown." });
    const [hold] = await getDb().select().from(schema.reconciliationHolds).where(eq(schema.reconciliationHolds.batchId, batch.id));
    expect(await code(resolveHold(t.actors.factoryManager, hold.id, true, "Trying to accept the extra units anyway.", []))).toBe("conflict");
    await resolveHold(t.actors.factoryManager, hold.id, false, "Extra labelled units cannot be explained; batch rejected.");
    expect(await batchStatus(batch.id)).toBe("rejected");
    expect(await counts(batch.id)).toEqual({ REJECTED: 5 });
  });

  it("lets only one of two simultaneous reconciliations succeed", async () => {
    const { batch } = await printed(5);
    const results = await Promise.all([code(reconcileBatch(t.actors.qa, batch.id, 5, "")), code(reconcileBatch(t.actors.qaRelease, batch.id, 5, ""))]);
    expect(results.sort()).toEqual(["conflict", "ok"]);
    expect(await getDb().$count(schema.reconciliations)).toBe(1);
  });
});

describe("QA inspection, quarantine and rework", () => {
  it("quarantines on failure, supports rework and requires an independent re-inspection", async () => {
    const { batch, labels } = await printed(8);
    await reconcileBatch(t.actors.qa, batch.id, 8, "");
    expect(await code(recordInspection(t.actors.qa, batch.id, { outcome: "fail", sampleSize: 4, samplingMethod: "Random" }))).toBe("invalid");
    await recordInspection(t.actors.qa, batch.id, { outcome: "fail", sampleSize: 4, samplingMethod: "Random", defects: [{ category: "Seal", count: 2 }] });
    expect(await batchStatus(batch.id)).toBe("quarantined");
    expect(await counts(batch.id)).toEqual({ QUARANTINED: 8 });
    expect((await verifyCode(labels[0].code, ctx())).headline).toBe("Not cleared for sale");
    expect(await code(releaseBatch(t.actors.qaRelease, batch.id, true, "ok"))).toBe("conflict");

    await decideQuarantine(t.actors.qa, batch.id, "rework", "seal_or_fill_defect", "Reseal all units on line 1.");
    expect(await counts(batch.id)).toEqual({ REWORK: 8 });
    // The inspector who failed the batch cannot be the one to pass it.
    expect(await code(recordInspection(t.actors.qa, batch.id, { outcome: "pass", sampleSize: 8, samplingMethod: "All units" }))).toBe("forbidden");
    await recordInspection(t.actors.qaRelease, batch.id, { outcome: "pass", sampleSize: 8, samplingMethod: "All units" });
    expect(await batchStatus(batch.id)).toBe("qa_passed");
    const qa3 = await thirdQa();
    await releaseBatch(qa3, batch.id, true, "Rework and re-inspection reviewed");
    expect(await counts(batch.id)).toEqual({ ACTIVE: 8 });
    const rounds = await getDb().select().from(schema.qaInspections).where(eq(schema.qaInspections.batchId, batch.id));
    expect(rounds.map((r) => [r.round, r.outcome])).toEqual([[1, "fail"], [2, "pass"]]);
    expect(await dbError(getDb().update(schema.qaInspections).set({ outcome: "pass" }).where(eq(schema.qaInspections.round, 1)))).toMatch(/append-only/);
  });

  it("rejects a quarantined batch permanently and supports a refused release", async () => {
    const { batch } = await printed(3);
    await reconcileBatch(t.actors.qa, batch.id, 3, "");
    await recordInspection(t.actors.qa, batch.id, { outcome: "pass", sampleSize: 3, samplingMethod: "All units" });
    await refuseRelease(t.actors.qaRelease, batch.id, "packaging_defect", "Carton artwork does not match the approved version.");
    expect(await counts(batch.id)).toEqual({ QUARANTINED: 3 });
    await decideQuarantine(t.actors.qa, batch.id, "reject", "packaging_defect", "Artwork error cannot be reworked.");
    expect(await batchStatus(batch.id)).toBe("rejected");
    expect(await counts(batch.id)).toEqual({ REJECTED: 3 });
  });

  it("enforces an inspection profile's sample size and acceptance number", async () => {
    const { batch } = await printed(10);
    await reconcileBatch(t.actors.qa, batch.id, 10, "");
    const [profile] = await getDb()
      .insert(schema.inspectionProfiles)
      .values({ manufacturerId: t.manufacturer.id, name: "Tablets standard", samplingMethod: "Fixed sample per company SOP QA-07", sampleSize: 5, acceptanceDefects: 0, createdBy: t.actors.owner.userId })
      .returning();
    expect(await code(recordInspection(t.actors.qa, batch.id, { outcome: "pass", sampleSize: 3, samplingMethod: "Random", profileId: profile.id }))).toBe("invalid");
    expect(await code(recordInspection(t.actors.qa, batch.id, { outcome: "pass", sampleSize: 5, samplingMethod: "Random", profileId: profile.id, defects: [{ category: "Print", count: 1 }] }))).toBe("invalid");
    expect(await code(recordInspection(t.actors.qa, batch.id, { outcome: "pass", sampleSize: 5, samplingMethod: "Random", profileId: profile.id }))).toBe("ok");
  });
});

describe("print integrity", () => {
  it("holds production when the camera failure rate exceeds policy and needs an independent decision", async () => {
    await updatePolicy(t.actors.owner, { cameraMinSample: 5, cameraFailureThresholdPercent: 10 });
    const { printJobId } = await allocatedBatch(t, 20);
    await startPrintJob(t.actors.operator, printJobId);
    await runLineSimulation(t.actors.operator, printJobId, randomUUID(), { smudged: 6, holdBack: 4 });
    const [job] = await getDb().select().from(schema.printJobs).where(eq(schema.printJobs.id, printJobId));
    expect(job.status).toBe("held");
    expect(await code(finishPrintJob(t.actors.operator, printJobId))).toBe("conflict");
    expect(await code(startPrintJob(t.actors.operator, printJobId))).toBe("conflict");
    expect(await code(decideStoppedRun(t.actors.factoryManager, printJobId, "resume", "short", 0))).toBe("invalid");
    await decideStoppedRun(t.actors.factoryManager, printJobId, "resume", "Print head cleaned; test labels read correctly.", 0);
    await startPrintJob(t.actors.operator, printJobId);
    const notes = await getDb().select().from(schema.notifications).where(eq(schema.notifications.kind, "camera_hold"));
    expect(notes.length).toBeGreaterThan(0);
  });

  it("requires a physical check before an interrupted run is cancelled", async () => {
    const { batch, printJobId } = await allocatedBatch(t, 6);
    await startPrintJob(t.actors.operator, printJobId);
    const labels = await getPrintLabels(t.actors.operator, printJobId);
    await reportProductionEvents(t.actors.operator, printJobId, labels.slice(0, 2).map((l) => ({ eventId: randomUUID(), unitId: l.unitId, type: "printed" as const })));
    await reportInterruption(t.actors.operator, printJobId, "Power failure on line 1", labels[1].labelIndex);
    expect(await code(reportProductionEvents(t.actors.operator, printJobId, [{ eventId: randomUUID(), unitId: labels[2].unitId, type: "printed" }]))).toBe("conflict");
    expect(await code(decideStoppedRun(t.actors.factoryManager, printJobId, "cancel", "Found one extra printed label on the roll.", 1))).toBe("conflict");
    await decideStoppedRun(t.actors.factoryManager, printJobId, "cancel", "Roll inspected: nothing printed after label 2.", 0);
    expect(await counts(batch.id)).toEqual({ PRINTED_PENDING: 2, VOIDED: 4 });
    const runs = await getDb().select().from(schema.printRuns).where(eq(schema.printRuns.printJobId, printJobId));
    expect(runs[0]).toMatchObject({ status: "interrupted", decision: "cancel", lastConfirmedLabel: labels[1].labelIndex });
  });

  it("replaces a damaged label with a spare identity and never creates two valid labels", async () => {
    const { printJobId } = await allocatedBatch(t, 3);
    await startPrintJob(t.actors.operator, printJobId);
    const labels = await getPrintLabels(t.actors.operator, printJobId);
    await reportProductionEvents(t.actors.operator, printJobId, [{ eventId: randomUUID(), unitId: labels[0].unitId, type: "printed" }]);
    const r = await replaceLabel(t.actors.operator, printJobId, labels[0].unitId, "Smudged during application");
    expect(r.replacementUnitId).not.toBe(labels[0].unitId);
    const [orig] = await getDb().select().from(schema.units).where(eq(schema.units.id, labels[0].unitId));
    expect(orig.state).toBe("REJECTED");
    expect(await code(replaceLabel(t.actors.operator, printJobId, labels[0].unitId, "Damaged again"))).toBe("conflict");
    // Three identities: two printed, one spare already used. A further reprint has nothing to draw on.
    await reportProductionEvents(t.actors.operator, printJobId, [{ eventId: randomUUID(), unitId: labels[1].unitId, type: "printed" }]);
    expect(await code(replaceLabel(t.actors.operator, printJobId, labels[1].unitId, "Torn on the applicator"))).toBe("conflict");
    const [replacement] = await getDb().select().from(schema.units).where(eq(schema.units.id, r.replacementUnitId));
    expect(replacement.state).toBe("RESERVED");
    expect(await getDb().$count(schema.labelReplacements)).toBe(1);
  });

  it("requires witnessed destruction records before reconciliation when policy says so", async () => {
    await updatePolicy(t.actors.owner, { requireDestructionRecord: true });
    const { batch } = await printed(5, 1);
    const [rejected] = await getDb().select().from(schema.units).where(and(eq(schema.units.batchId, batch.id), eq(schema.units.state, "REJECTED")));
    expect(await code(reconcileBatch(t.actors.qa, batch.id, 4, ""))).toBe("conflict");
    expect(await code(recordDestruction(t.actors.qa, rejected.id, "Shredded at line end", t.actors.qa.userId))).toBe("invalid");
    await recordDestruction(t.actors.qa, rejected.id, "Shredded at line end", t.actors.compliance.userId);
    expect(await code(reconcileBatch(t.actors.qa, batch.id, 4, ""))).toBe("ok");
  });
});

describe("post-release: suspension, recall and consumer messages", () => {
  it("suspends verification immediately and needs a second person to lift it", async () => {
    const { batch, labels } = await releasedBatch(t, { quantity: 3 });
    await suspendBatch(t.actors.compliance, batch.id, "quality_investigation", "Complaint about tablet colour under review.");
    const web = await verifyCode(labels[0].code, ctx());
    expect(web.status).toBe("unavailable");
    expect(web.product).toBeUndefined();
    const ussd = await handleUssd({ sessionId: "s", serviceCode: "*347*800#", phoneNumber: "+2348000000001", text: `1*${labels[0].code}` });
    expect(ussd).toMatch(/VERIFICATION TEMPORARILY UNAVAILABLE/);
    expect(await code(liftSuspension(t.actors.compliance, batch.id, "Investigation closed, no defect found."))).toBe("forbidden");
    await liftSuspension(t.actors.owner, batch.id, "Investigation closed, no defect found.");
    expect((await verifyCode(labels[0].code, ctx())).status).toBe("issued_no_known_alerts");
  });

  it("recalls a suspended batch and warns on every channel", async () => {
    const { batch, labels } = await releasedBatch(t, { quantity: 2 });
    await suspendBatch(t.actors.owner, batch.id, "suspected_counterfeit", "Clone reports from two states.");
    const recall = await initiateRecall(t.actors.compliance, batch.id, "Confirmed contamination at source", "Stop using and return");
    expect((await getDb().select().from(schema.notifications).where(eq(schema.notifications.kind, "recall_pending"))).length).toBeGreaterThan(0);
    await decideRecall(t.actors.owner, recall.id, true, "");
    expect((await verifyCode(labels[0].code, ctx())).status).toBe("recalled");
  });

  it("describes unreleased codes without calling them counterfeit", async () => {
    const { printJobId } = await allocatedBatch(t, 2);
    await startPrintJob(t.actors.operator, printJobId);
    const [label] = await getPrintLabels(t.actors.operator, printJobId);
    const r = await verifyCode(label.code, ctx());
    expect(r.status).toBe("not_released");
    expect(r.headline).toBe("This code has not been released");
    expect(r.message).toMatch(/does not mean the product is fake/);
  });
});

describe("cartons and distribution", () => {
  async function cartonBatch() {
    const [pkg] = await getDb()
      .insert(schema.packagingVersions)
      .values({ manufacturerId: t.manufacturer.id, productId: t.product.id, version: 1, unitType: "box", unitsPerCarton: 2 })
      .returning();
    const batch = await createBatch(t.actors.productionManager, { productId: t.product.id, lineId: t.line.id, lot: "CTN-1", manufactureDate: "2026-10-01", expiryDate: "2028-06-30", packagingVersionId: pkg.id, cartonCount: 2, looseUnits: 0 });
    const req = await requestAllocation(t.actors.productionManager, batch.id, 4, "");
    const res = await decideAllocation(t.actors.factoryManager, req.id, true, "");
    if (!res.approved) throw new Error("not approved");
    return { batch, printJobId: res.printJobId };
  }

  it("aggregates units, prevents double membership, seals, and only dispatches sealed cartons", async () => {
    const { batch, printJobId } = await cartonBatch();
    await startPrintJob(t.actors.operator, printJobId);
    await runLineSimulation(t.actors.operator, printJobId, randomUUID(), { smudged: 0, holdBack: 0 });
    await finishPrintJob(t.actors.operator, printJobId);
    const cartons = await getDb().select().from(schema.cartons).where(eq(schema.cartons.batchId, batch.id)).orderBy(schema.cartons.cartonIndex);
    const units = await getDb().select().from(schema.units).where(eq(schema.units.batchId, batch.id)).orderBy(schema.units.labelIndex);
    const [c1, c2] = cartons;
    const inC1 = units.filter((u) => u.cartonId === c1.id);
    const inC2 = units.filter((u) => u.cartonId === c2.id);
    // Carton is full: moving a unit in needs a reason and capacity.
    expect(await code(scanUnitIntoCarton(t.actors.operator, c1.id, inC2[0].id, "Repacked"))).toBe("conflict");
    expect(await code(sealCarton(t.actors.operator, c1.id))).toBe("conflict");
    for (const u of inC1) await scanUnitIntoCarton(t.actors.operator, c1.id, u.id);
    await sealCarton(t.actors.operator, c1.id);
    // A unit in a sealed carton cannot move until the carton is unsealed with a reason.
    expect(await code(scanUnitIntoCarton(t.actors.operator, c2.id, inC1[0].id, "Repack"))).toBe("conflict");
    expect(await code(unsealCarton(t.actors.operator, c1.id, ""))).toBe("invalid");

    await reconcileBatch(t.actors.qa, batch.id, 4, "");
    await recordInspection(t.actors.qa, batch.id, { outcome: "pass", sampleSize: 2, samplingMethod: "Random" });
    await releaseBatch(t.actors.qaRelease, batch.id, true, "ok");

    expect(await code(recordCustodyEvent(t.actors.productionManager, batch.id, { kind: "dispatched", cartonId: c2.id, custody: "confirmed" }))).toBe("conflict");
    await recordCustodyEvent(t.actors.productionManager, batch.id, { kind: "dispatched", cartonId: c1.id, destination: "Kano depot", reference: "SHP-001", custody: "confirmed" });
    await recordCustodyEvent(t.actors.productionManager, batch.id, { kind: "distributor_receipt", cartonId: c1.id, destination: "Kano depot", custody: "claimed" });
    const events = await getDb().select().from(schema.custodyEvents).where(eq(schema.custodyEvents.batchId, batch.id));
    expect(events.map((e) => e.custody).sort()).toEqual(["claimed", "confirmed"]);
    expect(await code(recordCustodyEvent(t.actors.operator, batch.id, { kind: "dispatched", cartonId: c1.id, custody: "confirmed" }))).toBe("forbidden");
  });
});

describe("delegation, policy, stock and escalation", () => {
  it("delegates named, time-bound permissions without bypassing independence", async () => {
    const pm = t.actors.productionManager;
    const now = new Date();
    const inAWeek = new Date(now.getTime() + 7 * 86_400_000);
    expect(await code(createDelegation(t.actors.owner, { delegateUserId: t.actors.owner.userId, permissions: ["identity:allocate:approve"], startsAt: now, expiresAt: inAWeek, reason: "Covering approvals during leave." }))).toBe("invalid");
    expect(await code(createDelegation(t.actors.owner, { delegateUserId: pm.userId, permissions: ["roles:manage"], startsAt: now, expiresAt: inAWeek, reason: "Covering approvals during leave." }))).toBe("invalid");
    expect(await code(createDelegation(t.actors.owner, { delegateUserId: pm.userId, permissions: ["batch:release"], startsAt: now, expiresAt: inAWeek, reason: "Covering approvals during leave." }))).toBe("forbidden");
    expect(await code(createDelegation(t.actors.factoryManager, { delegateUserId: pm.userId, permissions: ["identity:allocate:approve"], startsAt: now, expiresAt: inAWeek, reason: "Covering approvals during leave." }))).toBe("forbidden");
    const d = await createDelegation(t.actors.owner, { delegateUserId: t.actors.qa.userId, permissions: ["identity:allocate:approve"], startsAt: now, expiresAt: inAWeek, reason: "Factory manager on leave this week." });

    const qa = (await loadActor(getDb(), t.actors.qa.userId, t.manufacturer.id))!;
    const batch = await draftBatch(t, 5);
    const req = await requestAllocation(pm, batch.id, 5, "");
    expect(await code(decideAllocation(qa, req.id, true, ""))).toBe("ok");

    // Delegated approval still cannot approve the delegate's own request.
    const pmDelegated = await createDelegation(t.actors.owner, { delegateUserId: pm.userId, permissions: ["identity:allocate:approve"], startsAt: now, expiresAt: inAWeek, reason: "Small site cover for approvals." });
    const pmActor = (await loadActor(getDb(), pm.userId, t.manufacturer.id))!;
    const b2 = await draftBatch(t, 5);
    const r2 = await requestAllocation(pmActor, b2.id, 5, "");
    expect(await code(decideAllocation(pmActor, r2.id, true, ""))).toBe("forbidden");

    await revokeDelegation(t.actors.owner, d.id);
    await revokeDelegation(t.actors.owner, pmDelegated.id);
    const qaAfter = (await loadActor(getDb(), t.actors.qa.userId, t.manufacturer.id))!;
    expect(qaAfter.membership?.delegations).toHaveLength(0);
    const audit = await getDb().select().from(schema.auditEvents).where(sql`${schema.auditEvents.action} like 'delegation.%'`);
    expect(audit.map((a) => a.action).sort()).toEqual(["delegation.create", "delegation.create", "delegation.revoke", "delegation.revoke"]);
  });

  it("applies the spare allowance from policy and audits policy changes", async () => {
    await updatePolicy(t.actors.owner, { spareAllowancePercent: 2 });
    const batch = await draftBatch(t, 100);
    expect(await code(requestAllocation(t.actors.productionManager, batch.id, 103, ""))).toBe("invalid");
    expect(await code(requestAllocation(t.actors.productionManager, batch.id, 102, ""))).toBe("ok");
    expect(await code(updatePolicy(t.actors.productionManager, { spareAllowancePercent: 10 }))).toBe("forbidden");
    expect(await code(updatePolicy(t.actors.owner, { spareAllowancePercent: 25 }))).toBe("invalid");
  });

  it("keeps label stock non-negative and requires a witness to destroy labels", async () => {
    const base = { factoryId: t.factory.id };
    await recordStockMovement(t.actors.productionManager, { ...base, kind: "received", quantity: 100, reference: "GRN-1" });
    await recordStockMovement(t.actors.productionManager, { ...base, kind: "issued", quantity: 60 });
    expect(await code(recordStockMovement(t.actors.productionManager, { ...base, kind: "issued", quantity: 41 }))).toBe("conflict");
    expect(await code(recordStockMovement(t.actors.productionManager, { ...base, kind: "destroyed", quantity: 5 }))).toBe("invalid");
    const r = await recordStockMovement(t.actors.productionManager, { ...base, kind: "destroyed", quantity: 5, witnessUserId: t.actors.factoryManager.userId });
    expect(r.balance).toBe(35);
  });

  it("escalates overdue approvals by notification only, once", async () => {
    const batch = await draftBatch(t, 5);
    const req = await requestAllocation(t.actors.productionManager, batch.id, 5, "");
    await getDb().execute(sql`update approval_requests set created_at = now() - interval '72 hours' where id = ${req.id}`);
    const first = await runEscalations();
    expect(first.notified).toBeGreaterThan(0);
    expect((await runEscalations()).notified).toBe(0);
    const [still] = await getDb().select().from(schema.approvalRequests).where(eq(schema.approvalRequests.id, req.id));
    expect(still.status).toBe("pending");
  });

  it("keeps the audit chain intact across the whole lifecycle", async () => {
    await releasedBatch(t, { quantity: 3 });
    const check = await getDb().transaction((tx) => verifyAuditChain(tx));
    expect(check.ok).toBe(true);
    expect(await dbError(getDb().execute(sql`delete from audit_events`))).toMatch(/append-only/);
  });
});
