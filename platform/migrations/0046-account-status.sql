-- Platform admins can suspend an account; sessions and API keys stop working immediately.
ALTER TABLE users ADD COLUMN disabled_at TEXT;
ALTER TABLE users ADD COLUMN disabled_reason TEXT;
