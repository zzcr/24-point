#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';

const REQUIRED_LOCK_FILE = 'pnpm-lock.yaml';
const FORBIDDEN_LOCK_FILES = ['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'bun.lock', 'bun.lockb'];
const HELP = 'This project uses pnpm. Run: pnpm install';

function parseRepoRoot(argv) {
  const flagIndex = argv.indexOf('--repo-root');
  return path.resolve(flagIndex >= 0 ? argv[flagIndex + 1] : process.cwd());
}

function isPnpmInvocation(userAgent, execPath) {
  if (/^pnpm\//i.test(userAgent.trim())) return true;

  const executable = path.basename(execPath).toLowerCase();
  return executable.includes('pnpm');
}

const repoRoot = parseRepoRoot(process.argv.slice(2));
const userAgent = process.env.npm_config_user_agent ?? '';
const execPath = process.env.npm_execpath ?? '';
const problems = [];

if (!isPnpmInvocation(userAgent, execPath)) {
  problems.push(HELP);
}

if (!fs.existsSync(path.join(repoRoot, REQUIRED_LOCK_FILE))) {
  problems.push(`Missing required pnpm lock file: ${REQUIRED_LOCK_FILE}`);
}

for (const lockFile of FORBIDDEN_LOCK_FILES) {
  if (fs.existsSync(path.join(repoRoot, lockFile))) {
    problems.push(`Remove the non-pnpm lock file: ${lockFile}`);
  }
}

if (problems.length > 0) {
  process.stderr.write(`${problems.join('\n')}\n`);
  process.exitCode = 1;
}
