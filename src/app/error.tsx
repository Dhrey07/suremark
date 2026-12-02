"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BrandMark, Wordmark } from "@/components/brand";
import { buttonClass } from "@/components/ui";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="flex min-h-dvh flex-col bg-paper px-5 py-8 sm:px-8">
      <Link href="/" aria-label="Suremark home" className="flex w-fit items-center gap-2.5">
        <BrandMark className="size-8" />
        <Wordmark className="text-[15px]" />
      </Link>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-16">
        <p className="text-[13px] text-navy-400">Something went wrong</p>
        <h1 className="mt-4 text-[clamp(2rem,5vw,3rem)] font-light leading-[1.08] tracking-[-0.03em] text-navy-900">We could not load this page.</h1>
        <p className="mt-5 text-[16px] leading-7 text-ink-soft">Please try again. If the problem continues, return to the homepage and try once more in a few minutes.</p>
        {error.digest && <p className="mt-4 font-mono text-[12px] text-navy-400">Reference {error.digest}</p>}
        <div className="mt-8 grid gap-3 sm:flex">
          <button type="button" onClick={reset} className={buttonClass("primary", "lg")}>Try again</button>
          <Link href="/" className={buttonClass("secondary", "lg")}>Go to the homepage</Link>
        </div>
      </div>
    </main>
  );
}
