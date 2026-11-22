-- Manual rollback for 0011_organization_management. Drizzle migrations are forward-only, so run
-- this by hand only if 0011 must be reverted, then delete its row from drizzle.__drizzle_migrations.
-- WARNING: drops custom roles, invitations and demo requests created after 0011.
BEGIN;
ALTER TABLE organization_memberships DROP CONSTRAINT IF EXISTS membership_invitation;
ALTER TABLE organization_memberships DROP CONSTRAINT IF EXISTS membership_role_same_tenant;
ALTER TABLE organization_memberships DROP CONSTRAINT IF EXISTS membership_active_matches_status;
DROP TRIGGER IF EXISTS membership_status_sync ON organization_memberships;
DROP FUNCTION IF EXISTS membership_sync_status();
ALTER TABLE organization_memberships DROP CONSTRAINT IF EXISTS membership_status;
DROP INDEX IF EXISTS membership_one_org_per_user;
DROP INDEX IF EXISTS membership_org_role;
ALTER TABLE organization_memberships
  DROP COLUMN IF EXISTS org_role_id,
  DROP COLUMN IF EXISTS status,
  DROP COLUMN IF EXISTS department,
  DROP COLUMN IF EXISTS designation,
  DROP COLUMN IF EXISTS invitation_id,
  DROP COLUMN IF EXISTS joined_at,
  DROP COLUMN IF EXISTS updated_at;
DROP TABLE IF EXISTS member_invitations;
DROP TABLE IF EXISTS org_role_permissions;
DROP TRIGGER IF EXISTS org_roles_no_cycle ON org_roles;
DROP FUNCTION IF EXISTS org_roles_reject_cycle();
DROP TABLE IF EXISTS org_roles;
DROP TABLE IF EXISTS demo_requests;
ALTER TABLE manufacturers
  DROP COLUMN IF EXISTS trading_name,
  DROP COLUMN IF EXISTS country,
  DROP COLUMN IF EXISTS address,
  DROP COLUMN IF EXISTS official_email,
  DROP COLUMN IF EXISTS phone,
  DROP COLUMN IF EXISTS website,
  DROP COLUMN IF EXISTS contact_name,
  DROP COLUMN IF EXISTS contact_email,
  DROP COLUMN IF EXISTS contact_phone,
  DROP COLUMN IF EXISTS contact_title,
  DROP COLUMN IF EXISTS email_domains,
  DROP COLUMN IF EXISTS enforce_email_domains,
  DROP COLUMN IF EXISTS onboarded_at,
  DROP COLUMN IF EXISTS updated_at;
COMMIT;
