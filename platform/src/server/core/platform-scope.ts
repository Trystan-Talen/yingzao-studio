import type { DatabaseContext } from '../db/connection';

/**
 * Model services are configured once by the platform operator and shared by every tenant.
 * The connections live in one workspace: an explicit `model_workspace_id` platform setting,
 * otherwise the installation owner's earliest personal workspace (the operator's own space).
 */
export function platformModelWorkspace(db: DatabaseContext): string | undefined {
  const explicit = db.sqlite
    .prepare(
      "SELECT s.value AS id FROM platform_settings s JOIN workspaces w ON w.id=s.value WHERE s.key='model_workspace_id'",
    )
    .get() as { id: string } | undefined;
  if (explicit) return explicit.id;
  const owned = db.sqlite
    .prepare(
      "SELECT w.id FROM installation_owner o JOIN workspaces w ON w.created_by=o.user_id AND w.kind='personal' WHERE o.singleton=1 ORDER BY w.created_at,w.id LIMIT 1",
    )
    .get() as { id: string } | undefined;
  return owned?.id;
}

/** Tenant workspace ids resolve to the shared platform model workspace when one exists. */
export function modelScope(db: DatabaseContext, wid: string): string {
  return platformModelWorkspace(db) ?? wid;
}
