/** First-operator setup behind a reverse proxy and on a public origin. */
import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/server/app';
import { loadConfig, type AppConfig } from '../src/server/config';

let directory: string;
let instance: Awaited<ReturnType<typeof createApp>> | undefined;

async function start(overrides: Partial<AppConfig>) {
  directory = await mkdtemp(join(tmpdir(), 'yingzao-operator-setup-'));
  const config: AppConfig = {
    host: '127.0.0.1',
    port: 4312,
    publicOrigin: 'http://127.0.0.1:5174',
    databasePath: join(directory, 'test.sqlite'),
    storageDir: join(directory, 'media'),
    sessionSecret: 'operator-setup-session-secret',
    encryptionKey: 'operator-setup-encryption-key',
    isProduction: false,
    demoMode: false,
    ...overrides,
  };
  instance = await createApp(config, { serveWeb: false });
  return { instance, config };
}
const profile = { email: 'ops@example.com', password: 'OperatorFixture2026!', displayName: '运营' };
afterEach(async () => {
  await instance?.app.close();
  instance = undefined;
  await rm(directory, { recursive: true, force: true });
});

describe('first operator', () => {
  it('is never created through a proxied request, even from loopback', async () => {
    const { instance, config } = await start({});
    const proxied = await instance.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      headers: { origin: config.publicOrigin, 'x-forwarded-for': '203.0.113.9' },
      payload: profile,
    });
    expect(proxied.statusCode).toBe(403);
    expect(proxied.json().error.code).toBe('LOCAL_SETUP_ONLY');
  });

  it('is created once by the server-side CLI on a public origin', async () => {
    const { instance, config } = await start({ publicOrigin: 'https://studio.example.com' });
    const web = await instance.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      headers: { origin: config.publicOrigin },
      payload: profile,
    });
    expect(web.statusCode).toBe(403);
    const created = await instance.services.core.auth.register(profile, { operatorSetup: true });
    // The operator's address is trusted right after the account is committed.
    expect(
      instance.services.db.sqlite
        .prepare('SELECT email_verified FROM users WHERE id=?')
        .get(created.user.id),
    ).toEqual({ email_verified: 1 });
    await expect(
      instance.services.core.auth.register(
        { ...profile, email: 'second@example.com' },
        { operatorSetup: true },
      ),
    ).rejects.toMatchObject({ code: 'OPERATOR_EXISTS' });
  });

  it('trusts only the named proxy for client addresses', () => {
    const base = {
      NODE_ENV: 'test',
      SESSION_SECRET: 'fixture-session',
      ENCRYPTION_KEY: 'fixture-encryption',
    };
    expect(loadConfig({ ...base }).trustProxy).toBe(false);
    expect(loadConfig({ ...base, TRUST_PROXY: 'loopback' }).trustProxy).toEqual(['loopback']);
    expect(loadConfig({ ...base, TRUST_PROXY: '1' }).trustProxy).toBe(1);
    expect(() => loadConfig({ ...base, TRUST_PROXY: 'true' })).toThrow();
  });
});
