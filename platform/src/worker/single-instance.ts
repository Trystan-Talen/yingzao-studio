import { randomUUID } from 'node:crypto';
import { hostname } from 'node:os';
import { dirname } from 'node:path';
import {
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
  closeSync,
} from 'node:fs';

/**
 * One task executor per database. Several executors on one SQLite file race for the write
 * lock, and their busy errors surface as ordinary task failures. A heartbeat file next to
 * the database marks the active executor; a second one waits for it to go stale, then exits.
 * Set ALLOW_MULTIPLE_WORKERS=true only for a deliberate multi-process setup.
 */
const HEARTBEAT_MS = 10_000;
const STALE_MS = 30_000;

interface LockRecord {
  token: string;
  pid: number;
  host: string;
  heartbeatAt: number;
}

function read(path: string): LockRecord | undefined {
  try {
    const value = JSON.parse(readFileSync(path, 'utf8')) as Partial<LockRecord>;
    return typeof value.token === 'string' && typeof value.heartbeatAt === 'number'
      ? (value as LockRecord)
      : undefined;
  } catch {
    return undefined;
  }
}

function alive(record: LockRecord): boolean {
  if (Date.now() - record.heartbeatAt > STALE_MS) return false;
  // Same machine and the process is gone: the lock is stale even if recent.
  if (record.host === hostname() && record.pid !== process.pid) {
    try {
      process.kill(record.pid, 0);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false;
    }
  }
  return true;
}

function write(path: string, record: LockRecord) {
  const temporary = `${path}.${record.token}.tmp`;
  writeFileSync(temporary, JSON.stringify(record));
  renameSync(temporary, path);
}

export async function acquireWorkerLock(
  databasePath: string,
  options: { waitMs?: number; log?: (message: string) => void } = {},
): Promise<{ release: () => void }> {
  const log = options.log ?? ((message: string) => console.warn(message));
  if (process.env.ALLOW_MULTIPLE_WORKERS === 'true') {
    log('已允许多个任务执行器共用数据库（ALLOW_MULTIPLE_WORKERS=true）。');
    return { release: () => {} };
  }
  const path = `${databasePath}.worker.lock`;
  mkdirSync(dirname(path), { recursive: true });
  const record: LockRecord = {
    token: randomUUID(),
    pid: process.pid,
    host: hostname(),
    heartbeatAt: Date.now(),
  };
  const deadline = Date.now() + (options.waitMs ?? 45_000);
  let announced = false;
  for (;;) {
    try {
      closeSync(openSync(path, 'wx'));
      write(path, record);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    const current = read(path);
    if (!current || !alive(current)) {
      // Stale or unreadable: take over, then confirm no other process won the same race.
      write(path, { ...record, heartbeatAt: Date.now() });
      await new Promise((resolve) => setTimeout(resolve, 200));
      if (read(path)?.token === record.token) break;
      continue;
    }
    if (Date.now() >= deadline)
      throw new Error(
        `另一个任务执行器正在使用同一数据库（进程 ${current.pid}，主机 ${current.host}）。请先停止它；确需多个执行器时设置 ALLOW_MULTIPLE_WORKERS=true。`,
      );
    if (!announced) {
      log('检测到另一个任务执行器，等待其退出（最长 45 秒）…');
      announced = true;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  const timer = setInterval(() => {
    const current = read(path);
    if (current && current.token !== record.token) {
      log('任务执行器锁已被其他进程接管；本进程不再更新心跳。');
      clearInterval(timer);
      return;
    }
    try {
      write(path, { ...record, heartbeatAt: Date.now() });
    } catch {
      // A missed heartbeat only lets a later executor take over sooner.
    }
  }, HEARTBEAT_MS);
  timer.unref();
  return {
    release: () => {
      clearInterval(timer);
      if (read(path)?.token === record.token) rmSync(path, { force: true });
    },
  };
}
