/** Operator console: access control, audited credit grants and account suspension. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/server/app';
import type { AppConfig } from '../src/server/config';

let directory: string;
let instance: Awaited<ReturnType<typeof createApp>>;
let config: AppConfig;
let operatorCookie: string;
let merchant: { id: string; cookie: string };
const password = 'AdminFixture2026!';

async function register(email: string) {
  const response = await instance.app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    headers: { origin: config.publicOrigin },
    payload: { email, password, displayName: email.split('@')[0] },
  });
  expect(response.statusCode, response.body).toBe(201);
  return {
    id: response.json().data.user.id as string,
    cookie: String(response.headers['set-cookie']).split(';')[0]!,
  };
}
function call(method: 'GET' | 'POST' | 'PUT', url: string, cookie: string, payload?: object) {
  return instance.app.inject({
    method,
    url,
    headers: { origin: config.publicOrigin, cookie },
    ...(payload ? { payload } : {}),
  });
}

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'yingzao-platform-admin-'));
  config = {
    host: '127.0.0.1',
    port: 4311,
    publicOrigin: 'http://127.0.0.1:5174',
    databasePath: join(directory, 'test.sqlite'),
    storageDir: join(directory, 'media'),
    sessionSecret: 'platform-admin-session-secret',
    encryptionKey: 'platform-admin-encryption-key',
    isProduction: false,
    demoMode: false,
    publicRegistration: true,
    signupTrial: { credits: 0, days: 30 },
  };
  instance = await createApp(config, { serveWeb: false });
  operatorCookie = (await register('operator@example.local')).cookie;
  merchant = await register('merchant@example.local');
});
afterEach(async () => {
  await instance.app.close();
  await rm(directory, { recursive: true, force: true });
});

describe('platform admin console', () => {
  it('is limited to the operator session', async () => {
    expect((await call('GET', '/api/v1/admin/overview', '')).statusCode).toBe(401);
    const denied = await call('GET', '/api/v1/admin/users', merchant.cookie);
    expect(denied.statusCode).toBe(403);
    expect(denied.json().error.code).toBe('PLATFORM_ADMIN_REQUIRED');
    const me = await call('GET', '/api/v1/auth/me', merchant.cookie);
    expect(me.json().data.platformAdmin).toBeFalsy();

    const overview = await call('GET', '/api/v1/admin/overview', operatorCookie);
    expect(overview.statusCode, overview.body).toBe(200);
    expect(overview.json().data.users).toMatchObject({ total: 2, disabled: 0 });
    const users = await call('GET', '/api/v1/admin/users?q=merchant', operatorCookie);
    expect(users.json().data).toMatchObject({ total: 1 });
    expect(users.json().data.items[0]).toMatchObject({ id: merchant.id, platformAdmin: false });
  });

  it('grants credits into the personal workspace and records the reason', async () => {
    const short = await call('POST', `/api/v1/admin/users/${merchant.id}/credits`, operatorCookie, {
      amount: 100,
      reason: '短',
    });
    expect(short.statusCode).toBe(400);
    const granted = await call(
      'POST',
      `/api/v1/admin/users/${merchant.id}/credits`,
      operatorCookie,
      { amount: 100, expiresInDays: 30, reason: '线下付款补发积分' },
    );
    expect(granted.statusCode, granted.body).toBe(201);
    const users = await call('GET', '/api/v1/admin/users?q=merchant', operatorCookie);
    expect(users.json().data.items[0].balance).toBe(100);
    const audit = await call('GET', '/api/v1/admin/audit', operatorCookie);
    expect(audit.json().data.items.map((item: { reason: string }) => item.reason)).toContain(
      '线下付款补发积分',
    );
    const forbidden = await call(
      'POST',
      `/api/v1/admin/users/${merchant.id}/credits`,
      merchant.cookie,
      { amount: 100, reason: '自己给自己加积分' },
    );
    expect(forbidden.statusCode).toBe(403);
  });

  it('suspends an account: sessions end, login is refused, and it can be restored', async () => {
    const operator = instance.services.db.sqlite
      .prepare('SELECT id FROM users WHERE email=?')
      .get('operator@example.local') as { id: string };
    const self = await call('PUT', `/api/v1/admin/users/${operator.id}/status`, operatorCookie, {
      disabled: true,
      reason: '误操作测试用例',
    });
    expect(self.json().error.code).toBe('OPERATOR_PROTECTED');

    const disabled = await call(
      'PUT',
      `/api/v1/admin/users/${merchant.id}/status`,
      operatorCookie,
      {
        disabled: true,
        reason: '违反服务条款被停用',
      },
    );
    expect(disabled.statusCode, disabled.body).toBe(200);
    expect((await call('GET', '/api/v1/auth/me', merchant.cookie)).statusCode).toBe(401);
    const login = await instance.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      headers: { origin: config.publicOrigin },
      payload: { email: 'merchant@example.local', password },
    });
    expect(login.statusCode).toBe(403);
    expect(login.json().error.code).toBe('ACCOUNT_DISABLED');

    await call('PUT', `/api/v1/admin/users/${merchant.id}/status`, operatorCookie, {
      disabled: false,
      reason: '申诉通过恢复账户',
    });
    const restored = await instance.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      headers: { origin: config.publicOrigin },
      payload: { email: 'merchant@example.local', password },
    });
    expect(restored.statusCode, restored.body).toBe(200);
    const actions = (await call('GET', '/api/v1/admin/audit', operatorCookie))
      .json()
      .data.items.map((item: { action: string }) => item.action);
    expect(actions).toEqual(expect.arrayContaining(['account.disabled', 'account.enabled']));
  });

  it('releases a held job back to the merchant and hides provider internals from them', async () => {
    const { db, credits } = instance.services;
    const sql = db.sqlite;
    await call('POST', `/api/v1/admin/users/${merchant.id}/credits`, operatorCookie, {
      amount: 20,
      reason: '核对流程测试积分',
    });
    const wid = (
      sql
        .prepare("SELECT id FROM workspaces WHERE created_by=? AND kind='personal'")
        .get(merchant.id) as { id: string }
    ).id;
    const jobId = randomUUID(),
      itemId = randomUUID(),
      at = new Date().toISOString();
    sql
      .prepare(
        "INSERT INTO jobs(id,workspace_id,user_id,operation,provider_id,prompt,input_json,input_hash,request_id,pricing_version,status,stage,requested_credits,settled_credits,created_at,updated_at) VALUES(?,?,?,'image-cutout','studio','','{}','fixture',?,'fixture','reconciliation_required','等待平台核对结果',8,0,?,?)",
      )
      .run(jobId, wid, merchant.id, randomUUID(), at, at);
    sql
      .prepare(
        "INSERT INTO job_items(id,job_id,workspace_id,user_id,item_index,input_json,status,phase,credits,next_attempt_at,created_at,updated_at) VALUES(?,?,?,?,0,'{}','reconciliation_required','polling',8,?,?,?)",
      )
      .run(itemId, jobId, wid, merchant.id, at, at, at);
    credits.reserve(wid, merchant.id, 8, jobId, itemId);
    expect(credits.account(wid)).toMatchObject({ balance: 20, reserved: 8 });

    const merchantHeaders = { 'x-workspace-id': wid };
    const logs = await instance.app.inject({
      method: 'GET',
      url: `/api/v1/jobs/${jobId}/execution-logs`,
      headers: { origin: config.publicOrigin, cookie: merchant.cookie, ...merchantHeaders },
    });
    expect(logs.statusCode).toBe(403);

    const denied = await call('POST', `/api/v1/admin/jobs/${jobId}/release`, merchant.cookie, {
      reason: '商家自己释放积分',
    });
    expect(denied.statusCode).toBe(403);
    const released = await call('POST', `/api/v1/admin/jobs/${jobId}/release`, operatorCookie, {
      reason: '服务商后台查询无此任务产出',
    });
    expect(released.statusCode, released.body).toBe(200);
    expect(released.json().data).toEqual({ jobId, released: 1 });
    expect(credits.account(wid)).toMatchObject({ balance: 20, reserved: 0 });
    expect(sql.prepare('SELECT status FROM jobs WHERE id=?').get(jobId)).toEqual({
      status: 'failed',
    });
    const again = await call('POST', `/api/v1/admin/jobs/${jobId}/release`, operatorCookie, {
      reason: '重复提交同一核对',
    });
    expect(again.json().error.code).toBe('RECONCILIATION_STATE');
  });
});
