const { existsSync } = require('node:fs');
const { delimiter, dirname, join } = require('node:path');
const { spawn } = require('node:child_process');

const args = process.argv.slice(2);
const env = { ...process.env };

function prependPathEntries(environment, entries) {
  const pathKeys = Object.keys(environment).filter((key) => key.toLowerCase() === 'path');
  const existingPath = pathKeys.map((key) => environment[key]).filter(Boolean).join(delimiter);
  for (const key of pathKeys) {
    delete environment[key];
  }

  const cleanEntries = entries.filter(Boolean);
  const pathKey = process.platform === 'win32' ? 'Path' : 'PATH';
  environment[pathKey] = [...cleanEntries, existingPath].filter(Boolean).join(delimiter);
}

const cargoBin = process.env.USERPROFILE
  ? join(process.env.USERPROFILE, '.cargo', 'bin')
  : null;

const nodeBin = dirname(process.execPath);
const pathEntries = [
  cargoBin && existsSync(join(cargoBin, 'cargo.exe')) ? cargoBin : null,
  existsSync(join(nodeBin, process.platform === 'win32' ? 'corepack.cmd' : 'corepack')) ? nodeBin : null,
];

prependPathEntries(env, pathEntries);

let tauriScript;
try {
  tauriScript = require.resolve('@tauri-apps/cli/tauri.js', { paths: [process.cwd()] });
} catch {
  console.error('Failed to find @tauri-apps/cli. Run pnpm install from the repo root.');
  process.exit(1);
}

const child = spawn(process.execPath, [tauriScript, ...args], {
  env,
  stdio: 'inherit',
});

child.on('error', (error) => {
  console.error(`Failed to start Tauri CLI: ${error.message}`);
  if (cargoBin && !existsSync(join(cargoBin, 'cargo.exe'))) {
    console.error(`Cargo was not found at ${cargoBin}. Install Rust or restart your terminal after rustup setup.`);
  }
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
