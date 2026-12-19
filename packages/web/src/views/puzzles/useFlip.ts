import { REDUCED_FADE_MS } from '@/core/puzzles/puzzleRhythm';

/**
 * 真实位移动画工具（思维动画馆第二批第 11 项）。
 *
 * FLIP 四步：First 记录元素旧位置 → Last 状态变化后新位置 →
 * Invert 用 transform 把元素先挪回旧位置 → Play 用 WAAPI 把 transform
 * 演到 0，物体于是真的从旧位置飞到新位置，而不是瞬间出现在终点。
 *
 * 约束（与升级方案红线一致）：
 * - 只动 transform / opacity，不触发布局；
 * - 时长跟随讲解速度 pace（慢放档 pace=2，飞行同步变慢一倍）；
 * - 减弱动效下不飞，改 150ms 淡入（REDUCED_FADE_MS，与全站规范一致）；
 * - 飞行期间元素带 data-flip-state="flying"（淡入为 "fading"）与
 *   .is-flying 类，测试与样式可据此观测中途状态，结束自动清除。
 */

/** 一次飞行的基础时长（毫秒，pace=1 时）。 */
export const FLIP_BASE_MS = 680;

/** 多个元素依次起飞的间隔（毫秒，pace=1 时），形成 stagger 队列。 */
export const FLIP_STAGGER_MS = 110;

export interface FlipRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FlipOptions {
  /** 讲解速度倍率（1 正常 / 1.3 稍慢 / 2 慢放），时长与间隔都乘它。 */
  pace?: number;
  /** 减弱动效：不飞，150ms 淡入。 */
  reduced?: boolean;
  /** 基础时长覆盖（毫秒，pace=1 时）。 */
  baseMs?: number;
  /** stagger 间隔覆盖（毫秒，pace=1 时）。 */
  staggerMs?: number;
  /** 本批第几个起飞（0 起），决定 stagger 延迟。 */
  index?: number;
}

export interface FlipTiming {
  duration: number;
  delay: number;
  mode: 'fly' | 'fade';
}

function rectOf(el: HTMLElement): FlipRect {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

/** Invert 位移：把终点元素挪回起点需要的 translate。 */
export function flipDelta(first: FlipRect, last: FlipRect): { dx: number; dy: number } {
  return { dx: first.left - last.left, dy: first.top - last.top };
}

/** 弧线抬升高度：随距离增长但封顶，短距离不夸张、长距离看得出弧。 */
export function flipArcPx(dx: number, dy: number): number {
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return 0;
  return Math.min(56, Math.max(18, dist * 0.28));
}

/**
 * 飞行关键帧：起点（invert 位移）→ 中点抬升成弧并略放大 → 终点。
 * 只含 transform，注意力信号的 opacity 高亮/变淡不受影响。
 */
export function flipKeyframes(dx: number, dy: number, arcPx: number = flipArcPx(dx, dy)): Keyframe[] {
  return [
    { transform: `translate(${dx}px, ${dy}px) scale(1)`, offset: 0 },
    {
      transform: `translate(${dx / 2}px, ${dy / 2 - arcPx}px) scale(1.08)`,
      offset: 0.55,
    },
    { transform: 'translate(0px, 0px) scale(1)', offset: 1 },
  ];
}

/** 沿一串路径点的位移关键帧（截长飞离 / 飞回原位等非 FLIP 位移用）。 */
export function pathKeyframes(points: ReadonlyArray<{ x: number; y: number }>): Keyframe[] {
  if (points.length < 2) return [{ transform: 'translate(0px, 0px)' }];
  return points.map((p, i) => ({
    transform: `translate(${p.x}px, ${p.y}px)`,
    offset: i / (points.length - 1),
  }));
}

/** 减弱动效淡入关键帧：只有 opacity，绝不带 transform。 */
export function fadeKeyframes(): Keyframe[] {
  return [{ opacity: 0 }, { opacity: 1 }];
}

/** 时序：减弱动效固定 150ms 无延迟；否则时长与 stagger 都随 pace 拉长。 */
export function flipTiming(options: FlipOptions = {}): FlipTiming {
  if (options.reduced) return { duration: REDUCED_FADE_MS, delay: 0, mode: 'fade' };
  const pace = Math.max(0.1, options.pace ?? 1);
  return {
    duration: Math.round((options.baseMs ?? FLIP_BASE_MS) * pace),
    delay: Math.round((options.index ?? 0) * (options.staggerMs ?? FLIP_STAGGER_MS) * pace),
    mode: 'fly',
  };
}

function markFlying(el: HTMLElement, mode: 'fly' | 'fade'): void {
  el.dataset.flipState = mode === 'fly' ? 'flying' : 'fading';
  el.classList.add('is-flying');
}

function clearFlying(el: HTMLElement): void {
  delete el.dataset.flipState;
  el.classList.remove('is-flying');
}

// 每个元素当前正在演的飞行：新飞行顶掉旧飞行时，旧飞行的 finish/cancel
// 不能把新飞行的标记清掉。
const currentAnimations = new WeakMap<HTMLElement, Animation>();

function runAnimation(el: HTMLElement, keyframes: Keyframe[], options: FlipOptions): Animation | null {
  if (typeof el.animate !== 'function') return null;
  const timing = flipTiming(options);
  markFlying(el, timing.mode);
  const animation = el.animate(keyframes, {
    duration: timing.duration,
    delay: timing.delay,
    easing: 'cubic-bezier(0.22, 0.9, 0.28, 1)',
    // stagger 等待期间停在起点（invert 位置），而不是先闪现终点再起飞。
    fill: 'backwards',
  });
  animation.id = 'puzzle-flip';
  currentAnimations.set(el, animation);
  const done = (): void => {
    if (currentAnimations.get(el) === animation) {
      currentAnimations.delete(el);
      clearFlying(el);
    }
  };
  animation.addEventListener('finish', done);
  animation.addEventListener('cancel', done);
  return animation;
}

/**
 * 让单个元素从 first 位置飞到它当前（终点）位置。
 * 减弱动效改淡入；位移太小（<2px）且非减弱动效时不演，返回 null。
 */
export function animateFlipElement(el: HTMLElement, first: FlipRect, options: FlipOptions = {}): Animation | null {
  const { dx, dy } = flipDelta(first, rectOf(el));
  // 位置没变的元素不打扰：减弱动效下也不淡入，只有真的换了位的才演。
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return null;
  if (options.reduced) return runAnimation(el, fadeKeyframes(), options);
  return runAnimation(el, flipKeyframes(dx, dy), options);
}

/** 沿路径点的位移动画（元素不换位、只是飞离/飞回的场景）；减弱动效改淡入。 */
export function animateDisplacement(
  el: HTMLElement,
  points: ReadonlyArray<{ x: number; y: number }>,
  options: FlipOptions = {},
): Animation | null {
  if (options.reduced) return runAnimation(el, fadeKeyframes(), options);
  return runAnimation(el, pathKeyframes(points), options);
}

/** First：记录 root 内所有 [data-flip-id] 元素的当前位置。 */
export function captureFlipRects(root: HTMLElement): Map<string, FlipRect> {
  const rects = new Map<string, FlipRect>();
  for (const el of root.querySelectorAll<HTMLElement>('[data-flip-id]')) {
    const id = el.dataset.flipId;
    if (!id) continue;
    // 先取消上一段未演完的飞行再量位置：量到的是布局位置而不是飞行中途的
    // transform 位置。单步重播 priming 时 token 刚开始飞回、视觉上还在终点，
    // 若按中途位置算位移会得到约 0、重播就不飞了；按布局位置算才能重演全程。
    if (typeof el.getAnimations === 'function') {
      for (const animation of el.getAnimations()) {
        if (animation.id === 'puzzle-flip') animation.cancel();
      }
    }
    rects.set(id, rectOf(el));
  }
  return rects;
}

/**
 * Play：状态变化、DOM 更新后调用。按 DOM 顺序给位置变了的元素依次起飞
 * （stagger），ids 给定时只演这些身份（其余元素的位置变化不打扰）。
 * 返回实际起飞/淡入的元素个数。
 */
export function playFlip(
  root: HTMLElement,
  before: ReadonlyMap<string, FlipRect>,
  options: FlipOptions & { ids?: ReadonlySet<string> } = {},
): number {
  let index = 0;
  for (const el of root.querySelectorAll<HTMLElement>('[data-flip-id]')) {
    const id = el.dataset.flipId;
    if (!id || (options.ids && !options.ids.has(id))) continue;
    const first = before.get(id);
    if (!first) continue;
    if (animateFlipElement(el, first, { ...options, index })) index += 1;
  }
  return index;
}

/**
 * 幽灵飞行：元素即将被移除（如补短的 pad 段飞回）时，克隆一份绝对定位的
 * 影子从 source 飞到 target，落点后自删。只动 transform/opacity、不拦截点击、
 * 不带 data-attention（不干扰注意力信号）。减弱动效不飞，返回 null，
 * 调用方改对落点元素做淡入。
 */
export function flyFlipGhost(
  container: HTMLElement,
  template: HTMLElement,
  source: FlipRect,
  target: FlipRect,
  options: FlipOptions = {},
): Animation | null {
  if (options.reduced || typeof template.animate !== 'function') return null;
  const containerRect = container.getBoundingClientRect();
  const ghost = template.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('id');
  ghost.removeAttribute('data-attention');
  ghost.removeAttribute('data-flip-id');
  ghost.classList.remove('attention-dim', 'attention-focus');
  ghost.classList.add('flip-ghost');
  ghost.setAttribute('aria-hidden', 'true');
  // 绝对定位的原点是容器 padding box（边框内侧），故再减边框宽度。
  ghost.style.left = `${source.left - containerRect.left - container.clientLeft}px`;
  ghost.style.top = `${source.top - containerRect.top - container.clientTop}px`;
  ghost.style.width = `${source.width}px`;
  ghost.style.height = `${source.height}px`;
  container.appendChild(ghost);

  const dx = target.left - source.left;
  const dy = target.top - source.top;
  const arc = flipArcPx(dx, dy);
  const animation = runAnimation(
    ghost,
    pathKeyframes([
      { x: 0, y: 0 },
      { x: dx / 2, y: dy / 2 - arc },
      { x: dx, y: dy },
    ]),
    options,
  );
  if (!animation) {
    ghost.remove();
    return null;
  }
  const remove = (): void => ghost.remove();
  animation.addEventListener('finish', remove);
  animation.addEventListener('cancel', remove);
  return animation;
}
