import Link from "next/link";
import { formatDate, formatDateTime } from "@/lib/dates";
import type { VerifyResult } from "@/lib/verify";
import { Icon, type IconName } from "./icons";
import { cx } from "./ui";

/**
 * Presentation only: every status, headline and message comes from the verification engine.
 * The UI maps a backend status to a visual family and never upgrades an outcome.
 */
type Family = "verified" | "caution" | "invalid" | "unknown" | "system";

const STATUS: Record<VerifyResult["status"], { family: Family; label: string }> = {
  issued_no_known_alerts: { family: "verified", label: "Verified" },
  suspicious: { family: "caution", label: "Suspicious" },
  not_released: { family: "caution", label: "Not released" },
  expired: { family: "invalid", label: "Expired" },
  recalled: { family: "invalid", label: "Recalled" },
  invalid_credential: { family: "invalid", label: "Invalid" },
  invalid_code: { family: "invalid", label: "Invalid code" },
  identity_not_registered: { family: "unknown", label: "Not found" },
  unable_to_verify: { family: "unknown", label: "Not found" },
  rate_limited: { family: "system", label: "Paused" },
  unavailable: { family: "system", label: "Unavailable" },
};

const LOOK: Record<Family, { panel: string; ring: string; badge: string; chip: string; icon: IconName; glow: string }> = {
  verified: { panel: "from-emerald-50 via-white to-white border-emerald-200", ring: "ring-emerald-500/30", badge: "bg-emerald-600 text-white", chip: "bg-emerald-600 text-white", icon: "check", glow: "bg-emerald-400" },
  caution: { panel: "from-amber-50 via-white to-white border-amber-200", ring: "ring-amber-500/30", badge: "bg-amber-500 text-white", chip: "bg-amber-500 text-white", icon: "alert", glow: "bg-amber-400" },
  invalid: { panel: "from-red-50 via-white to-white border-red-200", ring: "ring-red-500/30", badge: "bg-red-600 text-white", chip: "bg-red-600 text-white", icon: "close", glow: "bg-red-400" },
  unknown: { panel: "from-navy-50 via-white to-white border-line-strong", ring: "ring-navy-400/30", badge: "bg-navy-700 text-white", chip: "bg-navy-700 text-white", icon: "search", glow: "bg-navy-300" },
  system: { panel: "from-navy-50 via-white to-white border-line-strong", ring: "ring-navy-400/30", badge: "bg-navy-500 text-white", chip: "bg-navy-500 text-white", icon: "clock", glow: "bg-navy-300" },
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-[13px] text-navy-400">{label}</dt>
      <dd className="text-right text-[13.5px] font-medium text-navy-900">{children}</dd>
    </div>
  );
}

function StatusEmblem({ family }: { family: Family }) {
  const look = LOOK[family];
  return (
    <div className="relative flex size-16 shrink-0 items-center justify-center">
      {family === "verified" && <span className={cx("absolute inset-0 rounded-full opacity-40 animate-pulse-ring", look.glow)} aria-hidden />}
      <span className={cx("relative flex size-16 items-center justify-center rounded-full shadow-raised ring-8 animate-pop", look.badge, look.ring)}>
        {family === "verified" ? (
          <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m5 12.5 4.5 4.5L19 7.5" strokeDasharray="24" style={{ ["--draw-length" as string]: 24 }} className="animate-draw" />
          </svg>
        ) : (
          <Icon name={look.icon} className="size-7" strokeWidth={2.4} />
        )}
      </span>
    </div>
  );
}

export function VerifyResultView({ result }: { result: VerifyResult }) {
  const { family, label } = STATUS[result.status];
  const look = LOOK[family];
  const showReport = ["suspicious", "not_released", "unable_to_verify", "invalid_credential", "identity_not_registered", "recalled", "expired"].includes(result.status);
  const product = result.product && result.batch && result.manufacturer ? { p: result.product, b: result.batch, m: result.manufacturer } : null;

  return (
    <div className="space-y-4" aria-live="polite">
      <section className={cx("relative overflow-hidden rounded-2xl border bg-gradient-to-b p-5 shadow-card animate-fade-up sm:p-6", look.panel)}>
        <div className="flex items-start gap-4">
          <StatusEmblem family={family} />
          <div className="min-w-0 pt-0.5">
            <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold", look.chip)}>
              <Icon name={look.icon} className="size-3" strokeWidth={3} /> {label}
            </span>
            <h2 className="mt-2 text-xl font-light leading-tight tracking-[-0.02em] text-navy-900">{result.headline}</h2>
            <p className="mt-1.5 text-sm leading-6 text-navy-600">{result.message}</p>
          </div>
        </div>
        {result.recall && (
          <div className="mt-5 rounded-xl border border-red-200 bg-white p-4 text-sm">
            <div className="flex items-center gap-2 font-semibold text-red-800">
              <Icon name="alert" className="size-4" /> What to do
            </div>
            <p className="mt-1.5 leading-6 text-navy-800">{result.recall.advice}</p>
            <p className="mt-2 text-xs leading-5 text-navy-500">
              Reason: {result.recall.reason} · Effective {formatDate(result.recall.effectiveAt)} · Source: {result.recall.source}
            </p>
          </div>
        )}
      </section>

      {product && (
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card animate-fade-up [animation-delay:120ms]">
          <div className="flex items-center gap-4 border-b border-line p-5">
            {product.p.imageUrl ? (
              <img src={product.p.imageUrl} alt="" className="size-16 rounded-xl border border-line object-cover" />
            ) : (
              <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-signal-300">
                <Icon name="product" className="size-7" />
              </span>
            )}
            <div className="min-w-0">
              <div className="text-xs font-medium text-navy-400">{product.m.alias} / {product.p.alias}</div>
              <div className="mt-1 text-lg font-medium leading-snug tracking-[-0.01em] text-navy-900">
                {product.p.brand ?? ""} {product.p.variant || product.p.name} {product.p.strength}
              </div>
              <div className="mt-0.5 text-xs text-navy-400">{product.p.category}</div>
            </div>
          </div>
          <dl className="divide-y divide-line px-5">
            <Row label="Manufacturer">{product.m.name}</Row>
            <Row label="Form / pack">{product.p.dosageForm} · {product.p.packSize}</Row>
            {product.p.nafdacRegNo && <Row label="Registration no. (declared by manufacturer)">{product.p.nafdacRegNo}</Row>}
            {product.p.regulatoryStatus && <Row label="Regulatory check">{product.p.regulatoryStatus.replaceAll("_", " ")}</Row>}
            <Row label="Batch / lot"><span className="font-mono text-[13px]">{product.b.lot}</span></Row>
            {product.b.cartonCode && <Row label="Carton identity"><span className="font-mono text-[13px]">{product.b.cartonCode}</span></Row>}
            <Row label="Manufactured">{formatDate(product.b.manufactureDate)}</Row>
            <Row label="Expires">{formatDate(product.b.expiryDate)}</Row>
            <Row label="Checked">{formatDateTime(result.checkedAt)}</Row>
          </dl>
          <div className="space-y-3 p-5 pt-2 text-sm">
            {product.p.regulatorySimulated && (
              <div className="rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-violet-950">
                <div className="font-semibold">Simulated development registry match</div>
                <p className="mt-0.5 text-xs leading-5">This is a prototype-only test result, not an authoritative NAFDAC verification. Source: {product.p.regulatorySource}.</p>
              </div>
            )}
            {!product.p.regulatorySimulated && product.p.regulatorySource && <p className="text-xs text-navy-400">Regulatory source: {product.p.regulatorySource}</p>}
            {result.codeHint && (
              <p className="flex gap-2.5 rounded-xl bg-navy-50 px-3.5 py-3 leading-6 text-navy-700">
                <Icon name="eye" className="mt-1 size-4 shrink-0 text-brand-600" />
                <span>
                  The 16-digit code printed on this pack should end in <span className="rounded bg-white px-1.5 py-0.5 font-mono font-semibold text-navy-900 ring-1 ring-line">{result.codeHint}</span>. If it does not, do not use the product.
                </span>
              </p>
            )}
            {result.history && result.history.previousChecks > 0 && (
              <p className="flex gap-2.5 leading-6 text-navy-600">
                <Icon name="clock" className="mt-1 size-4 shrink-0 text-navy-400" />
                <span>
                  This code has been checked {result.history.previousChecks} time{result.history.previousChecks === 1 ? "" : "s"} before
                  {result.history.firstCheckedAt && <>, first on {formatDate(result.history.firstCheckedAt)}</>}
                  {result.history.firstRegion && result.history.firstRegion !== "Unknown" && <> in {result.history.firstRegion}</>}. If you have just bought this pack and did not check it earlier, be cautious.
                </span>
              </p>
            )}
            {result.history && result.history.previousChecks === 0 && result.status === "issued_no_known_alerts" && (
              <p className="flex gap-2.5 leading-6 text-navy-600">
                <Icon name="sparkle" className="mt-1 size-4 shrink-0 text-brand-600" />
                This is the first time this code has been checked.
              </p>
            )}
          </div>
        </section>
      )}

      <div className="rounded-xl border border-line bg-white/70 px-4 py-3.5 text-xs leading-5 text-navy-500">
        <div className="flex items-center gap-1.5 font-semibold text-navy-700">
          <Icon name="shield" className="size-3.5" />
          {result.verificationMethod === "cryptographic_qr"
            ? "Verification method: registered QR identity."
            : result.verificationMethod === "numeric_lookup"
              ? "Verification method: registered numeric identity."
              : "Assurance level: issued identity only."}
        </div>
        <p className="mt-1">
          A matching identity shows it was issued and released; it cannot prove that this physical pack has not received a copied label, and it is not a statement about quality, safety or regulatory approval. Checked {formatDate(result.checkedAt)}.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {showReport && (
          <Link href="/report" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-900 px-4 text-sm font-semibold text-white transition hover:bg-brand-700">
            <Icon name="flag" className="size-4" /> Report a suspected fake
          </Link>
        )}
        <Link href="/verify" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-navy-800 ring-1 ring-inset ring-line-strong transition hover:bg-navy-50">
          <Icon name="scan" className="size-4" /> Check another product
        </Link>
      </div>
    </div>
  );
}
