import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AuthFrame } from "@/components/auth-frame";
import { Field, inputClass } from "@/components/ui";
import { resetPasswordAction } from "./actions";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <AuthFrame eyebrow="Account recovery" title="Choose a new password." description="Use at least 12 characters with uppercase, lowercase and a number.">
      <ActionForm action={resetPasswordAction} className="mt-8 space-y-5">
        <input type="hidden" name="token" value={token} />
        <Field label="New password">
          <input name="password" type="password" required minLength={12} autoComplete="new-password" className={inputClass} />
        </Field>
        <Field label="Confirm password">
          <input name="confirmPassword" type="password" required minLength={12} autoComplete="new-password" className={inputClass} />
        </Field>
        <SubmitButton size="lg" className="w-full" pendingText="Updating password…">Update password</SubmitButton>
      </ActionForm>
    </AuthFrame>
  );
}
