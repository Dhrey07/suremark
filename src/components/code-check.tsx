"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { checkCodeAction } from "@/app/(public)/actions";
import { Icon } from "./icons";
import { VerifyResultView } from "./verify-result";

function VerifyButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="group relative inline-flex min-h-13 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-navy-900 px-5 py-3.5 text-base font-semibold text-white shadow-raised transition hover:bg-brand-700 disabled:cursor-wait disabled:opacity-90"
    >
      {pending ? (
        <>
          <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
          Checking product…
        </>
      ) : (
        <>
          <Icon name="shield" className="size-5 text-signal-300" />
          Verify product
        </>
      )}
    </button>
  );
}

export function CodeCheck() {
  const [state, action] = useActionState(checkCodeAction, {});
  return (
    <div className="space-y-5">
      <form action={action} className="space-y-3">
        <label htmlFor="code" className="block text-[13px] font-medium text-navy-700">
          16-digit product code
        </label>
        <div className="relative">
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0000 0000 0000 0000"
            maxLength={19}
            required
            onInput={(event) => {
              const input = event.currentTarget;
              input.value = input.value.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
            }}
            aria-describedby="code-hint"
            className="block min-h-16 w-full rounded-xl border-0 bg-paper px-3 py-4 text-center font-mono text-[clamp(1rem,5.2vw,1.25rem)] tracking-[0.08em] text-navy-900 min-[400px]:tracking-[0.14em] ring-1 ring-inset ring-line-strong transition placeholder:text-navy-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 sm:text-2xl"
          />
        </div>
        <p id="code-hint" className="text-xs text-navy-400">Spaces are added automatically. You can paste the full number.</p>
        <VerifyButton />
      </form>
      {state.error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">{state.error}</p>
      )}
      {state.result && <VerifyResultView key={state.result.checkedAt} result={state.result} />}
    </div>
  );
}
