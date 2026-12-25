/**
 * 离线包分级（构建期生成 precache-manifest.json，SW 按级下载）：
 * - T0 外壳：首页/登录门/全局弹窗，SW 安装即预缓存，打开秒开；
 * - T1 核心玩法：学科/对局/题目/小剧场/题库等全部 JS/CSS，首页空闲串行下载；
 * - T2 大资源：历史地图与地形图、科普三模块、图片 WebP，T1 后继续空闲下载。
 * 图片只收 WebP（JPG 仅在线兜底），离线包总量控制在约 2.5MB。
 */
export type PrecacheTier = 't0' | 't1' | 't2';

const T0_PATTERNS = [
  /(^|\/)index-[^/]+\.(js|css)$/,
  /PortalHomeView-[^/]+\.(js|css)$/,
  /LoginGateView-[^/]+\.(js|css)$/,
  /AppModals-[^/]+\.(js|css)$/,
  /AchievementCelebration-[^/]+\.(js|css)$/,
  /ImageViewerOverlay-[^/]+\.(js|css)$/,
  // T0 视图的共享小依赖，缺一首页/弹窗离线就进不去
  /(grade|taxonomySource|subjectProgress|narrator|useFocusTrap|useOverlayLayer|praiseVoice)-[^/]+\.(js|css)$/,
];

const T2_PATTERNS = [
  /HistoryMapView-[^/]+\.(js|css)$/,
  /(china|world)-terrain-[^/]+\.webp$/,
  /(Science|World|Cosmos)View-[^/]+\.(js|css)$/,
  /\.(webp)$/,
];

export function precacheTierOf(url: string): PrecacheTier | null {
  const clean = url.split('?')[0] ?? url;
  if (/\.(jpg|jpeg|png)$/i.test(clean) && !clean.includes('/icons/')) return null;
  if (T0_PATTERNS.some((re) => re.test(clean))) return 't0';
  if (T2_PATTERNS.some((re) => re.test(clean))) return 't2';
  if (/\.(js|css|webp|svg|webmanifest)$/i.test(clean)) return 't1';
  return null;
}

export interface PrecacheManifest {
  version: string;
  tiers: Record<PrecacheTier, string[]>;
}

export function buildPrecacheManifest(urls: readonly string[], shell: readonly string[]): PrecacheManifest {
  const tiers: Record<PrecacheTier, string[]> = { t0: [...shell], t1: [], t2: [] };
  for (const url of [...urls].sort()) {
    const tier = precacheTierOf(url);
    if (tier && !tiers[tier].includes(url)) tiers[tier].push(url);
  }
  // 版本号取清单内容哈希：任一文件变化即新版本，SW 据此清理旧哈希文件。
  let hash = 5381;
  const joined = [...tiers.t0, ...tiers.t1, ...tiers.t2].join('|');
  for (let i = 0; i < joined.length; i += 1) hash = ((hash << 5) + hash + joined.charCodeAt(i)) >>> 0;
  return { version: hash.toString(36), tiers };
}
