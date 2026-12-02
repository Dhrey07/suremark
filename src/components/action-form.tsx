"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/action";
import { Icon } from "./icons";
import { buttonClass, cx, type ButtonSize, type ButtonVariant } from "./ui";

const PendingContext = createContext(false);

export function SubmitButton({
  children,
  variant = "primary",
  size = "md",
  pendingText,
  disabled,
  className,
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  pendingText?: string;
  disabled?: boolean;
  className?: string;
}) {
  const status = useFormStatus();
  const pending = useContext(PendingContext) || status.pending;
  return (
    <button type="submit" disabled={pending || disabled} className={cx(buttonClass(variant, size), className)}>
      {pending ? (
        <>
          <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent opacity-70" aria-hidden />
          {pendingText ?? "Working…"}
        </>
      ) : (
        children
      )}
    </button>
  );
}

/**
 * Form bound to a server action; shows the returned error or success message inline.
 * Submits via onSubmit so typed values survive a failed attempt (a bare `action` prop resets the form).
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  // The fieldset is display:contents, so vertical rhythm classes must also sit on it to reach the fields.
  const rhythm = (className ?? "").split(/\s+/).filter((c) => /^([a-z0-9]+:)?space-y-/.test(c)).join(" ");
  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={ref}
      className={className}
      // Never let a pre-hydration submit fall back to GET and leak fields (passwords, emails) into the URL.
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
        const fd = new FormData(e.currentTarget, submitter);
        startTransition(() => formAction(fd));
      }}
    >
      <PendingContext.Provider value={pending}>
        <fieldset disabled={pending} className={cx("contents", rhythm)}>
          {children}
        </fieldset>
      </PendingContext.Provider>
      {state.error && (
        <p role="alert" className="mt-4 flex animate-fade-in gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm leading-6 text-red-800">
          <Icon name="alert" className="mt-1 size-4 shrink-0" />
          <span>{state.error}</span>
        </p>
      )}
      {state.ok && isLinkData(state.data) && <SecureLink data={state.data} />}
      {state.ok && state.message && (
        <p role="status" className="mt-4 flex animate-fade-in gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm leading-6 text-emerald-900">
          <Icon name="check" className="mt-1 size-4 shrink-0" strokeWidth={2.4} />
          <span>{state.message}</span>
        </p>
      )}
    </form>
  );
}

type LinkData = { link: string; email?: string };
function isLinkData(d: unknown): d is LinkData {
  return !!d && typeof d === "object" && typeof (d as LinkData).link === "string";
}

/** Shows a single-use secure link once, when it could not be delivered by email. */
function SecureLink({ data }: { data: LinkData }) {
  const [copied, setCopied] = useState(false);
  return (
    <div role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
      <div className="flex items-center gap-2 font-semibold">
        <Icon name="link" className="size-4" /> Email delivery is not configured
      </div>
      <p className="mt-1 leading-6">Share this secure, single-use link{data.email ? ` with ${data.email}` : ""} directly. It will not be shown again.</p>
      <div className="mt-2.5 flex gap-2">
        <input readOnly value={data.link} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 font-mono text-xs text-navy-800" aria-label="Invitation link" />
        <button
          type="button"
          className="shrink-0 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
          onClick={async () => {
            await navigator.clipboard.writeText(data.link);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}
