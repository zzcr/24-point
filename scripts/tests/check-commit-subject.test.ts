import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const checker = '.github/scripts/check-commit-subject.mjs';

const cases = [
  { name: 'plain subject', subject: 'feat: 支持随机题库', file: 0, stdin: 0 },
  { name: 'subject with scope', subject: 'fix(storage): 修复收藏写入', file: 0, stdin: 0 },
  { name: 'breaking change marker', subject: 'feat(ui)!: 调整按钮结构', file: 0, stdin: 0 },
  { name: 'unknown type', subject: 'update: 调整标题', file: 1, stdin: 1, stderr: '未知的 type "update"' },
  { name: 'missing colon', subject: 'feat 新增页面', file: 1, stdin: 1, stderr: '缺少 "<type>: " 前缀' },
  { name: 'full-width colon', subject: 'feat：新增页面', file: 1, stdin: 1, stderr: '半角' },
  { name: 'no space after colon', subject: 'feat:新增页面', file: 1, stdin: 1, stderr: '需要一个空格' },
  { name: 'leading whitespace', subject: ' feat: 新增页面', file: 1, stdin: 1, stderr: '前面有空格' },
  { name: 'capitalized type', subject: 'Fix: 修复页面', file: 1, stdin: 1, stderr: 'type 用小写' },
  {
    name: 'comment-only message file',
    subject: '',
    messageFile: '# comment\n\n# another comment\n',
    file: 1,
    stdin: 1,
    stderr: '标题为空',
  },
  {
    name: 'git-generated merge message',
    subject: 'Merge pull request #1 from feature/example',
    file: 0,
    stdin: 1,
    gitGenerated: true,
  },
];

let tempDir: string;

beforeAll(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'commit-subject-'));
});

afterAll(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

function runChecker(args: string[], input?: string) {
  return spawnSync('node', [checker, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    input,
  });
}

it.each(cases)('$name', (testCase) => {
  if (!testCase.gitGenerated) {
    expect(testCase.file, 'file and stdin modes should agree').toBe(testCase.stdin);
  }

  const messagePath = path.join(tempDir, 'COMMIT_EDITMSG');
  fs.writeFileSync(messagePath, testCase.messageFile ?? `${testCase.subject}\n\nbody\n`);

  const results = [
    { mode: 'file', expected: testCase.file, result: runChecker([messagePath]) },
    {
      mode: 'stdin',
      expected: testCase.stdin,
      result: runChecker(['--from-stdin'], testCase.subject),
    },
  ];

  for (const { mode, expected, result } of results) {
    expect(result.status, `${mode}: ${result.stderr}`).toBe(expected);
    if (result.status !== expected) continue;
    if (testCase.stderr) expect(result.stderr).toContain(testCase.stderr);
  }
});
