/**
 * Public sign-up email verification and the one-time new-user trial grant.
 * Tokens are random, stored only as SHA-256 hashes, single-use and short-lived.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { DatabaseContext } from '../../db/connection';
import type { AppConfig } from '../../config';
import type { CreditService } from '../../tasks/credits';
import { AppError } from '../../errors';
import { isInstallationOwner } from '../../core/installation-owner';

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const RESEND_INTERVAL_MS = 60 * 1000;
const DAILY_LIMIT = 5;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export interface EmailVerificationMailer {
  enqueueEmailVerification(input: {
    workspaceId: string;
    userId: string;
    verificationId: string;
    email: string;
    url: string;
    expiresAt: string;
  }): { status: string };
}

export function createEmailVerificationService(
  db: DatabaseContext,
  config: AppConfig,
  dependencies: { mail: EmailVerificationMailer; credits: CreditService; now?: () => Date },
) {
  const sql = db.sqlite;
  const clock = dependencies.now ?? (() => new Date());
  const user = (userId: string) =>
    sql.prepare('SELECT id,email,email_verified,created_at FROM users WHERE id=?').get(userId) as
      { id: string; email: string; email_verified: number; created_at: string } | undefined;
  const personalWorkspace = (userId: string) =>
    (
      sql
        .prepare(
          "SELECT w.id FROM workspaces w JOIN memberships m ON m.workspace_id=w.id AND m.user_id=w.created_by WHERE w.created_by=? AND w.kind='personal' AND w.archived_at IS NULL ORDER BY w.created_at,w.id LIMIT 1",
        )
        .get(userId) as { id: string } | undefined
    )?.id;

  /** Sends (or re-sends) a verification link. Returns 'verified' when nothing is needed. */
  function start(userId: string): { status: 'sent' | 'verified' | 'disabled' } {
    const account = user(userId);
    if (!account) throw new AppError(401, 'UNAUTHENTICATED', '请重新登录');
    if (account.email_verified) return { status: 'verified' };
    const workspaceId = personalWorkspace(userId);
    if (!workspaceId) throw new AppError(409, 'WORKSPACE_REQUIRED', '账户缺少个人空间，请联系客服');
    const at = clock();
    const recent = sql
      .prepare(
        'SELECT created_at FROM email_verifications WHERE user_id=? AND created_at>? ORDER BY created_at DESC',
      )
      .all(userId, new Date(at.getTime() - 24 * 60 * 60 * 1000).toISOString()) as {
      created_at: string;
    }[];
    if (recent[0] && at.getTime() - Date.parse(recent[0].created_at) < RESEND_INTERVAL_MS)
      throw new AppError(429, 'VERIFICATION_TOO_SOON', '验证邮件刚刚发出，请 1 分钟后再试');
    if (recent.length >= DAILY_LIMIT)
      throw new AppError(429, 'VERIFICATION_LIMIT', '今天发送次数已达上限，请明天再试或联系客服');
    const token = randomBytes(32).toString('base64url');
    const id = randomUUID();
    const expiresAt = new Date(at.getTime() + TOKEN_TTL_MS).toISOString();
    const url = `${new URL(config.publicOrigin).origin}/auth/verify-email#token=${token}`;
    const result = sql
      .transaction(() => {
        sql
          .prepare('INSERT INTO email_verifications VALUES(?,?,?,?,?,?,NULL)')
          .run(id, userId, account.email, hash(token), at.toISOString(), expiresAt);
        return dependencies.mail.enqueueEmailVerification({
          workspaceId,
          userId,
          verificationId: id,
          email: account.email,
          url,
          expiresAt,
        });
      })
      .immediate();
    return { status: result.status === 'disabled' ? 'disabled' : 'sent' };
  }

  /** Marks an address proven by another channel (an accepted email invitation). */
  function markVerified(userId: string) {
    sql.prepare('UPDATE users SET email_verified=1 WHERE id=?').run(userId);
  }

  /** Grants the trial once, only to accounts created after public sign-up was introduced. */
  function grantTrial(userId: string): number {
    const trial = config.signupTrial;
    if (!config.publicRegistration || !trial?.credits) return 0;
    const account = user(userId);
    const since = sql
      .prepare("SELECT value FROM platform_settings WHERE key='signup_trial_since'")
      .get() as { value: string } | undefined;
    if (!account || !since || account.created_at < since.value) return 0;
    const workspaceId = personalWorkspace(userId);
    if (!workspaceId) return 0;
    const at = clock();
    const inserted = sql
      .prepare('INSERT OR IGNORE INTO signup_trial_grants VALUES(?,?,?,?)')
      .run(userId, workspaceId, trial.credits, at.toISOString());
    if (!inserted.changes) return 0;
    dependencies.credits.grant({
      workspaceId,
      userId,
      eventKey: `signup-trial:${userId}`,
      amount: trial.credits,
      source: 'manual',
      description: '新用户试用积分',
      expiresAt: new Date(at.getTime() + trial.days * 24 * 60 * 60 * 1000).toISOString(),
    });
    return trial.credits;
  }

  function confirm(token: string): { trialCredits: number } {
    if (!/^[A-Za-z0-9_-]{20,100}$/.test(token))
      throw new AppError(400, 'VERIFICATION_INVALID', '验证链接无效，请重新发送验证邮件');
    return sql
      .transaction(() => {
        const at = clock().toISOString();
        const row = sql
          .prepare(
            'SELECT v.id,v.user_id FROM email_verifications v JOIN users u ON u.id=v.user_id WHERE v.token_hash=? AND v.consumed_at IS NULL AND v.expires_at>? AND u.email=v.email',
          )
          .get(hash(token), at) as { id: string; user_id: string } | undefined;
        if (!row)
          throw new AppError(
            400,
            'VERIFICATION_INVALID',
            '验证链接已失效，请登录后重新发送验证邮件',
          );
        sql
          .prepare(
            'UPDATE email_verifications SET consumed_at=? WHERE user_id=? AND consumed_at IS NULL',
          )
          .run(at, row.user_id);
        markVerified(row.user_id);
        return { trialCredits: grantTrial(row.user_id) };
      })
      .immediate();
  }

  /** New accounts: invited or operator addresses are trusted; public sign-ups get a link. */
  function handleRegistered(userId: string, invited: boolean) {
    if (invited || isInstallationOwner(db, userId)) return markVerified(userId);
    if (config.publicRegistration) start(userId);
  }

  return { start, confirm, markVerified, handleRegistered };
}
export type EmailVerificationService = ReturnType<typeof createEmailVerificationService>;
