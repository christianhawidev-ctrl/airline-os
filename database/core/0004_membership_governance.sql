-- Membership lifecycle, explicit grants, approval trail and independent privileged appointments.
ALTER TABLE aos_authz.membership ADD COLUMN department text;
ALTER TABLE aos_authz.role_permission ADD COLUMN sensitive boolean NOT NULL DEFAULT false;
CREATE TABLE aos_authz.membership_permission (
  membership_id uuid NOT NULL REFERENCES aos_authz.membership(id) ON DELETE RESTRICT,
  permission text NOT NULL CHECK (permission ~ '^[a-z][a-z0-9_.-]{1,100}$'),
  granted_by uuid NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz,
  PRIMARY KEY(membership_id,permission)
);
CREATE TABLE aos_authz.membership_invitation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES aos_authz.tenant(id) ON DELETE RESTRICT,
  realm text NOT NULL CHECK (realm IN ('member','customer')),
  email_digest text NOT NULL CHECK (email_digest ~ '^[a-f0-9]{64}$'),
  token_digest text NOT NULL UNIQUE CHECK (token_digest ~ '^[a-f0-9]{64}$'),
  requested_role text NOT NULL,
  department text,
  invited_by uuid NOT NULL REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','cancelled','expired')),
  expires_at timestamptz NOT NULL,
  accepted_by uuid REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  accepted_at timestamptz,
  cancelled_at timestamptz
);
CREATE INDEX invitation_tenant_pending ON aos_authz.membership_invitation(tenant_id,created_at) WHERE status='pending';
CREATE TABLE aos_authz.membership_change_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES aos_authz.tenant(id) ON DELETE RESTRICT,
  membership_id uuid REFERENCES aos_authz.membership(id) ON DELETE RESTRICT,
  actor_principal_id uuid REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  subject_principal_id uuid REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  action text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('allow','deny')),
  detail text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE aos_authz.authority_appointment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL,
  realm text NOT NULL CHECK (realm IN ('admin','system')),
  permission text NOT NULL,
  requested_by uuid NOT NULL REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','revoked')),
  reason text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  decided_by uuid REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  decided_at timestamptz,
  FOREIGN KEY(principal_id,realm) REFERENCES aos_identity.principal(id,realm) ON DELETE RESTRICT,
  CHECK (requested_by<>principal_id),
  CHECK (decided_by IS NULL OR decided_by<>principal_id)
);
CREATE TABLE aos_authz.authority_approval (
  appointment_id uuid NOT NULL REFERENCES aos_authz.authority_appointment(id) ON DELETE RESTRICT,
  approver_principal_id uuid NOT NULL REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  approved_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(appointment_id,approver_principal_id)
);
CREATE INDEX authority_pending ON aos_authz.authority_appointment(realm,requested_at) WHERE status='pending';
