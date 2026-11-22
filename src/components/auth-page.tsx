"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { ActionState } from "@/lib/action";
import { ActionForm, SubmitButton } from "./action-form";
import { Logo, TruoraMark, Wordmark } from "./brand";
import { Icon } from "./icons";
import { inputClass } from "./ui";

type DemoAccount = { label: string; email: string; password: string };

/** Decorative identity stack used on the auth canvas. */
function IdentityStack({ platform }: { platform: boolean }) {
  const steps = platform ? ["Manufacturer approved", "Identities issued", "Network verified"] : ["Product registered", "Identity issued", "Verified"];
  return (
    <div className="relative mx-auto h-72 w-full max-w-md [perspective:1100px]" aria-hidden>
      <div className="absolute inset-0 [transform:rotateX(52deg)_rotateZ(-32deg)] [transform-style:preserve-3d]">
        {steps.map((s, i) => (
          <div key={s} className="absolute left-1/2 top-1/2 h-36 w-56 [transform-style:preserve-3d]" style={{ transform: `translate(-50%, -50%) translateZ(${i * 52}px)` }}>
            <div className="h-full w-full rounded-xl border border-white/15 bg-white/[0.06] shadow-float backdrop-blur-sm" style={{ animation: `float 7s ease-in-out ${i * 0.6}s infinite` }}>
              <div className="flex h-full flex-col justify-between p-4">
                <div className="flex items-center justify-between">
                  <span className={`size-2 rounded-full ${i === 2 ? "bg-signal-400" : "bg-brand-400"}`} />
                  <span className="font-mono text-[10px] text-navy-200">0{i + 1}</span>
                </div>
                <div className="text-sm font-semibold text-white">{s}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AuthPage({
  kind,
  action,
  demoAccounts = [],
  databaseConfigured = true,
}: {
  kind: "manufacturer" | "platform";
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  demoAccounts?: DemoAccount[];
  databaseConfigured?: boolean;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const platform = kind === "platform";
  const fill = (account: DemoAccount) => {
    if (emailRef.current) emailRef.current.value = account.email;
    if (passwordRef.current) passwordRef.current.value = account.password;
    emailRef.current?.focus();
  };

  return (
    <main className="min-h-dvh bg-paper lg:grid lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden min-h-dvh overflow-hidden bg-navy-950 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="brand-grid-dark absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" aria-hidden />
        <div className="absolute -right-32 top-1/4 size-[32rem] rounded-full bg-brand-600/30 blur-[120px]" aria-hidden />
        <Link href="/" className="relative flex items-center gap-2.5" aria-label="Truora home">
          <TruoraMark inverse className="size-9" />
          <Wordmark inverse />
        </Link>
        <div className="relative">
          <IdentityStack platform={platform} />
          <div className="mt-6 max-w-xl">
            <div className="inline-flex items-center gap-2 text-[12px] font-semibold text-signal-300">
              <span className="h-px w-6 bg-signal-400" aria-hidden />
              {platform ? "Restricted operations" : "Manufacturer workspace"}
            </div>
            <h1 className="mt-5 text-[clamp(2.6rem,4.2vw,4rem)] font-light leading-[1] tracking-[-0.045em]">
              {platform ? "Protect the network behind every check." : "Every product has a story. Make yours verifiable."}
            </h1>
            <p className="mt-5 max-w-lg text-[17px] leading-8 text-navy-200">
              {platform ? "Oversee manufacturers, identity infrastructure and verification operations from one secure workspace." : "Manage products, batches and verification identities in one secure workspace."}
            </p>
          </div>
        </div>
        <div className="relative flex items-center gap-6 text-xs text-navy-300">
          <span className="flex items-center gap-1.5"><Icon name="lock" className="size-3.5" /> Secure access</span>
          <span className="flex items-center gap-1.5"><Icon name="audit" className="size-3.5" /> Every action recorded</span>
        </div>
      </section>

      <section className="flex min-h-dvh items-center justify-center px-4 py-8 sm:px-8 lg:px-12">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-10 flex items-center justify-between lg:hidden">
            <Logo />
            <Link href="/verify" className="text-sm font-medium text-navy-500">Verify a product</Link>
          </div>
          <p className="text-[14px] text-ink-soft">{platform ? "Platform administration" : "Manufacturer portal"}</p>
          <h1 className="mt-2 text-[2.2rem] font-light leading-tight tracking-[-0.04em] text-navy-900">{platform ? "Secure sign in" : "Welcome back to Truora."}</h1>
          <p className="mt-2 text-sm leading-6 text-navy-500">{platform ? "Use your authorized platform account to continue." : "Sign in to access your organization's product authentication and traceability workspace."}</p>

          {!databaseConfigured && (
            <div role="status" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              <b>Sign-in is unavailable.</b>
              <p className="mt-1">The service is not connected yet. Please try again later.</p>
            </div>
          )}

          <ActionForm action={action} className="mt-8 space-y-5">
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-navy-700">Email address</span>
              <span className="sr-only">Use your official company email.</span>
              <input ref={emailRef} name="email" type="email" required autoCapitalize="none" spellCheck={false} autoComplete="username" className={inputClass} placeholder={platform ? "name@platform.com" : "name@yourcompany.com"} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-navy-700">Password</span>
              <span className="relative block">
                <input ref={passwordRef} name="password" type={showPassword ? "text" : "password"} required minLength={8} autoComplete="current-password" className={`${inputClass} pr-16`} />
                <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute inset-y-0 right-0 px-3.5 text-xs font-semibold text-brand-600 hover:text-brand-800" aria-label={showPassword ? "Hide password" : "Show password"}>
                  {showPassword ? "Hide" : "Show"}
                </button>
              </span>
            </label>
            <div className="flex items-center justify-between gap-3 text-sm">
              <label className="flex items-center gap-2 text-navy-500">
                <input name="remember" type="checkbox" className="size-4 rounded border-line-strong" />
                Keep me signed in
              </label>
              <Link href="/forgot-password" className="font-medium text-brand-600 hover:text-brand-800">Forgot password?</Link>
            </div>
            <SubmitButton disabled={!databaseConfigured} size="lg" className="w-full" pendingText="Signing in securely…">Sign in</SubmitButton>
          </ActionForm>

          {demoAccounts.length > 0 && (
            <details className="group mt-7 rounded-xl border border-line bg-white p-4 shadow-card">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-navy-900">
                Try a demo account
                <Icon name="chevronDown" className="size-4 text-navy-400 transition group-open:rotate-180" />
              </summary>
              <p className="mt-1 text-xs leading-5 text-navy-400">Select a role to fill the form, then sign in normally.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {demoAccounts.map((account) => (
                  <button key={account.email} type="button" onClick={() => fill(account)} className="rounded-xl bg-navy-50 px-3 py-2.5 text-left text-sm font-medium text-navy-700 transition hover:bg-brand-50 hover:text-brand-800">
                    {account.label}
                  </button>
                ))}
              </div>
            </details>
          )}

          {!platform && (
            <p className="mt-6 rounded-xl border border-line bg-white px-4 py-3.5 text-sm leading-6 text-navy-500">
              New to Truora? <Link href="/book-a-demo" className="font-semibold text-brand-700 hover:text-brand-900">Book a demo</Link> to get your organization onboarded.
            </p>
          )}

          <div className="mt-8 border-t border-line pt-5 text-center text-sm text-navy-400">
            {platform ? (
              <>Work for a manufacturer? <Link className="font-semibold text-brand-600" href="/sign-in">Manufacturer sign in</Link></>
            ) : (
              <>Truora platform team? <Link className="font-semibold text-brand-600" href="/admin/login">Administration sign in</Link></>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
