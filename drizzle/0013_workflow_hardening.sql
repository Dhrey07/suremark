-- Workflow hardening: exception states, QA inspection, discrepancy holds, controlled reprints,
-- interrupted print runs, carton aggregation, custody events, delegation, label stock,
-- manufacturer policy and escalations. Additive only: no existing row is rewritten.

-- ---------- Lifecycle states
ALTER TYPE unit_state ADD VALUE IF NOT EXISTS 'ON_HOLD';
--> statement-breakpoint
ALTER TYPE unit_state ADD VALUE IF NOT EXISTS 'QUARANTINED';
--> statement-breakpoint
ALTER TYPE unit_state ADD VALUE IF NOT EXISTS 'REWORK';
--> statement-breakpoint
ALTER TYPE unit_state ADD VALUE IF NOT EXISTS 'SUSPENDED';
--> statement-breakpoint
ALTER TYPE batch_status ADD VALUE IF NOT EXISTS 'on_hold';
--> statement-breakpoint
ALTER TYPE batch_status ADD VALUE IF NOT EXISTS 'qa_passed';
--> statement-breakpoint
ALTER TYPE batch_status ADD VALUE IF NOT EXISTS 'quarantined';
--> statement-breakpoint
ALTER TYPE batch_status ADD VALUE IF NOT EXISTS 'rework';
--> statement-breakpoint
ALTER TYPE batch_status ADD VALUE IF NOT EXISTS 'rejected';
--> statement-breakpoint
ALTER TYPE batch_status ADD VALUE IF NOT EXISTS 'suspended';
--> statement-breakpoint
ALTER TYPE print_job_status ADD VALUE IF NOT EXISTS 'interrupted';
--> statement-breakpoint
ALTER TYPE print_job_status ADD VALUE IF NOT EXISTS 'held';
--> statement-breakpoint

-- Unit transitions. Terminal: VOIDED, REJECTED, RECALLED. Nothing moves backwards into RESERVED
-- and nothing reaches ACTIVE except from QA_PENDING (release) or SUSPENDED (lifted suspension).
CREATE OR REPLACE FUNCTION enforce_unit_state_transition() RETURNS trigger AS $$
BEGIN
  IF NEW.state = OLD.state THEN RETURN NEW; END IF;
  IF NOT (
    (OLD.state = 'RESERVED' AND NEW.state IN ('PRINTED_PENDING','REJECTED','VOIDED')) OR
    (OLD.state = 'PRINTED_PENDING' AND NEW.state IN ('QA_PENDING','REJECTED','ON_HOLD')) OR
    (OLD.state = 'ON_HOLD' AND NEW.state IN ('QA_PENDING','REJECTED')) OR
    (OLD.state = 'QA_PENDING' AND NEW.state IN ('ACTIVE','REJECTED','QUARANTINED')) OR
    (OLD.state = 'QUARANTINED' AND NEW.state IN ('REWORK','REJECTED')) OR
    (OLD.state = 'REWORK' AND NEW.state IN ('QA_PENDING','QUARANTINED','REJECTED')) OR
    (OLD.state = 'ACTIVE' AND NEW.state IN ('RECALLED','SUSPENDED')) OR
    (OLD.state = 'SUSPENDED' AND NEW.state IN ('ACTIVE','RECALLED'))
  ) THEN RAISE EXCEPTION 'invalid unit lifecycle transition: % -> %', OLD.state, NEW.state; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint

-- Batch transitions. Release requires a passed QA inspection (qa_passed); a discrepancy hold can
-- only end in reconciled (independently accepted) or rejected.
CREATE OR REPLACE FUNCTION enforce_batch_state_transition() RETURNS trigger AS $$
BEGIN
  IF NEW.status = OLD.status THEN RETURN NEW; END IF;
  IF NOT (
    (OLD.status = 'draft' AND NEW.status = 'allocation_pending') OR
    (OLD.status = 'allocation_pending' AND NEW.status IN ('draft','allocated')) OR
    (OLD.status = 'allocated' AND NEW.status IN ('reconciled','on_hold')) OR
    (OLD.status = 'on_hold' AND NEW.status IN ('reconciled','rejected')) OR
    (OLD.status = 'reconciled' AND NEW.status IN ('qa_passed','quarantined')) OR
    (OLD.status = 'qa_passed' AND NEW.status IN ('released','quarantined')) OR
    (OLD.status = 'quarantined' AND NEW.status IN ('rework','rejected')) OR
    (OLD.status = 'rework' AND NEW.status IN ('qa_passed','quarantined','rejected')) OR
    (OLD.status = 'released' AND NEW.status IN ('recalled','suspended')) OR
    (OLD.status = 'suspended' AND NEW.status IN ('released','recalled'))
  ) THEN RAISE EXCEPTION 'invalid batch lifecycle transition: % -> %', OLD.status, NEW.status; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint

-- ---------- Manufacturer policy (configurable thresholds; nothing universal is assumed)
CREATE TABLE manufacturer_policies (
  manufacturer_id uuid PRIMARY KEY REFERENCES manufacturers(id),
  spare_allowance_percent numeric(4,1) NOT NULL DEFAULT 5 CHECK (spare_allowance_percent BETWEEN 0 AND 10),
  camera_min_sample integer NOT NULL DEFAULT 50 CHECK (camera_min_sample >= 1),
  camera_failure_threshold_percent numeric(5,2) NOT NULL DEFAULT 5 CHECK (camera_failure_threshold_percent > 0 AND camera_failure_threshold_percent <= 100),
  approval_sla_hours integer NOT NULL DEFAULT 48 CHECK (approval_sla_hours BETWEEN 1 AND 720),
  qa_sla_hours integer NOT NULL DEFAULT 48 CHECK (qa_sla_hours BETWEEN 1 AND 720),
  hold_sla_hours integer NOT NULL DEFAULT 72 CHECK (hold_sla_hours BETWEEN 1 AND 720),
  require_destruction_record boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE inspection_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  name varchar(80) NOT NULL,
  sampling_method text NOT NULL,
  sample_size integer NOT NULL CHECK (sample_size > 0),
  acceptance_defects integer NOT NULL DEFAULT 0 CHECK (acceptance_defects >= 0),
  applies_to varchar(80),
  risk_level varchar(8) NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('low','medium','high')),
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX inspection_profile_name ON inspection_profiles (manufacturer_id, lower(name)) WHERE active;
--> statement-breakpoint

-- ---------- Reconciliation discrepancy holds (independent review)
CREATE TABLE reconciliation_holds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  batch_id uuid NOT NULL REFERENCES batches(id),
  expected_good integer NOT NULL,
  physical_count integer NOT NULL CHECK (physical_count >= 0),
  reason_code varchar(48) NOT NULL,
  explanation text NOT NULL,
  evidence jsonb NOT NULL DEFAULT '[]',
  raised_by uuid NOT NULL REFERENCES users(id),
  status varchar(12) NOT NULL DEFAULT 'open' CHECK (status IN ('open','accepted','rejected')),
  reviewed_by uuid REFERENCES users(id),
  review_note text,
  retired_unit_ids uuid[] NOT NULL DEFAULT '{}',
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hold_independent_review CHECK (reviewed_by IS NULL OR reviewed_by <> raised_by)
);
--> statement-breakpoint
CREATE UNIQUE INDEX one_open_hold_per_batch ON reconciliation_holds (batch_id) WHERE status = 'open';
--> statement-breakpoint
ALTER TABLE reconciliations ADD COLUMN hold_id uuid REFERENCES reconciliation_holds(id);
--> statement-breakpoint

-- ---------- QA inspection and QA decisions (append-only evidence)
CREATE TABLE qa_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  batch_id uuid NOT NULL REFERENCES batches(id),
  round smallint NOT NULL CHECK (round >= 1),
  profile_id uuid REFERENCES inspection_profiles(id),
  outcome varchar(8) NOT NULL CHECK (outcome IN ('pass','fail')),
  sample_size integer NOT NULL CHECK (sample_size > 0),
  sampling_method text NOT NULL,
  defects jsonb NOT NULL DEFAULT '[]',
  defect_count integer NOT NULL DEFAULT 0 CHECK (defect_count >= 0),
  camera_checked integer NOT NULL DEFAULT 0 CHECK (camera_checked >= 0),
  camera_failed integer NOT NULL DEFAULT 0 CHECK (camera_failed >= 0 AND camera_failed <= camera_checked),
  observations text,
  corrective_action text,
  evidence jsonb NOT NULL DEFAULT '[]',
  inspected_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT qa_inspection_round UNIQUE (batch_id, round)
);
--> statement-breakpoint
CREATE TABLE qa_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  batch_id uuid NOT NULL REFERENCES batches(id),
  decision varchar(16) NOT NULL CHECK (decision IN ('reject','rework','refuse_release','suspend','lift_suspension')),
  reason_code varchar(48) NOT NULL,
  note text NOT NULL,
  decided_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

-- ---------- Print integrity: reprint links, destruction records, print runs
CREATE TABLE label_replacements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  batch_id uuid NOT NULL REFERENCES batches(id),
  print_job_id uuid NOT NULL REFERENCES print_jobs(id),
  original_unit_id uuid NOT NULL UNIQUE REFERENCES units(id),
  replacement_unit_id uuid NOT NULL UNIQUE REFERENCES units(id),
  reason text NOT NULL,
  recorded_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT replacement_differs CHECK (original_unit_id <> replacement_unit_id)
);
--> statement-breakpoint
CREATE TABLE label_destructions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  batch_id uuid NOT NULL REFERENCES batches(id),
  unit_id uuid NOT NULL UNIQUE REFERENCES units(id),
  reason text NOT NULL,
  destroyed_by uuid NOT NULL REFERENCES users(id),
  witnessed_by uuid REFERENCES users(id),
  destroyed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT destruction_witness_independent CHECK (witnessed_by IS NULL OR witnessed_by <> destroyed_by)
);
--> statement-breakpoint
CREATE TABLE print_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  print_job_id uuid NOT NULL REFERENCES print_jobs(id),
  run_no smallint NOT NULL,
  started_by uuid NOT NULL REFERENCES users(id),
  started_at timestamptz NOT NULL DEFAULT now(),
  status varchar(12) NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','interrupted','held')),
  ended_at timestamptz,
  failure_reason text,
  last_confirmed_label integer,
  decision varchar(8) CHECK (decision IN ('resume','cancel')),
  decision_note text,
  decided_by uuid REFERENCES users(id),
  decided_at timestamptz,
  CONSTRAINT print_run_no UNIQUE (print_job_id, run_no)
);
--> statement-breakpoint

-- ---------- Carton aggregation and custody (distribution) events
ALTER TABLE cartons ADD COLUMN sealed_at timestamptz;
--> statement-breakpoint
ALTER TABLE cartons ADD COLUMN sealed_by uuid REFERENCES users(id);
--> statement-breakpoint
CREATE TABLE carton_aggregation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  carton_id uuid NOT NULL REFERENCES cartons(id),
  unit_id uuid REFERENCES units(id),
  action varchar(12) NOT NULL CHECK (action IN ('scan','move_in','move_out','seal','unseal')),
  reason text,
  actor_id uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX carton_aggregation_carton ON carton_aggregation_events (carton_id, created_at);
--> statement-breakpoint
CREATE TABLE custody_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  batch_id uuid NOT NULL REFERENCES batches(id),
  carton_id uuid REFERENCES cartons(id),
  unit_id uuid REFERENCES units(id),
  kind varchar(24) NOT NULL CHECK (kind IN ('warehouse_receipt','carton_verified','dispatch_prepared','shipment_created','dispatched','distributor_receipt','retailer_receipt','transfer','return','damaged')),
  origin text,
  destination text,
  reference varchar(80),
  document_ref text,
  custody varchar(12) NOT NULL CHECK (custody IN ('confirmed','claimed')),
  recorded_by uuid NOT NULL REFERENCES users(id),
  occurred_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT custody_subject CHECK (carton_id IS NOT NULL OR unit_id IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX custody_batch_time ON custody_events (batch_id, occurred_at);
--> statement-breakpoint

-- ---------- Delegation (named, explicit, time-bound, never self-authorised)
CREATE TABLE delegations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  delegate_user_id uuid NOT NULL REFERENCES users(id),
  permissions text[] NOT NULL CHECK (cardinality(permissions) > 0),
  factory_id uuid REFERENCES factories(id),
  starts_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  reason text NOT NULL,
  authorised_by uuid NOT NULL REFERENCES users(id),
  revoked_at timestamptz,
  revoked_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT delegation_not_self CHECK (authorised_by <> delegate_user_id),
  CONSTRAINT delegation_window CHECK (expires_at > starts_at AND expires_at <= starts_at + interval '90 days')
);
--> statement-breakpoint
CREATE INDEX delegation_delegate ON delegations (delegate_user_id, manufacturer_id);
--> statement-breakpoint

-- ---------- Physical label stock
CREATE TABLE label_stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  factory_id uuid NOT NULL REFERENCES factories(id),
  kind varchar(12) NOT NULL CHECK (kind IN ('received','issued','returned','destroyed','adjusted')),
  quantity integer NOT NULL CHECK (quantity <> 0),
  batch_id uuid REFERENCES batches(id),
  reference varchar(80),
  note text,
  recorded_by uuid NOT NULL REFERENCES users(id),
  witnessed_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT stock_positive CHECK (kind = 'adjusted' OR quantity > 0),
  CONSTRAINT stock_destruction_witness CHECK (kind <> 'destroyed' OR (witnessed_by IS NOT NULL AND witnessed_by <> recorded_by)),
  CONSTRAINT stock_adjustment_note CHECK (kind <> 'adjusted' OR coalesce(length(note), 0) >= 10)
);
--> statement-breakpoint

-- ---------- Escalations (notification only; never auto-approve)
CREATE TABLE escalations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  kind varchar(32) NOT NULL,
  resource_id uuid NOT NULL,
  level smallint NOT NULL DEFAULT 1,
  notified_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT escalation_once UNIQUE (kind, resource_id, level)
);
--> statement-breakpoint

-- ---------- Append-only evidence
CREATE TRIGGER qa_inspections_append_only BEFORE UPDATE OR DELETE ON qa_inspections FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER qa_decisions_append_only BEFORE UPDATE OR DELETE ON qa_decisions FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER label_replacements_append_only BEFORE UPDATE OR DELETE ON label_replacements FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER label_destructions_append_only BEFORE UPDATE OR DELETE ON label_destructions FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER carton_aggregation_append_only BEFORE UPDATE OR DELETE ON carton_aggregation_events FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER custody_events_append_only BEFORE UPDATE OR DELETE ON custody_events FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER label_stock_append_only BEFORE UPDATE OR DELETE ON label_stock_movements FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER reconciliation_holds_no_delete BEFORE DELETE ON reconciliation_holds FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER delegations_no_delete BEFORE DELETE ON delegations FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint

-- A decided hold is final: only an open hold can change, and only to a decision.
CREATE OR REPLACE FUNCTION reconciliation_hold_final() RETURNS trigger AS $$
BEGIN
  IF OLD.status <> 'open' THEN RAISE EXCEPTION 'a decided reconciliation hold is final' USING ERRCODE = 'insufficient_privilege'; END IF;
  IF NEW.batch_id IS DISTINCT FROM OLD.batch_id OR NEW.raised_by IS DISTINCT FROM OLD.raised_by OR NEW.physical_count IS DISTINCT FROM OLD.physical_count
     OR NEW.expected_good IS DISTINCT FROM OLD.expected_good OR NEW.reason_code IS DISTINCT FROM OLD.reason_code OR NEW.explanation IS DISTINCT FROM OLD.explanation THEN
    RAISE EXCEPTION 'reconciliation hold evidence is immutable' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER reconciliation_holds_final BEFORE UPDATE ON reconciliation_holds FOR EACH ROW EXECUTE FUNCTION reconciliation_hold_final();
--> statement-breakpoint

-- ---------- Supabase lockdown for new tables (server access only)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON TABLE public.manufacturer_policies, public.inspection_profiles, public.reconciliation_holds, public.qa_inspections, public.qa_decisions, public.label_replacements, public.label_destructions, public.print_runs, public.carton_aggregation_events, public.custody_events, public.delegations, public.label_stock_movements, public.escalations FROM anon, authenticated';
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE manufacturer_policies ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE inspection_profiles ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE reconciliation_holds ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE qa_inspections ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE qa_decisions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE label_replacements ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE label_destructions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE print_runs ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE carton_aggregation_events ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE custody_events ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE delegations ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE label_stock_movements ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE escalations ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- ---------- Backfill new permissions into existing custom roles (mapped from what each role already does)
INSERT INTO org_role_permissions (role_id, permission_key)
SELECT DISTINCT role_id, x.key FROM org_role_permissions p
JOIN (VALUES
  ('batch:release', 'qa:inspect'),
  ('identity:allocate:approve', 'batch:hold_resolve'),
  ('identity:allocate:approve', 'production:resume'),
  ('identity:allocate:approve', 'label_stock:manage'),
  ('recall:initiate', 'batch:suspend'),
  ('recall:approve', 'batch:suspend'),
  ('print_job:execute', 'carton:aggregate'),
  ('batch:create', 'carton:aggregate'),
  ('batch:create', 'distribution:record'),
  ('batch:create', 'label_stock:manage'),
  ('roles:manage', 'delegation:manage'),
  ('roles:manage', 'policy:manage')
) AS x(source, key) ON p.permission_key = x.source
ON CONFLICT DO NOTHING;
