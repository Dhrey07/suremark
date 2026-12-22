import { Badge, type Tone } from "./ui";

const BATCH: Record<string, [string, Tone]> = {
  draft: ["Draft", "neutral"],
  allocation_pending: ["Awaiting approval", "amber"],
  allocated: ["Printing", "blue"],
  reconciled: ["Awaiting QA inspection", "violet"],
  on_hold: ["On hold", "amber"],
  qa_passed: ["Awaiting release", "violet"],
  quarantined: ["Quarantined", "red"],
  rework: ["In rework", "amber"],
  rejected: ["Rejected", "red"],
  released: ["Released", "green"],
  suspended: ["Suspended", "amber"],
  recalled: ["Recalled", "red"],
};

export function BatchStatus({ status }: { status: string }) {
  const [label, tone] = BATCH[status] ?? [status, "neutral"];
  return <Badge tone={tone}>{label}</Badge>;
}

export const UNIT_STATES: { key: string; label: string; tone: Tone; description: string }[] = [
  { key: "RESERVED", label: "Reserved", tone: "neutral", description: "Issued, not yet printed" },
  { key: "PRINTED_PENDING", label: "Printed", tone: "blue", description: "Printed and camera-verified; awaiting reconciliation" },
  { key: "ON_HOLD", label: "On hold", tone: "amber", description: "Count discrepancy under independent review" },
  { key: "QA_PENDING", label: "QA pending", tone: "violet", description: "Reconciled; awaiting QA inspection and release" },
  { key: "QUARANTINED", label: "Quarantined", tone: "red", description: "Failed QA; awaiting rework or rejection" },
  { key: "REWORK", label: "Rework", tone: "amber", description: "Being reworked; needs a new inspection" },
  { key: "ACTIVE", label: "Active", tone: "green", description: "Released; consumers can verify" },
  { key: "SUSPENDED", label: "Suspended", tone: "amber", description: "Verification temporarily paused" },
  { key: "REJECTED", label: "Rejected", tone: "amber", description: "Failed print/camera or damaged; permanently retired" },
  { key: "VOIDED", label: "Voided", tone: "amber", description: "Never printed; permanently retired" },
  { key: "RECALLED", label: "Recalled", tone: "red", description: "Consumers see a recall warning" },
];

export function UnitState({ state }: { state: string }) {
  const s = UNIT_STATES.find((u) => u.key === state);
  return <Badge tone={s?.tone ?? "neutral"}>{s?.label ?? state}</Badge>;
}

const RISK_KIND: Record<string, string> = {
  possible_clone: "Possible copied code",
  unreleased_code_scanned: "Unreleased code in market",
  consumer_report: "Consumer report",
};
export const riskKindLabel = (k: string) => RISK_KIND[k] ?? k;

export function Severity({ level }: { level: string }) {
  return <Badge tone={level === "high" ? "red" : level === "medium" ? "amber" : "neutral"}>{level}</Badge>;
}
