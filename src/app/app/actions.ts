"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { attempt, int, str, type ActionState } from "@/lib/action";
import { appendAudit } from "@/lib/audit";
import { authorize } from "@/lib/authz";
import { invalid, notFound } from "@/lib/errors";
import { requireActor } from "@/lib/session";
import { createProduct, updateProduct } from "@/lib/services/catalog";
import {
  createBatch,
  createBatchSet,
  decideAllocation,
  decideQuarantine,
  decideStoppedRun,
  finishPrintJob,
  liftSuspension,
  reconcileBatch,
  recordDestruction,
  recordInspection,
  refuseRelease,
  rejectLabel,
  releaseBatch,
  replaceLabel,
  reportInterruption,
  requestAllocation,
  resolveHold,
  runLineSimulation,
  startPrintJob,
  suspendBatch,
} from "@/lib/services/production";
import { recordCustodyEvent, scanUnitIntoCarton, sealCarton, unsealCarton } from "@/lib/services/packing";
import type { CustodyKind } from "@/db/schema";
import { decideRecall, initiateRecall } from "@/lib/services/recalls";

export async function createBatchAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  let id = "";
  const res = await attempt(async () => {
    const batch = await createBatch(actor, {
      productId: str(fd, "productId"),
      lineId: str(fd, "lineId"),
      lot: str(fd, "lot") || undefined,
      manufactureDate: str(fd, "manufactureDate"),
      expiryDate: str(fd, "expiryDate"),
      plannedQuantity: int(fd, "plannedQuantity"),
    });
    id = batch.id;
  });
  if (res.error) return res;
  redirect(`/app/batches/${id}`);
}

export async function createProductBatchAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  let id = "";
  const res = await attempt(async () => {
    if (str(fd, "confirm") !== "yes") throw invalid("Confirm the production quantities before creating identities.");
    const productId = str(fd, "productId");
    const packagingVersionId = str(fd, "packagingVersionId");
    const cartonCount = int(fd, "cartonCount");
    const looseUnits = int(fd, "looseUnits") || 0;
    const batch = await createBatch(actor, {
      productId,
      packagingVersionId,
      lineId: str(fd, "lineId"),
      lot: str(fd, "lot") || undefined,
      manufactureDate: str(fd, "manufactureDate"),
      expiryDate: str(fd, "expiryDate"),
      cartonCount,
      looseUnits,
      productionNotes: str(fd, "productionNotes"),
    });
    id = batch.id;
  });
  if (res.error) return res;
  redirect(`/app/batches/${id}`);
}

export async function createBatchSetAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  let groupId = "";
  const res = await attempt(async () => {
    const [productId, packagingVersionId] = str(fd, "productPackaging").split("|");
    if (!productId || !packagingVersionId) throw invalid("Select a product and packaging version.");
    const result = await createBatchSet(actor, {
      productId,
      packagingVersionId,
      lineId: str(fd, "lineId"),
      lotPrefix: str(fd, "lotPrefix"),
      manufactureDate: str(fd, "manufactureDate"),
      expiryDate: str(fd, "expiryDate"),
      batchCount: int(fd, "batchCount"),
      cartonCount: int(fd, "cartonCount"),
      looseUnits: 0,
      productionNotes: str(fd, "productionNotes"),
    });
    groupId = result.groupId;
  });
  if (res.error) return res;
  redirect(`/app/batches/groups/${groupId}`);
}

export async function requestAllocationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    await requestAllocation(actor, batchId, int(fd, "quantity"), str(fd, "reason"));
    revalidatePath(`/app/batches/${batchId}`);
    return { ok: true, message: "Request sent. An independent approver must now approve it." };
  });
}

export async function decideAllocationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const approve = str(fd, "decision") === "approve";
  return attempt(async () => {
    const res = await decideAllocation(actor, str(fd, "requestId"), approve, str(fd, "reason"));
    revalidatePath("/app", "layout");
    return { ok: true, message: res.approved ? "Approved. Identities were issued and a print job was created." : "Request rejected." };
  });
}

export async function startPrintJobAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const jobId = str(fd, "jobId");
  return attempt(async () => {
    await startPrintJob(actor, jobId);
    revalidatePath(`/app/print-jobs/${jobId}`);
  });
}

export async function runLineAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const jobId = str(fd, "jobId");
  return attempt(async () => {
    const smudged = int(fd, "smudged");
    const holdBack = int(fd, "holdBack");
    if (![smudged, holdBack].every((n) => Number.isInteger(n) && n >= 0 && n <= 1000)) throw invalid("Enter whole numbers between 0 and 1000.");
    const res = await runLineSimulation(actor, jobId, str(fd, "runId") || randomUUID(), { smudged, holdBack });
    revalidatePath(`/app/print-jobs/${jobId}`);
    return {
      ok: true,
      message: `Line run complete: ${res.printed} labels printed and verified by camera, ${res.rejected} rejected.${res.duplicates ? ` ${res.duplicates} duplicate events ignored.` : ""}`,
    };
  });
}

export async function rejectLabelAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const jobId = str(fd, "jobId");
  return attempt(async () => {
    const labelIndex = int(fd, "labelIndex");
    const [unit] = await getDb()
      .select({ id: schema.units.id })
      .from(schema.units)
      .where(and(eq(schema.units.printJobId, jobId), eq(schema.units.labelIndex, labelIndex)));
    if (!unit) throw invalid(`Label #${labelIndex} is not part of this job.`);
    await rejectLabel(actor, jobId, unit.id, str(fd, "reason"));
    revalidatePath(`/app/print-jobs/${jobId}`);
    return { ok: true, message: "Label rejected. Its identity is permanently retired." };
  });
}

export async function finishPrintJobAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const jobId = str(fd, "jobId");
  return attempt(async () => {
    const res = await finishPrintJob(actor, jobId);
    revalidatePath(`/app/print-jobs/${jobId}`);
    return { ok: true, message: `Run finished. ${res.voided} unused label identities were voided.` };
  });
}

export async function reconcileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    const reasonCode = str(fd, "reasonCode");
    const discrepancy = reasonCode ? { reasonCode, explanation: str(fd, "explanation"), evidence: lines(str(fd, "evidence")) } : undefined;
    const r = await reconcileBatch(actor, batchId, int(fd, "physicalCount"), str(fd, "note"), discrepancy);
    revalidatePath(`/app/batches/${batchId}`);
    if (r.onHold) return { ok: true, message: "Discrepancy recorded. The batch is on hold until an independent reviewer decides." };
    return { ok: true, message: `Reconciled: ${r.issued} issued = ${r.printed} printed + ${r.rejected} rejected + ${r.voided} voided. QA inspection is next.` };
  });
}

export async function releaseAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    const r = await releaseBatch(actor, batchId, fd.get("samplesInspected") === "on", str(fd, "note"));
    revalidatePath(`/app/batches/${batchId}`);
    return { ok: true, message: `Released. ${r.activated} units are now ACTIVE and verifiable by consumers.` };
  });
}

const lines = (v: string) => v.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const labelNumbers = (v: string) => v.split(/[\s,]+/).map((x) => Number.parseInt(x, 10)).filter((n) => Number.isInteger(n));
const done = (batchId: string, message: string): ActionState => {
  revalidatePath(`/app/batches/${batchId}`);
  return { ok: true, message };
};

export async function resolveHoldAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  const accept = str(fd, "decision") === "accept";
  return attempt(async () => {
    await resolveHold(actor, str(fd, "holdId"), accept, str(fd, "note"), labelNumbers(str(fd, "retire")));
    return done(batchId, accept ? "Discrepancy accepted. Reconciliation is complete and QA inspection is next." : "Reconciliation rejected. The batch and its units are permanently rejected.");
  });
}

export async function recordInspectionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    const defects = lines(str(fd, "defects")).map((l) => {
      const [category, n] = l.split(":");
      return { category: (category ?? "").trim(), count: Number.parseInt((n ?? "1").trim(), 10) || 0 };
    });
    const r = await recordInspection(actor, batchId, {
      outcome: str(fd, "outcome") === "pass" ? "pass" : "fail",
      sampleSize: int(fd, "sampleSize"),
      samplingMethod: str(fd, "samplingMethod"),
      profileId: str(fd, "profileId") || null,
      defects,
      cameraChecked: int(fd, "cameraChecked") || 0,
      cameraFailed: int(fd, "cameraFailed") || 0,
      observations: str(fd, "observations"),
      correctiveAction: str(fd, "correctiveAction"),
      evidence: lines(str(fd, "evidence")),
    });
    return done(batchId, r.outcome === "pass" ? `Inspection round ${r.round} passed. An independent release officer can now release the batch.` : `Inspection round ${r.round} failed. The batch is quarantined.`);
  });
}

export async function decideQuarantineAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  const decision = str(fd, "decision") === "reject" ? "reject" : "rework";
  return attempt(async () => {
    await decideQuarantine(actor, batchId, decision, str(fd, "reasonCode"), str(fd, "note"));
    return done(batchId, decision === "rework" ? "Sent to rework. A new inspection is needed before release." : "Batch rejected permanently.");
  });
}

export async function refuseReleaseAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    await refuseRelease(actor, batchId, str(fd, "reasonCode"), str(fd, "note"));
    return done(batchId, "Release refused. The batch is quarantined for a QA decision.");
  });
}

export async function suspendBatchAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    const r = await suspendBatch(actor, batchId, str(fd, "reasonCode"), str(fd, "note"));
    return done(batchId, `Suspended. ${r.suspended} units now show verification as temporarily unavailable.`);
  });
}

export async function liftSuspensionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    const r = await liftSuspension(actor, batchId, str(fd, "note"));
    return done(batchId, `Suspension lifted. ${r.restored} units verify normally again.`);
  });
}

export async function decideStoppedRunAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  const decision = str(fd, "decision") === "cancel" ? "cancel" : "resume";
  return attempt(async () => {
    const r = await decideStoppedRun(actor, str(fd, "jobId"), decision, str(fd, "note"), int(fd, "unreported"));
    revalidatePath(`/app/print-jobs/${str(fd, "jobId")}`);
    return done(batchId, decision === "resume" ? "Run released to resume. The operator can start the job again." : `Run cancelled. ${r.voided} never-printed identities were voided.`);
  });
}

export async function reportInterruptionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const jobId = str(fd, "jobId");
  return attempt(async () => {
    const last = str(fd, "lastConfirmedLabel");
    await reportInterruption(actor, jobId, str(fd, "reason"), last ? Number.parseInt(last, 10) : null);
    revalidatePath(`/app/print-jobs/${jobId}`);
    return { ok: true, message: "Interruption recorded. Printing stops until the physical output is checked and a resume or cancel decision is made." };
  });
}

export async function replaceLabelAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const jobId = str(fd, "jobId");
  return attempt(async () => {
    const [unit] = await getDb()
      .select({ id: schema.units.id })
      .from(schema.units)
      .where(and(eq(schema.units.printJobId, jobId), eq(schema.units.labelIndex, int(fd, "labelIndex"))));
    if (!unit) throw notFound("No label with that number in this print job.");
    const r = await replaceLabel(actor, jobId, unit.id, str(fd, "reason"));
    revalidatePath(`/app/print-jobs/${jobId}`);
    return { ok: true, message: `Label retired. Print replacement label #${String(r.replacementLabelIndex).padStart(4, "0")} in its place.` };
  });
}

export async function recordDestructionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    const [unit] = await getDb()
      .select({ id: schema.units.id })
      .from(schema.units)
      .where(and(eq(schema.units.batchId, batchId), eq(schema.units.labelIndex, int(fd, "labelIndex"))));
    if (!unit) throw notFound("No label with that number in this batch.");
    await recordDestruction(actor, unit.id, str(fd, "reason"), str(fd, "witnessUserId") || null);
    return done(batchId, "Destruction recorded.");
  });
}

async function unitByLabel(batchId: string, labelIndex: number) {
  const [unit] = await getDb().select({ id: schema.units.id }).from(schema.units).where(and(eq(schema.units.batchId, batchId), eq(schema.units.labelIndex, labelIndex)));
  if (!unit) throw notFound("No unit with that label number in this batch.");
  return unit.id;
}

export async function scanUnitAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    const r = await scanUnitIntoCarton(actor, str(fd, "cartonId"), await unitByLabel(batchId, int(fd, "labelIndex")), str(fd, "moveReason") || undefined);
    return done(batchId, `Unit #${String(r.labelIndex).padStart(4, "0")} scanned into ${r.cartonCode}.`);
  });
}

export async function sealCartonAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    if (str(fd, "op") === "unseal") {
      await unsealCarton(actor, str(fd, "cartonId"), str(fd, "reason"));
      return done(batchId, "Carton unsealed. Rescan its units before sealing again.");
    }
    const r = await sealCarton(actor, str(fd, "cartonId"));
    return done(batchId, `Carton sealed with ${r.units} units.`);
  });
}

export async function recordCustodyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    const label = str(fd, "labelIndex");
    await recordCustodyEvent(actor, batchId, {
      kind: str(fd, "kind") as CustodyKind,
      cartonId: str(fd, "cartonId") || null,
      unitId: label ? await unitByLabel(batchId, Number.parseInt(label, 10)) : null,
      origin: str(fd, "origin"),
      destination: str(fd, "destination"),
      reference: str(fd, "reference"),
      documentRef: str(fd, "documentRef"),
      custody: str(fd, "custody") === "confirmed" ? "confirmed" : "claimed",
    });
    return done(batchId, "Distribution event recorded.");
  });
}

export async function initiateRecallAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const batchId = str(fd, "batchId");
  return attempt(async () => {
    await initiateRecall(actor, batchId, str(fd, "reason"), str(fd, "advice"));
    revalidatePath(`/app/batches/${batchId}`);
    return { ok: true, message: "Recall proposed. A second authorized person must approve it before consumers see it." };
  });
}

export async function decideRecallAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const approve = str(fd, "decision") === "approve";
  return attempt(async () => {
    const r = await decideRecall(actor, str(fd, "recallId"), approve, str(fd, "reason"));
    revalidatePath("/app", "layout");
    return { ok: true, message: r.approved ? `Recall active. ${r.recalledUnits} units now show a recall warning on every channel.` : "Recall rejected." };
  });
}

export async function createProductAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    await createProduct(actor, {
      name: str(fd, "name"),
      dosageForm: str(fd, "dosageForm"),
      strength: str(fd, "strength"),
      packSize: str(fd, "packSize"),
      brand: str(fd, "brand"),
      familyName: str(fd, "familyName"),
      variant: str(fd, "variant"),
      category: str(fd, "category"),
      description: str(fd, "description"),
      imageUrl: str(fd, "imageUrl"),
      packagingType: str(fd, "packagingType"),
      netQuantity: int(fd, "netQuantity"),
      measurementUnit: str(fd, "measurementUnit"),
      manufacturingRequirements: str(fd, "manufacturingRequirements"),
      shelfLifeDays: int(fd, "shelfLifeDays"),
      unitsPerCarton: int(fd, "unitsPerCarton"),
      cartonsPerPallet: str(fd, "cartonsPerPallet") ? int(fd, "cartonsPerPallet") : undefined,
      gtin: str(fd, "gtin"),
      nafdacRegNo: str(fd, "nafdacRegNo"),
    });
    revalidatePath("/app/products");
    return { ok: true, message: "Product, automatic identifier and packaging version created. Submitted for platform review." };
  });
}

export async function updateProductAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  const productId = str(fd, "productId");
  return attempt(async () => {
    const result = await updateProduct(actor, productId, {
      name: str(fd, "name"), variant: str(fd, "variant"), category: str(fd, "category"), description: str(fd, "description"), imageUrl: str(fd, "imageUrl"),
      manufacturingRequirements: str(fd, "manufacturingRequirements"), shelfLifeDays: int(fd, "shelfLifeDays"), packagingType: str(fd, "packagingType"),
      unitsPerCarton: int(fd, "unitsPerCarton"), cartonsPerPallet: str(fd, "cartonsPerPallet") ? int(fd, "cartonsPerPallet") : undefined,
    });
    revalidatePath(`/app/products/${productId}`);
    return { ok: true, message: result.packagingChanged ? `Product updated. Packaging version ${result.packagingVersion} is now active; existing batches retain their original snapshot.` : "Product details updated." };
  });
}

export async function updateRiskCaseAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const status = str(fd, "status");
    if (!["open", "investigating", "closed"].includes(status)) throw invalid("Unknown status.");
    const note = str(fd, "note").trim();
    if (status === "closed" && note.length < 5) throw invalid("Add a short resolution note before closing.");
    const m = actor.membership;
    if (!m) throw notFound();
    await getDb().transaction(async (tx) => {
      const [c] = await tx.select().from(schema.riskCases).where(eq(schema.riskCases.id, str(fd, "caseId"))).for("update");
      if (!c || c.manufacturerId !== m.manufacturerId) throw notFound("Case not found");
      await authorize(actor, "risk:manage", { manufacturerId: m.manufacturerId }, { type: "risk_case", id: c.id });
      await tx
        .update(schema.riskCases)
        .set({ status: status as "open", resolutionNote: note || c.resolutionNote, updatedAt: new Date() })
        .where(eq(schema.riskCases.id, c.id));
      await appendAudit(tx, {
        manufacturerId: m.manufacturerId,
        actorType: "user",
        actorId: actor.userId,
        action: "risk_case.update",
        resourceType: "risk_case",
        resourceId: c.id,
        decision: "allow",
        detail: { status, note },
      });
    });
    revalidatePath("/app/risk");
    return { ok: true, message: "Case updated." };
  });
}
