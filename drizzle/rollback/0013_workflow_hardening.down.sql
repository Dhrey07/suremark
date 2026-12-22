-- Manual rollback for 0013. Run only if no new-state data must be kept, then delete its row
-- from drizzle.__drizzle_migrations.
-- Postgres cannot drop enum values; the added unit_state, batch_status and print_job_status
-- values stay but become unused once the previous transition guards are restored.
-- Rows already in a new state (ON_HOLD, QUARANTINED, REWORK, SUSPENDED, on_hold, qa_passed,
-- quarantined, rework, rejected, suspended) must be resolved by hand before restoring the
-- 0009 guards, or those rows will be stuck.

DROP TABLE IF EXISTS escalations, label_stock_movements, delegations, custody_events, carton_aggregation_events,
  print_runs, label_destructions, label_replacements, qa_decisions, qa_inspections CASCADE;
ALTER TABLE reconciliations DROP COLUMN IF EXISTS hold_id;
DROP TABLE IF EXISTS reconciliation_holds, inspection_profiles, manufacturer_policies CASCADE;
DROP FUNCTION IF EXISTS reconciliation_hold_final();
ALTER TABLE cartons DROP COLUMN IF EXISTS sealed_by;
ALTER TABLE cartons DROP COLUMN IF EXISTS sealed_at;
DELETE FROM org_role_permissions WHERE permission_key IN ('qa:inspect','batch:hold_resolve','production:resume','label_stock:manage','batch:suspend','carton:aggregate','distribution:record','delegation:manage','policy:manage');

-- Restore the 0009 transition guards (re-run the two CREATE OR REPLACE FUNCTION statements for
-- enforce_unit_state_transition and enforce_batch_state_transition from 0009_registry_integrity.sql).
