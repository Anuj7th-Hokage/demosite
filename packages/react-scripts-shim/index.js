#!/usr/bin/env node
/**
 * Compatibility shim: some Vercel project settings still run `react-scripts build`.
 * This app is Vite, so map that command to `npm run build` in web/.
 */
const { spawnSync } = require('child_process');
const path = require('path');

const webDir = path.resolve(__dirname, '../../web');
const args = process.argv.slice(2);
const npmArgs = args[0] === 'build' || args.length === 0 ? ['run', 'build'] : args;

const result = spawnSync('npm', npmArgs, {
  cwd: webDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: process.env,
});

process.exit(result.status ?? 1);
