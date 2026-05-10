#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const env = { ...process.env, DATABASE_URL: ':memory:' };
const child = spawn('pnpm', ['--filter', '@agentlab/api', 'start'], {
  cwd: root,
  env,
  stdio: 'inherit',
});
child.on('exit', (code) => process.exit(code ?? 0));
