"use client";

import { useEffect, useRef, useState } from "react";
import { VerifyResultView } from "@/components/verify-result";
import type { VerifyResult } from "@/lib/verify";
import { checkQrAction } from "../../actions";

/** Authentication-in-progress state: a scanning frame over an identity mark. */
function Authenticating() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-raised" role="status" aria-live="polite">
      <div className="relative flex h-56 items-center justify-center overflow-hidden bg-navy-950">
        <div className="brand-grid-dark absolute inset-0 opacity-70" aria-hidden />
        <div className="absolute size-52 rounded-full bg-brand-600/30 blur-3xl" aria-hidden />
        <div className="relative size-32" aria-hidden>
          <svg viewBox="0 0 100 100" className="size-full">
            {[[8, 8], [62, 8], [8, 62]].map(([x, y]) => (
              <g key={`${x}-${y}`}>
                <rect x={x} y={y} width="30" height="30" rx="4" fill="none" stroke="#c3cde2" strokeWidth="5" />
                <rect x={x + 9} y={y + 9} width="12" height="12" rx="1.5" fill="#c3cde2" />
              </g>
            ))}
            {[[62, 62], [74, 70], [86, 62], [62, 86], [80, 84], [48, 20], [48, 52], [20, 48], [52, 76]].map(([x, y]) => (
              <rect key={`${x}-${y}`} x={x} y={y} width="8" height="8" rx="1.5" fill="#94a3c4" />
            ))}
          </svg>
          <span className="absolute inset-x-[-12%] top-0 h-1/3 animate-scan bg-gradient-to-b from-transparent via-signal-400/25 to-signal-300" />
          {[["left-[-10%] top-[-10%]", "border-l-2 border-t-2"], ["right-[-10%] top-[-10%]", "border-r-2 border-t-2"], ["bottom-[-10%] left-[-10%]", "border-b-2 border-l-2"], ["bottom-[-10%] right-[-10%]", "border-b-2 border-r-2"]].map(([pos, b]) => (
            <span key={pos} className={`absolute size-6 rounded-sm border-signal-400 ${pos} ${b}`} />
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3 p-5">
        <span className="size-5 shrink-0 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" aria-hidden />
        <div>
          <div className="text-sm font-semibold text-navy-900">Authenticating this pack&apos;s identity…</div>
          <div className="text-xs text-navy-400">Confirming this code with the brand</div>
        </div>
      </div>
    </div>
  );
}

/**
 * The check runs from the browser after load, never on the GET itself, so link previews and
 * crawlers that open the URL do not register as consumer scans.
 */
export function QrCheck({ payload }: { payload: string }) {
  const [result, setResult] = useState<VerifyResult | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    checkQrAction(payload).then(setResult, () =>
      setResult({
        status: "unavailable",
        assurance: "identity_only",
        headline: "Verification temporarily unavailable",
        message: "We cannot check codes right now. This is not a confirmation either way. Please try again shortly.",
        checkedAt: new Date().toISOString(),
      }),
    );
  }, [payload]);

  if (!result) return <Authenticating />;
  return <VerifyResultView result={result} />;
}
