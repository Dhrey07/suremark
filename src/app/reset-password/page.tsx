import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AuthFrame } from "@/components/auth-frame";
import { PasswordInput } from "@/components/auth-page";
import { Field } from "@/components/ui";
import { resetPasswordAction } from "./actions";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <AuthFrame eyebrow="Account recovery" title="Choose a new password" description="Use at least 12 characters, including an uppercase letter, a lowercase letter and a number.">
      <ActionForm action={resetPasswordAction} className="mt-8 space-y-5">
        <input type="hidden" name="token" value={token} />
        <Field label="New password">
          <PasswordInput name="password" autoComplete="new-password" minLength={12} />
        </Field>
        <Field label="Confirm password">
          <PasswordInput name="confirmPassword" autoComplete="new-password" minLength={12} />
        </Field>
        <SubmitButton size="lg" className="w-full" pendingText="Updating password…">Update password</SubmitButton>
      </ActionForm>
    </AuthFrame>
  );
}
