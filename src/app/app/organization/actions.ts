"use server";

import { revalidatePath } from "next/cache";
import { attempt, str, type ActionState } from "@/lib/action";
import { deliveryState } from "@/lib/delivery-state";
import { invalid } from "@/lib/errors";
import { publicBaseUrl } from "@/lib/request-context";
import {
  archiveRole,
  changeMemberRole,
  createRole,
  inviteMember,
  resendInvitation,
  revokeInvitation,
  saveHierarchy,
  setMemberStatus,
  updateOrganizationProfile,
  updateRole,
  type HierarchyNode,
} from "@/lib/services/organization";
import { requireActor } from "@/lib/session";

const refresh = () => {
  revalidatePath("/app/organization", "layout");
  revalidatePath("/app", "layout");
};

function roleInput(fd: FormData) {
  return {
    name: str(fd, "name"),
    description: str(fd, "description"),
    department: str(fd, "department"),
    designation: str(fd, "designation"),
    parentRoleId: str(fd, "parentRoleId") || null,
    permissions: fd.getAll("permissions").map(String),
  };
}

export async function updateProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    await updateOrganizationProfile(actor, {
      tradingName: str(fd, "tradingName"),
      address: str(fd, "address"),
      officialEmail: str(fd, "officialEmail"),
      phone: str(fd, "phone"),
      website: str(fd, "website"),
      contactName: str(fd, "contactName"),
      contactEmail: str(fd, "contactEmail"),
      contactPhone: str(fd, "contactPhone"),
      contactTitle: str(fd, "contactTitle"),
      emailDomains: str(fd, "emailDomains"),
      enforceEmailDomains: fd.get("enforceEmailDomains") === "on",
    });
    refresh();
    return { ok: true, message: "Company profile saved." };
  });
}

export async function createRoleAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const role = await createRole(actor, roleInput(fd));
    refresh();
    return { ok: true, message: `Role "${role.name}" created.` };
  });
}

export async function updateRoleAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    await updateRole(actor, str(fd, "roleId"), roleInput(fd));
    refresh();
    return { ok: true, message: "Role saved. Members with this role get the updated permissions on their next page load." };
  });
}

export async function archiveRoleAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    await archiveRole(actor, str(fd, "roleId"));
    refresh();
    return { ok: true, message: "Role archived." };
  });
}

export async function saveHierarchyAction(rootId: string, nodes: HierarchyNode[]): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const res = await saveHierarchy(actor, rootId, nodes);
    refresh();
    return { ok: true, message: res.changed ? `Organizational structure saved (${res.changed} role${res.changed === 1 ? "" : "s"} updated).` : "No changes to save." };
  });
}

export async function inviteMemberAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const res = await inviteMember(
      actor,
      {
        name: str(fd, "name"),
        email: str(fd, "email"),
        roleId: str(fd, "roleId"),
        department: str(fd, "department"),
        designation: str(fd, "designation"),
        scopeType: str(fd, "scope").split(":")[0],
        scopeId: str(fd, "scope").split(":")[1],
      },
      await publicBaseUrl(),
    );
    refresh();
    return deliveryState(res, `Invitation emailed to ${res.email}.`);
  });
}

export async function resendInvitationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const res = await resendInvitation(actor, str(fd, "invitationId"), await publicBaseUrl());
    refresh();
    return deliveryState(res, `A new invitation link was emailed to ${res.email}. Earlier links no longer work.`);
  });
}

export async function revokeInvitationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    await revokeInvitation(actor, str(fd, "invitationId"));
    refresh();
    return { ok: true, message: "Invitation revoked." };
  });
}

export async function changeMemberRoleAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    await changeMemberRole(actor, str(fd, "membershipId"), str(fd, "roleId"));
    refresh();
    return { ok: true, message: "Role updated." };
  });
}

export async function setMemberStatusAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireActor();
  return attempt(async () => {
    const status = str(fd, "status");
    if (status !== "active" && status !== "suspended" && status !== "removed") throw invalid("Invalid status.");
    if (status === "removed" && str(fd, "confirm") !== "yes") throw invalid("Confirm the removal first.");
    await setMemberStatus(actor, str(fd, "membershipId"), status);
    refresh();
    return { ok: true, message: status === "active" ? "Member reactivated." : status === "suspended" ? "Member suspended. Their access was revoked immediately." : "Member removed from the organization." };
  });
}
