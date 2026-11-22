"use server";

import { redirect } from "next/navigation";
import { attempt, str, type ActionState } from "@/lib/action";
import { invalid } from "@/lib/errors";
import { acceptInvitation } from "@/lib/services/organization";
import { startSession } from "@/lib/session";

export async function acceptInvitationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let accepted = false;
  const res = await attempt(async () => {
    if (str(fd, "password") !== str(fd, "confirmPassword")) throw invalid("Passwords do not match.");
    const { userId } = await acceptInvitation({
      token: str(fd, "token"),
      email: str(fd, "email"),
      name: str(fd, "name"),
      password: str(fd, "password"),
      acceptTerms: fd.get("terms") === "on",
    });
    await startSession(userId, { action: "auth.activation_sign_in" });
    accepted = true;
  });
  if (accepted) redirect("/app?welcome=1");
  return res;
}
