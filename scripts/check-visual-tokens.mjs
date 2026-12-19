#!/usr/bin/env node
/**
 * 视觉 token 检查（体验优化第 20 项①）。
 *
 * 约定：新增样式禁止新增硬编码色值/字号，新增样式必须走 token。
 * 约定全文见 docs/ui-theme/token-reference.md。
 *
 * 本脚本只检查 diff 中新增的行，不追溯 325 处历史遗留硬编码（见
 * docs/ui-theme/token-reference.md 第 9 节“渐进迁移范围”），
 * 因此老文件可以逐批迁移而不阻塞 CI。
 *
 * 用法：
 *   pnpm run check:visual-tokens            # 对比 origin/main...HEAD 的新增行（CI 用）
 *   node scripts/check-visual-tokens.mjs --base main
 *   node scripts/check-visual-tokens.mjs --staged   # 只检查已暂存的改动
 *
 * 检查范围：src 目录下所有 .vue 与 .css 文件中新增的行。
 *  - .vue 只检查 <style> 块内的行，以及模板中 style="..." / :style="..." 属性；
 *    模板其余部分不查（数据驱动的颜色如 body.color、SVG 插画色值不在此列）。
 *  - tokens.css / theme.css 是 token 定义处，本身允许写色值，不查。
 *  - 含 `visual-tokens-allow` 注释的行可豁免，须在注释里写清原因。
 *
 * 命中规则（新增行）：
 *  - `#` 开头的 3~8 位十六进制色值（如 #fff、#3b82f6）
 *  - `rgb(` / `rgba(` 字面量（请用 color-mix + token，或语义变量）
 *  - `font-size:` 后跟 px / rem / em 数字（请用 --ss-font-size-* token）
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export const ALLOW_COMMENT = 'visual-tokens-allow';
export const WEB_SRC_PREFIX = 'packages/web/src/';
export const ALLOWLIST_FILES = new Set(['packages/web/src/styles/tokens.css', 'packages/web/src/styles/theme.css']);
const STYLE_FILE = /\.(vue|css)$/;
const HEX_COLOR = /#[0-9a-fA-F]{3,8}\b/;
const RGB_FUNCTION = /\brgba?\(/;
const FONT_SIZE_LITERAL = /font-size\s*:\s*[^;{}]*?\d+(?:\.\d+)?\s*(?:px|r?em)\b/;
const INLINE_STYLE_ATTR = /(?:^|\s):?style\s*=\s*"([^"]*)"/;
// 间距网格（2026-12-19 苹果间距统一）：padding/margin/gap 只走 --ss-space-* token
// （8 为主、4 为辅、12 紧凑、2 发丝）；0 与 env() 的 0px 兜底放行，物理例外用 allow 注释。
const SPACING_DECL =
  /(?:^|[;{\s"'])((?:padding|margin)(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?|row-gap|column-gap|gap)\s*:\s*([^;{}"']+)/g;
const PX_VALUE = /(-?\d+(?:\.\d+)?)px/g;

export function spacingViolations(text) {
  const reasons = [];
  for (const decl of text.matchAll(SPACING_DECL)) {
    for (const px of decl[2].matchAll(PX_VALUE)) {
      if (Math.abs(parseFloat(px[1])) > 2) {
        reasons.push(
          `间距字面量 ${px[0]}（${decl[1]}），请改用 --ss-space-* / --ss-inset-* / --ss-gap-* token（8 主 4 辅 12 紧凑）`,
        );
        break;
      }
    }
  }
  return reasons;
}

export function isCheckedFile(file) {
  return file.startsWith(WEB_SRC_PREFIX) && STYLE_FILE.test(file) && !ALLOWLIST_FILES.has(file);
}

/** 计算 .vue 文件中 <style> 块的行号区间（1-based，含首尾行）。 */
export function styleRanges(source) {
  const ranges = [];
  const lines = source.split('\n');
  let start = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (start < 0 && /<style[\s>]/.test(line)) start = i + 1;
    else if (start >= 0 && /<\/style>/.test(line)) {
      ranges.push([start, i + 1]);
      start = -1;
    }
  }
  if (start >= 0) ranges.push([start, lines.length]);
  return ranges;
}

function inRanges(ranges, lineNo) {
  return ranges.some(([from, to]) => lineNo >= from && lineNo <= to);
}

/** 检查一条新增行，返回违规原因列表（空数组表示通过）。 */
export function checkAddedLine(file, lineNo, text, ranges) {
  const reasons = [];
  if (text.includes(ALLOW_COMMENT)) return reasons;
  const isCss = file.endsWith('.css');
  const inStyle = isCss || inRanges(ranges, lineNo);
  if (inStyle) {
    if (HEX_COLOR.test(text))
      reasons.push(
        '硬编码十六进制色值，请改用语义变量（--accent-* / --surface-* / --text-*）或 color-mix + --ss-color-*',
      );
    if (RGB_FUNCTION.test(text)) reasons.push('硬编码 rgb()/rgba()，请改用 color-mix + token 或语义变量');
    if (FONT_SIZE_LITERAL.test(text)) reasons.push('硬编码字号（px/rem/em），请改用 --ss-font-size-* token');
    reasons.push(...spacingViolations(text));
    return reasons;
  }
  // .vue 模板：只查内联 style 属性里的色值/间距字面量。
  const styleAttr = text.match(INLINE_STYLE_ATTR);
  if (styleAttr && (HEX_COLOR.test(styleAttr[1]) || RGB_FUNCTION.test(styleAttr[1]))) {
    reasons.push('模板内联 style 含硬编码色值，请改用语义变量');
  }
  if (styleAttr) reasons.push(...spacingViolations(styleAttr[1]));
  return reasons;
}

/**
 * 检查一组新增行。
 * addedLines: [{ file, lineNo, text }]，sourceByFile: { [file]: 完整文件内容 }。
 */
export function findStyleViolations(addedLines, sourceByFile) {
  const violations = [];
  const rangesByFile = new Map();
  for (const { file, lineNo, text } of addedLines) {
    if (!isCheckedFile(file)) continue;
    if (!rangesByFile.has(file)) {
      const source = sourceByFile[file];
      if (source === undefined) continue;
      rangesByFile.set(file, styleRanges(source));
    }
    const reasons = checkAddedLine(file, lineNo, text, rangesByFile.get(file));
    for (const reason of reasons) violations.push({ file, line: lineNo, text: text.trim(), reason });
  }
  return violations;
}

function runGit(args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    return null;
  }
}

/** 解析 unified=0 的 git diff，返回新增行（文件、新增后行号、内容）。 */
export function parseUnifiedZeroDiff(diff) {
  const added = [];
  let file = '';
  let newLine = 0;
  for (const raw of diff.split('\n')) {
    const header = raw.match(/^\+\+\+ b\/(.+)$/);
    if (header) {
      file = header[1];
      continue;
    }
    const hunk = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      newLine = Number(hunk[1]);
      continue;
    }
    if (raw.startsWith('+') && !raw.startsWith('+++')) {
      added.push({ file, lineNo: newLine, text: raw.slice(1) });
      newLine += 1;
    }
  }
  return added;
}

function collectAddedLines({ base, staged }) {
  // 使用 -M 开启重命名检测且不限 pathspec，避免跨目录重构（如 src -> packages/web/src）将纯移动文件误判为新增行
  if (staged) {
    const diff = runGit(['diff', '-M', '--cached', '--unified=0']);
    return diff === null ? null : parseUnifiedZeroDiff(diff);
  }
  const baseRef = runGit(['rev-parse', '--verify', '--quiet', base]);
  if (baseRef === null) return 'no-base';
  const diff = runGit(['diff', '-M', '--unified=0', `${base}...HEAD`]);
  return diff === null ? null : parseUnifiedZeroDiff(diff);
}

function main() {
  const args = process.argv.slice(2);
  const staged = args.includes('--staged');
  const baseIndex = args.indexOf('--base');
  const base = baseIndex >= 0 ? args[baseIndex + 1] : 'origin/main';
  if (!staged && baseIndex >= 0 && !base) {
    console.error('用法：check-visual-tokens.mjs [--base <ref>] [--staged]');
    process.exit(2);
  }

  const added = collectAddedLines({ base, staged });
  if (added === 'no-base') {
    console.log(`视觉 token 检查跳过：找不到基线引用 ${base}（本地未拉取远程 main 时跳过，CI 上不会跳过）。`);
    return;
  }
  if (added === null) {
    console.error('视觉 token 检查失败：无法读取 git diff。');
    process.exit(2);
  }
  if (added.length === 0) {
    console.log('视觉 token 检查通过：本次改动无新增样式行。');
    return;
  }

  const sourceByFile = {};
  for (const { file } of added) {
    if (sourceByFile[file] === undefined && isCheckedFile(file)) {
      try {
        sourceByFile[file] = readFileSync(file, 'utf8');
      } catch {
        sourceByFile[file] = '';
      }
    }
  }

  const violations = findStyleViolations(added, sourceByFile);
  if (violations.length === 0) {
    console.log(`视觉 token 检查通过：新增 ${added.length} 行样式相关行，无硬编码色值/字号。`);
    return;
  }
  console.error(`视觉 token 检查失败：发现 ${violations.length} 处新增硬编码色值/字号：`);
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line}: ${v.reason}\n    ${v.text}`);
  }
  console.error('约定见 docs/ui-theme/token-reference.md；确需例外时在行尾加 /* visual-tokens-allow: 原因 */。');
  process.exit(1);
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) main();
