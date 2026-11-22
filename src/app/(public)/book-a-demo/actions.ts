"use server";

import { attempt, str, type ActionState } from "@/lib/action";
import { requestContext } from "@/lib/request-context";
import { submitDemoRequest } from "@/lib/services/organization";

export async function submitDemoRequestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const ctx = await requestContext("web");
    await submitDemoRequest(
      {
        name: str(fd, "name"),
        email: str(fd, "email"),
        company: str(fd, "company"),
        jobTitle: str(fd, "jobTitle"),
        phone: str(fd, "phone"),
        country: str(fd, "country"),
        industry: str(fd, "industry"),
        companySize: str(fd, "companySize"),
        objective: str(fd, "objective"),
        message: str(fd, "message"),
      },
      ctx.clientKey,
    );
    return { ok: true, message: "Thank you. Our team has your request and will contact you to arrange a demo." };
  });
}
