"use server";

import { revalidatePath } from "next/cache";
import { attempt, str, type ActionState } from "@/lib/action";
import { requireActor } from "@/lib/session";
import { archiveInspectionProfile, createDelegation, createInspectionProfile, recordStockMovement, revokeDelegation, updatePolicy, type StockKind } from "@/lib/services/governance";

const PATH = "/app/organization/governance";
const num = (fd: FormData, k: string) => Number(str(fd, k));

export async function updatePolicyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    await updatePolicy(actor, {
      spareAllowancePercent: num(fd, "spareAllowancePercent"),
      cameraMinSample: num(fd, "cameraMinSample"),
      cameraFailureThresholdPercent: num(fd, "cameraFailureThresholdPercent"),
      approvalSlaHours: num(fd, "approvalSlaHours"),
      qaSlaHours: num(fd, "qaSlaHours"),
      holdSlaHours: num(fd, "holdSlaHours"),
      requireDestructionRecord: fd.get("requireDestructionRecord") === "on",
    });
    revalidatePath(PATH);
    return { ok: true, message: "Operating policy saved. The change is recorded in the audit log." };
  });
}

export async function createProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    await createInspectionProfile(actor, {
      name: str(fd, "name"),
      samplingMethod: str(fd, "samplingMethod"),
      sampleSize: Number.parseInt(str(fd, "sampleSize"), 10),
      acceptanceDefects: Number.parseInt(str(fd, "acceptanceDefects"), 10),
      appliesTo: str(fd, "appliesTo"),
      riskLevel: (str(fd, "riskLevel") || "medium") as "low" | "medium" | "high",
    });
    revalidatePath(PATH);
    return { ok: true, message: "Inspection profile created." };
  });
}

export async function archiveProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    await archiveInspectionProfile(actor, str(fd, "profileId"));
    revalidatePath(PATH);
    return { ok: true, message: "Profile archived. Past inspections keep their reference to it." };
  });
}

export async function createDelegationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const startsAt = new Date(str(fd, "startsAt") || Date.now());
    const expiresAt = new Date(str(fd, "expiresAt"));
    await createDelegation(actor, {
      delegateUserId: str(fd, "delegateUserId"),
      permissions: fd.getAll("permissions").map(String),
      factoryId: str(fd, "factoryId") || null,
      startsAt,
      expiresAt,
      reason: str(fd, "reason"),
    });
    revalidatePath(PATH);
    return { ok: true, message: "Delegation granted. The delegate has been notified and the grant is in the audit log." };
  });
}

export async function revokeDelegationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    await revokeDelegation(actor, str(fd, "delegationId"));
    revalidatePath(PATH);
    return { ok: true, message: "Delegation revoked immediately." };
  });
}

export async function stockMovementAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const r = await recordStockMovement(actor, {
      factoryId: str(fd, "factoryId"),
      kind: str(fd, "kind") as StockKind,
      quantity: Number.parseInt(str(fd, "quantity"), 10),
      reference: str(fd, "reference"),
      note: str(fd, "note"),
      witnessUserId: str(fd, "witnessUserId") || null,
    });
    revalidatePath(PATH);
    return { ok: true, message: `Recorded. ${r.balance.toLocaleString()} labels now in stock at this site.` };
  });
}
