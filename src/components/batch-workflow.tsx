import { ActionForm, SubmitButton } from "./action-form";
import { Badge, buttonClass, Card, CardHeader, cx, EmptyState, Field, inputClass, Notice } from "./ui";
import {
  decideQuarantineAction,
  decideStoppedRunAction,
  liftSuspensionAction,
  recordCustodyAction,
  recordDestructionAction,
  recordInspectionAction,
  reconcileAction,
  refuseReleaseAction,
  releaseAction,
  resolveHoldAction,
  scanUnitAction,
  sealCartonAction,
  suspendBatchAction,
} from "@/app/app/actions";
import { can, type Actor } from "@/lib/authz";
import { formatDateTime } from "@/lib/dates";
import { QA_REASONS, RECONCILIATION_REASONS, SUSPENSION_REASONS } from "@/lib/services/support";
import type { BatchWorkflow } from "@/lib/workflow-queries";
import { CUSTODY_KINDS } from "@/db/schema";

type BatchRow = { id: string; status: string; manufacturerId: string; factoryId: string; lineId: string; plannedQuantity: number };
const label = (v: string) => (v.charAt(0).toUpperCase() + v.slice(1)).replaceAll("_", " ");
const pad = (n: number) => String(n).padStart(4, "0");

function Reasons({ name = "reasonCode", options }: { name?: string; options: readonly string[] }) {
  return (
    <select name={name} required defaultValue="" className={inputClass}>
      <option value="" disabled>Choose a reason</option>
      {options.map((o) => <option key={o} value={o}>{label(o)}</option>)}
    </select>
  );
}

function Blocked({ why, what }: { why: string; what: string }) {
  return <Notice tone="amber" title="Independent person required">You {why}, so someone else must {what}. This keeps every control independent.</Notice>;
}

/** Reconciliation form, with a recorded discrepancy route when the count does not match. */
export function ReconcileForm({ batch, printed, w }: { batch: BatchRow; printed: number; w: BatchWorkflow }) {
  if (w.blocked.reconcile) return <Blocked why={w.blocked.reconcile} what="reconcile it" />;
  return (
    <ActionForm action={reconcileAction} className="space-y-3">
      <input type="hidden" name="batchId" value={batch.id} />
      <p className="text-sm leading-6 text-navy-700">
        The line reported <span className="font-medium">{printed.toLocaleString()}</span> good labels. Count the finished, labelled units. Unused identities were already voided when the run finished.
      </p>
      <Field label="Physical count of finished units">
        <input name="physicalCount" type="number" min={0} required className={inputClass} />
      </Field>
      <Field label="Note (optional)">
        <input name="note" className={inputClass} placeholder="e.g. Counted from line counter and pallet tally" />
      </Field>
      <details className="rounded-lg border border-line px-4 py-3 text-sm">
        <summary className="cursor-pointer text-navy-700">The count does not match</summary>
        <p className="mt-2 text-[13px] leading-5 text-navy-500">Record the discrepancy. The batch goes on hold, nothing is activated, and an independent reviewer must accept or reject it.</p>
        <div className="mt-3 space-y-3">
          <Field label="Reason"><select name="reasonCode" defaultValue="" className={inputClass}><option value="">No discrepancy</option>{RECONCILIATION_REASONS.map((r) => <option key={r} value={r}>{label(r)}</option>)}</select></Field>
          <Field label="What happened and what was checked"><textarea name="explanation" rows={3} className={inputClass} /></Field>
          <Field label="Evidence references (one per line, optional)" hint="Document numbers, photo references or log IDs."><textarea name="evidence" rows={2} className={inputClass} /></Field>
        </div>
      </details>
      <SubmitButton>Submit reconciliation</SubmitButton>
    </ActionForm>
  );
}

export function HoldReview({ actor, batch, w }: { actor: Actor; batch: BatchRow; w: BatchWorkflow }) {
  const hold = w.openHold;
  if (!hold) return <Notice tone="amber">This batch is on hold.</Notice>;
  const head = (
    <div className="space-y-2 text-sm leading-6 text-navy-700">
      <p>
        <span className="font-medium">{w.name[hold.raisedBy] ?? "A team member"}</span> counted <span className="font-medium">{hold.physicalCount.toLocaleString()}</span> units against{" "}
        <span className="font-medium">{hold.expectedGood.toLocaleString()}</span> good printed labels ({label(hold.reasonCode)}).
      </p>
      <p className="rounded-lg bg-paper px-3 py-2 text-[13.5px]">{hold.explanation}</p>
      {hold.evidence.length > 0 && <p className="text-[13px] text-navy-500">Evidence: {hold.evidence.join(", ")}</p>}
    </div>
  );
  if (!can(actor, "batch:hold_resolve", batch)) return <div className="space-y-3">{head}<Notice tone="amber" title="On hold">Awaiting an independent reviewer (for example, the factory manager). Nothing can be inspected or released until then.</Notice></div>;
  if (w.blocked.resolveHold) return <div className="space-y-3">{head}<Blocked why={w.blocked.resolveHold} what="review this discrepancy" /></div>;
  const toRetire = hold.expectedGood - hold.physicalCount;
  return (
    <div className="space-y-4">
      {head}
      <ActionForm action={resolveHoldAction} className="space-y-3">
        <input type="hidden" name="batchId" value={batch.id} />
        <input type="hidden" name="holdId" value={hold.id} />
        {toRetire > 0 ? (
          <Field label={`Label numbers to retire (${toRetire})`} hint="The labels that cannot be accounted for. They are rejected permanently so good units match the physical count.">
            <input name="retire" className={inputClass} placeholder="e.g. 14, 203" />
          </Field>
        ) : (
          <Notice tone="red">More units were counted than labels printed. This cannot be accepted by retiring labels; reject and investigate.</Notice>
        )}
        <Field label="Investigation findings"><textarea name="note" rows={3} required minLength={15} className={inputClass} /></Field>
        <div className="flex flex-wrap gap-2">
          {toRetire > 0 && <button name="decision" value="accept" className={buttonClass("primary")}>Accept and complete reconciliation</button>}
          <button name="decision" value="reject" className={buttonClass(toRetire > 0 ? "secondary" : "danger")}>Reject the batch</button>
        </div>
      </ActionForm>
    </div>
  );
}

export function InspectionForm({ actor, batch, w, eligible }: { actor: Actor; batch: BatchRow; w: BatchWorkflow; eligible: number }) {
  if (!can(actor, "qa:inspect", batch)) return <Notice>{batch.status === "rework" ? "In rework. Waiting for a new QA inspection." : "Reconciled. Waiting for a QA inspection."}</Notice>;
  if (w.blocked.inspect) return <Blocked why={w.blocked.inspect} what="inspect it" />;
  return (
    <ActionForm action={recordInspectionAction} className="space-y-3">
      <input type="hidden" name="batchId" value={batch.id} />
      {batch.status === "rework" && <Notice tone="amber">This batch was reworked after a failed inspection. {w.blocked.passAfterFail ? "You failed the previous round, so you can record a failure but not a pass." : "Inspect it again before release."}</Notice>}
      <fieldset className="flex flex-wrap gap-4 text-sm">
        <legend className="mb-1.5 text-[13px] font-medium text-navy-700">Outcome</legend>
        <label className="flex min-h-10 items-center gap-2"><input type="radio" name="outcome" value="pass" required className="size-4" /> Pass</label>
        <label className="flex min-h-10 items-center gap-2"><input type="radio" name="outcome" value="fail" className="size-4" /> Fail (quarantine)</label>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Inspection profile (optional)">
          <select name="profileId" defaultValue="" className={inputClass}>
            <option value="">None: record method below</option>
            {w.profiles.map((p) => <option key={p.id} value={p.id}>{p.name} · sample {p.sampleSize}, accept ≤ {p.acceptanceDefects}</option>)}
          </select>
        </Field>
        <Field label={`Sample size (of ${eligible.toLocaleString()})`}><input name="sampleSize" type="number" min={1} max={eligible} required className={inputClass} /></Field>
      </div>
      <Field label="Sampling method"><input name="samplingMethod" required className={inputClass} placeholder="e.g. Random sample across start, middle and end of run" /></Field>
      <Field label="Defects (one per line as category: count)" hint="Leave empty if none were found."><textarea name="defects" rows={2} className={inputClass} placeholder={"Seal: 2\nPrint quality: 1"} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Camera checks (optional)"><input name="cameraChecked" type="number" min={0} className={inputClass} /></Field>
        <Field label="Camera failures (optional)"><input name="cameraFailed" type="number" min={0} className={inputClass} /></Field>
      </div>
      <Field label="Observations"><textarea name="observations" rows={2} className={inputClass} /></Field>
      <Field label="Corrective action (if failed)"><input name="correctiveAction" className={inputClass} /></Field>
      <Field label="Evidence references (one per line)" hint="Photo or document references. File storage is not connected in this deployment."><textarea name="evidence" rows={2} className={inputClass} /></Field>
      <SubmitButton>Record inspection</SubmitButton>
    </ActionForm>
  );
}

export function QuarantineDecision({ actor, batch, w }: { actor: Actor; batch: BatchRow; w: BatchWorkflow }) {
  const fail = w.inspections.find((i) => i.outcome === "fail");
  const refused = w.decisions.find((d) => d.decision === "refuse_release");
  const why = (
    <Notice tone="red" title="Quarantined">
      {fail ? `Inspection round ${fail.round} failed${fail.defectCount ? ` with ${fail.defectCount} defect(s)` : ""}.` : refused ? `Release was refused: ${refused.note}` : "QA did not clear this batch."} Units cannot be activated.
    </Notice>
  );
  if (!can(actor, "qa:inspect", batch)) return <div className="space-y-3">{why}<Notice>Waiting for QA to decide on rework or rejection.</Notice></div>;
  return (
    <div className="space-y-4">
      {why}
      <ActionForm action={decideQuarantineAction} className="space-y-3">
        <input type="hidden" name="batchId" value={batch.id} />
        <Field label="Reason"><Reasons options={QA_REASONS} /></Field>
        <Field label="Decision note"><textarea name="note" rows={2} required className={inputClass} /></Field>
        <div className="flex flex-wrap gap-2">
          <button name="decision" value="rework" className={buttonClass("secondary")}>Send to rework</button>
          <button name="decision" value="reject" className={buttonClass("danger")}>Reject permanently</button>
        </div>
      </ActionForm>
    </div>
  );
}

export function ReleaseForms({ actor, batch, w, units }: { actor: Actor; batch: BatchRow; w: BatchWorkflow; units: number }) {
  const pass = w.inspections.find((i) => i.outcome === "pass");
  const summary = pass ? <p className="text-sm leading-6 text-navy-700">Inspection round {pass.round} passed: {pass.sampleSize} sampled, {pass.defectCount} defect(s), by {w.name[pass.inspectedBy] ?? "a QA officer"} on {formatDateTime(pass.createdAt)}.</p> : null;
  if (!can(actor, "batch:release", batch)) return <div className="space-y-3">{summary}<Notice>Passed QA. Waiting for an independent release officer.</Notice></div>;
  if (w.blocked.release) return <div className="space-y-3">{summary}<Blocked why={w.blocked.release} what="release it" /></div>;
  return (
    <div className="space-y-4">
      {summary}
      <ActionForm action={releaseAction} className="space-y-3">
        <input type="hidden" name="batchId" value={batch.id} />
        <label className="flex items-start gap-2.5 text-sm leading-6 text-navy-700">
          <input type="checkbox" name="samplesInspected" required className="mt-1 size-4 shrink-0 rounded border-line-strong" />
          I reviewed the reconciliation and QA inspection records for this batch.
        </label>
        <Field label="Release note"><input name="note" required className={inputClass} placeholder="e.g. Records reviewed; COA attached" /></Field>
        <SubmitButton>Release and activate {units.toLocaleString()} units</SubmitButton>
      </ActionForm>
      <details className="rounded-lg border border-line px-4 py-3 text-sm">
        <summary className="cursor-pointer text-navy-700">Refuse release</summary>
        <ActionForm action={refuseReleaseAction} className="mt-3 space-y-3">
          <input type="hidden" name="batchId" value={batch.id} />
          <Field label="Reason"><Reasons options={QA_REASONS} /></Field>
          <Field label="Why release is refused"><textarea name="note" rows={2} required className={inputClass} /></Field>
          <SubmitButton variant="danger">Refuse and quarantine</SubmitButton>
        </ActionForm>
      </details>
    </div>
  );
}

export function SuspensionForms({ actor, batch, w }: { actor: Actor; batch: BatchRow; w: BatchWorkflow }) {
  if (!can(actor, "batch:suspend", batch)) return null;
  if (batch.status === "released") {
    return (
      <details className="rounded-lg border border-line px-4 py-3 text-sm">
        <summary className="cursor-pointer text-navy-700">Suspend verification temporarily</summary>
        <p className="mt-2 text-[13px] leading-5 text-navy-500">Consumers immediately see that verification is temporarily unavailable. Lifting the suspension needs a different person.</p>
        <ActionForm action={suspendBatchAction} className="mt-3 space-y-3">
          <input type="hidden" name="batchId" value={batch.id} />
          <Field label="Reason"><Reasons options={SUSPENSION_REASONS} /></Field>
          <Field label="Note"><textarea name="note" rows={2} required className={inputClass} /></Field>
          <SubmitButton variant="secondary">Suspend batch</SubmitButton>
        </ActionForm>
      </details>
    );
  }
  if (batch.status === "suspended") {
    const last = w.decisions.find((d) => d.decision === "suspend");
    return (
      <div className="space-y-3">
        <Notice tone="amber" title="Suspended">{last ? `${w.name[last.decidedBy] ?? "A team member"} suspended verification: ${last.note}` : "Verification is temporarily unavailable."}</Notice>
        {w.blocked.liftSuspension ? (
          <Blocked why={w.blocked.liftSuspension} what="lift the suspension" />
        ) : (
          <ActionForm action={liftSuspensionAction} className="space-y-3">
            <input type="hidden" name="batchId" value={batch.id} />
            <Field label="Why it is safe to resume"><textarea name="note" rows={2} required className={inputClass} /></Field>
            <SubmitButton variant="secondary">Lift suspension</SubmitButton>
          </ActionForm>
        )}
      </div>
    );
  }
  return null;
}

/** QA and exception history shown beside the reconciliation summary. */
export function QualityHistory({ w }: { w: BatchWorkflow }) {
  const items = [
    ...w.holds.map((h) => ({ at: h.createdAt, title: `Count discrepancy ${h.status === "open" ? "on hold" : h.status}`, body: `${h.physicalCount} counted vs ${h.expectedGood} expected (${label(h.reasonCode)}). Raised by ${w.name[h.raisedBy] ?? "unknown"}${h.reviewedBy ? `; reviewed by ${w.name[h.reviewedBy] ?? "unknown"}: ${h.reviewNote}` : ""}`, tone: h.status === "rejected" ? "red" : h.status === "open" ? "amber" : "green" })),
    ...w.inspections.map((i) => ({ at: i.createdAt, title: `Inspection round ${i.round}: ${i.outcome}`, body: `${i.sampleSize} sampled (${i.samplingMethod}), ${i.defectCount} defect(s)${i.defects.length ? `: ${i.defects.map((d) => `${d.category} ${d.count}`).join(", ")}` : ""}. By ${w.name[i.inspectedBy] ?? "unknown"}.`, tone: i.outcome === "pass" ? "green" : "red" })),
    ...w.decisions.map((d) => ({ at: d.createdAt, title: label(d.decision), body: `${label(d.reasonCode)}: ${d.note}. By ${w.name[d.decidedBy] ?? "unknown"}.`, tone: d.decision === "reject" ? "red" : "amber" })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  return (
    <Card>
      <CardHeader title="Quality and exception history" description="Holds, inspections and decisions. Records cannot be edited." />
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((it, i) => (
            <li key={i} className="px-5 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge tone={it.tone as "green" | "amber" | "red"}>{it.title}</Badge>
                <span className="text-xs text-navy-400">{formatDateTime(it.at)}</span>
              </div>
              <p className="mt-1.5 text-[13.5px] leading-6 text-navy-600">{it.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon="shield">No holds, inspections or QA decisions yet.</EmptyState>
      )}
    </Card>
  );
}

export function PrintRunsCard({ actor, batch, jobId, jobStatus, w }: { actor: Actor; batch: BatchRow; jobId: string | null; jobStatus: string | null; w: BatchWorkflow }) {
  const stopped = jobStatus === "held" || jobStatus === "interrupted";
  return (
    <Card>
      <CardHeader title="Print runs" description={`${w.runs.length} run(s) · ${w.replacements.length} controlled reprint(s)`} />
      {stopped && jobId && (
        <div className="space-y-3 border-b border-line p-5 sm:px-6">
          <Notice tone="amber" title={jobStatus === "held" ? "Production held" : "Run interrupted"}>{w.runs[0]?.failureReason ?? "Printing stopped."}{w.runs[0]?.lastConfirmedLabel ? ` Last confirmed label: #${pad(w.runs[0].lastConfirmedLabel)}.` : ""}</Notice>
          {!can(actor, "production:resume", batch) ? (
            <Notice>Waiting for an authorized person to check the physical output and decide.</Notice>
          ) : w.blocked.decideRun ? (
            <Blocked why={w.blocked.decideRun} what="decide how to continue" />
          ) : (
            <ActionForm action={decideStoppedRunAction} className="space-y-3">
              <input type="hidden" name="batchId" value={batch.id} />
              <input type="hidden" name="jobId" value={jobId} />
              <Field label="Printed labels found unreported during the physical check" hint="They must be reported before a run can be cancelled. Resume so the operator can report them.">
                <input name="unreported" type="number" min={0} defaultValue={0} required className={inputClass} />
              </Field>
              <Field label="Physical check and decision note"><textarea name="note" rows={2} required className={inputClass} /></Field>
              <div className="flex flex-wrap gap-2">
                <button name="decision" value="resume" className={buttonClass("primary")}>Resume run</button>
                <button name="decision" value="cancel" className={buttonClass("secondary")}>Cancel run and void unprinted</button>
              </div>
            </ActionForm>
          )}
        </div>
      )}
      {w.runs.length ? (
        <ul className="divide-y divide-line">
          {w.runs.map((r) => (
            <li key={r.id} className="px-5 py-3 text-sm sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-navy-900">Run {r.runNo} · {w.name[r.startedBy] ?? "operator"}</span>
                <Badge tone={r.status === "completed" ? "green" : r.status === "running" ? "blue" : "amber"}>{r.status}</Badge>
              </div>
              <div className="mt-1 text-xs leading-5 text-navy-400">
                Started {formatDateTime(r.startedAt)}{r.endedAt ? ` · ended ${formatDateTime(r.endedAt)}` : ""}{r.failureReason ? ` · ${r.failureReason}` : ""}{r.decision ? ` · ${r.decision}d by ${w.name[r.decidedBy!] ?? "unknown"}: ${r.decisionNote}` : ""}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-5 py-4 text-sm text-navy-400 sm:px-6">No print runs yet.</div>
      )}
    </Card>
  );
}

export function DestructionCard({ actor, batch, w }: { actor: Actor; batch: BatchRow; w: BatchWorkflow }) {
  const canRecord = can(actor, "unit:report_rejected", batch);
  return (
    <Card>
      <CardHeader title="Label destruction" description={`${w.destructions.length} recorded${w.policy.requireDestructionRecord ? " · required before reconciliation" : ""}`} />
      {canRecord && w.rejectedUndestroyed.length > 0 && (
        <ActionForm action={recordDestructionAction} className="grid gap-3 border-b border-line p-5 sm:grid-cols-2 sm:px-6">
          <input type="hidden" name="batchId" value={batch.id} />
          <Field label="Rejected label">
            <select name="labelIndex" required className={inputClass}>{w.rejectedUndestroyed.map((n) => <option key={n} value={n}>#{pad(n)}</option>)}</select>
          </Field>
          <Field label="Witness">
            <select name="witnessUserId" defaultValue="" className={inputClass}>
              <option value="">No witness</option>
              {w.members.filter((m) => m.id !== actor.userId).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <div className="sm:col-span-2"><Field label="How it was destroyed"><input name="reason" required className={inputClass} placeholder="e.g. Shredded at line end" /></Field></div>
          <div className="sm:col-span-2"><SubmitButton size="sm">Record destruction</SubmitButton></div>
        </ActionForm>
      )}
      {w.destructions.length ? (
        <ul className="divide-y divide-line text-sm">
          {w.destructions.slice(0, 50).map(({ d, labelIndex }) => (
            <li key={d.id} className="px-5 py-2.5 sm:px-6"><span className="font-mono text-navy-900">#{pad(labelIndex)}</span> <span className="text-navy-500">· {d.reason} · {w.name[d.destroyedBy] ?? "unknown"}{d.witnessedBy ? `, witnessed by ${w.name[d.witnessedBy] ?? "unknown"}` : ""} · {formatDateTime(d.destroyedAt)}</span></li>
          ))}
        </ul>
      ) : (
        <div className="px-5 py-4 text-sm text-navy-400 sm:px-6">No destruction records yet.</div>
      )}
    </Card>
  );
}

export function CartonPacking({ actor, batch, carton, w }: { actor: Actor; batch: BatchRow; carton: { id: string; code: string; sealedAt: Date | null; status: string; expectedUnits: number }; w: BatchWorkflow }) {
  const canPack = can(actor, "carton:aggregate", batch) && carton.status !== "voided" && carton.status !== "recalled";
  return (
    <div className="space-y-4 border-t border-line p-5 sm:px-6">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge tone={carton.sealedAt ? "green" : "neutral"}>{carton.sealedAt ? "Sealed" : "Open"}</Badge>
        {carton.sealedAt && <span className="text-navy-500">Sealed {formatDateTime(carton.sealedAt)}</span>}
      </div>
      {canPack && !carton.sealedAt && (
        <div className="grid gap-4 sm:grid-cols-2">
          <ActionForm action={scanUnitAction} className="space-y-2">
            <input type="hidden" name="batchId" value={batch.id} />
            <input type="hidden" name="cartonId" value={carton.id} />
            <Field label="Scan unit (label number)"><input name="labelIndex" type="number" min={1} required className={inputClass} /></Field>
            <Field label="Reason, if moving from another carton"><input name="moveReason" className={inputClass} /></Field>
            <SubmitButton size="sm" variant="secondary">Scan into carton</SubmitButton>
          </ActionForm>
          <ActionForm action={sealCartonAction} className="space-y-2">
            <input type="hidden" name="batchId" value={batch.id} />
            <input type="hidden" name="cartonId" value={carton.id} />
            <input type="hidden" name="op" value="seal" />
            <p className="text-[13px] leading-5 text-navy-500">Every unit assigned to this carton must be scanned before it can be sealed. Up to {carton.expectedUnits} units.</p>
            <SubmitButton size="sm">Seal carton</SubmitButton>
          </ActionForm>
        </div>
      )}
      {canPack && carton.sealedAt && (
        <ActionForm action={sealCartonAction} className="space-y-2">
          <input type="hidden" name="batchId" value={batch.id} />
          <input type="hidden" name="cartonId" value={carton.id} />
          <input type="hidden" name="op" value="unseal" />
          <Field label="Reason for unsealing"><input name="reason" required className={inputClass} /></Field>
          <SubmitButton size="sm" variant="secondary">Unseal carton</SubmitButton>
        </ActionForm>
      )}
      {w.aggregation.length > 0 && (
        <div>
          <div className="text-[13px] font-medium text-navy-700">Packing history</div>
          <ul className="mt-2 space-y-1 text-[13px] text-navy-500">
            {w.aggregation.map(({ e, labelIndex }) => (
              <li key={e.id}>{formatDateTime(e.createdAt)} · {label(e.action)}{labelIndex ? ` #${pad(labelIndex)}` : ""}{e.reason ? ` · ${e.reason}` : ""}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function DistributionPanel({ actor, batch, cartons, w }: { actor: Actor; batch: BatchRow; cartons: { id: string; code: string; sealedAt: Date | null }[]; w: BatchWorkflow }) {
  const canRecord = can(actor, "distribution:record", batch) && ["released", "suspended", "recalled"].includes(batch.status);
  return (
    <div className={cx("grid gap-6", canRecord && "lg:grid-cols-[1fr_1.2fr]", "[&>*]:min-w-0")}>
      {canRecord && (
        <Card>
          <CardHeader title="Record a distribution event" description="Confirmed means the item was physically scanned; claimed means reported without a scan." />
          <ActionForm action={recordCustodyAction} className="grid gap-3 p-5 sm:grid-cols-2 sm:px-6">
            <input type="hidden" name="batchId" value={batch.id} />
            <Field label="Event">
              <select name="kind" required className={inputClass}>{CUSTODY_KINDS.map((k) => <option key={k} value={k}>{label(k)}</option>)}</select>
            </Field>
            <Field label="Custody">
              <select name="custody" required className={inputClass}><option value="confirmed">Confirmed by scan</option><option value="claimed">Claimed, not scanned</option></select>
            </Field>
            <Field label="Carton">
              <select name="cartonId" defaultValue="" className={inputClass}>
                <option value="">None (single unit)</option>
                {cartons.map((c) => <option key={c.id} value={c.id}>{c.code}{c.sealedAt ? "" : " (not sealed)"}</option>)}
              </select>
            </Field>
            <Field label="Or unit label number"><input name="labelIndex" type="number" min={1} className={inputClass} /></Field>
            <Field label="From"><input name="origin" className={inputClass} /></Field>
            <Field label="To"><input name="destination" className={inputClass} /></Field>
            <Field label="Shipment or reference ID"><input name="reference" className={inputClass} /></Field>
            <Field label="Document reference"><input name="documentRef" className={inputClass} /></Field>
            <div className="sm:col-span-2"><SubmitButton>Record event</SubmitButton></div>
          </ActionForm>
        </Card>
      )}
      <Card>
        <CardHeader title="Distribution history" description={`${w.custody.length} event(s)`} />
        {w.custody.length ? (
          <ul className="divide-y divide-line">
            {w.custody.map(({ e, cartonCode }) => (
              <li key={e.id} className="px-5 py-3 text-sm sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-navy-900">{label(e.kind)} · {cartonCode ?? "Single unit"}</span>
                  <Badge tone={e.custody === "confirmed" ? "green" : "neutral"}>{e.custody}</Badge>
                </div>
                <div className="mt-1 text-xs leading-5 text-navy-400">
                  {formatDateTime(e.occurredAt)}{e.origin ? ` · from ${e.origin}` : ""}{e.destination ? ` · to ${e.destination}` : ""}{e.reference ? ` · ${e.reference}` : ""} · {w.name[e.recordedBy] ?? "unknown"}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="truck">{["released", "suspended", "recalled"].includes(batch.status) ? "No distribution events recorded yet." : "Distribution events can be recorded once the batch is released."}</EmptyState>
        )}
      </Card>
    </div>
  );
}
