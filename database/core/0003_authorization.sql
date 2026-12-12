-- Explicit tenant-scoped authority. No browser-provided role or tenant is authoritative.
CREATE SCHEMA IF NOT EXISTS aos_authz;
CREATE TABLE aos_authz.tenant (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('firm','customer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','closed')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE aos_authz.membership (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES aos_authz.tenant(id) ON DELETE RESTRICT,
  principal_id uuid NOT NULL,
  realm text NOT NULL CHECK (realm IN ('member','customer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('pending','active','suspended','revoked')),
  security_epoch bigint NOT NULL DEFAULT 1 CHECK (security_epoch > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(principal_id,realm) REFERENCES aos_identity.principal(id,realm) ON DELETE RESTRICT,
  UNIQUE(id,tenant_id), UNIQUE(tenant_id,principal_id)
);
CREATE TABLE aos_authz.role_permission (
  role text NOT NULL,
  permission text NOT NULL CHECK (permission ~ '^[a-z][a-z0-9_.-]{1,100}$'),
  PRIMARY KEY(role,permission)
);
CREATE TABLE aos_authz.membership_role (
  membership_id uuid NOT NULL REFERENCES aos_authz.membership(id) ON DELETE RESTRICT,
  role text NOT NULL,
  granted_by uuid NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz,
  PRIMARY KEY(membership_id,role)
);
CREATE TABLE aos_authz.resource (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES aos_authz.tenant(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind ~ '^[a-z][a-z0-9_.-]{1,60}$'),
  owner_principal_id uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(tenant_id,owner_principal_id) REFERENCES aos_authz.membership(tenant_id,principal_id) ON DELETE RESTRICT
);
CREATE INDEX membership_principal_active ON aos_authz.membership(principal_id,realm,tenant_id) WHERE status='active';
CREATE INDEX resource_tenant ON aos_authz.resource(tenant_id,id);
CREATE TABLE aos_authz.privileged_authority (
  principal_id uuid NOT NULL,
  realm text NOT NULL CHECK (realm IN ('admin','system')),
  permission text NOT NULL CHECK (permission ~ '^[a-z][a-z0-9_.-]{1,100}$'),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  granted_by uuid NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz,
  PRIMARY KEY(principal_id,realm,permission),
  FOREIGN KEY(principal_id,realm) REFERENCES aos_identity.principal(id,realm) ON DELETE RESTRICT
);
CREATE TABLE aos_authz.decision_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid,
  realm text NOT NULL,
  action text NOT NULL,
  resource_id uuid,
  tenant_id uuid,
  decision text NOT NULL CHECK (decision IN ('allow','deny')),
  reason text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX authz_audit_principal_time ON aos_authz.decision_audit(principal_id,occurred_at DESC);
REVOKE ALL ON SCHEMA aos_authz FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA aos_authz FROM PUBLIC;
