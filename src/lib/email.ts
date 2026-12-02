import "server-only";

export type EmailMessage = { to: string; subject: string; text: string; html: string };
export type DeliveryResult = { status: "sent" } | { status: "failed"; error: string } | { status: "not_configured" };

/** True when an outbound email provider is configured (Resend HTTP API). */
export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/**
 * Sends a transactional email. Never pretends: returns `not_configured` when no provider is set,
 * so callers can show the secure link to an administrator instead of claiming delivery.
 */
export async function sendEmail(message: EmailMessage): Promise<DeliveryResult> {
  if (!emailConfigured()) return { status: "not_configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { status: "failed", error: `Provider responded ${res.status}` };
    return { status: "sent" };
  } catch (error) {
    return { status: "failed", error: error instanceof Error ? error.message.slice(0, 200) : "Unknown delivery error" };
  }
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function invitationEmail(input: { name: string; organization: string; role: string; link: string; administrator: boolean; expiresAt: Date }): Omit<EmailMessage, "to"> {
  const first = input.name.split(/\s+/)[0] || input.name;
  const subject = input.administrator ? `Activate ${input.organization} on Suremark` : `You've been invited to join ${input.organization} on Suremark`;
  const intro = input.administrator
    ? `Your organization, ${input.organization}, has been set up on Suremark. You are its first administrator.`
    : `You've been invited to join ${input.organization} on Suremark.`;
  const expires = input.expiresAt.toUTCString();
  const text = [
    `Hello ${first},`,
    "",
    intro,
    "",
    "Your organization uses Suremark to manage product authentication, serialization and traceability operations.",
    "",
    `Your assigned role is ${input.role}.`,
    "",
    "Accept your invitation using the secure link below to activate your account and access your organization's workspace:",
    input.link,
    "",
    `This link can be used once and expires on ${expires}.`,
    "",
    "If you were not expecting this invitation, you can safely ignore this email.",
    "",
    "The Suremark Team",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f7fb;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0b1736">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e3e8f1;border-radius:16px">
<tr><td style="padding:28px 32px;border-bottom:1px solid #e3e8f1;font-weight:600;letter-spacing:-.01em;font-size:17px">Suremark</td></tr>
<tr><td style="padding:32px">
<p style="margin:0 0 16px">Hello ${escape(first)},</p>
<p style="margin:0 0 16px;line-height:1.6">${escape(intro)}</p>
<p style="margin:0 0 16px;line-height:1.6">Your organization uses Suremark to manage product authentication, serialization and traceability operations.</p>
<p style="margin:0 0 24px;line-height:1.6">Your assigned role is <strong>${escape(input.role)}</strong>.</p>
<p style="margin:0 0 24px"><a href="${escape(input.link)}" style="display:inline-block;background:#0b1736;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:600">Accept invitation</a></p>
<p style="margin:0 0 8px;font-size:13px;color:#45557f;line-height:1.6">This link can be used once and expires on ${escape(expires)}.</p>
<p style="margin:0;font-size:13px;color:#45557f;line-height:1.6">If you were not expecting this invitation, you can safely ignore this email.</p>
</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid #e3e8f1;font-size:12px;color:#6676a0">The Suremark Team</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}
