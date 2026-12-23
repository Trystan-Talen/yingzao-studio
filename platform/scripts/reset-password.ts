/**
 * Reset a local account's password in the real-mode database (var/app.sqlite).
 *   node --import tsx scripts/reset-password.ts [邮箱]
 * The email defaults to the only account when there is just one. The new password comes
 * from RESET_PASSWORD (重置密码.command reads it without echo). A copy of the database is saved under var/backups first.
 */
import { createInterface } from 'node:readline';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import Database from 'better-sqlite3';
import { hashPassword } from '../src/server/core/auth';

function ask(prompt: string, hidden: boolean): Promise<string> {
  return new Promise((done) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    process.stdout.write(prompt);
    if (hidden && process.stdin.isTTY)
      (rl as unknown as { _writeToOutput: (text: string) => void })._writeToOutput = () => {};
    rl.question('', (answer) => {
      if (hidden && process.stdin.isTTY) process.stdout.write('\n');
      rl.close();
      done(answer.trim());
    });
  });
}

async function main() {
  const db = new Database(resolve(process.env.DATABASE_PATH || 'var/app.sqlite'), {
    fileMustExist: true,
  });
  db.pragma('busy_timeout = 10000');
  try {
    const users = db.prepare('SELECT email FROM users ORDER BY created_at').all() as {
      email: string;
    }[];
    console.info(`现有账号：${users.map((user) => user.email).join('、') || '（无）'}`);
    let email = process.argv[2]?.trim().toLowerCase() ?? '';
    if (!email && users.length === 1) email = users[0]!.email;
    if (!email) email = (await ask('要重置的邮箱：', false)).toLowerCase();
    if (!users.some((user) => user.email === email)) throw new Error(`找不到账号 ${email}。`);
    const password = process.env.RESET_PASSWORD ?? '';
    if (password.length < 6 || password.length > 128)
      throw new Error('密码需要 6–128 位，未做任何修改。');
    mkdirSync(resolve('var/backups'), { recursive: true });
    const backupPath = resolve(
      'var/backups',
      `before-password-reset-${new Date().toISOString().replaceAll(':', '-')}.sqlite`,
    );
    await db.backup(backupPath);
    db.prepare(
      'UPDATE users SET password_hash=?, local_password_enabled=1, password_revision=password_revision+1, updated_at=? WHERE email=?',
    ).run(await hashPassword(password), new Date().toISOString(), email);
    console.info(`已重置 ${email} 的密码，请用新密码登录。\n数据库备份：${backupPath}`);
  } finally {
    db.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : '重置密码失败。');
  process.exitCode = 1;
});
