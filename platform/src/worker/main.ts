import { loadConfig } from '../server/config';
import { createServices } from '../server/app';
import { closeDatabase } from '../server/db/connection';
import { createWorker } from './runner';
import { createMailWorker } from '../server/notifications';
import { acquireWorkerLock } from './single-instance';
const config = loadConfig();
let lock: Awaited<ReturnType<typeof acquireWorkerLock>>;
try {
  lock = await acquireWorkerLock(config.databasePath);
} catch (error) {
  console.error(error instanceof Error ? error.message : '任务执行器锁获取失败。');
  process.exit(1);
}
const services = createServices(config);
const worker = createWorker(services);
const mailWorker = createMailWorker(services.mail);
const accountMailWorker = createMailWorker(services.passwordRecovery.mail);
let stopping = false;
const timer = setInterval(() => {
  if (!stopping) {
    void worker.tick().catch((error) => {
      console.error('Worker tick failed:', error instanceof Error ? error.message : 'unknown');
    });
    void mailWorker.tick().catch(() => {
      console.error('Mail worker tick failed; inspect protected outbox status.');
    });
    void accountMailWorker.tick().catch(() => {
      console.error('Account mail worker tick failed; inspect protected queue status.');
    });
    void services.identities.sms.tick().catch(() => {
      console.error('SMS worker tick failed; inspect protected queue status.');
    });
  }
}, 1500);
await worker.tick();
await mailWorker.tick();
await accountMailWorker.tick();
await services.identities.sms.tick();
console.info('映造任务执行器已启动');
for (const signal of ['SIGTERM', 'SIGINT'] as const)
  process.once(signal, () => {
    stopping = true;
    clearInterval(timer);
    void Promise.all([
      worker.stop(),
      mailWorker.stop(),
      accountMailWorker.stop(),
      services.identities.sms.stop(),
    ]).then(() => {
      lock.release();
      closeDatabase(services.db);
      process.exit(0);
    });
  });
