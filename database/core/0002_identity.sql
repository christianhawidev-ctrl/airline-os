-- P03 identity persistence primitives. These tables do not grant application access;
-- sessions are audience-bound and tenant membership/authorisation is deliberately separate.
CREATE SCHEMA IF NOT EXISTS aos_identity;
CREATE TABLE aos_identity.principal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  realm text NOT NULL CHECK (realm IN ('applicant','member','customer','admin','system','service')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','suspended','revoked')),
  security_epoch bigint NOT NULL DEFAULT 1 CHECK (security_epoch > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (id, realm)
);
CREATE TABLE aos_identity.credential (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('password','webauthn','external')),
  secret_hash text,
  credential_ref text,
  parameters jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  activated_at timestamptz,
  revoked_at timestamptz,
  CHECK ((kind = 'password' AND secret_hash IS NOT NULL AND credential_ref IS NULL) OR (kind <> 'password' AND secret_hash IS NULL))
);
CREATE UNIQUE INDEX credential_one_active_password ON aos_identity.credential(principal_id) WHERE kind='password' AND revoked_at IS NULL;
CREATE UNIQUE INDEX credential_external_reference ON aos_identity.credential(kind, credential_ref) WHERE credential_ref IS NOT NULL;
CREATE TABLE aos_identity.contact (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL,
  realm text NOT NULL CHECK (realm IN ('applicant','member','customer','admin','system')),
  kind text NOT NULL CHECK (kind IN ('email','phone')),
  encrypted_value bytea NOT NULL,
  encryption_key_version text NOT NULL,
  lookup_digest text NOT NULL CHECK (lookup_digest ~ '^[a-f0-9]{64}$'),
  verified_at timestamptz,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','revoked')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(principal_id, realm) REFERENCES aos_identity.principal(id, realm) ON DELETE RESTRICT,
  UNIQUE(kind, realm, lookup_digest),
  UNIQUE(id, realm)
);
CREATE TABLE aos_identity.delivery_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  realm text NOT NULL CHECK (realm IN ('applicant','member','customer')),
  contact_id uuid NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('verify-contact')),
  encrypted_payload bytea NOT NULL,
  encryption_key_version text NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','delivered','failed')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  delivered_at timestamptz,
  FOREIGN KEY(contact_id, realm) REFERENCES aos_identity.contact(id, realm) ON DELETE RESTRICT
);
CREATE INDEX delivery_outbox_pending ON aos_identity.delivery_outbox(created_at) WHERE state='pending';
CREATE TABLE aos_identity.rate_limit (
  scope_key text PRIMARY KEY,
  window_started_at timestamptz NOT NULL,
  attempt_count integer NOT NULL CHECK (attempt_count > 0),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE aos_identity.challenge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid,
  contact_id uuid,
  purpose text NOT NULL CHECK (purpose IN ('verify-contact','reset-password','step-up','invite')),
  audience text NOT NULL CHECK (audience IN ('applicant','member','customer','admin','system')),
  token_digest text NOT NULL UNIQUE CHECK (token_digest ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(principal_id, audience) REFERENCES aos_identity.principal(id, realm) ON DELETE RESTRICT,
  FOREIGN KEY(contact_id, audience) REFERENCES aos_identity.contact(id, realm) ON DELETE RESTRICT,
  CHECK ((principal_id IS NOT NULL) OR (contact_id IS NOT NULL))
);
CREATE TABLE aos_identity.session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL,
  token_digest text NOT NULL UNIQUE CHECK (token_digest ~ '^[a-f0-9]{64}$'),
  audience text NOT NULL CHECK (audience IN ('applicant','member','customer','admin','system')),
  principal_epoch bigint NOT NULL CHECK (principal_epoch > 0),
  assurance text NOT NULL CHECK (assurance IN ('password','mfa','phishing-resistant')),
  authenticated_at timestamptz NOT NULL,
  idle_expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(principal_id, audience) REFERENCES aos_identity.principal(id, realm) ON DELETE RESTRICT,
  CHECK (idle_expires_at <= absolute_expires_at)
);
CREATE INDEX session_principal_active ON aos_identity.session(principal_id) WHERE revoked_at IS NULL;
CREATE TABLE aos_identity.factor (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  credential_id uuid REFERENCES aos_identity.credential(id) ON DELETE RESTRICT,
  factor_type text NOT NULL CHECK (factor_type IN ('totp','webauthn')),
  encrypted_seed bytea,
  public_key bytea,
  counter bigint NOT NULL DEFAULT 0 CHECK (counter >= 0),
  verified_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((factor_type='totp' AND encrypted_seed IS NOT NULL AND public_key IS NULL) OR (factor_type='webauthn' AND encrypted_seed IS NULL AND public_key IS NOT NULL))
);
CREATE TABLE aos_identity.recovery_code (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  digest text NOT NULL UNIQUE CHECK (digest ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE aos_identity.identity_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  session_id uuid REFERENCES aos_identity.session(id) ON DELETE RESTRICT,
  action text NOT NULL,
  result text NOT NULL CHECK (result IN ('allow','deny','record')),
  risk_class text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON SCHEMA aos_identity FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA aos_identity FROM PUBLIC;
