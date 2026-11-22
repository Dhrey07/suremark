import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AuthFrame } from "@/components/auth-frame";
import { Field, inputClass } from "@/components/ui";
import { requestPasswordResetAction } from "./actions";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <AuthFrame eyebrow="Account recovery" title="Reset your password." description="Enter your work email. The response is identical whether or not an account exists.">
      <ActionForm action={requestPasswordResetAction} className="mt-8 space-y-5">
        <Field label="Email address">
          <input name="email" type="email" required autoComplete="email" className={inputClass} />
        </Field>
        <SubmitButton size="lg" className="w-full" pendingText="Preparing reset…">Continue</SubmitButton>
      </ActionForm>
    </AuthFrame>
  );
}
