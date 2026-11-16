-- Public SaaS sign-up: email verification links and one-time trial credits.
-- Rebuild mail_outbox to accept the 'email-verification' event type. Its actions are
-- copied aside first so no foreign-key row ever points at a dropped parent.
CREATE TABLE mail_outbox_actions_backup AS SELECT * FROM mail_outbox_actions;
DELETE FROM mail_outbox_actions;
CREATE TABLE mail_outbox_v2 (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES workspaces(id),
 event_key TEXT NOT NULL UNIQUE,
 event_type TEXT NOT NULL CHECK(event_type IN ('invitation','notification','support-reply','email-verification')),
 source_id TEXT NOT NULL,
 payload_ciphertext TEXT,
 status TEXT NOT NULL CHECK(status IN ('queued','sending','retry','accepted','failed','reconciliation_required','cancelled')),
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),
 next_attempt_at TEXT NOT NULL,
 lease_owner TEXT,
 lease_until TEXT,
 last_error_code TEXT,
 smtp_response_code INTEGER,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 accepted_at TEXT
);
INSERT INTO mail_outbox_v2 SELECT * FROM mail_outbox;
DROP TABLE mail_outbox;
ALTER TABLE mail_outbox_v2 RENAME TO mail_outbox;
CREATE INDEX mail_outbox_ready ON mail_outbox(status,next_attempt_at,created_at);
CREATE INDEX mail_outbox_workspace ON mail_outbox(workspace_id,created_at);
INSERT INTO mail_outbox_actions SELECT * FROM mail_outbox_actions_backup;
DROP TABLE mail_outbox_actions_backup;

CREATE TABLE email_verifications (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id),
 email TEXT NOT NULL COLLATE NOCASE,
 token_hash TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL,
 expires_at TEXT NOT NULL,
 consumed_at TEXT
);
CREATE INDEX email_verifications_user ON email_verifications(user_id,created_at);

-- One trial grant per account, ever (the credit lot event key is also unique).
CREATE TABLE signup_trial_grants (
 user_id TEXT PRIMARY KEY REFERENCES users(id),
 workspace_id TEXT NOT NULL REFERENCES workspaces(id),
 credits INTEGER NOT NULL CHECK(credits>=0),
 granted_at TEXT NOT NULL
);

-- Accounts that joined through an emailed invitation already proved their address.
UPDATE users SET email_verified=1
 WHERE email_verified=0 AND EXISTS (
  SELECT 1 FROM invitations i WHERE i.email=users.email AND i.consumed_at IS NOT NULL
 );
-- The operator account is trusted. Accounts that existed before public sign-up do not
-- receive the new-user trial; only accounts created after this point qualify.
UPDATE users SET email_verified=1 WHERE id IN (SELECT user_id FROM installation_owner);
INSERT OR IGNORE INTO platform_settings(key,value,updated_at)
 VALUES('signup_trial_since',strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'));
