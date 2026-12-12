DROP INDEX IF EXISTS aos_identity.recovery_code_principal_active;
DROP INDEX IF EXISTS aos_identity.factor_one_active_totp;
DROP INDEX IF EXISTS aos_identity.mfa_enrollment_one_pending_per_principal;
DROP INDEX IF EXISTS aos_identity.mfa_enrollment_expiry;
DROP TABLE IF EXISTS aos_identity.mfa_enrollment;
ALTER TABLE aos_identity.factor DROP CONSTRAINT IF EXISTS factor_totp_key_version;
ALTER TABLE aos_identity.factor DROP COLUMN IF EXISTS encryption_key_version;
UPDATE aos_identity.factor SET counter=0 WHERE counter=-1;
ALTER TABLE aos_identity.factor ALTER COLUMN counter SET DEFAULT 0;
ALTER TABLE aos_identity.factor DROP CONSTRAINT IF EXISTS factor_counter_check;
ALTER TABLE aos_identity.factor ADD CONSTRAINT factor_counter_check CHECK (counter >= 0);
ALTER TABLE aos_identity.challenge DROP CONSTRAINT IF EXISTS challenge_purpose_check;
ALTER TABLE aos_identity.challenge ADD CONSTRAINT challenge_purpose_check
  CHECK (purpose IN ('verify-contact','reset-password','step-up','invite'));
