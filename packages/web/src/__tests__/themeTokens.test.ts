import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const stylesDir = new URL('../styles/', import.meta.url);

function readStyle(name: string): string {
  return readFileSync(new URL(name, stylesDir), 'utf8');
}

function extractBlock(source: string, selector: string): string {
  const start = source.indexOf(selector);
  if (start < 0) throw new Error(`Missing selector: ${selector}`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, i);
    }
  }
  throw new Error(`Unclosed block: ${selector}`);
}

function variableNames(block: string): Set<string> {
  return new Set([...block.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1] ?? ''));
}

function referencedVariables(source: string): Set<string> {
  return new Set([...source.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1] ?? ''));
}

function countColorLiterals(source: string): number {
  return (source.match(/#[\da-fA-F]{3,8}\b|rgba?\(/g) ?? []).length;
}

const tokens = readStyle('tokens.css');
const theme = readStyle('theme.css');
const base = readStyle('base.css');
const layout = readStyle('layout.css');
const components = readStyle('components.css');
const puzzles = readStyle('puzzles.css');
const games = readStyle('games.css');

const cosmicBlock = extractBlock(theme, ':root {');
const eyeCareBlock = extractBlock(theme, ":root[data-theme='eye-care']");
const sunsetBlock = extractBlock(theme, ":root[data-theme='sunset'] {");
const mintBlock = extractBlock(theme, ":root[data-theme='mint'] {");
const oceanBlock = extractBlock(theme, ":root[data-theme='ocean'] {");
const appleBlock = extractBlock(theme, ":root[data-theme='apple'] {");

describe('theme tokens', () => {
  it('defines the L1 palette and L2 scales', () => {
    const required = [
      '--ss-color-space-900',
      '--ss-color-paper-100',
      '--ss-color-ink-900',
      '--ss-color-indigo-600',
      '--ss-color-cyan-400',
      '--ss-color-gold-400',
      '--ss-color-emerald-500',
      '--ss-color-purple-500',
      '--ss-color-pink-400',
      '--ss-color-orange-500',
      '--ss-color-rose-500',
      '--ss-space-4',
      '--ss-font-size-3xs',
      '--ss-font-size-base',
      '--ss-font-size-3xl',
      '--ss-font-size-7xl',
      '--ss-weight-black',
      '--ss-leading-normal',
      '--ss-radius-2xs',
      '--ss-radius-pill',
      '--ss-shadow-flat',
      '--ss-duration-base',
      '--ss-easing-bounce',
      '--ss-z-toast',
    ];

    for (const name of required) {
      expect(tokens, `${name} should exist`).toMatch(new RegExp(`${name}\\s*:`));
    }
  });

  it('keeps the same semantic variable names in both themes', () => {
    const cosmic = variableNames(cosmicBlock);
    const eyeCare = variableNames(eyeCareBlock);
    const semanticNames = [...cosmic].filter((name) => !name.startsWith('--ss-'));

    expect(semanticNames.length).toBeGreaterThan(40);
    expect([...eyeCare].sort()).toEqual(semanticNames.sort());

    for (const name of [
      '--text-primary',
      '--bg-page-gradient',
      '--surface-glass',
      '--border-soft',
      '--accent-cyan',
      '--action-primary-bg',
      '--status-success-text',
      '--feedback-correct-bg',
      '--module-math24-accent',
    ]) {
      expect(cosmic.has(name), `${name} should be semantic`).toBe(true);
    }
  });

  it('defines the shared modal surface tokens in both base themes', () => {
    const modalTokens = [
      '--surface-modal-sheet',
      '--surface-modal-border',
      '--surface-modal-inset',
      '--surface-modal-inset-strong',
      '--surface-modal-option',
      '--surface-modal-option-hover',
      '--surface-modal-option-active',
      '--surface-modal-option-active-border',
      '--surface-modal-option-active-text',
      '--surface-modal-highlight',
      '--text-modal-primary',
      '--text-modal-secondary',
      '--text-modal-muted',
      '--action-modal-primary-bg',
      '--action-modal-primary-text',
      '--action-modal-gold-bg',
      '--action-modal-gold-text',
      '--action-modal-accent-text',
      '--modal-option-mix',
      '--modal-action-mix',
      '--modal-action-mix-hover',
      '--modal-action-mix-active',
      '--modal-action-mix-base',
    ];

    for (const name of modalTokens) {
      expect(cosmicBlock, `${name} in cosmic`).toMatch(new RegExp(`${name}\\s*:`));
      expect(eyeCareBlock, `${name} in light themes`).toMatch(new RegExp(`${name}\\s*:`));
    }
  });

  it('keeps accent themes as partial overrides of the cosmic palette', () => {
    const cosmic = variableNames(cosmicBlock);

    for (const [label, block] of [
      ['sunset', sunsetBlock],
      ['mint', mintBlock],
      ['ocean', oceanBlock],
      ['apple', appleBlock],
    ] as const) {
      const names = variableNames(block);
      expect(names.size, `${label} should override a meaningful subset`).toBeGreaterThan(10);
      for (const name of names) {
        expect(cosmic.has(name), `${label} defines ${name}`).toBe(true);
      }
      for (const required of [
        '--accent-cyan',
        '--action-primary-bg',
        '--surface-modal-border',
        '--surface-modal-sheet',
        '--surface-modal-inset',
        '--action-modal-primary-bg',
        '--brand-title-gradient',
      ]) {
        expect(names.has(required), `${label} should override ${required}`).toBe(true);
      }
    }
  });

  it('keeps accent theme variables on the root instead of the legacy body class', () => {
    expect(theme).not.toMatch(/body\.eye-care-mode\s*[,{]/);
    expect(theme).not.toMatch(/body\.eye-care-mode\s*\[/);
  });

  it('ships static swatches for every selectable theme', () => {
    for (const id of ['cosmic', 'eye-care', 'sunset', 'mint', 'ocean', 'apple']) {
      expect(tokens).toMatch(new RegExp(`--ss-theme-${id}-bg\\s*:`));
      expect(tokens).toMatch(new RegExp(`--ss-theme-${id}-accent\\s*:`));
    }
  });

  it('defines every variable referenced by the global styles', () => {
    const definitions = new Set<string>();
    for (const source of [tokens, theme, base, layout, components, puzzles, games]) {
      for (const name of variableNames(source)) definitions.add(name);
    }

    const locallyInjected = new Set([
      '--tile-accent',
      '--tile-icon-bg',
      '--planet-accent',
      '--planet-glow',
      '--overlay-z-index',
      '--fusion-flash',
      '--core-bg',
      '--core-glow',
      '--reactor-color',
      '--ghost-glow',
      '--ds-accent',
      '--sheet-accent',
      '--world-sheet-accent',
      '--cosmos-sheet-accent',
      '--world-accent',
      '--tier-accent',
      '--wq-accent',
      '--groups',
      '--guess-ratio',
      '--parts',
      '--game-accent',
      '--tile-x',
      '--tile-y',
      '--badge-color',
    ]);
    const missing = new Set<string>();

    for (const source of [tokens, theme, base, layout, components, puzzles, games]) {
      for (const name of referencedVariables(source)) {
        if (!definitions.has(name) && !locallyInjected.has(name)) missing.add(name);
      }
    }

    expect([...missing].sort()).toEqual([]);
  });

  it('removes hard-coded colors from all global styles', () => {
    expect(countColorLiterals(base)).toBe(0);
    expect(countColorLiterals(layout)).toBe(0);
    expect(countColorLiterals(components)).toBe(0);
    expect(countColorLiterals(puzzles)).toBe(0);
    expect(countColorLiterals(games)).toBe(0);
  });

  it('uses the shared type, radius and spacing scales in global styles', () => {
    for (const source of [base, layout, components, puzzles, games]) {
      expect(source.match(/font-size:\s*[\d.]+(rem|px)\s*;/g) ?? []).toEqual([]);
      expect(source.match(/font-weight:\s*\d{3}\s*;/g) ?? []).toEqual([]);
      expect(source.match(/border-radius:\s*[\d.]+px\s*;/g) ?? []).toEqual([]);
    }
  });

  it('keeps inline template colors on semantic tokens', () => {
    const vueFiles = readdirSync(new URL('../', import.meta.url), { recursive: true })
      .filter((file): file is string => typeof file === 'string' && file.endsWith('.vue'))
      .map((file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));

    const inlineColorLiterals = vueFiles.flatMap((source) =>
      [...source.matchAll(/\s:?(?:style)="([^"]*)"/g)]
        .map((match) => match[1] ?? '')
        .filter((value) => /#[\da-fA-F]{3,8}\b|rgba?\(/.test(value)),
    );

    expect(inlineColorLiterals).toEqual([]);
  });

  it('keeps theme switching at the semantic token layer only', () => {
    expect(components.match(/body\.eye-care-mode/g) ?? []).toEqual([]);
    expect(puzzles.match(/body\.eye-care-mode/g) ?? []).toEqual([]);
    expect(games.match(/body\.eye-care-mode/g) ?? []).toEqual([]);
    expect(components.match(/\[data-theme=['"]/g) ?? []).toEqual([]);
    expect(puzzles.match(/\[data-theme=['"]/g) ?? []).toEqual([]);
    expect(games.match(/\[data-theme=['"]/g) ?? []).toEqual([]);
  });

  it('当数字卡处于合成态时，小标签文字应使用随主题翻转的文字色而不是继承深棕色', () => {
    const mergedCard = extractBlock(components, '.num-card.is-merged {');
    expect(mergedCard).toMatch(/color:\s*var\(--action-gold-text\)/);

    for (const selector of ['.num-card-expr', '.num-card-hotkey', '.num-card-poker']) {
      const block = extractBlock(components, `${selector} {`);
      expect(block, `${selector} 应显式声明标签文字色`).toMatch(/color:\s*var\(--text-on-card-label\)/);
    }

    for (const match of components.matchAll(
      /\.num-card\.is-merged\s+\.num-card-(?:expr|hotkey|poker)\s*\{([^}]*)\}/g,
    )) {
      expect(match[1], '合成态不应把小标签改回深棕文字色').not.toMatch(/color:\s*var\(--action-gold-text\)/);
    }
  });

  it('当答题顶栏展示难度标签时，应该使用中性软底而不是难度色实心底', async () => {
    const files = [
      '../components/quiz/QuizArenaPanel.vue',
      '../views/math24/Math24PlayView.vue',
      '../views/puzzles/PuzzleFocusView.vue',
    ];

    for (const file of files) {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8');
      const badgeTags = [...source.matchAll(/<span[^>]*focus-tier-badge[^>]*>/g)].map((m) => m[0]);
      expect(badgeTags.length, `${file} 应有难度标签`).toBeGreaterThan(0);
      for (const tag of badgeTags) {
        expect(tag, `${file} 难度标签不应实底铺色`).not.toMatch(/background:/);
      }
    }
  });

  it('当首页模块启动器有六个入口时，不应该让第 5 个模块单独跨满整行', () => {
    expect(components).not.toMatch(/\.portal-tile:nth-child\(5\)\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);

    const portalSource = readFileSync(new URL('../views/portal/PortalHomeView.vue', import.meta.url), 'utf8');
    expect(portalSource).not.toMatch(/\.portal-tile:nth-child\(5\)/);
  });
});

describe('儿童可读性对比度（思维动画馆 paper 语义色）', () => {
  type Rgb = { r: number; g: number; b: number };
  const palette = new Map<string, string>(
    [...tokens.matchAll(/(--ss-color-[\w-]+)\s*:\s*(#[\da-fA-F]{6})\s*;/g)].map((m) => [m[1] ?? '', m[2] ?? '']),
  );
  function varsOf(block: string): Map<string, string> {
    return new Map([...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1] ?? '', (m[2] ?? '').trim()]));
  }
  function hexRgb(hex: string): Rgb {
    return {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16),
    };
  }
  // 解析 var(--ss-color-*) 与 color-mix(in srgb, var(--ss-color-*) N%, transparent|var(--ss-color-*))
  // 弱底按叠在纸面底色上合成，与审计口径一致。
  function resolve(value: string, vars: Map<string, string>, paper: Rgb, depth = 0): Rgb {
    const v = value.trim();
    const varMatch = v.match(/^var\((--[\w-]+)\)$/);
    if (varMatch) {
      const name = varMatch[1] ?? '';
      const hex = palette.get(name);
      if (hex) return hexRgb(hex);
      const inner = vars.get(name);
      if (!inner || depth > 4) throw new Error(`无法解析 ${name}`);
      return resolve(inner, vars, paper, depth + 1);
    }
    const mix = v.match(/^color-mix\(in srgb, (.+?) ([\d.]+)%, (.+)\)$/);
    if (mix) {
      const fg = resolve(mix[1] ?? '', vars, paper, depth + 1);
      const pct = Number(mix[2]) / 100;
      const bg = (mix[3] ?? '').trim() === 'transparent' ? paper : resolve(mix[3] ?? '', vars, paper, depth + 1);
      return {
        r: fg.r * pct + bg.r * (1 - pct),
        g: fg.g * pct + bg.g * (1 - pct),
        b: fg.b * pct + bg.b * (1 - pct),
      };
    }
    if (/^#[\da-fA-F]{6}$/.test(v)) return hexRgb(v);
    throw new Error(`无法解析颜色值：${value}`);
  }
  function luminance({ r, g, b }: Rgb): number {
    const f = (c: number) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function contrast(a: Rgb, b: Rgb): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
  }

  // pill 文字（deep 档）× 同色弱底、题干关键数（金）与目标数（青）。
  // 阈值：深色星空 ≥6.5（关键数向 AAA 靠）、护眼浅纸面 ≥5.5，防弱底稀释再犯。
  const pairs: Array<[string, string, string]> = [
    ['blue pill', '--paper-cyan-deep', '--paper-cyan-soft'],
    ['green pill', '--paper-green-deep', '--paper-green-soft'],
    ['gold pill', '--paper-orange-deep', '--paper-gold-soft'],
    ['amber pill', '--paper-orange-deep', '--paper-orange-soft'],
    ['coral pill', '--paper-rose-deep', '--paper-rose-soft'],
    ['题干关键数', '--paper-gold-deep', '--paper-gold-soft'],
    ['目标数', '--paper-cyan-deep', '--paper-cyan-soft'],
  ];
  for (const [themeName, block, paperHex, floor] of [
    ['深色星空', cosmicBlock, '#0b1233', 6.5],
    ['护眼', eyeCareBlock, '#fbfcf5', 5.5],
  ] as const) {
    it(`${themeName}主题舞台 pill 与关键数对比度 ≥ ${floor}`, () => {
      const vars = varsOf(block);
      const paper = hexRgb(paperHex);
      for (const [label, fgVar, bgVar] of pairs) {
        const fg = resolve(vars.get(fgVar) ?? '', vars, paper);
        const bg = resolve(vars.get(bgVar) ?? '', vars, paper);
        expect(contrast(fg, bg), `${themeName} ${label} ${fgVar} on ${bgVar}`).toBeGreaterThanOrEqual(floor);
      }
      // 纸面正文与次要文字 ≥ AA 4.5
      for (const fgVar of ['--paper-text', '--paper-text-muted']) {
        const fg = resolve(vars.get(fgVar) ?? '', vars, paper);
        expect(contrast(fg, paper), `${themeName} ${fgVar} on paper`).toBeGreaterThanOrEqual(4.5);
      }
    });

    // 选中态/主按钮/徽标：实底上的文字必须 ≥ AA 4.5。
    // 2026-12-18 真机登录门「3 年级」「游客进入」文字几乎看不见后确立：
    // 亮色实底（金/青）配深字、深色实底配白字，禁止浅底浅字。
    it(`${themeName}主题主按钮与选中态文字对比度 ≥ 4.5`, () => {
      const vars = varsOf(block);
      const paper = hexRgb(paperHex);
      const solidPairs: Array<[string, string, string]> = [
        ['主按钮', '--action-primary-text', '--action-primary-bg'],
        ['金色按钮', '--action-gold-text', '--action-gold-bg'],
        ['弹窗金色按钮', '--action-modal-gold-text', '--action-modal-gold-bg'],
        ['选中态青底', '--text-on-accent', '--accent-cyan'],
        ['选中态金底', '--text-on-accent', '--accent-gold'],
      ];
      for (const [label, fgVar, bgVar] of solidPairs) {
        const fg = resolve(vars.get(fgVar) ?? '', vars, paper);
        const bg = resolve(vars.get(bgVar) ?? '', vars, paper);
        expect(contrast(fg, bg), `${themeName} ${label} ${fgVar} on ${bgVar}`).toBeGreaterThanOrEqual(4.5);
      }
      // 难度徽标亮色渐变两端（数据驱动固定色）配 --text-on-bright 深字
      const onBright = resolve(vars.get('--text-on-bright') ?? '', vars, paper);
      for (const stop of ['#34d399', '#10b981', '#38bdf8', '#0ea5e9', '#fbbf24', '#fb923c', '#f472b6', '#ec4899', '#a78bfa', '#8b5cf6']) {
        expect(contrast(onBright, hexRgb(stop)), `${themeName} 徽标字 on ${stop}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('护眼主题弱文字与强调文字在浅底上 ≥ 4.5', () => {
    const vars = varsOf(eyeCareBlock);
    const sunken = hexRgb('#dde9d8');
    for (const fgVar of ['--text-muted', '--text-link', '--accent-gold', '--accent-gold-bright', '--accent-emerald', '--accent-cyan']) {
      const fg = resolve(vars.get(fgVar) ?? '', vars, sunken);
      expect(contrast(fg, sunken), `护眼 ${fgVar} on sunken`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('禁止把表面色 token 当文字色（登录门浅底浅字根因）', () => {
    const files = readdirSync(new URL('../', import.meta.url), { recursive: true })
      .filter((file): file is string => typeof file === 'string' && (file.endsWith('.vue') || file.endsWith('.css')))
      .map((file) => ({ file, source: readFileSync(new URL(`../${file}`, import.meta.url), 'utf8') }));
    const misuse = files.flatMap(({ file, source }) =>
      [...source.matchAll(/(?<![-\w])color:\s*var\((--(?:surface|bg)-[\w-]+)\)/g)]
        .map((m) => m[1] ?? '')
        .filter((name) => !name.endsWith('-text'))
        .map((name) => `${file} ${name}`),
    );
    expect(misuse).toEqual([]);
  });
});
