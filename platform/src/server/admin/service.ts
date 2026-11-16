/**
 * Platform operator console: accounts, credits and cross-tenant task monitoring.
 * Every write is limited to the installation owner and recorded in operator_audit.
 */
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { DatabaseContext } from '../db/connection';
import { AppError } from '../errors';
import { isInstallationOwner } from '../core/installation-owner';
import { createBillingAdmin } from '../billing/admin';
import { createCreditService } from '../tasks/credits';

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export const adminUserQuerySchema = pageSchema.extend({
  q: z.string().trim().max(200).default(''),
});
export const adminJobQuerySchema = pageSchema.extend({
  status: z
    .enum([
      'queued',
      'running',
      'succeeded',
      'partial',
      'failed',
      'cancelled',
      'reconciliation_required',
    ])
    .optional(),
});
export const adminCreditGrantSchema = z
  .object({
    userId: z.string().uuid(),
    amount: z.number().int().positive().max(1_000_000),
    expiresInDays: z.number().int().min(1).max(3650).nullable().default(null),
    reason: z.string().trim().min(6).max(500),
  })
  .strict();
export const adminAccountStatusSchema = z
  .object({ disabled: z.boolean(), reason: z.string().trim().min(6).max(500) })
  .strict();

export const adminReleaseSchema = z.object({ reason: z.string().trim().min(6).max(500) }).strict();

/** Task hooks the console needs; kept narrow so the service stays testable. */
export interface AdminTaskHooks {
  credits: ReturnType<typeof createCreditService>;
  refresh: (jobId: string) => void;
}

export function createPlatformAdminService(db: DatabaseContext, tasks?: AdminTaskHooks) {
  const sql = db.sqlite;
  const credits = createCreditService(db);
  const billing = createBillingAdmin(db);
  const count = (query: string, ...args: unknown[]) =>
    (sql.prepare(query).get(...args) as { n: number }).n;
  function requireOperator(userId: string) {
    if (!isInstallationOwner(db, userId))
      throw new AppError(403, 'PLATFORM_ADMIN_REQUIRED', '只有平台管理员可以执行此操作');
  }
  function audit(actorId: string, action: string, reason: string, details: unknown) {
    sql
      .prepare('INSERT INTO operator_audit VALUES(?,?,?,?,NULL,?,?)')
      .run(
        randomUUID(),
        actorId,
        action,
        reason,
        JSON.stringify(details),
        new Date().toISOString(),
      );
  }
  const personalWorkspace = (userId: string) =>
    (
      sql
        .prepare(
          "SELECT id FROM workspaces WHERE created_by=? AND kind='personal' AND archived_at IS NULL ORDER BY created_at,id LIMIT 1",
        )
        .get(userId) as { id: string } | undefined
    )?.id;

  function overview() {
    const day = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const week = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    return {
      users: {
        total: count('SELECT COUNT(*) AS n FROM users'),
        newThisWeek: count('SELECT COUNT(*) AS n FROM users WHERE created_at>=?', week),
        unverified: count('SELECT COUNT(*) AS n FROM users WHERE email_verified=0'),
        disabled: count('SELECT COUNT(*) AS n FROM users WHERE disabled_at IS NOT NULL'),
      },
      workspaces: count('SELECT COUNT(*) AS n FROM workspaces WHERE archived_at IS NULL'),
      jobs: {
        active: count("SELECT COUNT(*) AS n FROM jobs WHERE status IN ('queued','running')"),
        needsReview: count("SELECT COUNT(*) AS n FROM jobs WHERE status='reconciliation_required'"),
        succeededToday: count(
          "SELECT COUNT(*) AS n FROM jobs WHERE status IN ('succeeded','partial') AND updated_at>=?",
          day,
        ),
        failedToday: count(
          "SELECT COUNT(*) AS n FROM jobs WHERE status='failed' AND updated_at>=?",
          day,
        ),
      },
      creditsSettledToday: (
        sql
          .prepare('SELECT COALESCE(SUM(settled_credits),0) AS n FROM jobs WHERE updated_at>=?')
          .get(day) as { n: number }
      ).n,
    };
  }

  function users(raw: unknown) {
    const query = adminUserQuerySchema.parse(raw);
    const like = `%${query.q}%`;
    const where = query.q ? 'WHERE u.email LIKE ? OR u.display_name LIKE ?' : '';
    const args = query.q ? [like, like] : [];
    const total = count(`SELECT COUNT(*) AS n FROM users u ${where}`, ...args);
    const rows = sql
      .prepare(
        `SELECT u.id,u.email,u.display_name,u.created_at,u.email_verified,u.disabled_at,u.disabled_reason,
          (SELECT COUNT(*) FROM memberships m WHERE m.user_id=u.id) AS workspace_count,
          (SELECT COUNT(*) FROM jobs j WHERE j.user_id=u.id) AS job_count,
          (SELECT MAX(s.last_used_at) FROM sessions s WHERE s.user_id=u.id) AS last_active_at
         FROM users u ${where} ORDER BY u.created_at DESC,u.id LIMIT ? OFFSET ?`,
      )
      .all(...args, query.pageSize, (query.page - 1) * query.pageSize) as {
      id: string;
      email: string;
      display_name: string;
      created_at: string;
      email_verified: number;
      disabled_at: string | null;
      disabled_reason: string | null;
      workspace_count: number;
      job_count: number;
      last_active_at: string | null;
    }[];
    return {
      items: rows.map((row) => {
        const workspaceId = personalWorkspace(row.id);
        return {
          id: row.id,
          email: row.email,
          displayName: row.display_name,
          createdAt: row.created_at,
          emailVerified: row.email_verified === 1,
          disabledAt: row.disabled_at,
          disabledReason: row.disabled_reason,
          platformAdmin: isInstallationOwner(db, row.id),
          workspaceCount: row.workspace_count,
          jobCount: row.job_count,
          lastActiveAt: row.last_active_at,
          personalWorkspaceId: workspaceId ?? null,
          balance: workspaceId ? credits.account(workspaceId).balance : 0,
        };
      }),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  function grantCredits(actorId: string, raw: unknown) {
    requireOperator(actorId);
    const input = adminCreditGrantSchema.parse(raw);
    const workspaceId = personalWorkspace(input.userId);
    if (!workspaceId) throw new AppError(404, 'WORKSPACE_NOT_FOUND', '该账户没有可用的个人空间');
    return billing.grantCredits({
      actorUserId: actorId,
      reason: input.reason,
      workspaceId,
      userId: input.userId,
      eventKey: randomUUID(),
      amount: input.amount,
      expiresAt: input.expiresInDays
        ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000).toISOString()
        : null,
    });
  }

  function setAccountStatus(actorId: string, userId: string, raw: unknown) {
    requireOperator(actorId);
    const input = adminAccountStatusSchema.parse(raw);
    if (isInstallationOwner(db, userId))
      throw new AppError(400, 'OPERATOR_PROTECTED', '不能停用平台管理员账户');
    return sql
      .transaction(() => {
        const at = new Date().toISOString();
        const changed = sql
          .prepare('UPDATE users SET disabled_at=?,disabled_reason=?,updated_at=? WHERE id=?')
          .run(input.disabled ? at : null, input.disabled ? input.reason : null, at, userId);
        if (!changed.changes) throw new AppError(404, 'USER_NOT_FOUND', '账户不存在');
        if (input.disabled)
          sql
            .prepare('UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL')
            .run(at, userId);
        audit(actorId, input.disabled ? 'account.disabled' : 'account.enabled', input.reason, {
          userId,
        });
        return { userId, disabled: input.disabled };
      })
      .immediate();
  }

  function jobs(raw: unknown) {
    const query = adminJobQuerySchema.parse(raw);
    const where = query.status ? 'WHERE j.status=?' : '';
    const args = query.status ? [query.status] : [];
    const total = count(`SELECT COUNT(*) AS n FROM jobs j ${where}`, ...args);
    const items = sql
      .prepare(
        `SELECT j.id,j.operation,j.provider_id AS providerId,j.status,j.stage,j.requested_credits AS requestedCredits,
          j.settled_credits AS settledCredits,j.created_at AS createdAt,j.updated_at AS updatedAt,
          w.name AS workspaceName,u.email AS userEmail,
          (SELECT i.error_message FROM job_items i WHERE i.job_id=j.id AND i.error_message IS NOT NULL ORDER BY i.updated_at DESC LIMIT 1) AS errorMessage
         FROM jobs j JOIN workspaces w ON w.id=j.workspace_id JOIN users u ON u.id=j.user_id
         ${where} ORDER BY j.created_at DESC,j.id LIMIT ? OFFSET ?`,
      )
      .all(...args, query.pageSize, (query.page - 1) * query.pageSize);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  function auditLog(raw: unknown) {
    const query = pageSchema.parse(raw);
    const total = count('SELECT COUNT(*) AS n FROM operator_audit');
    const items = sql
      .prepare(
        `SELECT a.id,a.action,a.reason,a.details_json AS details,a.created_at AS createdAt,u.email AS actorEmail
         FROM operator_audit a JOIN users u ON u.id=a.actor_user_id ORDER BY a.created_at DESC,a.id LIMIT ? OFFSET ?`,
      )
      .all(query.pageSize, (query.page - 1) * query.pageSize);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  /**
   * Close items whose provider outcome is unknown as "not produced": the merchant's
   * reservation is released in full. Successful recoveries with real files are still
   * reconciled inside the workspace by an operator who is a member there.
   */
  function releaseReconciliation(actorId: string, jobId: string, raw: unknown) {
    requireOperator(actorId);
    if (!tasks) throw new AppError(503, 'TASKS_UNAVAILABLE', '任务服务暂不可用');
    const { reason } = adminReleaseSchema.parse(raw);
    return sql
      .transaction(() => {
        const items = sql
          .prepare(
            "SELECT id,workspace_id,user_id,credits,billing_channel FROM job_items WHERE job_id=? AND status='reconciliation_required' ORDER BY item_index",
          )
          .all(jobId) as {
          id: string;
          workspace_id: string;
          user_id: string;
          credits: number;
          billing_channel: 'web' | 'api';
        }[];
        if (!items.length)
          throw new AppError(409, 'RECONCILIATION_STATE', '该任务没有待核对的条目');
        const at = new Date().toISOString();
        for (const item of items) {
          sql
            .prepare(
              "UPDATE job_items SET status='failed',phase='done',lease_owner=NULL,lease_until=NULL,error_message=?,updated_at=? WHERE id=?",
            )
            .run('平台已核对：本次未产出结果，预留积分已全部释放。', at, item.id);
          tasks.credits
            .forChannel(item.billing_channel)
            .finish(
              item.workspace_id,
              item.user_id,
              item.credits,
              jobId,
              item.id,
              false,
              '平台核对未产出，释放预留',
            );
        }
        tasks.refresh(jobId);
        audit(actorId, 'job.reconcile.release', reason, {
          jobId,
          itemIds: items.map((item) => item.id),
        });
        return { jobId, released: items.length };
      })
      .immediate();
  }

  return {
    overview,
    users,
    grantCredits,
    setAccountStatus,
    jobs,
    auditLog,
    releaseReconciliation,
  };
}
export type PlatformAdminService = ReturnType<typeof createPlatformAdminService>;
