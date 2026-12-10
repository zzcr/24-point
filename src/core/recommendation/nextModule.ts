/**
 * 第三批第 17 项：跨模块推荐——挑玩得最少的模块。
 * 纯函数：不读任何 store，方便单测；调用方从各模块 store 里取已加载好的
 * 游玩次数（bootstrapAll 时已全部加载）传进来。
 */
export type RecommendableModuleId = 'science' | 'world' | 'cosmos' | 'games';

export interface ModulePlayCounts {
  /** 地球课堂：赛题已答题数 */
  science: number;
  /** 世界之最：赛题已答题数 */
  world: number;
  /** 宇宙科普：赛题已答题数 */
  cosmos: number;
  /** 益智游戏馆：六款游戏已玩局数之和 */
  games: number;
}

export interface NextModuleMeta {
  id: RecommendableModuleId;
  routeName: 'science' | 'world' | 'cosmos' | 'games';
  title: string;
  subtitle: string;
  cta: string;
}

export const NEXT_MODULE_META: Record<RecommendableModuleId, Omit<NextModuleMeta, 'id'>> = {
  science: {
    routeName: 'science',
    title: '地球课堂',
    subtitle: '3D 昼夜四季实验 · 天文赛题',
    cta: '去地球课堂看看',
  },
  world: {
    routeName: 'world',
    title: '世界之最',
    subtitle: '3D 地球仪 · 12 大奇观与赛题',
    cta: '去世界之最看看',
  },
  cosmos: {
    routeName: 'cosmos',
    title: '宇宙科普',
    subtitle: '3D 太阳系 · 银河黑洞与赛题',
    cta: '去宇宙科普看看',
  },
  games: {
    routeName: 'games',
    title: '益智游戏馆',
    subtitle: '六款经典 · 随时来一局',
    cta: '去益智游戏馆玩玩',
  },
};

/** 并列时按 science → world → cosmos → games 的固定顺序取第一个。 */
const PICK_ORDER: readonly RecommendableModuleId[] = ['science', 'world', 'cosmos', 'games'];

export function pickNextModule(counts: ModulePlayCounts): NextModuleMeta {
  let best = PICK_ORDER[0]!;
  for (const id of PICK_ORDER) {
    if (counts[id] < counts[best]!) {
      best = id;
    }
  }
  return { id: best, ...NEXT_MODULE_META[best] };
}
