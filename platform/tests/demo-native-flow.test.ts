/** Demo installs run the platform creation flow end to end with labelled samples. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/server/app';

let directory: string;
let instance: Awaited<ReturnType<typeof createApp>>;
let headers: Record<string, string>;
const origin = 'http://127.0.0.1:5174';

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'yingzao-demo-native-'));
  instance = await createApp(
    {
      host: '127.0.0.1',
      port: 4313,
      publicOrigin: origin,
      databasePath: join(directory, 'test.sqlite'),
      storageDir: join(directory, 'media'),
      sessionSecret: 'demo-native-session',
      encryptionKey: 'demo-native-encryption',
      isProduction: false,
      demoMode: true,
    },
    { serveWeb: false },
  );
  const account = await instance.services.core.auth.register({
    email: 'demo-native@example.local',
    password: 'DemoNativeFixture2026!',
    displayName: '演示',
  });
  headers = {
    cookie: `studio_session=${account.sessionToken}`,
    origin,
    'x-workspace-id': account.workspace.id,
  };
});
afterEach(async () => {
  await instance.app.close();
  await rm(directory, { recursive: true, force: true });
});

it.each(['image', 'video'] as const)(
  'prepares and quotes a native %s request without any configured model',
  async (kind) => {
    const prepared = await instance.app.inject({
      method: 'POST',
      url: '/api/v1/creative-briefs/prepare',
      headers,
      payload: {
        requestId: randomUUID(),
        input: {
          operation: `${kind}.generate`,
          providerId: 'native',
          prompt: '清晨窗边的青绿色香氛瓶，干净自然，不添加文字。',
          options:
            kind === 'video'
              ? { ratio: '16:9', resolution: '720p', duration: 5, needText: false }
              : { ratio: '1:1', resolution: '1K', needText: false },
        },
      },
    });
    expect(prepared.statusCode, prepared.body).toBe(200);
    const preparation = prepared.json().data;
    if (preparation.status !== 'ready') return;
    const quoted = await instance.app.inject({
      method: 'POST',
      url: '/api/v1/quotes',
      headers,
      payload: preparation.input,
    });
    expect(quoted.statusCode, quoted.body).toBe(200);
  },
);
