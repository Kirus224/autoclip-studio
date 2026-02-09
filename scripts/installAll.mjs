import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const root = path.resolve(__dirname, '..');

const run = (cmd, args, opts) =>
  new Promise((resolve, reject) => {
    const child =
      process.platform === 'win32'
        ? spawn('cmd.exe', ['/d', '/s', '/c', cmd, ...args], { stdio: 'inherit', ...opts })
        : spawn(cmd, args, { stdio: 'inherit', ...opts });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} failed with code ${code}`));
    });
  });

const main = async () => {
  console.log('[install] frontend deps');
  await run('npm', ['install'], { cwd: root });

  console.log('[install] backend deps');
  await run('npm', ['install'], { cwd: path.join(root, 'backend') });
};

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
