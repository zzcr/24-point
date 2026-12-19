#!/usr/bin/env node
/**
 * 真人级神经语音离线预生成脚本
 *
 * 用法示例：
 *   1) 使用自托管 CosyVoice / Fish Speech / ChatTTS / Kokoro-FastAPI（OpenAI /v1/audio/speech 兼容接口）：
 *      pnpm run audio:generate -- --provider=openai --endpoint=http://127.0.0.1:8000/v1/audio/speech --scope=preview
 *      pnpm run audio:generate -- --provider=openai --endpoint=http://127.0.0.1:8000/v1/audio/speech --scope=examples
 *
 *   2) 使用微软 Edge Neural 中文语音（免费，需本机已装 edge-tts 或 msedge-tts）：
 *      pnpm run audio:generate -- --provider=edge --scope=preview
 *      pnpm run audio:generate -- --provider=edge --scope=examples
 *
 * 参数：
 *   --provider=openai|edge        合成引擎（默认 openai）
 *   --endpoint=<url>              OpenAI 兼容接口地址（默认读取 TTS_API_URL 或 http://127.0.0.1:8000/v1/audio/speech）
 *   --api-key=<key>               可选 Bearer Token（默认读取 TTS_API_KEY）
 *   --model=<model>               模型名（默认 cosyvoice-v2）
 *   --scope=preview|examples      生成范围（默认 preview；examples 会扫描全部 122 道思维题例题）
 *   --styles=teacher,lively,...   要生成的语气列表（默认全部 4 种）
 *   --force                       忽略已有缓存强制重生成
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WEB_ROOT = resolve(ROOT, 'packages/web');
const OUT_DIR = resolve(WEB_ROOT, 'public/audio/narration');
const MANIFEST_PATH = resolve(OUT_DIR, 'manifest.json');

const PREVIEW_LINE = '我们先看小仓库，再看大仓库是它的 4 倍。想想看，多出的 3 份正好对应差值，一除就能算出答案。';

const VOICE_PROFILES = {
  teacher: {
    edgeVoice: 'zh-CN-XiaoxiaoNeural',
    edgeRate: '-4%',
    edgePitch: '+0Hz',
    apiVoice: 'zh-teacher',
    promptHint: '亲切自然的小学数学女老师，语速适中，在逗号处轻缓停顿，耐心引导孩子思考',
  },
  lively: {
    edgeVoice: 'zh-CN-YunxiaNeural',
    edgeRate: '+6%',
    edgePitch: '+2Hz',
    apiVoice: 'zh-lively',
    promptHint: '活泼俏皮的少年声音，语气轻快有好奇心，像小伙伴一起解题',
  },
  soft: {
    edgeVoice: 'zh-CN-XiaohanNeural',
    edgeRate: '-8%',
    edgePitch: '+1Hz',
    apiVoice: 'zh-soft',
    promptHint: '温柔舒缓的姐姐声音，轻声细语，句尾自然柔和，让人放松',
  },
  steady: {
    edgeVoice: 'zh-CN-YunxiNeural',
    edgeRate: '-5%',
    edgePitch: '-1Hz',
    apiVoice: 'zh-steady',
    promptHint: '沉稳清晰的男老师声音，节奏从容，重点处自然停顿强调算理',
  },
};

function parseArgs(argv) {
  const args = {};
  for (const item of argv) {
    if (!item.startsWith('--')) continue;
    const eq = item.indexOf('=');
    if (eq < 0) {
      args[item.slice(2)] = true;
    } else {
      args[item.slice(2, eq)] = item.slice(eq + 1);
    }
  }
  return args;
}

function canonicalize(text) {
  return text.replace(/\s+/g, ' ').trim();
}

/** 与 src/core/game/narrationAudio.ts 保持完全一致的哈希算法 */
function narrationAudioKey(text, styleId) {
  const canonical = `${styleId}|${canonicalize(text)}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let index = 0; index < canonical.length; index += 1) {
    const code = canonical.charCodeAt(index);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + ((index + 1) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${styleId}/${part1}${part2}`;
}

async function collectTexts(scope) {
  const texts = new Set([PREVIEW_LINE]);
  if (scope === 'preview') return [...texts];

  // 使用 Vite SSR/Node loader 或通过临时调用 vitest/tsx？更稳妥：直接用 vite 的 createServer + ssrLoadModule 读取 TS 题库
  const { createServer } = await import('vite');
  const server = await createServer({
    root: WEB_ROOT,
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  });
  try {
    const bankMod = await server.ssrLoadModule('/src/data/puzzles/bank.ts');
    const scriptMod = await server.ssrLoadModule('/src/core/puzzles/demoScript.ts');
    const bank = bankMod.PUZZLE_BANK ?? [];
    for (const problem of bank) {
      const steps = scriptMod.buildDemoScript(problem) ?? [];
      for (const step of steps) {
        if (step?.say?.trim()) texts.add(canonicalize(step.say));
      }
    }
  } finally {
    await server.close();
  }
  return [...texts];
}

async function synthesizeOpenAi({ text, styleId, endpoint, model, apiKey, outPath }) {
  const profile = VOICE_PROFILES[styleId];
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      input: text,
      voice: profile.apiVoice,
      instructions: profile.promptHint,
      style: styleId,
      response_format: 'mp3',
    }),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`TTS API ${response.status}: ${body.slice(0, 200)}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, buffer);
}

async function synthesizeEdge({ text, styleId, outPath }) {
  const profile = VOICE_PROFILES[styleId];
  mkdirSync(dirname(outPath), { recursive: true });
  try {
    execFileSync(
      'edge-tts',
      [
        '--voice',
        profile.edgeVoice,
        `--rate=${profile.edgeRate}`,
        `--pitch=${profile.edgePitch}`,
        '--text',
        text,
        '--write-media',
        outPath,
      ],
      { stdio: 'pipe' },
    );
  } catch (error) {
    throw new Error(
      `调用 edge-tts 失败：请先安装 edge-tts（pip install edge-tts）或改用 --provider=openai 接入 CosyVoice / Fish Speech。原始错误：${error.message}`,
    );
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const provider = String(args.provider ?? 'openai');
  const scope = String(args.scope ?? 'preview');
  const force = Boolean(args.force);
  const endpoint = String(args.endpoint ?? process.env.TTS_API_URL ?? 'http://127.0.0.1:8000/v1/audio/speech');
  const apiKey = String(args['api-key'] ?? process.env.TTS_API_KEY ?? '');
  const model = String(args.model ?? process.env.TTS_MODEL ?? 'cosyvoice-v2');
  const styles = String(args.styles ?? 'teacher,lively,soft,steady')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item in VOICE_PROFILES);

  if (!styles.length) {
    console.error('未指定有效语气，支持：teacher, lively, soft, steady');
    process.exit(1);
  }

  let manifest = { version: 1, provider, format: 'mp3', entries: {} };
  if (existsSync(MANIFEST_PATH)) {
    try {
      const parsed = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
      if (parsed?.entries) manifest = { ...manifest, ...parsed, provider };
    } catch {
      // 忽略损坏清单
    }
  }

  const texts = await collectTexts(scope);
  console.log(`准备生成语音：provider=${provider}, scope=${scope}, 文本数=${texts.length}, 语气=${styles.join(',')}`);

  let generated = 0;
  let skipped = 0;

  for (const styleId of styles) {
    for (const text of texts) {
      const key = narrationAudioKey(text, styleId);
      const relative = `${key}.mp3`;
      const outPath = resolve(OUT_DIR, relative);

      if (!force && existsSync(outPath) && manifest.entries[key]) {
        skipped += 1;
        continue;
      }

      if (provider === 'edge') {
        await synthesizeEdge({ text, styleId, outPath });
      } else {
        await synthesizeOpenAi({ text, styleId, endpoint, model, apiKey, outPath });
      }
      manifest.entries[key] = relative;
      generated += 1;
    }
  }

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`完成：新生成 ${generated} 条，跳过已有 ${skipped} 条，清单已写入 ${MANIFEST_PATH}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
