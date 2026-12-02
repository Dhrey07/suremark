import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AuthFrame } from "@/components/auth-frame";
import { Field, inputClass } from "@/components/ui";
import { requestPasswordResetAction } from "./actions";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <AuthFrame eyebrow="Account recovery" title="Reset your password" description="Enter your work email and we will send a reset link if an account exists.">
      <ActionForm action={requestPasswordResetAction} className="mt-8 space-y-5">
        <Field label="Email address">
          <input name="email" type="email" required autoComplete="email" className={inputClass} />
        </Field>
        <SubmitButton size="lg" className="w-full" pendingText="Sending…">Send reset link</SubmitButton>
        <p className="text-center text-[13.5px] text-navy-500"><a href="/sign-in" className="-my-3 inline-block py-3 text-navy-900 underline decoration-line-strong underline-offset-4 hover:decoration-navy-900">Back to sign in</a></p>
      </ActionForm>
    </AuthFrame>
  );
}
