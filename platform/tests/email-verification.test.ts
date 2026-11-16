/** Public sign-up: verification links and the one-time trial grant. No mail leaves the test. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/server/app';
import type { AppConfig } from '../src/server/config';
import { createEmailVerificationService } from '../src/server/auth/email/service';
import { createCreditService } from '../src/server/tasks/credits';

let directory: string;
let instance: Awaited<ReturnType<typeof createApp>>;
let config: AppConfig;

async function start(publicRegistration: boolean) {
  directory = await mkdtemp(join(tmpdir(), 'yingzao-email-verification-'));
  config = {
    host: '127.0.0.1',
    port: 4310,
    publicOrigin: 'http://127.0.0.1:5174',
    databasePath: join(directory, 'test.sqlite'),
    storageDir: join(directory, 'media'),
    sessionSecret: 'verification-session-secret',
    encryptionKey: 'verification-encryption-key',
    isProduction: false,
    demoMode: false,
    publicRegistration,
    signupTrial: { credits: 40, days: 30 },
  };
  instance = await createApp(config, { serveWeb: false });
  await instance.services.core.auth.register({
    email: 'operator@example.local',
    password: 'OperatorFixture2026!',
    displayName: '平台管理员',
  });
}
function register(email: string) {
  return instance.app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    headers: { origin: config.publicOrigin },
    payload: { email, password: 'MerchantFixture2026!', displayName: '商家' },
  });
}
function userRow(email: string) {
  return instance.services.db.sqlite
    .prepare('SELECT id,email_verified FROM users WHERE email=?')
    .get(email) as { id: string; email_verified: number };
}
afterEach(async () => {
  await instance.app.close();
  await rm(directory, { recursive: true, force: true });
});

describe('public sign-up', () => {
  beforeEach(() => start(true));

  it('trusts the operator, leaves self-registered accounts unverified and sends a link', async () => {
    expect(userRow('operator@example.local').email_verified).toBe(1);
    const response = await register('merchant@example.local');
    expect(response.statusCode, response.body).toBe(201);
    expect(response.json().data.user.emailVerified).toBe(false);
    const merchant = userRow('merchant@example.local');
    expect(merchant.email_verified).toBe(0);
    expect(
      instance.services.db.sqlite
        .prepare('SELECT COUNT(*) AS n FROM email_verifications WHERE user_id=?')
        .get(merchant.id),
    ).toEqual({ n: 1 });
    const status = await instance.app.inject({ method: 'GET', url: '/api/v1/auth/status' });
    expect(status.json().data).toMatchObject({ registrationEnabled: true, signupTrialCredits: 40 });
  });

  it('verifies once, grants the trial once and throttles resends', async () => {
    await register('merchant@example.local');
    const merchant = userRow('merchant@example.local');
    let url = '';
    const credits = createCreditService(instance.services.db);
    let clock = Date.now() + 120_000;
    const service = createEmailVerificationService(instance.services.db, config, {
      credits,
      now: () => new Date(clock),
      mail: {
        enqueueEmailVerification: (input) => {
          url = input.url;
          return { status: 'queued' };
        },
      },
    });
    expect(service.start(merchant.id).status).toBe('sent');
    expect(() => service.start(merchant.id)).toThrow(/1 分钟/);
    const token = new URL(url).hash.replace('#token=', '');
    const workspace = instance.services.db.sqlite
      .prepare("SELECT id FROM workspaces WHERE created_by=? AND kind='personal'")
      .get(merchant.id) as { id: string };
    const before = credits.account(workspace.id).balance;
    clock += 1000;
    expect(service.confirm(token).trialCredits).toBe(40);
    expect(credits.account(workspace.id).balance).toBe(before + 40);
    expect(userRow('merchant@example.local').email_verified).toBe(1);
    expect(() => service.confirm(token)).toThrow(/已失效/);
    expect(service.start(merchant.id).status).toBe('verified');
  });

  it('gives no trial to accounts that existed before public sign-up', async () => {
    await register('legacy@example.local');
    const legacy = userRow('legacy@example.local');
    instance.services.db.sqlite
      .prepare("UPDATE users SET created_at='2020-01-01T00:00:00.000Z' WHERE id=?")
      .run(legacy.id);
    let url = '';
    const service = createEmailVerificationService(instance.services.db, config, {
      credits: createCreditService(instance.services.db),
      now: () => new Date(Date.now() + 120_000),
      mail: {
        enqueueEmailVerification: (input) => {
          url = input.url;
          return { status: 'queued' };
        },
      },
    });
    service.start(legacy.id);
    expect(service.confirm(new URL(url).hash.replace('#token=', '')).trialCredits).toBe(0);
  });
});

describe('closed registration', () => {
  beforeEach(() => start(false));

  it('rejects self-registration after the operator account exists', async () => {
    const response = await register('merchant@example.local');
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('REGISTRATION_CLOSED');
  });
});
