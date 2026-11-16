/**
 * Create the platform operator (the first account) on a server whose public origin
 * is not loopback, without opening web registration. Run once, on the server:
 *   pnpm create-operator admin@example.com "平台管理员"
 * The password is read from the terminal without echo (or from stdin when piped).
 */
import { createInterface } from 'node:readline';
import { loadConfig } from '../src/server/config';
import { createServices } from '../src/server/app';
import { closeDatabase } from '../src/server/db/connection';

const help =
  '用法：pnpm create-operator <邮箱> [显示名称]\n只能在全新安装上执行一次；密码在终端中输入，不会回显。';

function readPassword(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const tty = process.stdin.isTTY;
    if (tty) {
      process.stdout.write(prompt);
      (rl as unknown as { _writeToOutput: (text: string) => void })._writeToOutput = () => {};
    }
    rl.question(tty ? '' : prompt, (answer) => {
      if (tty) process.stdout.write('\n');
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  const [email, displayName = '平台管理员', ...rest] = process.argv.slice(2);
  if (!email || email === '--help' || rest.length) {
    console.info(help);
    if (email !== '--help') process.exitCode = 1;
    return;
  }
  const password = await readPassword('设置管理员密码（至少 12 位）：');
  if (process.stdin.isTTY && (await readPassword('再次输入密码：')) !== password)
    throw new Error('两次输入的密码不一致。');
  const services = createServices(loadConfig());
  try {
    const { user } = await services.core.auth.register(
      { email, password, displayName },
      { operatorSetup: true },
    );
    console.info(`已创建平台管理员 ${user.email}。请用此账户登录，进入“平台后台”配置模型服务。`);
  } finally {
    closeDatabase(services.db);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : '创建管理员失败。');
  process.exitCode = 1;
});
