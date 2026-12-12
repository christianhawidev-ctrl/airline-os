-- Durable TOTP enrollment and assurance challenge persistence. No row alone grants a session.
ALTER TABLE aos_identity.challenge DROP CONSTRAINT challenge_purpose_check;
ALTER TABLE aos_identity.challenge ADD CONSTRAINT challenge_purpose_check
  CHECK (purpose IN ('verify-contact','reset-password','step-up','invite','mfa-login'));

ALTER TABLE aos_identity.factor ALTER COLUMN counter SET DEFAULT -1;
ALTER TABLE aos_identity.factor DROP CONSTRAINT factor_counter_check;
ALTER TABLE aos_identity.factor ADD CONSTRAINT factor_counter_check CHECK (counter >= -1);
ALTER TABLE aos_identity.factor ADD COLUMN encryption_key_version text;
ALTER TABLE aos_identity.factor ADD CONSTRAINT factor_totp_key_version
  CHECK ((factor_type='totp' AND encryption_key_version IS NOT NULL) OR (factor_type='webauthn' AND encryption_key_version IS NULL));

CREATE TABLE aos_identity.mfa_enrollment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  encrypted_seed bytea NOT NULL,
  encryption_key_version text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (principal_id),
  CHECK (expires_at > created_at)
);
CREATE INDEX mfa_enrollment_expiry ON aos_identity.mfa_enrollment(expires_at) WHERE consumed_at IS NULL;
CREATE INDEX factor_active_totp ON aos_identity.factor(principal_id) WHERE factor_type='totp' AND verified_at IS NOT NULL AND revoked_at IS NULL;

-- Require uniqueness for recovery digests and at most one active use of each digest.
CREATE INDEX recovery_code_principal_active ON aos_identity.recovery_code(principal_id) WHERE used_at IS NULL;
