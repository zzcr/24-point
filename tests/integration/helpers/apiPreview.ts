import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';

/** api 模式预览：单独构建 VITE_DATA_MODE=api 到临时目录并起 preview，供同步 E2E 用。 */
export async function startApiPreview(port: number): Promise<{ base: string; stop: () => void }> {
  const outDir = `/tmp/starsprout-api-dist-${port}`;
  if (!fs.existsSync(`${outDir}/index.html`)) {
    execFileSync('node_modules/.bin/vite', ['build', '--outDir', outDir, '--emptyOutDir', '--bypass-lock'], {
      cwd: `${process.cwd()}/packages/web`,
      env: { ...process.env, VITE_DATA_MODE: 'api' },
      stdio: 'pipe',
      timeout: 180_000,
    });
  }
  const proc: ChildProcess = spawn(
    'node_modules/.bin/vite',
    ['preview', '--outDir', outDir, '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'],
    { cwd: `${process.cwd()}/packages/web`, stdio: 'pipe' },
  );
  proc.stderr?.on('data', (d) => process.stderr.write(`[api-preview] ${d}`));
  proc.stdout?.on('data', (d) => process.stderr.write(`[api-preview] ${d}`));
  proc.on('error', (e) => process.stderr.write(`[api-preview] spawn error ${e.message} cwd=${process.cwd()}\n`));
  proc.on('exit', (code) => process.stderr.write(`[api-preview] exit ${code}\n`));
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(base);
      if (res.ok) break;
    } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  return { base, stop: () => proc.kill('SIGTERM') };
}

export const parentSeedScript = () => {
  const now = new Date().toISOString();
  localStorage.setItem('starsprout.account.api.v1', JSON.stringify({
    signedIn: true, authMode: 'parent', accountId: 'acc-1', email: 'p@example.com',
    profile: { id: 'stu-1', nickname: '豆豆', grade: 2, createdAt: now, updatedAt: now, version: 1, avatarId: 'sprout' },
    plan: { id: 'plan-local', studentId: 'stu-1', termLabel: '2026 秋季学期', startDate: '2026-09-01', endDate: '2027-01-31',
      goals: [], weekly: { sessionsPerWeek: 3, minutesPerSession: 20, focusModules: [] }, createdAt: now, updatedAt: now, version: 1 },
  }));
  localStorage.setItem('starsprout.subjects.progress.v1', JSON.stringify({
    chemistry: { correctIds: ['c1'], wrongIds: ['c2'], rounds: 1, answered: 8, correct: 6, lastAt: Date.now() },
  }));
};

export const sessionPayload = () => {
  const now = new Date().toISOString();
  return {
    kind: 'parent', accountId: 'acc-1', email: 'p@example.com', activeProfileId: 'stu-1',
    profiles: [{ id: 'stu-1', accountId: 'acc-1', nickname: '豆豆', avatarId: 'sprout', grade: 2, createdAt: now, updatedAt: now, version: 1 }],
  };
};
