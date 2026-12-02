"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Icon } from "./icons";
import { buttonClass, Skeleton } from "./ui";

/** Loading placeholder for workspace pages: header, a figure strip and a content block. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="animate-fade-in">
      <Skeleton className="h-3.5 w-28" />
      <Skeleton className="mt-4 h-9 w-72 max-w-full" />
      <Skeleton className="mt-3 h-4 w-[28rem] max-w-full" />
      <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="bg-white px-5 py-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-7 w-16" />
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-xl border border-line bg-white">
        <div className="border-b border-line px-6 py-4"><Skeleton className="h-4 w-40" /></div>
        <div className="space-y-4 p-6">
          {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-4 w-full" />)}
        </div>
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}

/** Error state shown inside the workspace shell, so navigation stays available. */
export function PageError({ error, reset, home }: { error: Error & { digest?: string }; reset: () => void; home: string }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <Icon name="alert" className="mx-auto size-6 text-navy-400" />
      <h1 className="mt-4 text-2xl font-light tracking-[-0.02em] text-navy-900">This page could not be loaded</h1>
      <p className="mt-2 text-[15px] leading-6 text-ink-soft">Try again. If it keeps happening, go back to the dashboard and open the page from there.</p>
      {error.digest && <p className="mt-3 font-mono text-xs text-navy-400">Reference {error.digest}</p>}
      <div className="mt-7 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={reset} className={buttonClass("primary")}>Try again</button>
        <Link href={home} className={buttonClass("secondary")}>Go to dashboard</Link>
      </div>
    </div>
  );
}
