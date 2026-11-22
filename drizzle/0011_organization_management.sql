-- Organization management: manufacturer profiles, custom roles and permissions, reporting
-- hierarchy, invitation-only membership and demo requests.
-- Forward-only and additive. Existing manufacturer, user, membership, product, batch,
-- credential and verification data is preserved. Rollback: drizzle/rollback/0011_organization_management.down.sql

-- ---------- Manufacturer profile (the organization is the source of truth for company details)
ALTER TABLE manufacturers ADD COLUMN trading_name text;
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN country varchar(80) NOT NULL DEFAULT 'Nigeria';
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN address text;
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN official_email varchar(254);
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN phone varchar(40);
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN website text;
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN contact_name text;
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN contact_email varchar(254);
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN contact_phone varchar(40);
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN contact_title text;
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN email_domains text[] NOT NULL DEFAULT '{}';
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN enforce_email_domains boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN onboarded_at timestamptz;
--> statement-breakpoint
ALTER TABLE manufacturers ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
--> statement-breakpoint
UPDATE manufacturers SET onboarded_at = COALESCE(kyb_reviewed_at, created_at) WHERE kyb_status = 'approved' AND onboarded_at IS NULL;
--> statement-breakpoint

-- ---------- Custom organizational roles
CREATE TABLE org_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  name varchar(80) NOT NULL,
  description text NOT NULL DEFAULT '',
  department varchar(80),
  designation varchar(80),
  parent_role_id uuid,
  position integer NOT NULL DEFAULT 0,
  is_root boolean NOT NULL DEFAULT false,
  status varchar(16) NOT NULL DEFAULT 'active',
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT org_role_tenant_key UNIQUE (manufacturer_id, id),
  -- A parent role must belong to the same manufacturer (composite, tenant-scoped reference).
  CONSTRAINT org_role_parent_same_tenant FOREIGN KEY (manufacturer_id, parent_role_id) REFERENCES org_roles (manufacturer_id, id),
  CONSTRAINT org_role_not_self_parent CHECK (parent_role_id IS NULL OR parent_role_id <> id),
  CONSTRAINT org_role_root_has_no_parent CHECK (NOT is_root OR parent_role_id IS NULL),
  CONSTRAINT org_role_status CHECK (status IN ('active', 'archived')),
  CONSTRAINT org_role_name_length CHECK (length(btrim(name)) >= 2)
);
--> statement-breakpoint
CREATE UNIQUE INDEX org_role_active_name ON org_roles (manufacturer_id, lower(name)) WHERE status = 'active';
--> statement-breakpoint
CREATE UNIQUE INDEX org_role_single_root ON org_roles (manufacturer_id) WHERE is_root AND status = 'active';
--> statement-breakpoint
CREATE INDEX org_role_parent ON org_roles (parent_role_id);
--> statement-breakpoint

-- Reporting lines must never form a cycle (defence in depth; the service validates first).
CREATE OR REPLACE FUNCTION org_roles_reject_cycle() RETURNS trigger AS $$
BEGIN
  IF NEW.parent_role_id IS NULL THEN RETURN NEW; END IF;
  IF EXISTS (
    WITH RECURSIVE ancestors(id, parent_role_id, depth) AS (
      SELECT id, parent_role_id, 1 FROM org_roles WHERE id = NEW.parent_role_id
      UNION ALL
      SELECT r.id, r.parent_role_id, a.depth + 1 FROM org_roles r JOIN ancestors a ON r.id = a.parent_role_id WHERE a.depth < 1000
    )
    SELECT 1 FROM ancestors WHERE id = NEW.id
  ) THEN
    RAISE EXCEPTION 'circular reporting relationship' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER org_roles_no_cycle BEFORE INSERT OR UPDATE OF parent_role_id ON org_roles FOR EACH ROW EXECUTE FUNCTION org_roles_reject_cycle();
--> statement-breakpoint

CREATE TABLE org_role_permissions (
  role_id uuid NOT NULL REFERENCES org_roles(id) ON DELETE CASCADE,
  permission_key varchar(48) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_key)
);
--> statement-breakpoint

-- ---------- Membership lifecycle and role assignment
ALTER TABLE organization_memberships ADD COLUMN org_role_id uuid;
--> statement-breakpoint
ALTER TABLE organization_memberships ADD COLUMN status varchar(16) NOT NULL DEFAULT 'active';
--> statement-breakpoint
ALTER TABLE organization_memberships ADD COLUMN department varchar(80);
--> statement-breakpoint
ALTER TABLE organization_memberships ADD COLUMN designation varchar(80);
--> statement-breakpoint
ALTER TABLE organization_memberships ADD COLUMN invitation_id uuid;
--> statement-breakpoint
ALTER TABLE organization_memberships ADD COLUMN joined_at timestamptz;
--> statement-breakpoint
ALTER TABLE organization_memberships ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
--> statement-breakpoint
UPDATE organization_memberships SET status = CASE WHEN active THEN 'active' ELSE 'suspended' END, joined_at = created_at;
--> statement-breakpoint
ALTER TABLE organization_memberships ADD CONSTRAINT membership_status CHECK (status IN ('active', 'suspended', 'removed'));
--> statement-breakpoint
-- `active` remains the flag every existing query reads. A trigger keeps it in lock-step with
-- `status` in both directions, so legacy writers that only toggle `active` keep working.
CREATE OR REPLACE FUNCTION membership_sync_status() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.active IS FALSE AND NEW.status = 'active' THEN NEW.status := 'suspended'; END IF;
    NEW.active := (NEW.status = 'active');
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.active := (NEW.status = 'active');
  ELSIF NEW.active IS DISTINCT FROM OLD.active THEN
    NEW.status := CASE WHEN NEW.active THEN 'active' WHEN OLD.status = 'removed' THEN 'removed' ELSE 'suspended' END;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER membership_status_sync BEFORE INSERT OR UPDATE ON organization_memberships FOR EACH ROW EXECUTE FUNCTION membership_sync_status();
--> statement-breakpoint
ALTER TABLE organization_memberships ADD CONSTRAINT membership_active_matches_status CHECK (active = (status = 'active'));
--> statement-breakpoint
ALTER TABLE organization_memberships ADD CONSTRAINT membership_role_same_tenant FOREIGN KEY (manufacturer_id, org_role_id) REFERENCES org_roles (manufacturer_id, id);
--> statement-breakpoint
CREATE INDEX membership_org_role ON organization_memberships (org_role_id);
--> statement-breakpoint
-- One manufacturer per user. Skipped (with a notice) if legacy data already violates it, so the
-- migration never fails on existing records; those users are listed for manual reconciliation.
DO $$
BEGIN
  IF EXISTS (SELECT user_id FROM organization_memberships WHERE status <> 'removed' GROUP BY user_id HAVING count(*) > 1) THEN
    RAISE NOTICE 'membership_one_org_per_user not created: users with memberships in several manufacturers need manual reconciliation';
  ELSE
    CREATE UNIQUE INDEX membership_one_org_per_user ON organization_memberships (user_id) WHERE status <> 'removed';
  END IF;
END $$;
--> statement-breakpoint

-- ---------- Invitations (token stored only as a SHA-256 hash; single use; time limited)
CREATE TABLE member_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  kind varchar(16) NOT NULL DEFAULT 'member',
  email varchar(254) NOT NULL,
  name text NOT NULL,
  org_role_id uuid,
  department varchar(80),
  designation varchar(80),
  scope_type varchar(20) NOT NULL DEFAULT 'organization',
  scope_id uuid NOT NULL,
  invited_by uuid REFERENCES users(id),
  token_hash bytea NOT NULL UNIQUE,
  status varchar(16) NOT NULL DEFAULT 'pending',
  delivery_status varchar(16) NOT NULL DEFAULT 'not_configured',
  delivery_error text,
  expires_at timestamptz NOT NULL,
  last_sent_at timestamptz,
  accepted_at timestamptz,
  accepted_user_id uuid REFERENCES users(id),
  revoked_at timestamptz,
  revoked_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invitation_role_same_tenant FOREIGN KEY (manufacturer_id, org_role_id) REFERENCES org_roles (manufacturer_id, id),
  CONSTRAINT invitation_kind CHECK (kind IN ('member', 'administrator')),
  CONSTRAINT invitation_status CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  CONSTRAINT invitation_delivery CHECK (delivery_status IN ('sent', 'failed', 'not_configured')),
  CONSTRAINT invitation_scope CHECK (scope_type IN ('organization', 'factory', 'line')),
  CONSTRAINT invitation_email_format CHECK (email = lower(btrim(email)) AND position('@' IN email) > 1),
  CONSTRAINT invitation_accepted_consistency CHECK ((status = 'accepted') = (accepted_at IS NOT NULL)),
  CONSTRAINT invitation_role_required CHECK (org_role_id IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX invitation_one_pending_per_email ON member_invitations (email) WHERE status = 'pending';
--> statement-breakpoint
CREATE INDEX invitation_tenant_time ON member_invitations (manufacturer_id, created_at);
--> statement-breakpoint
ALTER TABLE organization_memberships ADD CONSTRAINT membership_invitation FOREIGN KEY (invitation_id) REFERENCES member_invitations(id);
--> statement-breakpoint

-- ---------- Demo requests (the only public path to becoming a manufacturer)
CREATE TABLE demo_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email varchar(254) NOT NULL,
  company text NOT NULL,
  job_title text,
  phone varchar(40),
  country varchar(80),
  industry varchar(80),
  message text,
  status varchar(16) NOT NULL DEFAULT 'new',
  handled_by uuid REFERENCES users(id),
  handled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT demo_request_status CHECK (status IN ('new', 'contacted', 'closed'))
);
--> statement-breakpoint
CREATE INDEX demo_requests_time ON demo_requests (created_at);
--> statement-breakpoint

-- New tables are server-only, like the rest of the schema (see 0004).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON TABLE public.org_roles, public.org_role_permissions, public.member_invitations, public.demo_requests FROM anon, authenticated';
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE org_roles ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE org_role_permissions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE member_invitations ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE demo_requests ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Copy style: system-generated sentences no longer use em dashes. Normalize stored copies of them.
UPDATE products SET regulatory_source = 'Development registry (simulated, not an authoritative NAFDAC source)'
  WHERE regulatory_source = 'Development registry (simulated ' || chr(8212) || ' not an authoritative NAFDAC source)';
--> statement-breakpoint
UPDATE risk_cases SET summary = replace(summary, ' ' || chr(8212) || ' possible label leakage from the factory.', '. This may indicate label leakage from the factory.')
  WHERE summary LIKE '% ' || chr(8212) || ' possible label leakage from the factory.';
