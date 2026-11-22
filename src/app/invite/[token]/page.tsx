import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AuthFrame } from "@/components/auth-frame";
import { Icon } from "@/components/icons";
import { buttonClass, Field, inputClass } from "@/components/ui";
import { formatDateTime } from "@/lib/dates";
import { getInvitationByToken } from "@/lib/services/organization";
import { acceptInvitationAction } from "./actions";

export const metadata: Metadata = { title: "Accept invitation", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

const ENDED: Record<string, { title: string; body: string }> = {
  invalid: { title: "This invitation link is not valid.", body: "Check that you opened the full link from your invitation email, or ask your administrator to send a new one." },
  accepted: { title: "This invitation has already been used.", body: "Your account is active. Sign in with your company email address." },
  revoked: { title: "This invitation was withdrawn.", body: "Ask your organization's administrator to send you a new invitation." },
  expired: { title: "This invitation has expired.", body: "Invitation links work for a limited time. Ask your administrator to resend it." },
  inactive: { title: "This organization is not active on Truora.", body: "Contact your organization's administrator or the Truora team." },
};

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = await getInvitationByToken(token);
  if (inv.state !== "pending") {
    const e = ENDED[inv.state];
    return (
      <AuthFrame eyebrow={"organization" in inv && inv.organization ? inv.organization : "Invitation"} title={e.title} description={e.body}>
        <div className="mt-8 flex flex-wrap gap-2">
          <Link href="/sign-in" className={buttonClass("primary")}>Go to sign in</Link>
          <Link href="/book-a-demo" className={buttonClass("secondary")}>Contact Truora</Link>
        </div>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame
      eyebrow={inv.kind === "administrator" ? "Activate your organization" : "You're invited"}
      title={`Join ${inv.organization} on Truora`}
      description={
        inv.kind === "administrator"
          ? "Your organization has been set up on Truora and you are its first administrator. Set your password to activate the workspace."
          : `${inv.invitedBy ?? "Your administrator"} invited you to your organization's product authentication workspace.`
      }
    >
      <dl className="mt-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line text-sm">
        {[
          ["Organization", inv.organization],
          ["Role", inv.role],
          ...(inv.department ? [["Department", inv.department]] : []),
          ["Invitation for", inv.email],
          ["Link expires", formatDateTime(inv.expiresAt)],
        ].map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-4 bg-white px-4 py-2.5">
            <dt className="text-navy-400">{k}</dt>
            <dd className="text-right font-medium text-navy-900">{v}</dd>
          </div>
        ))}
      </dl>
      <ActionForm action={acceptInvitationAction} className="mt-7 space-y-5">
        <input type="hidden" name="token" value={token} />
        <Field label="Confirm your company email" hint="Enter the address this invitation was sent to.">
          <input name="email" type="email" required autoComplete="username" className={inputClass} />
        </Field>
        <Field label="Full name">
          <input name="name" required minLength={2} maxLength={140} defaultValue={inv.name} autoComplete="name" className={inputClass} />
        </Field>
        <Field label="Create a password" hint="At least 12 characters with uppercase, lowercase and a number.">
          <input name="password" type="password" required minLength={12} autoComplete="new-password" className={inputClass} />
        </Field>
        <Field label="Confirm password">
          <input name="confirmPassword" type="password" required minLength={12} autoComplete="new-password" className={inputClass} />
        </Field>
        <label className="flex items-start gap-3 text-sm leading-6 text-navy-600">
          <input name="terms" type="checkbox" required className="mt-1 size-4 rounded border-line-strong" />
          <span>I accept the Truora platform terms and confirm I am joining {inv.organization} as an employee or authorized representative.</span>
        </label>
        <SubmitButton size="lg" className="w-full" pendingText="Activating your account…">
          <Icon name="check" className="size-4" /> Accept invitation
        </SubmitButton>
      </ActionForm>
      <p className="mt-6 text-xs leading-5 text-navy-400">Your organization and role are set by your administrator. If you were not expecting this invitation, you can close this page.</p>
    </AuthFrame>
  );
}
