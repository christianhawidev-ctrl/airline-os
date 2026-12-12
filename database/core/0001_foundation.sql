-- P01 foundation: migration ledger and append-only platform evidence primitive.
CREATE SCHEMA IF NOT EXISTS aos_meta;
CREATE TABLE IF NOT EXISTS aos_meta.schema_migration (
  version text PRIMARY KEY,
  checksum text NOT NULL CHECK (length(checksum) = 64),
  applied_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE SCHEMA IF NOT EXISTS aos_evidence;
CREATE TABLE IF NOT EXISTS aos_evidence.audit_event (
  event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stream text NOT NULL,
  sequence bigint NOT NULL CHECK (sequence > 0),
  actor_ref text NOT NULL,
  action text NOT NULL,
  purpose text NOT NULL,
  result text NOT NULL CHECK (result IN ('allow','deny','record')),
  evidence_digest text NOT NULL CHECK (evidence_digest ~ '^[0-9a-f]{64}$'),
  previous_digest text,
  digest text NOT NULL CHECK (digest ~ '^[0-9a-f]{64}$'),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  correlation_id uuid NOT NULL,
  UNIQUE (stream, sequence)
);
REVOKE ALL ON SCHEMA aos_meta, aos_evidence FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA aos_meta, aos_evidence FROM PUBLIC;
