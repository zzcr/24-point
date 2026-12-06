import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const script = path.join('scripts', 'verify-package-manager.mjs');

let tempRoot: string | undefined;

afterEach(() => {
  if (!tempRoot) return;
  fs.rmSync(tempRoot, { recursive: true, force: true });
  tempRoot = undefined;
});

function makeFixture() {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'package-manager-'));
  fs.writeFileSync(path.join(tempRoot, 'pnpm-lock.yaml'), 'lockfileVersion: 9.0\n');
  return tempRoot;
}

function runChecker(root: string, env: Record<string, string>) {
  const result = spawnSync('node', [script, '--repo-root', root], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      npm_config_user_agent: '',
      npm_execpath: '',
      ...env,
    },
  });

  return {
    status: result.status,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  };
}

it('accepts pnpm as the package manager', () => {
  const result = runChecker(makeFixture(), {
    npm_config_user_agent: 'pnpm/10.25.0 npm/? node/v24.12.0',
  });

  expect(result.status).toBe(0);
  expect(result.output).not.toContain('This project uses pnpm');
});

it('rejects npm and points to the pnpm install command', () => {
  const result = runChecker(makeFixture(), {
    npm_config_user_agent: 'npm/11.0.0 node/v24.12.0',
    npm_execpath: '/usr/local/lib/node_modules/npm/bin/npm-cli.js',
  });

  expect(result.status).toBe(1);
  expect(result.output).toContain('This project uses pnpm. Run: pnpm install');
});

it('rejects yarn and bun', () => {
  for (const userAgent of ['yarn/4.0.0 npm/? node/v24.12.0', 'bun/1.0.0 npm/? node/v24.12.0']) {
    const result = runChecker(makeFixture(), {
      npm_config_user_agent: userAgent,
    });

    expect(result.status).toBe(1);
    expect(result.output).toContain('This project uses pnpm. Run: pnpm install');
  }
});

it('rejects other package manager lock files', () => {
  for (const lockFile of ['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'bun.lock', 'bun.lockb']) {
    const root = makeFixture();
    fs.writeFileSync(path.join(root, lockFile), '{}\n');

    const result = runChecker(root, {
      npm_config_user_agent: 'pnpm/10.25.0 npm/? node/v24.12.0',
    });

    expect(result.status).toBe(1);
    expect(result.output).toContain(lockFile);
  }
});

it('does not treat the skills lock file as a package manager lock file', () => {
  const root = makeFixture();
  fs.writeFileSync(path.join(root, 'skills-lock.json'), '{"skills":{}}\n');

  const result = runChecker(root, {
    npm_config_user_agent: 'pnpm/10.25.0 npm/? node/v24.12.0',
  });

  expect(result.status).toBe(0);
});
