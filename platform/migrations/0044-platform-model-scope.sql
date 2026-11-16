-- Platform-wide settings owned by the installation operator.
-- `model_workspace_id` names the workspace whose model connections serve every tenant.
CREATE TABLE platform_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
