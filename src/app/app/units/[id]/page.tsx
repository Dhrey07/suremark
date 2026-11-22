import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/copy-button";
import { qrSvg } from "@/components/label";
import { Icon } from "@/components/icons";
import { TiltCard } from "@/components/tilt-card";
import { Badge, ButtonLink, Card, CardHeader, KeyValueGrid, PageHeader } from "@/components/ui";
import { formatDate, formatDateTime } from "@/lib/dates";
import { DomainError } from "@/lib/errors";
import { getUnitDetail } from "@/lib/queries";
import { publicBaseUrl } from "@/lib/request-context";
import { requireActor } from "@/lib/session";

export default async function UnitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, actor, baseUrl] = await Promise.all([params, requireActor(), publicBaseUrl()]);
  let d: Awaited<ReturnType<typeof getUnitDetail>>;
  try { d = await getUnitDetail(actor, id); } catch (error) { if (error instanceof DomainError) notFound(); throw error; }
  const verificationUrl = d.payload ? `${baseUrl}/v/${d.payload}` : null;
  const qr = verificationUrl ? await qrSvg(verificationUrl) : null;
  return <>
    <PageHeader eyebrow={<Link href={`/app/batches/${d.batch.id}?tab=units`}>{d.batch.lot} · Cartons & Units</Link>} title={`Unit ${String(d.unit.labelIndex).padStart(4, "0")}`} description={`${d.product.name} · ${d.carton?.code ?? "Loose unit"}`} action={<ButtonLink href={`/app/batches/${d.batch.id}?tab=units`} variant="secondary">Back to batch</ButtonLink>} />
    <div className="grid gap-6 lg:grid-cols-[.8fr_1.2fr]">
      <div className="space-y-4 self-start">
        <TiltCard className="rounded-2xl">
          <div className="relative overflow-hidden rounded-2xl bg-navy-900 p-5 text-white shadow-float">
            <div className="brand-grid-dark absolute inset-0 opacity-60" aria-hidden />
            <div className="absolute -right-16 -top-16 size-48 rounded-full bg-brand-600/40 blur-3xl" aria-hidden />
            <div className="relative flex items-center justify-between">
              <span className="text-[11px] font-semibold text-signal-300">Unit identity</span>
              <Badge tone={d.unit.state === "ACTIVE" ? "green" : d.unit.state === "REJECTED" || d.unit.state === "VOIDED" || d.unit.state === "RECALLED" ? "red" : "amber"}>{d.unit.state.replaceAll("_", " ")}</Badge>
            </div>
            {qr ? <div className="relative mx-auto mt-5 max-w-56 rounded-xl bg-white p-4 shadow-raised [transform:translateZ(30px)] [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} /> : <div className="relative mt-5 rounded-xl bg-white/5 p-10 text-center text-sm text-navy-200">Verification data is restricted for your role.</div>}
            <div className="relative mt-5 text-center font-mono text-lg font-semibold tracking-[.12em] text-white">{d.code ? d.code.replace(/(.{4})/g, "$1 ").trim() : "Restricted"}</div>
            <div className="relative mt-1 text-center text-xs text-navy-200">{d.product.name} · {d.batch.lot}</div>
          </div>
        </TiltCard>
        <Card className="grid gap-2 p-4">
          {d.code && <CopyButton value={d.code}>Copy code</CopyButton>}
          {verificationUrl && <CopyButton value={verificationUrl}>Copy verification URL</CopyButton>}
          {verificationUrl && <ButtonLink href={verificationUrl} variant="secondary">Test verification</ButtonLink>}
          <ButtonLink href={`/api/batches/${d.batch.id}/export?format=units&unitIds=${d.unit.id}`} variant="secondary">Print label PDF</ButtonLink>
        </Card>
      </div>
      <div className="space-y-6">
        <Card><CardHeader icon="fingerprint" title="Unit identity" description="Registered references and lifecycle data" /><KeyValueGrid items={[
          { label: "Unit reference", value: d.unit.id, mono: true }, { label: "Label position", value: String(d.unit.labelIndex).padStart(4, "0") }, { label: "Numeric verification", value: d.code ? d.code.replace(/(.{4})/g, "$1 ").trim() : "Restricted", mono: true }, { label: "Manufacturer", value: d.manufacturer.legalName }, { label: "Product", value: d.product.name }, { label: "Batch", value: d.batch.lot, mono: true }, { label: "Carton", value: d.carton?.code ?? "Loose unit", mono: true }, { label: "Manufactured", value: formatDate(d.batch.manufactureDate) }, { label: "Expires", value: formatDate(d.batch.expiryDate) }, { label: "Identity generated", value: formatDateTime(d.unit.issuedAt) }, { label: "Printing status", value: d.unit.printedAt ? `Printed ${formatDateTime(d.unit.printedAt)}` : "Not reported printed" }, { label: "Lifecycle status", value: d.unit.state.replaceAll("_", " ") },
        ]} /></Card>
        <Card><CardHeader icon="activity" title="Verification history" description={`${d.verificationHistory.length} most recent consumer checks`} />{d.verificationHistory.length ? <div className="divide-y divide-navy-100">{d.verificationHistory.map((event, index) => <div key={`${event.createdAt.toISOString()}-${index}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm"><div><div className="flex items-center gap-2 font-medium text-navy-900"><Icon name={event.outcome === "issued_no_known_alerts" ? "check" : "alert"} className={`size-4 ${event.outcome === "issued_no_known_alerts" ? "text-emerald-600" : "text-amber-600"}`} />{event.outcome.replaceAll("_"," ")}</div><div className="text-xs text-navy-400">{event.channel.toUpperCase()} · {event.region ?? "Unknown region"}</div></div><div className="text-xs text-navy-400">{formatDateTime(event.createdAt)}</div></div>)}</div> : <div className="p-5 text-sm text-navy-400">This unit has not been checked by a consumer yet.</div>}</Card>
      </div>
    </div>
  </>;
}
