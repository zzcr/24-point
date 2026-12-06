#!/usr/bin/env node

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const CANONICAL_SKILLS_DIR = 'skills';
const DISTRIBUTED_SKILLS_DIR = path.join('.agents', 'skills');
const CLAUDE_SKILLS_DIR = path.join('.claude', 'skills');
const LOCAL_BACKUP_SUFFIX = '-local-backup';
const LOCK_FILE = 'skills-lock.json';
const CLI_PACKAGE = 'skills';
const RERUN_COMMAND = 'pnpm run skills:sync';
const REQUIRED_FRONTMATTER_FIELDS = ['name', 'description'];
const DEFAULT_CLONE_TIMEOUT_MS = 300_000;
const CLONE_TIMEOUT_ENV = 'SKILLS_CLONE_TIMEOUT_MS';

function warn(message) {
  process.stderr.write(`[skills] ${message}\n`);
}

function parseRepoRoot(argv) {
  const flagIndex = argv.indexOf('--repo-root');
  return path.resolve(flagIndex >= 0 ? argv[flagIndex + 1] : process.cwd());
}

function listDirNames(dir) {
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
      .map((entry) => entry.name)
      .sort();
  } catch {
    return [];
  }
}

function safeLstat(target) {
  try {
    return fs.lstatSync(target);
  } catch {
    return null;
  }
}

function linkDir(target, linkPath) {
  if (process.platform === 'win32') {
    fs.symlinkSync(target, linkPath, 'junction');
    return;
  }

  fs.symlinkSync(path.relative(path.dirname(linkPath), target), linkPath, 'dir');
}

function pointsAt(linkPath, target) {
  try {
    return fs.lstatSync(linkPath).isSymbolicLink() && fs.realpathSync(linkPath) === fs.realpathSync(target);
  } catch {
    return false;
  }
}

function unlinkDir(linkPath) {
  if (process.platform === 'win32') {
    fs.rmSync(linkPath, { recursive: true, force: true });
    return;
  }

  fs.unlinkSync(linkPath);
}

function relinkDir(target, linkPath) {
  if (pointsAt(linkPath, target)) return true;

  const existing = safeLstat(linkPath);
  if (existing && !existing.isSymbolicLink()) return false;

  if (existing) unlinkDir(linkPath);
  linkDir(target, linkPath);
  return true;
}

function readDeclaredExternalNames(repoRoot) {
  const lockPath = path.join(repoRoot, LOCK_FILE);
  if (!fs.existsSync(lockPath)) return null;

  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  return new Set(Object.keys(lock.skills ?? {}));
}

function readDeclaredCliRange(repoRoot) {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
    return manifest.devDependencies?.[CLI_PACKAGE] ?? manifest.dependencies?.[CLI_PACKAGE] ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

function resolveCli(repoRoot) {
  const requireFromRepo = createRequire(path.join(repoRoot, 'package.json'));
  const manifestPath = requireFromRepo.resolve(`${CLI_PACKAGE}/package.json`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const bin = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin?.[CLI_PACKAGE];
  if (!bin) throw new Error(`${CLI_PACKAGE} exposes no "${CLI_PACKAGE}" bin`);

  return {
    binPath: path.join(path.dirname(manifestPath), bin),
    version: manifest.version,
  };
}

function restoredExternalNames(repoRoot, declaredNames) {
  if (!declaredNames) return [];

  const restoreDir = path.join(repoRoot, DISTRIBUTED_SKILLS_DIR);
  const restored = listDirNames(restoreDir).filter((name) => {
    const stats = safeLstat(path.join(restoreDir, name));
    return stats !== null && !stats.isSymbolicLink();
  });

  return [...declaredNames].filter((name) => !restored.includes(name));
}

function restoreTimeoutMs(declaredCount) {
  const configured = Number.parseInt(process.env[CLONE_TIMEOUT_ENV] ?? '', 10);
  const cloneBudget = Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_CLONE_TIMEOUT_MS;
  return cloneBudget * (declaredCount + 1);
}

function restoreExternalSkills(repoRoot, declaredNames) {
  if (!fs.existsSync(path.join(repoRoot, LOCK_FILE)) || process.env.CI) return;

  let cli;
  try {
    cli = resolveCli(repoRoot);
  } catch {
    warn(
      `cannot run ${CLI_PACKAGE} (declared as ${readDeclaredCliRange(repoRoot)}); ` +
        `external skills were not restored. Retry with: ${RERUN_COMMAND}`,
    );
    return;
  }

  const timeoutMs = restoreTimeoutMs(declaredNames?.size ?? 1);
  const result = spawnSync(process.execPath, [cli.binPath, 'experimental_install'], {
    cwd: repoRoot,
    encoding: 'utf8',
    timeout: timeoutMs,
  });
  const missing = restoredExternalNames(repoRoot, declaredNames);

  if (result.status === 0 && missing.length === 0) return;

  if (result.stdout) process.stderr.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);

  if (result.error?.code === 'ETIMEDOUT') {
    warn(
      `restoring external skills timed out after ${Math.round(timeoutMs / 1000)}s; ` +
        `raise ${CLONE_TIMEOUT_ENV} for a slow network. Retry with: ${RERUN_COMMAND}`,
    );
  } else if (result.status !== 0) {
    warn(
      `restoring external skills failed with ${CLI_PACKAGE}@${cli.version}; ` +
        `the generated skills may be incomplete. Retry with: ${RERUN_COMMAND}`,
    );
  }

  if (missing.length > 0) {
    warn(
      `${LOCK_FILE} declares ${missing.join(', ')}, which ${DISTRIBUTED_SKILLS_DIR} does not hold ` +
        `after the restore. Retry with: ${RERUN_COMMAND}`,
    );
  }
}

function materialiseProjectSkills(repoRoot) {
  const canonicalDir = path.join(repoRoot, CANONICAL_SKILLS_DIR);
  const distributedDir = path.join(repoRoot, DISTRIBUTED_SKILLS_DIR);
  const names = listDirNames(canonicalDir);
  if (names.length === 0) return;

  fs.mkdirSync(distributedDir, { recursive: true });

  for (const name of names) {
    const target = path.join(canonicalDir, name);
    const linkPath = path.join(distributedDir, name);

    if (relinkDir(target, linkPath)) continue;

    warn(
      `name collision on "${name}": an external skill already uses that name, ` +
        `so ${path.join(CANONICAL_SKILLS_DIR, name)} is not published. Rename one of them.`,
    );
  }
}

function pruneUndeclaredSkills(repoRoot, declaredExternalNames) {
  const distributedDir = path.join(repoRoot, DISTRIBUTED_SKILLS_DIR);

  for (const name of listDirNames(distributedDir)) {
    const entryPath = path.join(distributedDir, name);

    if (safeLstat(entryPath)?.isSymbolicLink()) {
      if (!fs.existsSync(entryPath)) unlinkDir(entryPath);
      continue;
    }

    if (!declaredExternalNames || declaredExternalNames.has(name)) continue;
    if (declaredExternalNames.size === 0) {
      warn(`${LOCK_FILE} declares no skills, so ${path.join(DISTRIBUTED_SKILLS_DIR, name)} was kept.`);
      continue;
    }

    warn(`${LOCK_FILE} no longer declares "${name}", so the restored copy was removed.`);
    fs.rmSync(entryPath, { recursive: true, force: true });
  }
}

function archiveLocalContent(agentTargetDir, name) {
  const backupDir = `${agentTargetDir}${LOCAL_BACKUP_SUFFIX}`;
  fs.mkdirSync(backupDir, { recursive: true });

  const archivePath = path.join(backupDir, `${name}.${Date.now()}`);
  fs.renameSync(path.join(agentTargetDir, name), archivePath);
  return archivePath;
}

function syncClaudeSkills(repoRoot) {
  const distributedDir = path.join(repoRoot, DISTRIBUTED_SKILLS_DIR);
  const claudeDir = path.join(repoRoot, CLAUDE_SKILLS_DIR);
  const names = listDirNames(distributedDir);
  if (names.length === 0 && !fs.existsSync(claudeDir)) return;

  fs.mkdirSync(claudeDir, { recursive: true });

  for (const name of names) {
    const target = path.join(distributedDir, name);
    const linkPath = path.join(claudeDir, name);
    if (relinkDir(target, linkPath)) continue;

    const archivePath = archiveLocalContent(claudeDir, name);
    linkDir(target, linkPath);
    warn(
      `${path.join(CLAUDE_SKILLS_DIR, name)} was not generated by this script, so it was moved to ` +
        `${path.relative(repoRoot, archivePath)}. Personal skills belong in ~/.claude/skills.`,
    );
  }

  const expected = new Set(names);
  for (const name of listDirNames(claudeDir)) {
    if (expected.has(name)) continue;

    const entryPath = path.join(claudeDir, name);
    if (safeLstat(entryPath)?.isSymbolicLink()) {
      unlinkDir(entryPath);
      continue;
    }

    warn(`${path.join(CLAUDE_SKILLS_DIR, name)} is real local content; leaving it in place.`);
  }
}

function readFrontmatter(skillMarkdownPath) {
  let contents;
  try {
    contents = fs.readFileSync(skillMarkdownPath, 'utf8');
  } catch {
    return null;
  }

  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(contents);
  if (!match) return null;

  const lines = match[1].split(/\r?\n/);
  const fields = {};
  for (let index = 0; index < lines.length; index += 1) {
    const pair = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(lines[index]);
    if (!pair) continue;

    const inline = pair[2].trim();
    const parts = /^[|>][\d+-]*$/.test(inline) ? [] : [inline];
    while (index + 1 < lines.length && /^[ \t]+\S/.test(lines[index + 1])) {
      index += 1;
      parts.push(lines[index].trim());
    }
    fields[pair[1]] = parts.join(' ').trim();
  }

  return fields;
}

function reportFrontmatterProblems(repoRoot) {
  const distributedDir = path.join(repoRoot, DISTRIBUTED_SKILLS_DIR);
  for (const name of listDirNames(distributedDir)) {
    const frontmatter = readFrontmatter(path.join(distributedDir, name, 'SKILL.md'));
    if (frontmatter === null) {
      warn(`skill "${name}" has no readable SKILL.md frontmatter; agents will ignore it.`);
      continue;
    }

    const missing = REQUIRED_FRONTMATTER_FIELDS.filter((field) => !frontmatter[field]);
    if (missing.length > 0) {
      warn(`skill "${name}" is missing frontmatter field(s) ${missing.join(', ')}.`);
    }
  }
}

function reportShadowedSkills(repoRoot) {
  const claudeHome = process.env.CLAUDE_CONFIG_DIR?.trim() || path.join(os.homedir(), '.claude');
  const personalSkillsDir = path.join(claudeHome, 'skills');
  const personalNames = new Set(listDirNames(personalSkillsDir));

  for (const name of listDirNames(path.join(repoRoot, DISTRIBUTED_SKILLS_DIR))) {
    if (!personalNames.has(name)) continue;
    warn(`skill "${name}" also exists in ${personalSkillsDir}; Claude may load the personal copy.`);
  }
}

const repoRoot = parseRepoRoot(process.argv.slice(2));
const declaredExternalNames = readDeclaredExternalNames(repoRoot);

restoreExternalSkills(repoRoot, declaredExternalNames);
materialiseProjectSkills(repoRoot);
pruneUndeclaredSkills(repoRoot, declaredExternalNames);
syncClaudeSkills(repoRoot);
reportFrontmatterProblems(repoRoot);
reportShadowedSkills(repoRoot);
