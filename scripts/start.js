import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(rootDir);

function needsBuild() {
  const output = path.join(rootDir, 'dist', 'client', 'index.html');
  const outputStat = fs.statSync(output, { throwIfNoEntry: false });
  if (!outputStat) return true;

  const sources = [path.join(rootDir, 'client'), path.join(rootDir, 'vite.config.js')];
  const visit = (target) => {
    const stat = fs.statSync(target, { throwIfNoEntry: false });
    if (!stat) return false;
    if (!stat.isDirectory()) return stat.mtimeMs > outputStat.mtimeMs;
    return fs.readdirSync(target).some((entry) => visit(path.join(target, entry)));
  };
  return sources.some(visit);
}

function npmInvocation(args) {
  const cli = process.env.npm_execpath;
  if (cli && /npm-cli\.(?:js|cjs)$/i.test(cli)) {
    return { command: process.execPath, args: [cli, ...args] };
  }
  const bundled = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  if (fs.existsSync(bundled)) {
    return { command: process.execPath, args: [bundled, ...args] };
  }
  return { command: process.platform === 'win32' ? 'npm.cmd' : 'npm', args };
}

function buildClient() {
  return new Promise((resolve, reject) => {
    const invocation = npmInvocation(['run', 'build']);
    const child = spawn(invocation.command, invocation.args, {
      cwd: rootDir,
      env: { ...process.env, npm_config_update_notifier: 'false' },
      stdio: 'inherit',
      windowsHide: true
    });
    child.once('error', reject);
    child.once('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Client build failed with exit code ${code ?? 'unknown'}.`));
    });
  });
}

async function main() {
  if (needsBuild()) {
    process.stdout.write('Building client...\n');
    await buildClient();
  }
  await import('../server/index.js');
}

main().catch((error) => {
  process.stderr.write(`Startup failed: ${error?.message || 'unknown error'}\n`);
  process.exitCode = 1;
});
