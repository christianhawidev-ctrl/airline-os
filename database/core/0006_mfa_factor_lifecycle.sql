-- Metadata-only notifications are queued transactionally with security-sensitive MFA changes;
-- authentication secrets never enter this table.
CREATE TABLE aos_identity.security_notification (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL REFERENCES aos_identity.principal(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('mfa-enrolled','mfa-replaced','mfa-disabled','recovery-codes-replaced','suspicious-authentication')),
  delivery_state text NOT NULL DEFAULT 'pending' CHECK (delivery_state IN ('pending','delivered','failed')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  delivered_at timestamptz
);
CREATE INDEX security_notification_pending ON aos_identity.security_notification(created_at) WHERE delivery_state='pending';
CREATE INDEX security_notification_principal_recent ON aos_identity.security_notification(principal_id,created_at DESC);
