import { randomBytes, createHash, randomInt, randomUUID } from "node:crypto";
import { and, asc, count, eq, inArray, like, sql } from "drizzle-orm";
import { getDb, schema, type Tx } from "@/db";
import { appendAudit, recordDenial } from "../audit";
import { authorize, requireIndependent, ROLES, type Actor, type Scope } from "../authz";
import { CODE_NAMESPACE, checkCode, generateCode } from "../codes";
import { buildPayload, CREDENTIAL_FORMAT_VERSION, decodeAndVerify, signClaims } from "../credential";
import { decodeAndVerifyCuis, issueCuisCredential, looksLikeCuisCredential } from "../cuis";
import { registerCuisCredentials } from "../credential-registry";
import { isUniqueViolation, uuidFrom } from "../db-errors";
import { conflict, forbidden, invalid, notFound } from "../errors";
import { kms } from "../kms";
import { lagosToday } from "../dates";
import { batchParticipants, getPolicy, notifyHolders, QA_REASONS, RECONCILIATION_REASONS, SUSPENSION_REASONS } from "./support";

const ISSUANCE_CHUNK = 500;
const MAX_ALLOCATION = 5000;
const LEASE_HOURS = 8;

function tenantOf(actor: Actor): string {
  if (!actor.membership) throw forbidden();
  return actor.membership.manufacturerId;
}

function batchScope(b: { manufacturerId: string; factoryId: string; lineId: string }): Scope {
  return { manufacturerId: b.manufacturerId, factoryId: b.factoryId, lineId: b.lineId };
}

/** Tenant-filtered load: other tenants' batches are indistinguishable from missing ones. */
async function loadBatch(tx: Tx, actor: Actor, batchId: string, lock = false) {
  const q = tx
    .select()
    .from(schema.batches)
    .where(and(eq(schema.batches.id, batchId), eq(schema.batches.manufacturerId, tenantOf(actor))));
  const [batch] = lock ? await q.for("update") : await q;
  if (!batch) throw notFound("Batch not found");
  const [manufacturer] = await tx.select({ status: schema.manufacturers.operationalStatus }).from(schema.manufacturers).where(eq(schema.manufacturers.id, batch.manufacturerId));
  if (!manufacturer || manufacturer.status !== "active") throw forbidden("Manufacturer operations are suspended.");
  return batch;
}

async function loadJob(tx: Tx, actor: Actor, jobId: string, lock = false) {
  const q = tx
    .select()
    .from(schema.printJobs)
    .where(and(eq(schema.printJobs.id, jobId), eq(schema.printJobs.manufacturerId, tenantOf(actor))));
  const [job] = lock ? await q.for("update") : await q;
  if (!job) throw notFound("Print job not found");
  return job;
}

// ---------------------------------------------------------------- batches

export type CreateBatchInput = {
  productId: string;
  lineId: string;
  lot?: string;
  manufactureDate: string;
  expiryDate: string;
  plannedQuantity?: number;
  packagingVersionId?: string;
  cartonCount?: number;
  looseUnits?: number;
  productionNotes?: string;
  batchGroupId?: string;
};

async function automaticBatchReference(tx: Tx, manufacturerAlias: string, productAlias: string, manufactureDate: string) {
  const base = `${manufacturerAlias}-${productAlias}-${manufactureDate.replaceAll("-", "")}`;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${base}))`);
  const existing = await tx
    .select({ lot: schema.batches.lot })
    .from(schema.batches)
    .where(like(schema.batches.lot, `${base}-%`));
  const highest = existing.reduce((max, row) => {
    const suffix = Number.parseInt(row.lot.slice(base.length + 1), 10);
    return Number.isInteger(suffix) ? Math.max(max, suffix) : max;
  }, 0);
  return `${base}-${String(highest + 1).padStart(3, "0")}`;
}

async function createBatchRow(tx: Tx, actor: Actor, input: CreateBatchInput) {
  const manufacturerId = tenantOf(actor);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.manufactureDate) || !/^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate)) {
    throw invalid("Enter valid manufacturing and expiry dates.");
  }
  if (input.expiryDate <= input.manufactureDate) throw invalid("Expiry date must be after the manufacturing date.");
  if (input.expiryDate <= lagosToday()) throw invalid("Expiry date must be in the future.");
  const [manufacturer] = await tx.select({ status: schema.manufacturers.operationalStatus, alias: schema.manufacturers.alias }).from(schema.manufacturers).where(eq(schema.manufacturers.id, manufacturerId));
  if (!manufacturer || manufacturer.status !== "active") throw forbidden("Manufacturer operations are suspended.");
  const [line] = await tx
    .select()
    .from(schema.productionLines)
    .where(and(eq(schema.productionLines.id, input.lineId), eq(schema.productionLines.manufacturerId, manufacturerId)));
  if (!line || !line.active) throw notFound("Production line not found");
  const [product] = await tx
    .select()
    .from(schema.products)
    .where(and(eq(schema.products.id, input.productId), eq(schema.products.manufacturerId, manufacturerId)));
  if (!product) throw notFound("Product not found");
  if (product.status !== "approved") throw conflict("This product has not been approved for issuance yet.");
  const lot = input.lot?.trim()
    ? input.lot.trim().toUpperCase()
    : await automaticBatchReference(tx, manufacturer.alias, product.alias, input.manufactureDate);
  if (!/^[A-Z0-9\-\/]{3,32}$/.test(lot)) throw invalid("Batch reference must be 3-32 characters: letters, digits, '-' or '/'.");

  let packaging: typeof schema.packagingVersions.$inferSelect | undefined;
  if (input.packagingVersionId) {
    [packaging] = await tx
      .select()
      .from(schema.packagingVersions)
      .where(
        and(
          eq(schema.packagingVersions.id, input.packagingVersionId),
          eq(schema.packagingVersions.productId, product.id),
          eq(schema.packagingVersions.manufacturerId, manufacturerId),
          eq(schema.packagingVersions.active, true),
        ),
      );
    if (!packaging) throw notFound("Active packaging version not found for this product.");
    if (!Number.isInteger(input.cartonCount) || (input.cartonCount ?? 0) < 0 || (input.cartonCount ?? 0) > 10000) {
      throw invalid("Cartons per batch must be between 0 and 10,000.");
    }
    if (!Number.isInteger(input.looseUnits ?? 0) || (input.looseUnits ?? 0) < 0 || (input.looseUnits ?? 0) > MAX_ALLOCATION) throw invalid("Loose units must be a whole number between 0 and 5,000.");
    const calculated = packaging.unitsPerCarton * input.cartonCount! + (input.looseUnits ?? 0);
    if (input.plannedQuantity !== undefined && input.plannedQuantity !== calculated) throw invalid(`Planned quantity must equal ${input.cartonCount} cartons × ${packaging.unitsPerCarton} units + ${input.looseUnits ?? 0} loose units (${calculated}).`);
    input.plannedQuantity = calculated;
  }
  if (!Number.isInteger(input.plannedQuantity) || input.plannedQuantity! < 1 || input.plannedQuantity! > MAX_ALLOCATION) {
    throw invalid(`Planned quantity must be between 1 and ${MAX_ALLOCATION} in this prototype.`);
  }

  const scope = { manufacturerId, factoryId: line.factoryId, lineId: line.id };
  await authorize(actor, "batch:create", scope);

  try {
    const batchId = randomUUID();
    const cuis = issueCuisCredential({ type: "batch", manufacturerId, productId: product.id });
    const [batch] = await tx
      .insert(schema.batches)
      .values({
        id: batchId,
        manufacturerId,
        productId: product.id,
        factoryId: line.factoryId,
        lineId: line.id,
        lot,
        cuisVersion: cuis.version,
        cuisKeyVersion: cuis.keyVersion,
        cuisRandomIdentity: cuis.randomIdentity,
        cuisAuthTag: cuis.authTag,
        cuisCredential: cuis.payload,
        manufactureDate: input.manufactureDate,
        expiryDate: input.expiryDate,
        plannedQuantity: input.plannedQuantity!,
        packagingVersionId: packaging?.id,
        unitsPerCarton: packaging?.unitsPerCarton,
        cartonCount: packaging ? input.cartonCount : undefined,
        looseUnits: packaging ? input.looseUnits ?? 0 : 0,
        productionNotes: input.productionNotes?.trim() || null,
        batchGroupId: input.batchGroupId,
        createdBy: actor.userId,
        createdByName: actor.name,
        createdByRole: actor.title || actor.membership?.roles.map((role) => ROLES[role]?.label).filter(Boolean).join(", ") || "Manufacturer user",
        lastModifiedBy: actor.userId,
      })
      .returning();
    await registerCuisCredentials(tx, [{ type: "batch", subjectId: batch.id, credential: cuis, createdBy: actor.userId }]);
    await appendAudit(tx, {
      manufacturerId,
      actorType: "user",
      actorId: actor.userId,
      action: "batch.create",
      resourceType: "batch",
      resourceId: batch.id,
      decision: "allow",
      detail: { lot, product: product.alias, plannedQuantity: input.plannedQuantity, cartonCount: input.cartonCount, looseUnits: input.looseUnits ?? 0, unitsPerCarton: packaging?.unitsPerCarton, batchGroupId: input.batchGroupId, creatorName: actor.name, creatorRole: actor.title, credentialProtocol: "CUIS", credentialVersion: cuis.version, keyVersion: cuis.keyVersion },
    });
    return batch;
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict(`Lot ${lot} already exists for this product.`);
    throw err;
  }
}

export async function createBatch(actor: Actor, input: CreateBatchInput) {
  return getDb().transaction((tx) => createBatchRow(tx, actor, input));
}

export type CreateBatchSetInput = Omit<CreateBatchInput, "lot" | "plannedQuantity" | "batchGroupId"> & {
  lotPrefix: string;
  batchCount: number;
  cartonCount: number;
};

/** Creates a related set atomically so a partial multi-batch production plan cannot be left behind. */
export async function createBatchSet(actor: Actor, input: CreateBatchSetInput) {
  if (!Number.isInteger(input.batchCount) || input.batchCount < 1 || input.batchCount > 20) throw invalid("Create between 1 and 20 batches at once.");
  const groupId = randomUUID();
  return getDb().transaction(async (tx) => {
    const [packaging] = await tx
      .select()
      .from(schema.packagingVersions)
      .where(and(eq(schema.packagingVersions.id, input.packagingVersionId ?? ""), eq(schema.packagingVersions.productId, input.productId), eq(schema.packagingVersions.active, true)));
    if (!packaging) throw notFound("Select an active packaging version.");
    const plannedQuantity = packaging.unitsPerCarton * input.cartonCount + (input.looseUnits ?? 0);
    const batches = [];
    for (let i = 1; i <= input.batchCount; i++) {
      batches.push(
        await createBatchRow(tx, actor, {
          ...input,
          batchGroupId: groupId,
          plannedQuantity,
          looseUnits: input.looseUnits ?? 0,
          lot: `${input.lotPrefix.trim().toUpperCase()}-${String(i).padStart(2, "0")}`,
        }),
      );
    }
    return { groupId, batches, plannedQuantity, totalUnits: plannedQuantity * input.batchCount, totalCartons: input.cartonCount * input.batchCount };
  });
}

// ---------------------------------------------------------------- allocation (maker-checker)

export async function requestAllocation(actor: Actor, batchId: string, quantity: number, reason: string) {
  return getDb().transaction(async (tx) => {
    const batch = await loadBatch(tx, actor, batchId, true);
    await authorize(actor, "identity:allocate:request", batchScope(batch), { type: "batch", id: batch.id });
    if (batch.status !== "draft") throw conflict("Identities can only be requested for a draft batch.");
    // Spare labels absorb spoilage and controlled reprints; the allowance is the manufacturer's policy.
    const policy = await getPolicy(tx, batch.manufacturerId);
    const max = batch.plannedQuantity + Math.floor((batch.plannedQuantity * policy.spareAllowancePercent) / 100);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) {
      throw invalid(`Request between 1 and ${max} identities (planned quantity + ${policy.spareAllowancePercent}% spare allowance set in your operating policy).`);
    }
    const [request] = await tx
      .insert(schema.approvalRequests)
      .values({
        manufacturerId: batch.manufacturerId,
        action: "identity_allocation",
        resourceId: batch.id,
        payload: { quantity },
        requesterId: actor.userId,
        requestReason: reason.trim() || null,
      })
      .returning();
    await tx.update(schema.batches).set({ status: "allocation_pending", lastModifiedBy: actor.userId, updatedAt: new Date() }).where(eq(schema.batches.id, batch.id));
    await appendAudit(tx, {
      manufacturerId: batch.manufacturerId,
      actorType: "user",
      actorId: actor.userId,
      action: "identity.allocation.request",
      resourceType: "batch",
      resourceId: batch.id,
      decision: "allow",
      detail: { approvalRequestId: request.id, quantity },
    });
    await notifyHolders(tx, {
      manufacturerId: batch.manufacturerId,
      permission: "identity:allocate:approve",
      scope: batchScope(batch),
      kind: "identity_request",
      title: `Identity request for ${batch.lot}`,
      body: `${actor.name} requested ${quantity.toLocaleString()} identities. An independent approval is needed.`,
      href: "/app/approvals",
      exclude: [actor.userId],
    });
    return request;
  });
}

export async function decideAllocation(actor: Actor, requestId: string, approve: boolean, reason: string) {
  const db = getDb();
  const prepared = await db.transaction(async (tx) => {
    const [request] = await tx
      .select()
      .from(schema.approvalRequests)
      .where(
        and(
          eq(schema.approvalRequests.id, requestId),
          eq(schema.approvalRequests.manufacturerId, tenantOf(actor)),
          eq(schema.approvalRequests.action, "identity_allocation"),
        ),
      )
      .for("update");
    if (!request) throw notFound("Approval request not found");
    const batch = await loadBatch(tx, actor, request.resourceId, true);
    const scope = batchScope(batch);
    await authorize(actor, "identity:allocate:approve", scope, { type: "approval_request", id: request.id });
    await requireIndependent(actor, "identity:allocate:approve", scope, [{ userId: request.requesterId, why: "requested this allocation" }], {
      type: "approval_request",
      id: request.id,
    });
    if (request.status === "rejected") throw conflict("This request was rejected and cannot be reused.");
    if (request.status === "approved" && !approve) throw conflict("An approved allocation cannot be changed to rejected.");
    if (request.status === "pending" && !approve && !reason.trim()) throw invalid("A reason is required to reject a request.");

    if (!approve) {
      await tx
        .update(schema.approvalRequests)
        .set({ status: "rejected", decidedBy: actor.userId, decisionReason: reason.trim(), decidedAt: new Date() })
        .where(eq(schema.approvalRequests.id, request.id));
      await tx.update(schema.batches).set({ status: "draft", lastModifiedBy: actor.userId, updatedAt: new Date() }).where(eq(schema.batches.id, batch.id));
      await appendAudit(tx, {
        manufacturerId: batch.manufacturerId,
        actorType: "user",
        actorId: actor.userId,
        action: "identity.allocation.reject",
        resourceType: "batch",
        resourceId: batch.id,
        decision: "allow",
        detail: { approvalRequestId: request.id, reason },
      });
      await tx.insert(schema.notifications).values({ userId: request.requesterId, manufacturerId: batch.manufacturerId, kind: "identity_request_rejected", title: `Identity request for ${batch.lot} rejected`, body: reason.trim(), href: `/app/batches/${batch.id}` });
      return { approved: false as const, batch, request, quantity: 0 };
    }

    const quantity = Number(request.payload.quantity);
    if (request.status === "pending") {
      await tx
        .update(schema.approvalRequests)
        .set({ status: "approved", decidedBy: actor.userId, decisionReason: reason.trim() || null, decidedAt: new Date() })
        .where(eq(schema.approvalRequests.id, request.id));
      await tx
        .insert(schema.identityAllocations)
        .values({
          manufacturerId: batch.manufacturerId,
          batchId: batch.id,
          approvalRequestId: request.id,
          idempotencyKey: request.id,
          requestedQuantity: quantity,
        })
        .onConflictDoNothing({ target: schema.identityAllocations.approvalRequestId });
    }
    return { approved: true as const, batch, request, quantity };
  });
  if (!prepared.approved) return { approved: false as const };

  try {
    return await db.transaction(async (tx) => {
      const [allocation] = await tx
        .select()
        .from(schema.identityAllocations)
        .where(eq(schema.identityAllocations.approvalRequestId, prepared.request.id))
        .for("update");
      if (!allocation) throw new Error("Approved allocation is missing its durable issuance record");
      const [existingJob] = await tx.select().from(schema.printJobs).where(eq(schema.printJobs.approvalRequestId, prepared.request.id));
      if (allocation.status === "completed") {
        if (!existingJob || allocation.issuedCount !== prepared.quantity) throw new Error("Completed allocation has inconsistent persisted counts");
        return { approved: true as const, printJobId: existingJob.id };
      }
      await tx
        .update(schema.identityAllocations)
        .set({ status: "issuing", attempts: sql`${schema.identityAllocations.attempts} + 1`, startedAt: new Date(), updatedAt: new Date(), lastError: null })
        .where(eq(schema.identityAllocations.id, allocation.id));
      const batch = await loadBatch(tx, actor, prepared.batch.id, true);
      const job = existingJob ?? (await issueUnits(tx, batch, prepared.request.id, prepared.quantity));
      const [issued] = await tx.select({ n: count() }).from(schema.units).where(eq(schema.units.printJobId, job.id));
      const issuedCount = Number(issued.n);
      if (issuedCount !== prepared.quantity) throw new Error(`Incomplete allocation: expected ${prepared.quantity}, persisted ${issuedCount}`);
      await tx
        .update(schema.identityAllocations)
        .set({ status: "completed", issuedCount, completedAt: new Date(), updatedAt: new Date(), lastError: null })
        .where(eq(schema.identityAllocations.id, allocation.id));
      await tx.update(schema.batches).set({ status: "allocated", lastModifiedBy: actor.userId, updatedAt: new Date() }).where(eq(schema.batches.id, batch.id));
      await appendAudit(tx, {
        manufacturerId: batch.manufacturerId,
        actorType: "user",
        actorId: actor.userId,
        action: "identity.allocation.approve",
        resourceType: "batch",
        resourceId: batch.id,
        decision: "allow",
        detail: { approvalRequestId: prepared.request.id, allocationId: allocation.id, quantity: prepared.quantity, issuedCount, printJobId: job.id, manifestHash: job.manifestHash.toString("hex"), keyVersion: job.keyVersion, credentialProtocol: "CUIS" },
      });
      await tx.insert(schema.notifications).values({ userId: prepared.request.requesterId, manufacturerId: batch.manufacturerId, kind: "identity_request_approved", title: `Identities issued for ${batch.lot}`, body: `${issuedCount.toLocaleString()} identities were approved and issued. The print job is ready.`, href: `/app/batches/${batch.id}` });
      return { approved: true as const, printJobId: job.id };
    });
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : "Unknown issuance failure";
    await db
      .update(schema.identityAllocations)
      .set({ status: "failed", lastError: message, updatedAt: new Date() })
      .where(eq(schema.identityAllocations.approvalRequestId, prepared.request.id));
    throw error;
  }
}

/**
 * Atomic issuance: CSPRNG identities, authoritative CUIS v1 credentials, legacy Ed25519
 * compatibility credentials and numeric references, reserved in bounded chunks. Collisions on
 * the global unique indexes are retried with fresh randomness.
 */
async function issueUnits(tx: Tx, batch: typeof schema.batches.$inferSelect, approvalRequestId: string, quantity: number) {
  const [[issuer], [product]] = await Promise.all([
    tx.select({ shortId: schema.manufacturers.shortId, alias: schema.manufacturers.alias }).from(schema.manufacturers).where(eq(schema.manufacturers.id, batch.manufacturerId)),
    tx.select({ shortId: schema.products.shortId, alias: schema.products.alias }).from(schema.products).where(eq(schema.products.id, batch.productId)),
  ]);
  const keyVersion = kms.activeSigningKeyVersion();
  const [job] = await tx
    .insert(schema.printJobs)
    .values({
      manufacturerId: batch.manufacturerId,
      batchId: batch.id,
      lineId: batch.lineId,
      approvalRequestId,
      quantity,
      keyVersion,
      manifestHash: Buffer.alloc(32),
    })
    .returning();

  const cartonIssuance = batch.cartonCount && batch.unitsPerCarton
    ? Array.from({ length: batch.cartonCount }, (_, i) => {
            const cartonIndex = i + 1;
            const randomIdentity = randomBytes(16);
            const code = `${issuer.alias}-${product.alias}-B${batch.shortId.toString(36).toUpperCase()}-C${String(cartonIndex).padStart(3, "0")}`;
            const body = `${batch.id}:${cartonIndex}:${randomIdentity.toString("base64url")}`;
            const credential = `CT1.${randomIdentity.toString("base64url")}.${kms.mac("carton-credential", body).subarray(0, 16).toString("base64url")}`;
            const cuis = issueCuisCredential({ type: "carton", manufacturerId: batch.manufacturerId, productId: batch.productId, batchId: batch.id, randomIdentity });
            return {
              row: { manufacturerId: batch.manufacturerId, productId: batch.productId, batchId: batch.id, cartonIndex, code, randomIdentity, credential, cuisVersion: cuis.version, cuisKeyVersion: cuis.keyVersion, cuisAuthTag: cuis.authTag, cuisCredential: cuis.payload, expectedUnits: batch.unitsPerCarton! },
              cuis,
            };
          })
    : [];
  const cartonRows = cartonIssuance.length
    ? await tx.insert(schema.cartons).values(cartonIssuance.map((entry) => entry.row)).returning({ id: schema.cartons.id, cartonIndex: schema.cartons.cartonIndex })
    : [];
  const cartonCredentialByIndex = new Map(cartonIssuance.map((entry) => [entry.row.cartonIndex, entry.cuis]));
  await registerCuisCredentials(
    tx,
    cartonRows.map((carton) => ({ type: "carton", subjectId: carton.id, credential: cartonCredentialByIndex.get(carton.cartonIndex)!, createdBy: batch.createdBy })),
  );
  const cartonByIndex = new Map(cartonRows.map((c) => [c.cartonIndex, c.id]));

  const manifest: { labelIndex: number; random: Buffer; digest: Buffer }[] = [];
  for (let start = 1; start <= quantity; start += ISSUANCE_CHUNK) {
    const end = Math.min(quantity, start + ISSUANCE_CHUNK - 1);
    let pending = Array.from({ length: end - start + 1 }, (_, i) => start + i);
    const units = new Map<number, { id: string; random: Buffer }>();
    for (let attempt = 0; pending.length > 0; attempt++) {
      if (attempt > 3) throw new Error("Identity reservation failed repeatedly; check entropy source");
      const rows = pending.map((labelIndex) => ({
        randomIdentity: randomBytes(16),
        manufacturerId: batch.manufacturerId,
        productId: batch.productId,
        batchId: batch.id,
        printJobId: job.id,
        cartonId: batch.unitsPerCarton && batch.cartonCount && labelIndex <= batch.unitsPerCarton * batch.cartonCount ? cartonByIndex.get(Math.ceil(labelIndex / batch.unitsPerCarton)) : undefined,
        labelIndex,
      }));
      const inserted = await tx
        .insert(schema.units)
        .values(rows)
        .onConflictDoNothing({ target: schema.units.randomIdentity })
        .returning({ id: schema.units.id, labelIndex: schema.units.labelIndex, random: schema.units.randomIdentity });
      for (const u of inserted) units.set(u.labelIndex, { id: u.id, random: u.random });
      pending = pending.filter((i) => !units.has(i));
    }

    const issuedUnitCredentials = [...units.values()].map((u) => {
        const legacy = signClaims({ issuerShortId: issuer.shortId, productShortId: product.shortId, batchShortId: batch.shortId, unitRandom: u.random });
        const cuis = issueCuisCredential({ type: "unit", manufacturerId: batch.manufacturerId, productId: batch.productId, batchId: batch.id, randomIdentity: u.random });
        return { unitId: u.id, cuis, row: {
          unitId: u.id,
          formatVersion: CREDENTIAL_FORMAT_VERSION,
          ...legacy,
          cuisVersion: cuis.version,
          cuisKeyVersion: cuis.keyVersion,
          cuisAuthTag: cuis.authTag,
          cuisPayload: cuis.payload,
        } };
      });
    await tx.insert(schema.credentials).values(issuedUnitCredentials.map((entry) => entry.row));
    await registerCuisCredentials(
      tx,
      issuedUnitCredentials.map((entry) => ({ type: "unit", subjectId: entry.unitId, credential: entry.cuis, createdBy: batch.createdBy })),
    );

    let codePending = [...units.entries()];
    const digests = new Map<number, Buffer>();
    for (let attempt = 0; codePending.length > 0; attempt++) {
      if (attempt > 3) throw new Error("Numeric reference allocation failed repeatedly");
      const rows = codePending.map(([labelIndex, u]) => {
        const code = generateCode();
        return {
          labelIndex,
          value: {
            unitId: u.id,
            namespace: CODE_NAMESPACE,
            lookupDigest: kms.mac("code-lookup", `${CODE_NAMESPACE}:${code}`),
            codeCiphertext: kms.encrypt("manual-code", code, u.id),
          },
        };
      });
      const inserted = await tx
        .insert(schema.manualCodes)
        .values(rows.map((r) => r.value))
        .onConflictDoNothing({ target: [schema.manualCodes.namespace, schema.manualCodes.lookupDigest] })
        .returning({ unitId: schema.manualCodes.unitId });
      const ok = new Set(inserted.map((r) => r.unitId));
      for (const r of rows) if (ok.has(r.value.unitId)) digests.set(r.labelIndex, r.value.lookupDigest);
      codePending = codePending.filter(([labelIndex]) => !digests.has(labelIndex));
    }
    for (const [labelIndex, u] of units) manifest.push({ labelIndex, random: u.random, digest: digests.get(labelIndex)! });
  }

  const h = createHash("sha256");
  for (const m of manifest.sort((a, b) => a.labelIndex - b.labelIndex)) {
    h.update(`${m.labelIndex}:${m.random.toString("hex")}:${m.digest.toString("hex")}\n`);
  }
  const manifestHash = h.digest();
  await tx.update(schema.printJobs).set({ manifestHash }).where(eq(schema.printJobs.id, job.id));
  return { ...job, manifestHash };
}

// ---------------------------------------------------------------- printing

export async function startPrintJob(actor: Actor, jobId: string) {
  return getDb().transaction(async (tx) => {
    const job = await loadJob(tx, actor, jobId, true);
    const batch = await loadBatch(tx, actor, job.batchId);
    await authorize(actor, "print_job:execute", batchScope(batch), { type: "print_job", id: job.id });
    const now = new Date();
    const leasedByOther = job.leaseHolder && job.leaseHolder !== actor.userId && job.leaseExpiresAt && job.leaseExpiresAt > now;
    if (job.status === "completed") throw conflict("This print job is already completed.");
    if (job.status === "interrupted" || job.status === "held") {
      throw conflict(`This print job is ${job.status === "held" ? "held after the camera failure threshold was exceeded" : "interrupted"}. A physical check and an authorized resume decision are needed first.`);
    }
    if (leasedByOther) throw conflict("Another operator holds the lease for this print job.");
    await tx
      .update(schema.printJobs)
      .set({ status: "in_progress", leaseHolder: actor.userId, leaseExpiresAt: new Date(now.getTime() + LEASE_HOURS * 3600_000) })
      .where(eq(schema.printJobs.id, job.id));
    // Every start opens a print run record; a re-lease by the same operator continues the open run.
    const [running] = await tx.select().from(schema.printRuns).where(and(eq(schema.printRuns.printJobId, job.id), eq(schema.printRuns.status, "running")));
    if (!running) {
      const [{ n }] = await tx.select({ n: count() }).from(schema.printRuns).where(eq(schema.printRuns.printJobId, job.id));
      await tx.insert(schema.printRuns).values({ manufacturerId: job.manufacturerId, printJobId: job.id, runNo: Number(n) + 1, startedBy: actor.userId });
    }
    await appendAudit(tx, {
      manufacturerId: job.manufacturerId,
      actorType: "user",
      actorId: actor.userId,
      action: "print_job.lease",
      resourceType: "print_job",
      resourceId: job.id,
      decision: "allow",
    });
  });
}

function assertLease(actor: Actor, job: typeof schema.printJobs.$inferSelect) {
  if (job.status === "held") throw conflict("Production is held: the camera failure rate exceeded the policy threshold. An authorized person must review and decide before printing continues.");
  if (job.status === "interrupted") throw conflict("This print run was interrupted. Check the physical output and record a resume or cancel decision first.");
  if (job.status !== "in_progress") throw conflict("Start the print job before reporting production.");
  if (job.leaseHolder !== actor.userId || !job.leaseExpiresAt || job.leaseExpiresAt <= new Date()) {
    throw forbidden("Your lease on this print job is missing or expired. Start the job again.");
  }
}

export type Label = { unitId: string; labelIndex: number; payload: string; code: string; state: string; cartonCode: string | null };

/** Decrypts print data for the lease holder only. Every retrieval is audited. */
export async function getPrintLabels(actor: Actor, jobId: string, opts: { offset?: number; limit?: number } = {}) {
  return getDb().transaction(async (tx) => {
    const job = await loadJob(tx, actor, jobId);
    const batch = await loadBatch(tx, actor, job.batchId);
    await authorize(actor, "print_job:execute", batchScope(batch), { type: "print_job", id: job.id });
    assertLease(actor, job);
    const [[issuer], [product]] = await Promise.all([
      tx.select({ shortId: schema.manufacturers.shortId }).from(schema.manufacturers).where(eq(schema.manufacturers.id, batch.manufacturerId)),
      tx.select({ shortId: schema.products.shortId }).from(schema.products).where(eq(schema.products.id, batch.productId)),
    ]);
    const rows = await tx
      .select({
        unitId: schema.units.id,
        labelIndex: schema.units.labelIndex,
        random: schema.units.randomIdentity,
        state: schema.units.state,
        keyVersion: schema.credentials.keyVersion,
        formatVersion: schema.credentials.formatVersion,
        signature: schema.credentials.signature,
        cuisPayload: schema.credentials.cuisPayload,
        codeCiphertext: schema.manualCodes.codeCiphertext,
        cartonCode: schema.cartons.code,
      })
      .from(schema.units)
      .innerJoin(schema.credentials, eq(schema.credentials.unitId, schema.units.id))
      .innerJoin(schema.manualCodes, eq(schema.manualCodes.unitId, schema.units.id))
      .leftJoin(schema.cartons, eq(schema.cartons.id, schema.units.cartonId))
      .where(eq(schema.units.printJobId, job.id))
      .orderBy(asc(schema.units.labelIndex))
      .offset(opts.offset ?? 0)
      .limit(opts.limit ?? job.quantity);
    await appendAudit(tx, {
      manufacturerId: job.manufacturerId,
      actorType: "user",
      actorId: actor.userId,
      action: "print_job.labels_retrieved",
      resourceType: "print_job",
      resourceId: job.id,
      decision: "allow",
      detail: { count: rows.length, offset: opts.offset ?? 0 },
    });
    return rows.map<Label>((r) => ({
      unitId: r.unitId,
      labelIndex: r.labelIndex,
      state: r.state,
      code: kms.decrypt("manual-code", r.codeCiphertext, r.unitId),
      cartonCode: r.cartonCode,
      payload: r.cuisPayload ?? buildPayload(
        {
          formatVersion: r.formatVersion,
          keyVersion: r.keyVersion,
          issuerShortId: issuer.shortId,
          productShortId: product.shortId,
          batchShortId: batch.shortId,
          unitRandom: r.random,
        },
        r.signature,
      ),
    }));
  });
}

export type ProductionEventInput = {
  eventId: string;
  unitId: string;
  type: "printed" | "rejected";
  reason?: string;
  occurredAt?: Date;
};

/** Idempotent production outcomes: replaying an event id is a no-op; a second outcome for a unit is refused. */
export async function reportProductionEvents(actor: Actor, jobId: string, events: ProductionEventInput[]) {
  if (events.length === 0) return { recorded: 0, duplicates: 0 };
  if (events.length > 2000) throw invalid("Report at most 2000 events per request.");
  return getDb().transaction(async (tx) => {
    const job = await loadJob(tx, actor, jobId, true);
    const batch = await loadBatch(tx, actor, job.batchId);
    const scope = batchScope(batch);
    if (events.some((e) => e.type === "printed")) await authorize(actor, "unit:report_printed", scope, { type: "print_job", id: job.id });
    if (events.some((e) => e.type === "rejected")) await authorize(actor, "unit:report_rejected", scope, { type: "print_job", id: job.id });
    assertLease(actor, job);
    for (const e of events) if (e.type === "rejected" && !e.reason?.trim()) throw invalid("A reason is required for rejected labels.");
    return recordEvents(tx, actor, job, events);
  });
}

async function recordEvents(
  tx: Tx,
  actor: Actor,
  job: typeof schema.printJobs.$inferSelect,
  events: { eventId: string; unitId: string; type: "printed" | "rejected" | "unused"; reason?: string; occurredAt?: Date }[],
) {
  const unitIds = [...new Set(events.map((e) => e.unitId))];
  const owned = await tx
    .select({ id: schema.units.id, state: schema.units.state, labelIndex: schema.units.labelIndex })
    .from(schema.units)
    .where(and(eq(schema.units.printJobId, job.id), inArray(schema.units.id, unitIds)))
    .for("update");
  if (owned.length !== unitIds.length) throw invalid("One or more units do not belong to this print job.");
  const unitById = new Map(owned.map((u) => [u.id, u]));

  // Replays of an already-recorded event id are acknowledged without effect.
  const prior = await tx
    .select()
    .from(schema.productionEvents)
    .where(inArray(schema.productionEvents.id, events.map((e) => e.eventId)));
  const priorById = new Map(prior.map((r) => [r.id, r]));
  const skipped = events.filter((e) => priorById.has(e.eventId));
  for (const e of skipped) {
    const p = priorById.get(e.eventId)!;
    if (p.unitId !== e.unitId || p.type !== e.type) throw conflict("Event id was reused for a different outcome.");
  }
  const fresh = events.filter((e) => !priorById.has(e.eventId));
  const seen = new Set<string>();
  for (const e of fresh) {
    if (seen.has(e.unitId)) throw invalid("Each label may appear only once per report.");
    seen.add(e.unitId);
    const unit = unitById.get(e.unitId)!;
    if (unit.state !== "RESERVED") {
      throw conflict(`Label #${unit.labelIndex} already has a recorded outcome; outcomes cannot be changed.`);
    }
  }

  const inserted = fresh.length
    ? await tx
        .insert(schema.productionEvents)
        .values(
          fresh.map((e) => ({
            id: e.eventId,
            manufacturerId: job.manufacturerId,
            printJobId: job.id,
            unitId: e.unitId,
            type: e.type,
            reason: e.reason?.trim() || null,
            actorId: actor.userId,
            occurredAt: e.occurredAt ?? new Date(),
          })),
        )
        .returning({ id: schema.productionEvents.id, unitId: schema.productionEvents.unitId, type: schema.productionEvents.type })
    : [];

  const now = new Date();
  const byType = (t: string) => inserted.filter((r) => r.type === t).map((r) => r.unitId);
  const transitions: [string[], "PRINTED_PENDING" | "REJECTED" | "VOIDED"][] = [
    [byType("printed"), "PRINTED_PENDING"],
    [byType("rejected"), "REJECTED"],
    [byType("unused"), "VOIDED"],
  ];
  for (const [ids, state] of transitions) {
    if (!ids.length) continue;
    const updated = await tx
      .update(schema.units)
      .set({ state, stateChangedAt: now, ...(state === "PRINTED_PENDING" ? { printedAt: now } : {}) })
      .where(and(inArray(schema.units.id, ids), eq(schema.units.state, "RESERVED")))
      .returning({ id: schema.units.id });
    if (updated.length !== ids.length) throw conflict("A label changed state concurrently; retry the report.");
  }

  if (inserted.length) {
    await appendAudit(tx, {
      manufacturerId: job.manufacturerId,
      actorType: "user",
      actorId: actor.userId,
      action: "production.events",
      resourceType: "print_job",
      resourceId: job.id,
      decision: "allow",
      detail: {
        printed: byType("printed").length,
        rejected: byType("rejected").length,
        unused: byType("unused").length,
        duplicatesIgnored: skipped.length,
      },
    });
    if (byType("rejected").length) await checkCameraThreshold(tx, job);
  }
  return { recorded: inserted.length, duplicates: skipped.length };
}

/**
 * Line-stop control: once enough labels have been checked, a camera failure rate above the
 * manufacturer's threshold holds the print job. Nothing resumes without an authorized decision.
 */
async function checkCameraThreshold(tx: Tx, job: typeof schema.printJobs.$inferSelect) {
  const policy = await getPolicy(tx, job.manufacturerId);
  const rows = await tx
    .select({ type: schema.productionEvents.type, n: count() })
    .from(schema.productionEvents)
    .where(and(eq(schema.productionEvents.printJobId, job.id), inArray(schema.productionEvents.type, ["printed", "rejected"])))
    .groupBy(schema.productionEvents.type);
  const printed = Number(rows.find((r) => r.type === "printed")?.n ?? 0);
  const rejected = Number(rows.find((r) => r.type === "rejected")?.n ?? 0);
  const checked = printed + rejected;
  if (checked < policy.cameraMinSample) return;
  const rate = (rejected / checked) * 100;
  if (rate <= policy.cameraFailureThresholdPercent) return;
  const [current] = await tx.select({ status: schema.printJobs.status }).from(schema.printJobs).where(eq(schema.printJobs.id, job.id));
  if (current?.status !== "in_progress") return;
  await tx.update(schema.printJobs).set({ status: "held", leaseExpiresAt: new Date() }).where(eq(schema.printJobs.id, job.id));
  await tx.update(schema.printRuns).set({ status: "held", endedAt: new Date(), failureReason: `Camera failure rate ${rate.toFixed(1)}% exceeded ${policy.cameraFailureThresholdPercent}%` }).where(and(eq(schema.printRuns.printJobId, job.id), eq(schema.printRuns.status, "running")));
  await appendAudit(tx, {
    manufacturerId: job.manufacturerId,
    actorType: "system",
    action: "print_job.camera_hold",
    resourceType: "print_job",
    resourceId: job.id,
    decision: "allow",
    detail: { checked, rejected, ratePercent: Number(rate.toFixed(2)), thresholdPercent: policy.cameraFailureThresholdPercent },
  });
  const [batch] = await tx.select().from(schema.batches).where(eq(schema.batches.id, job.batchId));
  await notifyHolders(tx, {
    manufacturerId: job.manufacturerId,
    permission: "production:resume",
    scope: batchScope(batch),
    kind: "camera_hold",
    title: `Production held on ${batch.lot}`,
    body: `Camera failures reached ${rate.toFixed(1)}% (${rejected} of ${checked} labels), above the ${policy.cameraFailureThresholdPercent}% limit. Review the line before deciding to resume.`,
    href: `/app/batches/${batch.id}?tab=print`,
  });
}

/**
 * Line simulator: plays the inline camera. Each remaining label's printed content is decoded and
 * cryptographically verified exactly as a consumer scan would; `smudged` labels fail the read.
 * `holdBack` labels at the end of the roll are left unprinted. Event ids derive from `runId`, so a
 * retried run is idempotent.
 */
export async function runLineSimulation(actor: Actor, jobId: string, runId: string, opts: { smudged: number; holdBack: number }) {
  const labels = (await getPrintLabels(actor, jobId)).filter((l) => l.state === "RESERVED");
  const toPrint = labels.slice(0, Math.max(0, labels.length - Math.max(0, opts.holdBack)));
  const smudged = new Set<number>();
  const target = Math.min(Math.max(0, opts.smudged), toPrint.length);
  while (smudged.size < target) smudged.add(randomInt(0, toPrint.length));

  const events: ProductionEventInput[] = toPrint.map((label, i) => {
    const readable = !smudged.has(i);
    const credentialOk = readable && (looksLikeCuisCredential(label.payload) ? decodeAndVerifyCuis(label.payload, "unit").ok : decodeAndVerify(label.payload).ok);
    const codeOk = readable && checkCode(label.code).ok;
    const eventId = uuidFrom(runId, label.unitId);
    if (!readable) return { eventId, unitId: label.unitId, type: "rejected", reason: "Camera: unreadable print (smudged QR)" };
    if (!credentialOk || !codeOk) return { eventId, unitId: label.unitId, type: "rejected", reason: "Camera: printed credential failed verification" };
    return { eventId, unitId: label.unitId, type: "printed" };
  });
  const result = await reportProductionEvents(actor, jobId, events);
  return { ...result, printed: events.filter((e) => e.type === "printed").length, rejected: events.filter((e) => e.type === "rejected").length };
}

/** Operator marks one label as damaged after printing (e.g. torn during packing). */
export async function rejectLabel(actor: Actor, jobId: string, unitId: string, reason: string) {
  return getDb().transaction(async (tx) => {
    const job = await loadJob(tx, actor, jobId, true);
    const batch = await loadBatch(tx, actor, job.batchId);
    await authorize(actor, "unit:report_rejected", batchScope(batch), { type: "print_job", id: job.id });
    assertLease(actor, job);
    if (!reason.trim()) throw invalid("A reason is required for rejected labels.");
    const [unit] = await tx
      .select()
      .from(schema.units)
      .where(and(eq(schema.units.id, unitId), eq(schema.units.printJobId, job.id)))
      .for("update");
    if (!unit) throw notFound("Label not found");
    if (unit.state === "RESERVED") {
      return recordEvents(tx, actor, job, [{ eventId: uuidFrom("reject", unitId), unitId, type: "rejected", reason }]);
    }
    if (unit.state !== "PRINTED_PENDING") throw conflict("Only reserved or printed labels can be rejected.");
    // Printed but then damaged: append a correcting event; the identity is rejected permanently.
    const inserted = await tx
      .insert(schema.productionEvents)
      .values({
        id: uuidFrom("damaged", unitId),
        manufacturerId: job.manufacturerId,
        printJobId: job.id,
        unitId,
        type: "rejected",
        reason: reason.trim(),
        actorId: actor.userId,
        occurredAt: new Date(),
      })
      .onConflictDoNothing()
      .returning({ id: schema.productionEvents.id });
    if (!inserted.length) return { recorded: 0, duplicates: 1 };
    await tx
      .update(schema.units)
      .set({ state: "REJECTED", stateChangedAt: new Date() })
      .where(and(eq(schema.units.id, unitId), eq(schema.units.state, "PRINTED_PENDING")));
    await appendAudit(tx, {
      manufacturerId: job.manufacturerId,
      actorType: "user",
      actorId: actor.userId,
      action: "production.label_damaged",
      resourceType: "unit",
      resourceId: unitId,
      decision: "allow",
      detail: { reason: reason.trim() },
    });
    return { recorded: 1, duplicates: 0 };
  });
}

export async function finishPrintJob(actor: Actor, jobId: string) {
  return getDb().transaction(async (tx) => {
    const job = await loadJob(tx, actor, jobId, true);
    const batch = await loadBatch(tx, actor, job.batchId);
    await authorize(actor, "print_job:execute", batchScope(batch), { type: "print_job", id: job.id });
    assertLease(actor, job);
    const remaining = await tx
      .select({ id: schema.units.id })
      .from(schema.units)
      .where(and(eq(schema.units.printJobId, job.id), eq(schema.units.state, "RESERVED")));
    if (remaining.length) {
      await recordEvents(
        tx,
        actor,
        job,
        remaining.map((u) => ({ eventId: uuidFrom("unused", u.id), unitId: u.id, type: "unused" as const, reason: "Returned unused at end of run" })),
      );
    }
    await tx
      .update(schema.printJobs)
      .set({ status: "completed", completedAt: new Date(), leaseExpiresAt: new Date() })
      .where(eq(schema.printJobs.id, job.id));
    await tx.update(schema.printRuns).set({ status: "completed", endedAt: new Date() }).where(and(eq(schema.printRuns.printJobId, job.id), eq(schema.printRuns.status, "running")));
    await appendAudit(tx, {
      manufacturerId: job.manufacturerId,
      actorType: "user",
      actorId: actor.userId,
      action: "print_job.complete",
      resourceType: "print_job",
      resourceId: job.id,
      decision: "allow",
      detail: { voidedUnused: remaining.length },
    });
    return { voided: remaining.length };
  });
}

/**
 * Interrupted run (power, network, jam, printer fault). The operator records the last label they
 * can confirm; the job stops until someone with production:resume checks the physical output.
 */
export async function reportInterruption(actor: Actor, jobId: string, reason: string, lastConfirmedLabel: number | null) {
  if (reason.trim().length < 5) throw invalid("Describe what happened (at least 5 characters).");
  return getDb().transaction(async (tx) => {
    const job = await loadJob(tx, actor, jobId, true);
    const batch = await loadBatch(tx, actor, job.batchId);
    await authorize(actor, "print_job:execute", batchScope(batch), { type: "print_job", id: job.id });
    if (job.status !== "in_progress") throw conflict("Only a running print job can be marked as interrupted.");
    await tx.update(schema.printJobs).set({ status: "interrupted", leaseExpiresAt: new Date() }).where(eq(schema.printJobs.id, job.id));
    await tx
      .update(schema.printRuns)
      .set({ status: "interrupted", endedAt: new Date(), failureReason: reason.trim(), lastConfirmedLabel })
      .where(and(eq(schema.printRuns.printJobId, job.id), eq(schema.printRuns.status, "running")));
    await appendAudit(tx, { manufacturerId: job.manufacturerId, actorType: "user", actorId: actor.userId, action: "print_job.interrupted", resourceType: "print_job", resourceId: job.id, decision: "allow", detail: { reason: reason.trim(), lastConfirmedLabel } });
    await notifyHolders(tx, {
      manufacturerId: job.manufacturerId,
      permission: "production:resume",
      scope: batchScope(batch),
      kind: "print_interrupted",
      title: `Print run interrupted on ${batch.lot}`,
      body: `${actor.name}: ${reason.trim()}. Check the physical output before deciding to resume or cancel.`,
      href: `/app/batches/${batch.id}?tab=print`,
      exclude: [actor.userId],
    });
  });
}

/**
 * Resume or cancel a held or interrupted run. A failed print request never proves nothing was
 * printed, so the decider confirms a physical check. Labels found printed but unreported must be
 * reported (resume) before a run can be cancelled; cancelling voids only never-printed identities.
 */
export async function decideStoppedRun(actor: Actor, jobId: string, decision: "resume" | "cancel", note: string, unreportedPrintedLabels: number) {
  if (note.trim().length < 10) throw invalid("Describe the physical check and the reason for this decision (at least 10 characters).");
  if (!Number.isInteger(unreportedPrintedLabels) || unreportedPrintedLabels < 0) throw invalid("Enter how many printed labels were found unreported (0 or more).");
  return getDb().transaction(async (tx) => {
    const job = await loadJob(tx, actor, jobId, true);
    const batch = await loadBatch(tx, actor, job.batchId);
    const scope = batchScope(batch);
    await authorize(actor, "production:resume", scope, { type: "print_job", id: job.id });
    if (job.status !== "held" && job.status !== "interrupted") throw conflict("This print job is not stopped.");
    const [run] = await tx
      .select()
      .from(schema.printRuns)
      .where(and(eq(schema.printRuns.printJobId, job.id), inArray(schema.printRuns.status, ["held", "interrupted"])))
      .orderBy(sql`${schema.printRuns.runNo} desc`)
      .limit(1);
    await requireIndependent(actor, "production:resume", scope, [{ userId: run?.startedBy, why: "operated the stopped run" }], { type: "print_job", id: job.id });
    if (decision === "cancel" && unreportedPrintedLabels > 0) {
      throw conflict("Printed labels were found unreported. Resume the run so they can be reported as printed or rejected; cancelling would leave physical labels unaccounted for.");
    }
    if (run) {
      await tx.update(schema.printRuns).set({ decision, decisionNote: note.trim(), decidedBy: actor.userId, decidedAt: new Date() }).where(eq(schema.printRuns.id, run.id));
    }
    let voided = 0;
    if (decision === "resume") {
      await tx.update(schema.printJobs).set({ status: "ready", leaseHolder: null, leaseExpiresAt: null }).where(eq(schema.printJobs.id, job.id));
    } else {
      const remaining = await tx.select({ id: schema.units.id }).from(schema.units).where(and(eq(schema.units.printJobId, job.id), eq(schema.units.state, "RESERVED")));
      if (remaining.length) {
        await recordEvents(tx, actor, job, remaining.map((u) => ({ eventId: uuidFrom("cancel", u.id), unitId: u.id, type: "unused" as const, reason: "Run cancelled after physical check" })));
      }
      voided = remaining.length;
      await tx.update(schema.printJobs).set({ status: "completed", completedAt: new Date(), leaseHolder: null, leaseExpiresAt: new Date() }).where(eq(schema.printJobs.id, job.id));
    }
    await appendAudit(tx, {
      manufacturerId: job.manufacturerId,
      actorType: "user",
      actorId: actor.userId,
      action: decision === "resume" ? "print_job.resume" : "print_job.cancel",
      resourceType: "print_job",
      resourceId: job.id,
      decision: "allow",
      detail: { note: note.trim(), unreportedPrintedLabels, stoppedStatus: job.status, runId: run?.id ?? null, voided },
    });
    return { decision, voided };
  });
}

/**
 * Controlled reprint. The damaged label's identity is rejected permanently and a spare identity
 * from the same approved allocation replaces it, so two valid physical labels can never share an
 * identity. The original and replacement are linked for audit.
 */
export async function replaceLabel(actor: Actor, jobId: string, damagedUnitId: string, reason: string) {
  if (reason.trim().length < 5) throw invalid("Give the reason for the reprint (at least 5 characters).");
  return getDb().transaction(async (tx) => {
    const job = await loadJob(tx, actor, jobId, true);
    const batch = await loadBatch(tx, actor, job.batchId);
    const scope = batchScope(batch);
    await authorize(actor, "print_job:execute", scope, { type: "print_job", id: job.id });
    await authorize(actor, "unit:report_rejected", scope, { type: "print_job", id: job.id });
    assertLease(actor, job);
    const [unit] = await tx.select().from(schema.units).where(and(eq(schema.units.id, damagedUnitId), eq(schema.units.printJobId, job.id))).for("update");
    if (!unit) throw notFound("Label not found");
    const [already] = await tx.select().from(schema.labelReplacements).where(eq(schema.labelReplacements.originalUnitId, unit.id));
    if (already) throw conflict(`Label #${unit.labelIndex} was already replaced.`);
    if (unit.state !== "PRINTED_PENDING" && unit.state !== "REJECTED") throw conflict("Only a printed or rejected label can be reprinted.");
    const used = tx.select({ id: schema.labelReplacements.replacementUnitId }).from(schema.labelReplacements).where(eq(schema.labelReplacements.printJobId, job.id));
    const [spare] = await tx
      .select()
      .from(schema.units)
      .where(and(eq(schema.units.printJobId, job.id), eq(schema.units.state, "RESERVED"), sql`${schema.units.id} not in (${used})`))
      .orderBy(sql`${schema.units.labelIndex} desc`)
      .limit(1)
      .for("update");
    if (!spare) throw conflict("No spare identities remain in this approved allocation. Reprints cannot exceed the approved quantity.");
    if (unit.state === "PRINTED_PENDING") {
      await tx
        .insert(schema.productionEvents)
        .values({ id: uuidFrom("damaged", unit.id), manufacturerId: job.manufacturerId, printJobId: job.id, unitId: unit.id, type: "rejected", reason: `Reprint: ${reason.trim()}`, actorId: actor.userId, occurredAt: new Date() })
        .onConflictDoNothing();
      await tx.update(schema.units).set({ state: "REJECTED", stateChangedAt: new Date() }).where(and(eq(schema.units.id, unit.id), eq(schema.units.state, "PRINTED_PENDING")));
    }
    await tx.insert(schema.labelReplacements).values({ manufacturerId: job.manufacturerId, batchId: batch.id, printJobId: job.id, originalUnitId: unit.id, replacementUnitId: spare.id, reason: reason.trim(), recordedBy: actor.userId });
    await appendAudit(tx, {
      manufacturerId: job.manufacturerId,
      actorType: "user",
      actorId: actor.userId,
      action: "production.label_reprint",
      resourceType: "unit",
      resourceId: unit.id,
      decision: "allow",
      detail: { originalLabel: unit.labelIndex, replacementUnitId: spare.id, replacementLabel: spare.labelIndex, reason: reason.trim() },
    });
    return { replacementUnitId: spare.id, replacementLabelIndex: spare.labelIndex };
  });
}

/** Physical destruction of a retired label, optionally witnessed by a second member. */
export async function recordDestruction(actor: Actor, unitId: string, reason: string, witnessUserId: string | null) {
  if (reason.trim().length < 5) throw invalid("Describe how the label was destroyed (at least 5 characters).");
  return getDb().transaction(async (tx) => {
    const [unit] = await tx.select().from(schema.units).where(and(eq(schema.units.id, unitId), eq(schema.units.manufacturerId, tenantOf(actor))));
    if (!unit) throw notFound("Label not found");
    const batch = await loadBatch(tx, actor, unit.batchId);
    await authorize(actor, "unit:report_rejected", batchScope(batch), { type: "unit", id: unit.id });
    if (unit.state !== "REJECTED" && unit.state !== "VOIDED") throw conflict("Only rejected or voided labels can be recorded as destroyed.");
    if (witnessUserId) {
      if (witnessUserId === actor.userId) throw invalid("A witness must be a different person.");
      const [member] = await tx
        .select({ id: schema.organizationMemberships.id })
        .from(schema.organizationMemberships)
        .where(and(eq(schema.organizationMemberships.userId, witnessUserId), eq(schema.organizationMemberships.manufacturerId, unit.manufacturerId), eq(schema.organizationMemberships.active, true)));
      if (!member) throw invalid("The witness must be an active member of your organization.");
    }
    try {
      await tx.insert(schema.labelDestructions).values({ manufacturerId: unit.manufacturerId, batchId: unit.batchId, unitId: unit.id, reason: reason.trim(), destroyedBy: actor.userId, witnessedBy: witnessUserId });
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict(`Label #${unit.labelIndex} already has a destruction record.`);
      throw err;
    }
    await appendAudit(tx, { manufacturerId: unit.manufacturerId, actorType: "user", actorId: actor.userId, action: "production.label_destroyed", resourceType: "unit", resourceId: unit.id, decision: "allow", detail: { reason: reason.trim(), witnessedBy: witnessUserId } });
  });
}

// ---------------------------------------------------------------- reconciliation & release

export async function unitStateCounts(tx: Tx, batchId: string) {
  const rows = await tx
    .select({ state: schema.units.state, n: count() })
    .from(schema.units)
    .where(eq(schema.units.batchId, batchId))
    .groupBy(schema.units.state);
  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.state] = Number(r.n);
  return counts;
}

export type Discrepancy = { reasonCode: string; explanation: string; evidence?: string[] };

/**
 * Reconciliation: issued = printed + rejected + voided, and the physical count must equal the good
 * printed labels. Production personnel may not reconcile their own batch. A count mismatch never
 * proceeds: with a recorded discrepancy the batch goes ON_HOLD for independent review.
 */
export async function reconcileBatch(actor: Actor, batchId: string, physicalCount: number, note: string, discrepancy?: Discrepancy) {
  return getDb().transaction(async (tx) => {
    const batch = await loadBatch(tx, actor, batchId, true);
    const scope = batchScope(batch);
    await authorize(actor, "batch:reconcile", scope, { type: "batch", id: batch.id });
    const people = await batchParticipants(tx, batch);
    await requireIndependent(actor, "batch:reconcile", scope, people.production, { type: "batch", id: batch.id });
    if (batch.status !== "allocated") throw conflict("Only an allocated batch can be reconciled.");
    const job = people.job;
    if (!job || job.status !== "completed") throw conflict("The print job must be completed before reconciliation.");

    const c = await unitStateCounts(tx, batch.id);
    const issued = Object.values(c).reduce((a, b) => a + b, 0);
    const printed = c.PRINTED_PENDING ?? 0;
    const rejected = c.REJECTED ?? 0;
    const voided = c.VOIDED ?? 0;
    if ((c.RESERVED ?? 0) > 0 || issued !== printed + rejected + voided || issued !== job.quantity) {
      throw conflict("Identity counts do not balance. Every issued label must be printed, rejected or voided.");
    }
    const policy = await getPolicy(tx, batch.manufacturerId);
    if (policy.requireDestructionRecord && rejected > 0) {
      const [{ n }] = await tx.select({ n: count() }).from(schema.labelDestructions).where(eq(schema.labelDestructions.batchId, batch.id));
      if (Number(n) < rejected) throw conflict(`${rejected - Number(n)} rejected label(s) still need a destruction record before reconciliation (operating policy).`);
    }
    if (!Number.isInteger(physicalCount) || physicalCount < 0) throw invalid("Enter the physical count of good labelled units.");
    if (physicalCount !== printed) {
      if (!discrepancy) {
        // Recorded outside this transaction so the attempt survives the rollback.
        await recordDenial({ manufacturerId: batch.manufacturerId, actorType: "user", actorId: actor.userId, action: "batch.reconcile.exception", resourceType: "batch", resourceId: batch.id, detail: { physicalCount, printed } });
        throw conflict(`Physical count (${physicalCount}) does not match ${printed} good printed labels. Record the discrepancy with a reason so the batch can be placed on hold for independent review; no units were activated.`);
      }
      if (!(RECONCILIATION_REASONS as readonly string[]).includes(discrepancy.reasonCode)) throw invalid("Choose a reason for the discrepancy.");
      if (discrepancy.explanation.trim().length < 15) throw invalid("Explain the discrepancy and what was checked (at least 15 characters).");
      const [hold] = await tx
        .insert(schema.reconciliationHolds)
        .values({ manufacturerId: batch.manufacturerId, batchId: batch.id, expectedGood: printed, physicalCount, reasonCode: discrepancy.reasonCode, explanation: discrepancy.explanation.trim(), evidence: (discrepancy.evidence ?? []).filter(Boolean).slice(0, 20), raisedBy: actor.userId })
        .returning();
      await tx.update(schema.units).set({ state: "ON_HOLD", stateChangedAt: new Date() }).where(and(eq(schema.units.batchId, batch.id), eq(schema.units.state, "PRINTED_PENDING")));
      await tx.update(schema.batches).set({ status: "on_hold", lastModifiedBy: actor.userId, updatedAt: new Date() }).where(eq(schema.batches.id, batch.id));
      await appendAudit(tx, { manufacturerId: batch.manufacturerId, actorType: "user", actorId: actor.userId, action: "batch.reconcile.hold", resourceType: "batch", resourceId: batch.id, decision: "allow", detail: { holdId: hold.id, expectedGood: printed, physicalCount, reasonCode: discrepancy.reasonCode } });
      await notifyHolders(tx, { manufacturerId: batch.manufacturerId, permission: "batch:hold_resolve", scope, kind: "reconciliation_hold", title: `${batch.lot} is on hold`, body: `Physical count ${physicalCount} differs from ${printed} good printed labels (${discrepancy.reasonCode.replaceAll("_", " ")}). An independent review is needed.`, href: `/app/batches/${batch.id}?tab=quality`, exclude: [actor.userId] });
      return { onHold: true as const, holdId: hold.id, issued, printed, rejected, voided };
    }
    await completeReconciliation(tx, actor, batch, { issued, printed, rejected, voided, physicalCount, performedBy: actor.userId, note: note.trim() || null, holdId: null });
    return { onHold: false as const, issued, printed, rejected, voided };
  });
}

async function completeReconciliation(
  tx: Tx,
  actor: Actor,
  batch: typeof schema.batches.$inferSelect,
  r: { issued: number; printed: number; rejected: number; voided: number; physicalCount: number; performedBy: string; note: string | null; holdId: string | null },
) {
  await tx.insert(schema.reconciliations).values({ manufacturerId: batch.manufacturerId, batchId: batch.id, issued: r.issued, printed: r.printed, rejected: r.rejected, voided: r.voided, physicalCount: r.physicalCount, performedBy: r.performedBy, note: r.note, holdId: r.holdId });
  const now = new Date();
  await tx.update(schema.units).set({ state: "QA_PENDING", stateChangedAt: now }).where(and(eq(schema.units.batchId, batch.id), inArray(schema.units.state, ["PRINTED_PENDING", "ON_HOLD"])));
  await tx.update(schema.cartons).set({ status: "printed", printedAt: now, reconciledAt: now }).where(and(eq(schema.cartons.batchId, batch.id), eq(schema.cartons.status, "reserved")));
  await tx.update(schema.batches).set({ status: "reconciled", lastModifiedBy: actor.userId, updatedAt: now }).where(eq(schema.batches.id, batch.id));
  await appendAudit(tx, { manufacturerId: batch.manufacturerId, actorType: "user", actorId: actor.userId, action: "batch.reconcile", resourceType: "batch", resourceId: batch.id, decision: "allow", detail: { issued: r.issued, printed: r.printed, rejected: r.rejected, voided: r.voided, physicalCount: r.physicalCount, holdId: r.holdId } });
  await notifyHolders(tx, { manufacturerId: batch.manufacturerId, permission: "qa:inspect", scope: batchScope(batch), kind: "qa_inspection_due", title: `${batch.lot} is ready for QA inspection`, body: `${r.printed.toLocaleString()} labelled units reconciled. Record a QA inspection before release.`, href: `/app/batches/${batch.id}?tab=quality`, exclude: [actor.userId] });
}

/**
 * Independent review of a count discrepancy. Accepting retires the specific labels that cannot be
 * accounted for (so good units = physical count) and completes reconciliation; rejecting retires
 * the whole batch. Either way the decision is final and recorded.
 */
export async function resolveHold(actor: Actor, holdId: string, accept: boolean, note: string, retireLabelIndexes: number[] = []) {
  if (note.trim().length < 15) throw invalid("Record what was investigated and why (at least 15 characters).");
  return getDb().transaction(async (tx) => {
    const [hold] = await tx.select().from(schema.reconciliationHolds).where(and(eq(schema.reconciliationHolds.id, holdId), eq(schema.reconciliationHolds.manufacturerId, tenantOf(actor)))).for("update");
    if (!hold) throw notFound("Hold not found");
    const batch = await loadBatch(tx, actor, hold.batchId, true);
    const scope = batchScope(batch);
    await authorize(actor, "batch:hold_resolve", scope, { type: "batch", id: batch.id });
    if (hold.status !== "open" || batch.status !== "on_hold") throw conflict("This hold has already been decided.");
    const people = await batchParticipants(tx, batch);
    await requireIndependent(actor, "batch:hold_resolve", scope, [{ userId: hold.raisedBy, why: "raised this discrepancy" }, ...people.production], { type: "batch", id: batch.id });
    const held = await tx.select({ id: schema.units.id, labelIndex: schema.units.labelIndex }).from(schema.units).where(and(eq(schema.units.batchId, batch.id), eq(schema.units.state, "ON_HOLD"))).for("update");
    const now = new Date();
    if (accept) {
      if (hold.physicalCount > held.length) throw conflict("More units were counted than labels printed. Extra labelled units cannot be explained by retiring labels; reject the reconciliation and investigate.");
      const indexes = [...new Set(retireLabelIndexes)];
      const toRetire = held.filter((u) => indexes.includes(u.labelIndex));
      if (toRetire.length !== indexes.length) throw invalid("Every label to retire must be one of this batch's held labels.");
      if (held.length - toRetire.length !== hold.physicalCount) {
        throw invalid(`Retire exactly ${held.length - hold.physicalCount} label(s) so good units match the physical count of ${hold.physicalCount}.`);
      }
      if (toRetire.length) {
        await tx.insert(schema.productionEvents).values(
          toRetire.map((u) => ({ id: uuidFrom("hold-retire", u.id), manufacturerId: batch.manufacturerId, printJobId: people.job!.id, unitId: u.id, type: "rejected" as const, reason: `Unaccounted label retired after review (hold ${hold.id})`, actorId: actor.userId, occurredAt: now })),
        ).onConflictDoNothing();
        await tx.update(schema.units).set({ state: "REJECTED", stateChangedAt: now }).where(inArray(schema.units.id, toRetire.map((u) => u.id)));
      }
      await tx.update(schema.reconciliationHolds).set({ status: "accepted", reviewedBy: actor.userId, reviewNote: note.trim(), retiredUnitIds: toRetire.map((u) => u.id), reviewedAt: now }).where(eq(schema.reconciliationHolds.id, hold.id));
      const c = await unitStateCounts(tx, batch.id);
      await completeReconciliation(tx, actor, batch, {
        issued: Object.values(c).reduce((a, b) => a + b, 0),
        printed: hold.physicalCount,
        rejected: c.REJECTED ?? 0,
        voided: c.VOIDED ?? 0,
        physicalCount: hold.physicalCount,
        performedBy: hold.raisedBy,
        note: `Discrepancy accepted after review: ${note.trim()}`,
        holdId: hold.id,
      });
    } else {
      await tx.update(schema.reconciliationHolds).set({ status: "rejected", reviewedBy: actor.userId, reviewNote: note.trim(), reviewedAt: now }).where(eq(schema.reconciliationHolds.id, hold.id));
      await tx.update(schema.units).set({ state: "REJECTED", stateChangedAt: now }).where(and(eq(schema.units.batchId, batch.id), eq(schema.units.state, "ON_HOLD")));
      await tx.update(schema.cartons).set({ status: "voided" }).where(and(eq(schema.cartons.batchId, batch.id), inArray(schema.cartons.status, ["reserved", "printed"])));
      await tx.update(schema.batches).set({ status: "rejected", lastModifiedBy: actor.userId, updatedAt: now }).where(eq(schema.batches.id, batch.id));
    }
    await appendAudit(tx, { manufacturerId: batch.manufacturerId, actorType: "user", actorId: actor.userId, action: accept ? "batch.hold.accept" : "batch.hold.reject", resourceType: "batch", resourceId: batch.id, decision: "allow", detail: { holdId: hold.id, note: note.trim(), retiredLabels: accept ? retireLabelIndexes : [] } });
    await tx.insert(schema.notifications).values({ userId: hold.raisedBy, manufacturerId: batch.manufacturerId, kind: "reconciliation_hold_decided", title: `Discrepancy on ${batch.lot} ${accept ? "accepted" : "rejected"}`, body: note.trim(), href: `/app/batches/${batch.id}?tab=quality` });
    return { accepted: accept };
  });
}

export type InspectionInput = {
  outcome: "pass" | "fail";
  sampleSize: number;
  samplingMethod: string;
  profileId?: string | null;
  defects?: { category: string; count: number }[];
  cameraChecked?: number;
  cameraFailed?: number;
  observations?: string;
  correctiveAction?: string;
  evidence?: string[];
};

/**
 * QA inspection, separate from release. A pass makes the batch available to an independent release
 * officer; a fail quarantines every unit awaiting release. Production personnel may not inspect
 * their own batch, and a failed inspection can only be turned into a pass by a different inspector.
 */
export async function recordInspection(actor: Actor, batchId: string, input: InspectionInput) {
  return getDb().transaction(async (tx) => {
    const batch = await loadBatch(tx, actor, batchId, true);
    const scope = batchScope(batch);
    await authorize(actor, "qa:inspect", scope, { type: "batch", id: batch.id });
    const people = await batchParticipants(tx, batch);
    await requireIndependent(actor, "qa:inspect", scope, people.production, { type: "batch", id: batch.id });
    if (batch.status !== "reconciled" && batch.status !== "rework") throw conflict("A batch can be inspected after reconciliation, or again after rework.");
    const eligible = await tx.select({ n: count() }).from(schema.units).where(and(eq(schema.units.batchId, batch.id), inArray(schema.units.state, ["QA_PENDING", "REWORK"])));
    const eligibleUnits = Number(eligible[0].n);
    if (!Number.isInteger(input.sampleSize) || input.sampleSize < 1 || input.sampleSize > Math.max(1, eligibleUnits)) throw invalid(`Sample size must be between 1 and ${eligibleUnits}.`);
    if (input.samplingMethod.trim().length < 3) throw invalid("Describe the sampling method.");
    const defects = (input.defects ?? []).filter((d) => d.category.trim() && Number.isInteger(d.count) && d.count > 0).map((d) => ({ category: d.category.trim().slice(0, 60), count: d.count }));
    const defectCount = defects.reduce((a, d) => a + d.count, 0);
    const cameraChecked = input.cameraChecked ?? 0;
    const cameraFailed = input.cameraFailed ?? 0;
    if (!Number.isInteger(cameraChecked) || !Number.isInteger(cameraFailed) || cameraChecked < 0 || cameraFailed < 0 || cameraFailed > cameraChecked) throw invalid("Camera-check figures are invalid.");
    let profile: typeof schema.inspectionProfiles.$inferSelect | undefined;
    if (input.profileId) {
      [profile] = await tx.select().from(schema.inspectionProfiles).where(and(eq(schema.inspectionProfiles.id, input.profileId), eq(schema.inspectionProfiles.manufacturerId, batch.manufacturerId), eq(schema.inspectionProfiles.active, true)));
      if (!profile) throw invalid("Choose an active inspection profile.");
      if (input.sampleSize < Math.min(profile.sampleSize, eligibleUnits)) throw invalid(`The "${profile.name}" profile requires a sample of at least ${Math.min(profile.sampleSize, eligibleUnits)}.`);
      if (input.outcome === "pass" && defectCount > profile.acceptanceDefects) throw invalid(`${defectCount} defect(s) exceed the profile's acceptance number of ${profile.acceptanceDefects}. This inspection cannot pass.`);
    }
    if (input.outcome === "fail" && !defects.length && !(input.observations ?? "").trim()) throw invalid("Record the defects or observations that caused the failure.");
    const previous = await tx.select().from(schema.qaInspections).where(eq(schema.qaInspections.batchId, batch.id)).orderBy(sql`${schema.qaInspections.round} desc`).limit(1);
    const last = previous[0];
    if (input.outcome === "pass" && last?.outcome === "fail") {
      await requireIndependent(actor, "qa:inspect", scope, [{ userId: last.inspectedBy, why: "failed the previous inspection, so a different inspector must pass it" }], { type: "batch", id: batch.id });
    }
    const [inspection] = await tx
      .insert(schema.qaInspections)
      .values({
        manufacturerId: batch.manufacturerId,
        batchId: batch.id,
        round: (last?.round ?? 0) + 1,
        profileId: profile?.id ?? null,
        outcome: input.outcome,
        sampleSize: input.sampleSize,
        samplingMethod: input.samplingMethod.trim(),
        defects,
        defectCount,
        cameraChecked,
        cameraFailed,
        observations: input.observations?.trim() || null,
        correctiveAction: input.correctiveAction?.trim() || null,
        evidence: (input.evidence ?? []).map((e) => e.trim()).filter(Boolean).slice(0, 20),
        inspectedBy: actor.userId,
      })
      .returning();
    const now = new Date();
    if (input.outcome === "pass") {
      await tx.update(schema.units).set({ state: "QA_PENDING", stateChangedAt: now }).where(and(eq(schema.units.batchId, batch.id), eq(schema.units.state, "REWORK")));
      await tx.update(schema.batches).set({ status: "qa_passed", lastModifiedBy: actor.userId, updatedAt: now }).where(eq(schema.batches.id, batch.id));
      await notifyHolders(tx, { manufacturerId: batch.manufacturerId, permission: "batch:release", scope, kind: "ready_for_release", title: `${batch.lot} passed QA inspection`, body: `Round ${inspection.round}: ${input.sampleSize} sampled, ${defectCount} defect(s). Ready for an independent release decision.`, href: `/app/batches/${batch.id}?tab=quality`, exclude: [actor.userId] });
    } else {
      await tx.update(schema.units).set({ state: "QUARANTINED", stateChangedAt: now }).where(and(eq(schema.units.batchId, batch.id), inArray(schema.units.state, ["QA_PENDING", "REWORK"])));
      await tx.update(schema.batches).set({ status: "quarantined", lastModifiedBy: actor.userId, updatedAt: now }).where(eq(schema.batches.id, batch.id));
      await notifyHolders(tx, { manufacturerId: batch.manufacturerId, permission: "qa:inspect", scope, kind: "qa_failed", title: `${batch.lot} failed QA inspection`, body: `Round ${inspection.round}: ${defectCount} defect(s). The batch is quarantined until rework or rejection is decided.`, href: `/app/batches/${batch.id}?tab=quality`, also: [batch.createdBy], exclude: [actor.userId] });
    }
    await appendAudit(tx, { manufacturerId: batch.manufacturerId, actorType: "user", actorId: actor.userId, action: input.outcome === "pass" ? "qa.inspection.pass" : "qa.inspection.fail", resourceType: "batch", resourceId: batch.id, decision: "allow", detail: { inspectionId: inspection.id, round: inspection.round, sampleSize: input.sampleSize, defectCount, cameraChecked, cameraFailed, profileId: profile?.id ?? null } });
    return inspection;
  });
}

/** Decision on a quarantined batch: rework (then a new inspection) or permanent rejection. */
export async function decideQuarantine(actor: Actor, batchId: string, decision: "rework" | "reject", reasonCode: string, note: string) {
  if (!(QA_REASONS as readonly string[]).includes(reasonCode)) throw invalid("Choose a reason.");
  if (note.trim().length < 10) throw invalid("Explain the decision (at least 10 characters).");
  return getDb().transaction(async (tx) => {
    const batch = await loadBatch(tx, actor, batchId, true);
    const scope = batchScope(batch);
    await authorize(actor, "qa:inspect", scope, { type: "batch", id: batch.id });
    if (batch.status !== "quarantined") throw conflict("Only a quarantined batch can be sent to rework or rejected.");
    const now = new Date();
    if (decision === "rework") {
      await tx.update(schema.units).set({ state: "REWORK", stateChangedAt: now }).where(and(eq(schema.units.batchId, batch.id), eq(schema.units.state, "QUARANTINED")));
      await tx.update(schema.batches).set({ status: "rework", lastModifiedBy: actor.userId, updatedAt: now }).where(eq(schema.batches.id, batch.id));
    } else {
      await tx.update(schema.units).set({ state: "REJECTED", stateChangedAt: now }).where(and(eq(schema.units.batchId, batch.id), eq(schema.units.state, "QUARANTINED")));
      await tx.update(schema.cartons).set({ status: "voided" }).where(and(eq(schema.cartons.batchId, batch.id), inArray(schema.cartons.status, ["reserved", "printed"])));
      await tx.update(schema.batches).set({ status: "rejected", lastModifiedBy: actor.userId, updatedAt: now }).where(eq(schema.batches.id, batch.id));
    }
    await tx.insert(schema.qaDecisions).values({ manufacturerId: batch.manufacturerId, batchId: batch.id, decision, reasonCode, note: note.trim(), decidedBy: actor.userId });
    await appendAudit(tx, { manufacturerId: batch.manufacturerId, actorType: "user", actorId: actor.userId, action: `qa.${decision}`, resourceType: "batch", resourceId: batch.id, decision: "allow", detail: { reasonCode, note: note.trim() } });
    if (decision === "rework") await tx.insert(schema.notifications).values({ userId: batch.createdBy, manufacturerId: batch.manufacturerId, kind: "qa_rework", title: `${batch.lot} needs rework`, body: note.trim(), href: `/app/batches/${batch.id}?tab=quality` });
    return { decision };
  });
}

/** QA release: only after a passed inspection, by someone independent of everyone who acted on the batch. */
export async function releaseBatch(actor: Actor, batchId: string, samplesInspected: boolean, note: string) {
  return getDb().transaction(async (tx) => {
    const batch = await loadBatch(tx, actor, batchId, true);
    const scope = batchScope(batch);
    await authorize(actor, "batch:release", scope, { type: "batch", id: batch.id });
    const people = await batchParticipants(tx, batch);
    await requireIndependent(actor, "batch:release", scope, people.release, { type: "batch", id: batch.id });
    if (batch.status === "on_hold") throw conflict("This batch is on hold for a count discrepancy and cannot be released.");
    if (batch.status === "reconciled") throw conflict("A QA inspection must pass before this batch can be released.");
    if (batch.status !== "qa_passed") throw conflict("Only a batch that passed QA inspection can be released.");
    if (!samplesInspected) throw invalid("Confirm that you reviewed the QA inspection record.");
    if (!note.trim()) throw invalid("A QA release note is required.");
    if (batch.expiryDate <= lagosToday()) throw conflict("An expired batch cannot be released.");

    const now = new Date();
    const activated = await tx
      .update(schema.units)
      .set({ state: "ACTIVE", activatedAt: now, stateChangedAt: now })
      .where(and(eq(schema.units.batchId, batch.id), eq(schema.units.state, "QA_PENDING")))
      .returning({ id: schema.units.id });
    await tx
      .update(schema.batches)
      .set({ status: "released", releasedBy: actor.userId, releasedAt: now, releaseNote: note.trim(), lastModifiedBy: actor.userId, updatedAt: now })
      .where(eq(schema.batches.id, batch.id));
    await tx.update(schema.cartons).set({ status: "released" }).where(and(eq(schema.cartons.batchId, batch.id), eq(schema.cartons.status, "printed")));
    await appendAudit(tx, { manufacturerId: batch.manufacturerId, actorType: "user", actorId: actor.userId, action: "batch.release", resourceType: "batch", resourceId: batch.id, decision: "allow", detail: { activated: activated.length, note: note.trim() } });
    await tx.insert(schema.notifications).values({ userId: batch.createdBy, manufacturerId: batch.manufacturerId, kind: "batch_released", title: `${batch.lot} released`, body: `${activated.length.toLocaleString()} units are now verifiable as genuine.`, href: `/app/batches/${batch.id}` });
    return { activated: activated.length };
  });
}

/** The release officer declines release: the batch is quarantined for a QA decision. */
export async function refuseRelease(actor: Actor, batchId: string, reasonCode: string, note: string) {
  if (!(QA_REASONS as readonly string[]).includes(reasonCode)) throw invalid("Choose a reason.");
  if (note.trim().length < 10) throw invalid("Explain why release is refused (at least 10 characters).");
  return getDb().transaction(async (tx) => {
    const batch = await loadBatch(tx, actor, batchId, true);
    await authorize(actor, "batch:release", batchScope(batch), { type: "batch", id: batch.id });
    if (batch.status !== "qa_passed") throw conflict("Only a batch awaiting release can be refused.");
    const now = new Date();
    await tx.update(schema.units).set({ state: "QUARANTINED", stateChangedAt: now }).where(and(eq(schema.units.batchId, batch.id), eq(schema.units.state, "QA_PENDING")));
    await tx.update(schema.batches).set({ status: "quarantined", lastModifiedBy: actor.userId, updatedAt: now }).where(eq(schema.batches.id, batch.id));
    await tx.insert(schema.qaDecisions).values({ manufacturerId: batch.manufacturerId, batchId: batch.id, decision: "refuse_release", reasonCode, note: note.trim(), decidedBy: actor.userId });
    await appendAudit(tx, { manufacturerId: batch.manufacturerId, actorType: "user", actorId: actor.userId, action: "batch.release.refused", resourceType: "batch", resourceId: batch.id, decision: "allow", detail: { reasonCode, note: note.trim() } });
  });
}

/** Temporary suspension of a released batch: consumers immediately see verification as unavailable. */
export async function suspendBatch(actor: Actor, batchId: string, reasonCode: string, note: string) {
  if (!(SUSPENSION_REASONS as readonly string[]).includes(reasonCode)) throw invalid("Choose a reason.");
  if (note.trim().length < 10) throw invalid("Explain the suspension (at least 10 characters).");
  return getDb().transaction(async (tx) => {
    const batch = await loadBatch(tx, actor, batchId, true);
    const scope = batchScope(batch);
    await authorize(actor, "batch:suspend", scope, { type: "batch", id: batch.id });
    if (batch.status !== "released") throw conflict("Only a released batch can be suspended.");
    const now = new Date();
    const suspended = await tx.update(schema.units).set({ state: "SUSPENDED", stateChangedAt: now }).where(and(eq(schema.units.batchId, batch.id), eq(schema.units.state, "ACTIVE"))).returning({ id: schema.units.id });
    await tx.update(schema.batches).set({ status: "suspended", lastModifiedBy: actor.userId, updatedAt: now }).where(eq(schema.batches.id, batch.id));
    await tx.insert(schema.qaDecisions).values({ manufacturerId: batch.manufacturerId, batchId: batch.id, decision: "suspend", reasonCode, note: note.trim(), decidedBy: actor.userId });
    await appendAudit(tx, { manufacturerId: batch.manufacturerId, actorType: "user", actorId: actor.userId, action: "batch.suspend", resourceType: "batch", resourceId: batch.id, decision: "allow", detail: { reasonCode, note: note.trim(), units: suspended.length } });
    await notifyHolders(tx, { manufacturerId: batch.manufacturerId, permission: "batch:suspend", scope, kind: "batch_suspended", title: `${batch.lot} suspended`, body: `${actor.name}: ${note.trim()}. Lifting the suspension needs a different person.`, href: `/app/batches/${batch.id}?tab=quality`, exclude: [actor.userId] });
    return { suspended: suspended.length };
  });
}

/** Lifting a suspension restores verification; it must be done by someone other than the suspender. */
export async function liftSuspension(actor: Actor, batchId: string, note: string) {
  if (note.trim().length < 10) throw invalid("Record why the suspension can be lifted (at least 10 characters).");
  return getDb().transaction(async (tx) => {
    const batch = await loadBatch(tx, actor, batchId, true);
    const scope = batchScope(batch);
    await authorize(actor, "batch:suspend", scope, { type: "batch", id: batch.id });
    if (batch.status !== "suspended") throw conflict("This batch is not suspended.");
    const [last] = await tx.select().from(schema.qaDecisions).where(and(eq(schema.qaDecisions.batchId, batch.id), eq(schema.qaDecisions.decision, "suspend"))).orderBy(sql`${schema.qaDecisions.createdAt} desc`).limit(1);
    await requireIndependent(actor, "batch:suspend", scope, [{ userId: last?.decidedBy, why: "suspended this batch" }], { type: "batch", id: batch.id });
    if (batch.expiryDate <= lagosToday()) throw conflict("An expired batch cannot be returned to market.");
    const now = new Date();
    const restored = await tx.update(schema.units).set({ state: "ACTIVE", stateChangedAt: now }).where(and(eq(schema.units.batchId, batch.id), eq(schema.units.state, "SUSPENDED"))).returning({ id: schema.units.id });
    await tx.update(schema.batches).set({ status: "released", lastModifiedBy: actor.userId, updatedAt: now }).where(eq(schema.batches.id, batch.id));
    await tx.insert(schema.qaDecisions).values({ manufacturerId: batch.manufacturerId, batchId: batch.id, decision: "lift_suspension", reasonCode: "cleared", note: note.trim(), decidedBy: actor.userId });
    await appendAudit(tx, { manufacturerId: batch.manufacturerId, actorType: "user", actorId: actor.userId, action: "batch.suspension_lifted", resourceType: "batch", resourceId: batch.id, decision: "allow", detail: { note: note.trim(), units: restored.length } });
    return { restored: restored.length };
  });
}
