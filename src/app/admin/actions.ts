"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { attempt, str, type ActionState } from "@/lib/action";
import { authorizePlatform } from "@/lib/authz";
import { env } from "@/lib/env";
import { forbidden } from "@/lib/errors";
import { resetDatabase, seedDemo } from "@/lib/seed";
import { requireActor } from "@/lib/session";
import { reviewManufacturer, reviewProduct, setManufacturerOperationalStatus } from "@/lib/services/catalog";
import { provisionManufacturer, resendAdministratorInvitation, updateDemoRequest } from "@/lib/services/organization";
import { publicBaseUrl } from "@/lib/request-context";
import { deliveryState } from "@/lib/delivery-state";

export async function provisionManufacturerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const res = await provisionManufacturer(
      actor,
      {
        legalName: str(fd, "legalName"),
        tradingName: str(fd, "tradingName"),
        rcNumber: str(fd, "rcNumber"),
        industry: str(fd, "industry"),
        country: str(fd, "country"),
        hqState: str(fd, "hqState"),
        address: str(fd, "address"),
        officialEmail: str(fd, "officialEmail"),
        website: str(fd, "website"),
        phone: str(fd, "phone"),
        emailDomains: str(fd, "emailDomains"),
        enforceEmailDomains: fd.get("enforceEmailDomains") === "on",
        contactName: str(fd, "contactName"),
        contactEmail: str(fd, "contactEmail"),
        contactPhone: str(fd, "contactPhone"),
        contactTitle: str(fd, "contactTitle"),
      },
      await publicBaseUrl(),
    );
    revalidatePath("/admin");
    return deliveryState(res, `Organization provisioned. An activation invitation was emailed to ${res.email}.`);
  });
}

export async function resendAdministratorInvitationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const res = await resendAdministratorInvitation(actor, str(fd, "invitationId"), await publicBaseUrl());
    revalidatePath("/admin");
    return deliveryState(res, `A new activation link was emailed to ${res.email}.`);
  });
}

export async function updateDemoRequestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    await updateDemoRequest(actor, str(fd, "id"), str(fd, "status") === "closed" ? "closed" : "contacted");
    revalidatePath("/admin");
  });
}

export async function reviewManufacturerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const approve = str(fd, "decision") === "approve";
    await reviewManufacturer(actor, str(fd, "manufacturerId"), approve);
    revalidatePath("/admin");
    return { ok: true, message: approve ? "Manufacturer approved. Its members can now sign in to the portal." : "Application rejected." };
  });
}

export async function reviewProductAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const approve = str(fd, "decision") === "approve";
    await reviewProduct(actor, str(fd, "productId"), approve);
    revalidatePath("/admin");
    return { ok: true, message: approve ? "Product approved for issuance." : "Product rejected." };
  });
}

export async function resetDemoAction(_: ActionState): Promise<ActionState> {
  const actor = await requireActor();
  const res = await attempt(async () => {
    if (!env.demoMode) throw forbidden("Demo reset is disabled.");
    await authorizePlatform(actor, "demo:reset");
    await resetDatabase();
    await seedDemo(env.demoPassword);
  });
  if (res.error) return res;
  redirect("/login");
}

export async function governManufacturerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const suspended = str(fd, "operation") === "suspend";
    await setManufacturerOperationalStatus(actor, str(fd, "manufacturerId"), suspended, str(fd, "reason"));
    revalidatePath("/admin");
    return { ok: true, message: suspended ? "Manufacturer suspended and active tenant access revoked." : "Manufacturer reactivated." };
  });
}
