import type { ActionState } from "./action";
import type { InviteResult } from "./services/organization";

/** Maps an invitation delivery outcome to form state without ever claiming an email was sent when it was not. */
export function deliveryState(res: InviteResult, sentMessage: string): ActionState {
  if (res.delivery === "sent") return { ok: true, message: sentMessage };
  if (res.delivery === "failed") return { ok: true, message: "The invitation was saved, but the email could not be delivered. Share the secure link below.", data: { link: res.link, email: res.email } };
  return { ok: true, message: "The invitation was saved.", data: { link: res.link, email: res.email } };
}
