#!/usr/bin/env node

import fs from 'node:fs';

const TYPES = ['build', 'chore', 'ci', 'docs', 'feat', 'fix', 'perf', 'refactor', 'revert', 'style', 'test'];
const SUBJECT_PATTERN = new RegExp(`^(${TYPES.join('|')})(\\([^)]+\\))?!?: .+`);
const GIT_GENERATED = /^(Merge |Revert "|fixup!|squash!|amend!)/;

function diagnose(subject) {
  if (!subject) return '标题为空';
  if (subject !== subject.trimStart()) return 'subject 前面有空格';

  const halfWidthColon = subject.indexOf(':');
  const fullWidthColon = subject.indexOf('：');
  if (fullWidthColon !== -1 && (halfWidthColon === -1 || fullWidthColon < halfWidthColon)) {
    return '分隔用的冒号要写成半角 ":"，后面再跟一个空格';
  }
  if (halfWidthColon === -1) return '缺少 "<type>: " 前缀';

  const type = subject
    .slice(0, halfWidthColon)
    .replace(/\(.*\)/, '')
    .replace(/!$/, '');
  if (TYPES.includes(type)) return '冒号后需要一个空格，再接非空描述';
  if (TYPES.includes(type.toLowerCase())) return `type 用小写：${type} → ${type.toLowerCase()}`;

  return `未知的 type "${type}"`;
}

function reject(label, subject) {
  process.stderr.write(`${label} rejected: ${diagnose(subject)}\n`);
  process.stderr.write(`  your subject: "${subject}"\n`);
  process.stderr.write('  expected:     <type>[(scope)][!]: <description>\n');
  process.stderr.write('  example:      feat(world): 优化移动端章节坞交互\n');
  process.stderr.write(`  types:        ${TYPES.join(' ')}\n`);
  process.exit(1);
}

function readSubjectFromFile(messagePath) {
  if (!fs.existsSync(messagePath)) {
    process.stderr.write(`读不到 commit message 文件: ${messagePath}\n`);
    process.exit(1);
  }

  const lines = fs.readFileSync(messagePath, 'utf8').split('\n');
  for (const line of lines) {
    if (line.trim() && !line.startsWith('#')) return line.trimEnd();
  }
  return '';
}

const [mode] = process.argv.slice(2);
if (!mode) {
  process.stderr.write('用法: check-commit-subject.mjs <commit-msg-file> | --from-stdin\n');
  process.exit(1);
}

if (mode === '--from-stdin') {
  const subject = fs.readFileSync(0, 'utf8').split('\n')[0].trimEnd();
  if (!SUBJECT_PATTERN.test(subject)) reject('PR title', subject);
} else {
  const subject = readSubjectFromFile(mode);
  if (!GIT_GENERATED.test(subject) && !SUBJECT_PATTERN.test(subject)) {
    reject('commit message', subject);
  }
}
