# Workflow hardening and website content: implementation report

Scope: production identity workflow (issuance to release), post-release controls, packing and distribution, governance, and a copy-only simplification of the public homepage. Migration `0013_workflow_hardening` is additive; no existing identity or record was modified.

## 1. Already implemented correctly (kept as is)

- Maker-checker on identity allocation and recalls, enforced in the service layer and by a database check (`decided_by <> requester_id`).
- Idempotent, race-safe identity issuance (durable allocation record, unique idempotency key, convergent concurrent approvals).
- Database lifecycle triggers for units, batches and cartons; identities, credentials and codes can never be deleted or rewritten.
- Append-only production, verification and audit records; hash-chained audit log with an integrity verifier.
- Tenant isolation and resource scoping on every query and mutation; denials are themselves audited.
- Unused identities are voided automatically when a print run is finished (before reconciliation), and reconciliation requires issued = printed + rejected + voided.
- Role changes cannot grant permissions the editor does not hold; platform administrators have no manufacturer permissions.

## 2. Gaps found

| Gap | Risk |
|---|---|
| Reconciliation had no independence check | Production staff could reconcile their own batch |
| Release did not exclude the reconciler or the identity approver | One person could reconcile and release |
| No QA inspection step separate from release; no quarantine, rework or rejection | A failed inspection had no recorded outcome; release was a single checkbox |
| Count mismatch only threw an error | No formal discrepancy record, hold, or independent review |
| No controlled reprint, interruption handling or camera line-stop | Damaged or interrupted runs depended on informal practice |
| No suspension; recall only from released | No temporary protective action |
| Cartons had no sealing or aggregation history; no distribution events | Packing and custody were not traceable |
| Spare allowance hard-coded at 10% | Not configurable; above the brief's 2 to 5% guidance |
| No delegation, label stock, escalation or operating policy | Small sites had no controlled cover; stock and overdue work were untracked |
| Consumer messages identical for every unreleased state | Suspended products were described as never released; unreleased codes implied wrongdoing |
| First-ever signing-key registration could race under concurrent batch creation | Rare spurious "lot already exists" error |

## 3. Database migration 0013 (additive)

- **New lifecycle values.** Unit states: `ON_HOLD`, `QUARANTINED`, `REWORK`, `SUSPENDED`. Batch statuses: `on_hold`, `qa_passed`, `quarantined`, `rework`, `rejected`, `suspended`. Print job statuses: `interrupted`, `held`.
- **Transition triggers.** Unit and batch transition triggers were replaced with the matrices in section 4.
- **New tables:**
  - Policy and inspection: `manufacturer_policies`, `inspection_profiles`, `reconciliation_holds`, `qa_inspections`, `qa_decisions`.
  - Print integrity: `label_replacements`, `label_destructions`, `print_runs`.
  - Packing and distribution: `carton_aggregation_events`, `custody_events`.
  - Governance: `delegations`, `label_stock_movements`, `escalations`.
  - Added columns: `cartons.sealed_at` and `cartons.sealed_by`, plus `reconciliations.hold_id`.
- **Integrity rules:**
  - Append-only triggers on all evidence tables.
  - A decided hold is final, enforced by trigger.
  - Independence checks: reviewer ≠ raiser, witness ≠ destroyer, delegate ≠ authoriser.
  - Delegations are limited to 90 days in the database and 30 days in the service.
  - Stock destruction needs a witness.
- **Supabase lockdown:** row-level security is enabled on every new table, and anon/authenticated privileges are revoked.
- **Permission backfill:** existing custom roles gain the new permissions, mapped from what each role already does. For example, `batch:release` → `qa:inspect` and `identity:allocate:approve` → `batch:hold_resolve`.
- **Rollback:** `drizzle/rollback/0013_workflow_hardening.down.sql`. Enum values cannot be dropped in Postgres; rows in new states must be resolved before restoring the old triggers.

## 4. State transitions

**Units** (terminal states: VOIDED, REJECTED, RECALLED):

| From | To |
|---|---|
| RESERVED | PRINTED_PENDING, REJECTED, VOIDED |
| PRINTED_PENDING | QA_PENDING, REJECTED, ON_HOLD |
| ON_HOLD | QA_PENDING (hold accepted), REJECTED |
| QA_PENDING | ACTIVE (release), REJECTED, QUARANTINED |
| QUARANTINED | REWORK, REJECTED |
| REWORK | QA_PENDING (re-inspection pass), QUARANTINED, REJECTED |
| ACTIVE | RECALLED, SUSPENDED |
| SUSPENDED | ACTIVE (lifted), RECALLED |

Nothing reaches ACTIVE except QA_PENDING on release or SUSPENDED when lifted; nothing returns to RESERVED.

**Batches:** draft → allocation_pending → allocated → (reconciled | on_hold) → on_hold → (reconciled | rejected); reconciled → (qa_passed | quarantined); qa_passed → (released | quarantined); quarantined → (rework | rejected); rework → (qa_passed | quarantined | rejected); released → (recalled | suspended); suspended → (released | recalled). Release is only possible from `qa_passed`.

## 5. Permission and segregation-of-duties rules

| Action | Permission | Must be independent of |
|---|---|---|
| Approve identities | `identity:allocate:approve` | the requester |
| Reconcile | `batch:reconcile` | batch creator, identity requester, anyone who reported production |
| Resolve a discrepancy hold | `batch:hold_resolve` | the person who raised it, production personnel |
| Inspect | `qa:inspect` | production personnel; a pass after a failed round needs a different inspector |
| Release | `batch:release` | creator, requester, printers, identity approver, reconciler, hold reviewer, passing inspector |
| Resume or cancel a stopped run | `production:resume` | the operator of the stopped run |
| Lift a suspension | `batch:suspend` | the person who suspended |
| Approve a recall | `recall:approve` | the initiator |
| Delegate | `delegation:manage` | cannot delegate to self, cannot delegate administrative permissions or permissions the authoriser's role lacks |

Default role templates:
- Factory managers cannot release.
- QA officers reconcile and inspect.
- A second QA person releases.
- Platform administrators hold no manufacturing permissions.

Independence is always checked by immutable user id, so a delegation never bypasses it.

## 6. Exception workflows (services in `src/lib/services`)

- **Discrepancy hold.** A count mismatch is blocked. With a reason code and an explanation it becomes an ON_HOLD batch. An independent reviewer either:
  - accepts, retiring exactly the unaccounted labels; or
  - rejects, which retires the batch.
- **QA.** Inspections record sample size, method, defects, camera checks, observations, corrective action and evidence references, with optional profiles that enforce sample size and an acceptance number.
  - A failed inspection quarantines the batch.
  - Rework sends it back for re-inspection; otherwise it is rejected.
  - The release officer can also refuse release.
- **Print integrity:**
  - Camera failure rate above policy (after a minimum sample) holds the job.
  - Operators record interruptions with the last confirmed label.
  - Resuming or cancelling needs an independent decision with a physical-check note, and cancel is refused while printed labels are unreported.
  - Reprints retire the original and use a spare identity from the approved allocation, with the two linked.
  - Destruction records, witnessed when policy requires, are needed before reconciliation.
- **Post-release.**
  - Suspension makes consumers see "temporarily unavailable" immediately, and lifting it needs a second person.
  - Recalls work from released or suspended batches; approvers are notified on proposal and the initiator on decision.
- **Cartons:**
  - Units are scanned in with batch and product validation and cannot be in two cartons.
  - A move needs a reason, and a sealed carton blocks moves.
  - Sealing requires every assigned unit to have been scanned; unsealing needs a reason.
  - Dispatch requires a sealed carton.
- **Distribution:** custody events (receipt, dispatch, transfers, returns, damage) record whether custody was **confirmed** by scan or only **claimed**.
- **Governance:**
  - Operating policy: spare allowance (default 5%), camera thresholds, SLAs and destruction requirement.
  - Inspection profiles and delegations.
  - Label stock: never negative, with witnessed destruction.
  - Escalation sweep: notification only, never an approval.

## 7. Consumer verification by state

| State | Response |
|---|---|
| ACTIVE | Code authenticated (or "possible copied code" when anomaly signals fire) |
| RESERVED | This code has not been released. That alone does not mean the product is fake. |
| PRINTED_PENDING | Not yet approved for release |
| QA_PENDING | Verification pending |
| ON_HOLD | Under verification review |
| QUARANTINED, REWORK | Not cleared for sale |
| REJECTED | Not approved for release |
| VOIDED | This code is invalid. Do not rely on this product being genuine. |
| SUSPENDED | Verification temporarily unavailable; not a confirmation either way |
| RECALLED | Recalled, with the manufacturer's advice |
| Batch past expiry | This product has expired |

QR, web code entry and USSD use the same states and wording. A report route stays available for suspicious results.

## 8. Tests

`tests/hardening.test.ts` (23 tests) plus updated `tests/workflow.test.ts`. They cover:
- **Segregation of duties:** release independence, reconciliation independence and delegation independence.
- **Database guards:** rejection of illegal transitions, including reactivating voided, printed-pending or recalled units and skipping inspection.
- **Discrepancy holds:** hold, accept, reject and finality.
- **QA:** fail, quarantine, rework, re-inspection independence, rejection, refused release, profiles.
- **Print integrity:** camera hold and resume; interruption and cancel; controlled reprint and spare exhaustion; destruction policy.
- **Post-release:** suspension on web and USSD, recall from suspension, wording for unreleased codes.
- **Packing and distribution:** carton aggregation, sealing and dispatch rules, confirmed vs claimed custody.
- **Governance:** spare-allowance policy, label stock, escalation without state change.
- **Audit:** chain integrity and append-only protection.
- **Concurrency:** simultaneous reconciliation, concurrent approvals and concurrent issuance.

Result: 87 of 88 pass on the isolated test database. The one failure is the pre-existing `tests/verify.test.ts` expectation (`unable_to_verify` vs `invalid_credential`) in the unchanged credential engine.

## 9. Remaining dependencies and decisions

- **Supabase:** migration 0013 was applied to the hosted database on 22 December 2026. Existing records were unchanged. The hosted database also records one migration that is not in this repository; its only schema effect is an extra `telegram` value in `verification_channel`.
- **QA staffing:** inspection and release need two different people, so each manufacturer needs at least two members who can release. The hosted organization currently has one QA Officer, so new batches cannot be released until a second is added.
- **Escalation scheduling:** `/api/cron/escalations` needs `CRON_SECRET` and a scheduler (for example Vercel Cron).
- **Notifications** are in-app only; email or SMS delivery for workflow events is not connected.
- **QA evidence files:** no file storage is connected; inspections and holds store evidence references (document or photo IDs).
- **Emergency access:** not implemented by design; it needs a written policy (who, when, how it is reviewed) before it is built.
- **Factory manager as release officer:** separation is enforced by default. Allowing it would need an explicit exception policy.
- **Identity expiry:** only product (batch) expiry is modelled; a separate identity validity period was not specified.
- **Recalls** are batch-level; unit- or carton-level recall was not added.
- **Anomaly rules** are the existing ones: impossible travel, many devices, high volume, unreleased or retired codes checked, consumer reports. Per-manufacturer configurable thresholds and invalid-code-attempt clustering are not implemented.
- **Label stock** is recorded manually and not yet tied automatically to print jobs.

## 10. Website content

Simplified (copy only; design, components, layout, animation and navigation unchanged): "What Suremark does" statement and three pillars, the six "How Suremark works" steps, the capabilities aside and six capability summaries, the product identity heading and lead, the four homepage industry summaries and three others, "Why it matters" (three paragraphs to two), the technology lead, the four enterprise trust principles, the closing call-to-action sentence, and the footer tagline.

The hero (headline, supporting text, illustration, animation and buttons) was verified byte-for-byte unchanged before saving. Every homepage link resolves, and there is no horizontal overflow at 1440, 1024, 768, 390 or 320px.
