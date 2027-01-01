import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const projectDir = fileURLToPath(new URL('../', import.meta.url));
const children = [
  spawn(process.execPath, ['--watch', 'server/index.js'], {
    cwd: projectDir,
    stdio: 'inherit'
  }),
  spawn(process.execPath, [
    resolve(projectDir, 'node_modules/vite/bin/vite.js'),
    ...process.argv.slice(2)
  ], {
    cwd: projectDir,
    stdio: 'inherit'
  })
];

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}

for (const child of children) {
  child.on('error', error => {
    console.error('Unable to start development service:', error.message);
    stop(1);
  });
  child.on('exit', code => {
    if (!stopping) {
      console.error('A development service stopped.');
      stop(code ?? 1);
    }
  });
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
