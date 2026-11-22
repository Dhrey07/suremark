import Link from "next/link";
import { eq } from "drizzle-orm";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { Badge, ButtonLink, buttonClass, Card, CardHeader, EmptyState, Field, FormSection, inputClass, PageHeader, Table, Td } from "@/components/ui";
import { getDb, schema } from "@/db";
import { can } from "@/lib/authz";
import { formatDate } from "@/lib/dates";
import { stateName } from "@/lib/geo";
import { listBatches, tenantCatalog } from "@/lib/queries";
import { requireActor } from "@/lib/session";
import { createProductAction } from "../actions";

const STATUS_TONE = { approved: "green", pending: "amber" } as const;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const [actor, sp] = await Promise.all([requireActor(), searchParams]);
  const [{ products, lines }, batches] = await Promise.all([tenantCatalog(actor), listBatches(actor)]);
  const packagingRows = actor.membership ? await getDb().select().from(schema.packagingVersions).where(eq(schema.packagingVersions.manufacturerId, actor.membership.manufacturerId)) : [];
  const packagingByProduct = new Map(packagingRows.filter((row) => row.active).map((row) => [row.productId, row]));
  const batchCount = new Map<string, number>();
  for (const b of batches) batchCount.set(b.productAlias, (batchCount.get(b.productAlias) ?? 0) + 1);
  const factories = [...new Map(lines.map((l) => [l.factoryId, { name: l.factoryName, state: l.state, lines: lines.filter((x) => x.factoryId === l.factoryId) }])).values()];

  const q = (sp.q ?? "").trim().toLowerCase();
  const status = sp.status ?? "all";
  const rows = products.filter(
    (p) => (!q || [p.name, p.brand, p.alias, p.variant, p.nafdacRegNo ?? ""].some((v) => v?.toLowerCase().includes(q))) && (status === "all" || p.status === status),
  );
  const canManage = can(actor, "catalog:manage");

  return (
    <>
      <PageHeader
        eyebrow="Product management"
        title="Products"
        description="Register product families and sellable variants, capture regulatory evidence, and lock the packaging used for production."
        action={canManage ? <ButtonLink href="#add-product" icon="plus">Add product</ButtonLink> : undefined}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          ["Registered variants", products.length, "product"],
          ["Approved for production", products.filter((p) => p.status === "approved").length, "check"],
          ["Awaiting platform review", products.filter((p) => p.status === "pending").length, "clock"],
        ].map(([label, value, icon]) => (
          <div key={label as string} className="flex items-center gap-4 rounded-xl border border-line bg-white px-5 py-4 shadow-card">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon name={icon as "product"} className="size-5" /></span>
            <div>
              <div className="tabular text-2xl font-medium tracking-[-0.03em] text-navy-900">{value as number}</div>
              <div className="text-xs text-navy-400">{label as string}</div>
            </div>
          </div>
        ))}
      </div>

      <Card>
        <form className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4 sm:px-6">
          <label className="relative min-w-56 flex-1">
            <span className="sr-only">Search products</span>
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-navy-300" />
            <input name="q" defaultValue={sp.q} placeholder="Search by name, code or registration no." className={`${inputClass} pl-10`} />
          </label>
          <select name="status" defaultValue={status} aria-label="Status" className={`${inputClass} w-full! sm:w-48!`}>
            <option value="all">All statuses</option>
            <option value="approved">Approved</option>
            <option value="pending">Platform review</option>
            <option value="rejected">Rejected</option>
          </select>
          <button className={buttonClass("secondary")}>Apply</button>
          {(q || status !== "all") && <Link href="/app/products" className="text-[13px] font-medium text-navy-400 hover:text-navy-800">Clear</Link>}
        </form>
        {products.length === 0 ? (
          <EmptyState icon="product" title="No products yet">Add the first product to configure packaging and production.</EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState icon="search">No products match these filters.</EmptyState>
        ) : (
          <Table head={["Product", "Product code", "Family", "Packaging", "Batches", "Status", "Registered", ""]}>
            {rows.map((p) => {
              const packaging = packagingByProduct.get(p.id);
              return (
                <tr key={p.id}>
                  <Td>
                    <Link href={`/app/products/${p.id}`} className="group flex min-w-64 items-center gap-3.5">
                      {p.imageUrl ? (
                        <img src={p.imageUrl} alt="" className="size-11 rounded-xl border border-line object-cover" />
                      ) : (
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 font-mono text-[11px] font-bold text-signal-300">{p.alias}</span>
                      )}
                      <span className="min-w-0">
                        <span className="block font-semibold text-navy-900 group-hover:text-brand-700">{p.name}</span>
                        <span className="block text-xs text-navy-400">{p.nafdacRegNo ?? "Registration not submitted"}{p.regulatorySimulated ? " · simulated" : ""}</span>
                      </span>
                    </Link>
                  </Td>
                  <Td className="font-mono text-[13px] font-semibold text-navy-900">{p.alias}</Td>
                  <Td>{p.brand}<div className="text-xs text-navy-400">{p.variant || p.strength}</div></Td>
                  <Td className="whitespace-nowrap">{packaging ? `${packaging.unitsPerCarton} ${packaging.unitType}s / carton` : p.packSize}</Td>
                  <Td className="tabular">{(batchCount.get(p.alias) ?? 0).toLocaleString()}</Td>
                  <Td><Badge tone={STATUS_TONE[p.status as keyof typeof STATUS_TONE] ?? "red"}>{p.status === "pending" ? "Platform review" : p.status}</Badge></Td>
                  <Td className="whitespace-nowrap text-navy-500">{formatDate(p.createdAt)}</Td>
                  <Td>
                    <div className="flex justify-end gap-1">
                      {can(actor, "batch:create") && p.status === "approved" && packaging && (
                        <Link href={`/app/products/${p.id}/batches/new`} className={buttonClass("ghost", "sm")} title="Create batch">
                          <Icon name="plus" className="size-4" /> Batch
                        </Link>
                      )}
                      <Link href={`/app/products/${p.id}`} className={buttonClass("secondary", "sm")}>Open</Link>
                    </div>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_22rem]">
        {canManage ? (
          <Card id="add-product" className="scroll-mt-24">
            <CardHeader icon="plus" title="Add a product variant" description="The product code is assigned automatically and cannot be changed later." />
            <ol className="grid grid-cols-3 gap-2 border-b border-line px-5 py-4 text-xs font-medium sm:px-6">
              {["Product identity", "Regulation", "Packaging"].map((s, i) => (
                <li key={s} className="flex items-center gap-2 text-navy-600">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy-900 font-mono text-[10px] text-signal-300">{i + 1}</span>
                  <span className="truncate">{s}</span>
                </li>
              ))}
            </ol>
            <ActionForm action={createProductAction} resetOnSuccess className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
              <FormSection title="Product identity">{null}</FormSection>
              <Field label="Brand"><input name="brand" required className={inputClass} defaultValue="Fanta" /></Field>
              <Field label="Product family"><input name="familyName" required className={inputClass} defaultValue="Fanta" /></Field>
              <Field label="Variant"><input name="variant" required className={inputClass} defaultValue="Orange 50cl" /></Field>
              <div className="sm:col-span-2"><Field label="Display name"><input name="name" required className={inputClass} defaultValue="Fanta Orange 50cl" /></Field></div>
              <Field label="Category"><input name="category" required className={inputClass} defaultValue="Beverage" /></Field>
              <div className="sm:col-span-2 lg:col-span-3"><Field label="Description"><textarea name="description" required rows={3} className={inputClass} defaultValue="Orange-flavoured carbonated soft drink in a 500 ml bottle." /></Field></div>
              <Field label="Product image URL (optional)"><input name="imageUrl" type="url" className={inputClass} placeholder="https://…" /></Field>
              <Field label="GTIN / barcode (optional)" hint="Check digit is validated"><input name="gtin" inputMode="numeric" className={inputClass} /></Field>
              <Field label="Shelf life (days)"><input name="shelfLifeDays" type="number" min={1} max={7300} required defaultValue={365} className={inputClass} /></Field>
              <FormSection title="Regulatory registration" description="The development reference below is fictional and will be marked as simulated, not officially verified.">{null}</FormSection>
              <div className="sm:col-span-2"><Field label="NAFDAC registration number"><input name="nafdacRegNo" className={inputClass} defaultValue="SIM-NAFDAC-FANTA-001" /></Field></div>
              <FormSection title="Packaging configuration · version 1">{null}</FormSection>
              <Field label="Packaging type"><input name="packagingType" required className={inputClass} defaultValue="Bottle" /></Field>
              <Field label="Net quantity"><input name="netQuantity" type="number" min={1} required className={inputClass} defaultValue={500} /></Field>
              <Field label="Measurement unit"><select name="measurementUnit" className={inputClass} defaultValue="ml"><option value="ml">ml</option><option value="cl">cl</option><option value="l">litres</option><option value="g">grams</option><option value="kg">kilograms</option><option value="unit">unit</option></select></Field>
              <Field label="Units per carton"><input name="unitsPerCarton" type="number" min={1} max={10000} required className={inputClass} defaultValue={24} /></Field>
              <Field label="Cartons per pallet (optional)"><input name="cartonsPerPallet" type="number" min={1} max={10000} className={inputClass} defaultValue={50} /></Field>
              <Field label="Product form"><input name="dosageForm" required className={inputClass} defaultValue="Beverage" /></Field>
              <Field label="Declared quantity"><input name="strength" required className={inputClass} defaultValue="500 ml" /></Field>
              <Field label="Pack description"><input name="packSize" required className={inputClass} defaultValue="24 × 500 ml bottles" /></Field>
              <div className="sm:col-span-2"><Field label="Manufacturing requirements (optional)"><input name="manufacturingRequirements" className={inputClass} placeholder="Cold-fill line; food-grade PET" /></Field></div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50/70 p-4 sm:col-span-2 lg:col-span-3">
                <div>
                  <div className="font-semibold text-navy-900">Ready for review</div>
                  <div className="text-sm text-navy-500">A permanent product code and packaging version will be created together.</div>
                </div>
                <SubmitButton pendingText="Registering product…">Register product</SubmitButton>
              </div>
            </ActionForm>
          </Card>
        ) : (
          <div />
        )}
        <Card className="self-start">
          <CardHeader icon="factory" title="Factories & lines" description={`${factories.length} site${factories.length === 1 ? "" : "s"} · ${lines.length} active lines`} />
          <ul className="divide-y divide-line text-sm">
            {factories.map((f) => (
              <li key={f.name} className="px-5 py-3.5 sm:px-6">
                <div className="font-medium text-navy-900">{f.name}</div>
                <div className="text-xs text-navy-400">{stateName(f.state)}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {f.lines.map((l) => <span key={l.id} className="rounded-md bg-navy-50 px-2 py-0.5 text-xs text-navy-600 ring-1 ring-inset ring-line">{l.name}</span>)}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
