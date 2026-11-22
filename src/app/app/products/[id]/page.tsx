import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { BatchStatus } from "@/components/status";
import { Badge, ButtonLink, buttonClass, Card, CardHeader, EmptyState, inputClass, KeyValueGrid, PageHeader, Pagination, Table, Td } from "@/components/ui";
import { can } from "@/lib/authz";
import { formatDate, formatDateTime } from "@/lib/dates";
import { DomainError } from "@/lib/errors";
import { getProductDetail } from "@/lib/queries";
import { requireActor } from "@/lib/session";

const PAGE_SIZE = 10;

export default async function ProductDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; status?: string; sort?: string; page?: string; from?: string; to?: string }> }) {
  const [{ id }, sp, actor] = await Promise.all([params, searchParams, requireActor()]);
  let d: Awaited<ReturnType<typeof getProductDetail>>;
  try { d = await getProductDetail(actor, id); } catch (error) { if (error instanceof DomainError) notFound(); throw error; }
  const q = (sp.q ?? "").trim().toLowerCase();
  const status = sp.status ?? "all";
  const from = sp.from ?? "";
  const to = sp.to ?? "";
  const sorted = d.batches
    .filter(({ batch }) => (!q || batch.lot.toLowerCase().includes(q)) && (status === "all" || batch.status === status) && (!from || batch.manufactureDate >= from) && (!to || batch.manufactureDate <= to))
    .sort((a, b) => sp.sort === "oldest" ? +a.batch.createdAt - +b.batch.createdAt : sp.sort === "expiry" ? a.batch.expiryDate.localeCompare(b.batch.expiryDate) : +b.batch.createdAt - +a.batch.createdAt);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const rows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pack = d.packaging.find((p) => p.active) ?? d.packaging[0];
  const totalUnits = Object.values(d.unitCounts).reduce((a, b) => a + b, 0);
  const pageHref = (target: number) => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(sp)) if (value && key !== "page") qs.set(key, value);
    qs.set("page", String(target));
    return `?${qs}`;
  };
  const canBatch = can(actor, "batch:create") && pack;
  return <>
    <PageHeader
      eyebrow={<Link href="/app/products">Products</Link>}
      title={d.product.name}
      description={`${d.product.brand} · ${d.product.variant || d.product.strength}`}
      action={<>
        {can(actor, "catalog:manage") && <ButtonLink href={`/app/products/${id}/edit`} variant="secondary" icon="settings">Edit product</ButtonLink>}
        {canBatch && <ButtonLink href={`/app/products/${id}/batches/new`} icon="plus">Create batch</ButtonLink>}
      </>}
    />

    {/* Identity hierarchy: family → product → batches → units */}
    <Card className="mb-6 overflow-hidden">
      <div className="grid gap-px bg-line sm:grid-cols-4">
        {[
          { label: "Product family", value: d.family?.name ?? d.product.brand, icon: "layersStack" as const },
          { label: "Product variant", value: d.product.variant || d.product.strength, icon: "product" as const },
          { label: "Batches", value: d.batches.length.toLocaleString(), icon: "layers" as const },
          { label: "Unit identities", value: totalUnits.toLocaleString(), icon: "qr" as const },
        ].map((n, i) => (
          <div key={n.label} className="relative flex items-center gap-3.5 bg-white px-5 py-4">
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${i === 1 ? "bg-navy-900 text-signal-300" : "bg-brand-50 text-brand-600"}`}><Icon name={n.icon} className="size-5" /></span>
            <div className="min-w-0">
              <div className="text-xs font-medium text-navy-400">{n.label}</div>
              <div className="truncate text-lg font-medium text-navy-900">{n.value}</div>
            </div>
            {i < 3 && <Icon name="chevronRight" className="absolute -right-2.5 top-1/2 z-10 hidden size-5 -translate-y-1/2 rounded-full bg-white text-navy-300 ring-1 ring-line sm:block" />}
          </div>
        ))}
      </div>
    </Card>

    <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <Card className="self-start overflow-hidden">
        {d.product.imageUrl ? (
          <img src={d.product.imageUrl} alt={d.product.name} className="h-60 w-full bg-brand-50 object-contain p-6" />
        ) : (
          <div className="relative flex h-60 items-center justify-center overflow-hidden bg-navy-900">
            <div className="brand-grid-dark absolute inset-0 opacity-70" aria-hidden />
            <span className="relative rounded-xl bg-white/10 px-5 py-3 font-mono text-3xl font-bold text-signal-300 ring-1 ring-white/15">{d.product.alias}</span>
          </div>
        )}
        <div className="p-5">
          <div className="flex flex-wrap gap-2">
            <Badge tone={d.product.status === "approved" ? "green" : "amber"}>{d.product.status}</Badge>
            <Badge tone={d.product.regulatoryStatus.includes("verified") ? "green" : d.product.regulatoryStatus === "simulated_match" ? "violet" : "amber"}>{d.product.regulatoryStatus.replaceAll("_", " ")}</Badge>
          </div>
          <p className="mt-4 text-sm leading-6 text-navy-500">{d.product.description}</p>
          <div className="mt-5 grid gap-2">
            <ButtonLink href="#batches" variant="secondary" icon="layers">View batches</ButtonLink>
            <ButtonLink href="/app/audit" variant="ghost" icon="activity">Verification activity</ButtonLink>
          </div>
        </div>
      </Card>
      <Card>
        <CardHeader icon="audit" title="Product & regulatory record" description="Permanent identity, packaging and provenance" />
        <KeyValueGrid items={[
          { label: "Manufacturer", value: d.manufacturer.legalName },
          { label: "Manufacturer prefix", value: d.manufacturer.alias, mono: true },
          { label: "Product family", value: d.family?.name ?? d.product.brand },
          { label: "Variant", value: d.product.variant || d.product.strength },
          { label: "Product code", value: d.product.alias, mono: true },
          { label: "NAFDAC registration", value: d.product.nafdacRegNo ?? "Not submitted" },
          { label: "Regulatory status", value: d.product.regulatoryStatus.replaceAll("_", " ") },
          { label: "Regulatory source", value: d.product.regulatorySource ?? "Not recorded" },
          { label: "Packaging", value: `${d.product.packagingType} · ${d.product.netQuantity} ${d.product.measurementUnit}` },
          { label: "Units per carton", value: pack?.unitsPerCarton?.toLocaleString() ?? "Not set" },
          { label: "Created", value: formatDateTime(d.product.createdAt) },
          { label: "Created by", value: `${d.creatorName ?? "Unknown"}${d.creatorTitle ? ` · ${d.creatorTitle}` : ""}` },
        ]} />
      </Card>
    </div>

    <Card id="batches" className="mt-6 scroll-mt-24">
      <CardHeader icon="layers" title="Production batches" description={`${sorted.length} batch${sorted.length === 1 ? "" : "es"} for this product`} action={canBatch && <ButtonLink href={`/app/products/${id}/batches/new`} size="sm" icon="plus">New batch</ButtonLink>} />
      <form className="grid gap-3 border-b border-line px-5 py-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]">
        <label className="relative">
          <span className="sr-only">Search batch reference</span>
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-navy-300" />
          <input name="q" defaultValue={sp.q} placeholder="Search batch reference" className={`${inputClass} pl-10`} />
        </label>
        <select name="status" defaultValue={status} aria-label="Status" className={inputClass}><option value="all">All statuses</option>{["draft", "allocation_pending", "allocated", "reconciled", "released", "recalled"].map((s) => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}</select>
        <input type="date" name="from" defaultValue={from} aria-label="Manufactured from" className={inputClass} />
        <input type="date" name="to" defaultValue={to} aria-label="Manufactured to" className={inputClass} />
        <select name="sort" defaultValue={sp.sort ?? "newest"} aria-label="Sort" className={inputClass}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="expiry">Expiry date</option></select>
        <button className={buttonClass("primary")}>Apply filters</button>
      </form>
      {rows.length ? <Table head={["Batch", "Manufactured", "Packaging", "Unit codes", "Printing", "QA / release", "Created by"]}>{rows.map(({ batch, creatorName }) => <tr key={batch.id}>
        <Td><Link href={`/app/batches/${batch.id}`} className="font-mono text-[13px] font-semibold text-brand-700 hover:text-brand-900">{batch.lot}</Link><div className="mt-1 text-xs text-navy-400">{d.product.variant || d.product.strength}</div></Td>
        <Td><div className="whitespace-nowrap">{formatDate(batch.manufactureDate)}</div><div className="text-xs text-navy-400">Expires {formatDate(batch.expiryDate)}</div></Td>
        <Td><div className="whitespace-nowrap">{batch.cartonCount ?? 0} cartons × {batch.unitsPerCarton ?? "?"}</div><div className="text-xs text-navy-400">{batch.looseUnits} loose · {batch.plannedQuantity} total</div></Td>
        <Td className="tabular font-semibold text-navy-900">{(d.unitCounts[batch.id] ?? 0).toLocaleString()}</Td>
        <Td><Badge tone={batch.status === "draft" || batch.status === "allocation_pending" ? "amber" : "green"}>{batch.status === "allocated" ? "In production" : batch.status === "draft" ? "Not started" : "Recorded"}</Badge></Td>
        <Td><BatchStatus status={batch.status} /></Td>
        <Td><div>{batch.createdByName || creatorName}</div><div className="text-xs text-navy-400">{formatDate(batch.createdAt)}</div></Td>
      </tr>)}</Table> : <EmptyState icon="search">No batches match these filters.</EmptyState>}
      {pages > 1 && <Pagination page={page} pages={pages} total={sorted.length} unit="batches" hrefFor={pageHref} />}
    </Card>
  </>;
}
