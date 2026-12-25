import { reactive } from 'vue';
import type { PrecacheManifest, PrecacheTier } from './precacheTiers';
import { matchEntryRoute } from '@/router/entryRoute';

/**
 * 离线包：入口可交互后空闲指挥 SW 串行下载全站资源（入口同域优先），
 * 之后断网全功能可用。Wi-Fi/4G 自动；saveData/2g 不自动，设置页手动下载；
 * 3g 只自动下 T1。进度状态供设置页展示，不弹窗不遮操作区。
 */
export interface OfflinePackState {
  status: 'unknown' | 'idle' | 'downloading' | 'ready' | 'partial' | 'unsupported';
  done: number;
  total: number;
  version: string;
}

export const offlinePackState = reactive<OfflinePackState>({
  status: 'unknown',
  done: 0,
  total: 0,
  version: '',
});

interface ConnectionLike {
  saveData?: boolean;
  effectiveType?: string;
}

/** 自动下载档位：saveData/2g 不自动，3g 只 T1，其余 T1+T2。 */
export function autoDownloadTiers(conn?: ConnectionLike): PrecacheTier[] {
  if (!conn) return ['t1', 't2'];
  if (conn.saveData) return [];
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') return [];
  if (conn.effectiveType === '3g') return ['t1'];
  return ['t1', 't2'];
}


/** 入口同域资源关键词：短访也先下同域子集，断网先保入口域可用。 */
const ENTRY_URL_KEYWORDS: Record<string, readonly string[]> = {
  subject: ['SubjectHubView', 'LifeTheatreView', 'HistoryMapView', 'subject', 'life', 'history'],
  'history-map': ['HistoryMapView', 'terrain', 'SubjectHubView', 'LifeTheatreView', 'history'],
  'life-theatre': ['LifeTheatreView', 'SubjectHubView', 'HistoryMapView', 'life'],
  games: ['GamePlayView', 'GameLobbyView', 'arcade'],
  'arcade-play': ['GameLobbyView', 'GamePlayView', 'arcade'],
  puzzles: ['PuzzleFocusView', 'PuzzleLabView', 'puzzle'],
  'puzzle-play': ['PuzzleLabView', 'PuzzleFocusView', 'puzzle'],
  science: ['ScienceView', 'QuizFocusView', 'WorldView', 'CosmosView'],
  'science-quiz': ['ScienceView', 'QuizFocusView', 'WorldView', 'CosmosView'],
  world: ['WorldView', 'QuizFocusView', 'ScienceView', 'CosmosView'],
  'world-quiz': ['WorldView', 'QuizFocusView', 'ScienceView', 'CosmosView'],
  cosmos: ['CosmosView', 'QuizFocusView', 'ScienceView', 'WorldView'],
  'cosmos-quiz': ['CosmosView', 'QuizFocusView', 'ScienceView', 'WorldView'],
  math24: ['Math24LobbyView', 'Math24PlayView', 'GameLobbyView'],
  game: ['Math24LobbyView', 'GameLobbyView'],
  summary: ['Math24LobbyView', 'GameLobbyView'],
  home: ['PortalHomeView', 'LoginGateView', 'AppModals'],
  login: ['LoginGateView', 'PortalHomeView', 'AppModals'],
  me: ['MeView', 'SubjectHubView'],
  archive: ['MeView', 'SubjectHubView'],
};

/** 按入口同域关键词稳定排序离线下载清单；未命中保持原档位顺序。 */
export function orderOfflineUrls(urls: readonly string[], entryName: string): string[] {
  const keywords = ENTRY_URL_KEYWORDS[entryName] ?? [];
  const rank = (url: string): number => {
    const index = keywords.findIndex((keyword) => url.includes(keyword));
    return index === -1 ? keywords.length : index;
  };
  return urls
    .map((url, index) => ({ url, index, rank: rank(url) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((item) => item.url);
}

async function fetchManifest(): Promise<PrecacheManifest> {
  const res = await fetch('precache-manifest.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`manifest ${res.status}`);
  return (await res.json()) as PrecacheManifest;
}

/** 统计清单文件已缓存数，刷新设置页状态。 */
export async function refreshOfflinePackState(): Promise<OfflinePackState> {
  if (!('serviceWorker' in navigator) || !('caches' in window)) {
    offlinePackState.status = 'unsupported';
    return offlinePackState;
  }
  try {
    const manifest = await fetchManifest();
    const urls = [...manifest.tiers.t0, ...manifest.tiers.t1, ...manifest.tiers.t2];
    let done = 0;
    for (const url of urls) {
      if (await caches.match(url, { ignoreVary: true })) done += 1;
    }
    offlinePackState.version = manifest.version;
    offlinePackState.done = done;
    offlinePackState.total = urls.length;
    if (offlinePackState.status !== 'downloading') {
      offlinePackState.status = done >= urls.length ? 'ready' : done > 0 ? 'partial' : 'idle';
    }
  } catch {
    if (offlinePackState.status === 'unknown') offlinePackState.status = 'idle';
  }
  return offlinePackState;
}

let downloading: Promise<void> | null = null;

/** 指挥 SW 串行下载指定档位，进度经 MessageChannel 回报。 */
export function downloadOfflinePack(tiers: PrecacheTier[] = ['t1', 't2']): Promise<void> {
  if (downloading) return downloading;
  downloading = (async () => {
    if (!('serviceWorker' in navigator)) {
      offlinePackState.status = 'unsupported';
      return;
    }
    const registration = await navigator.serviceWorker.ready;
    const worker = registration.active ?? navigator.serviceWorker.controller;
    if (!worker) return;
    offlinePackState.status = 'downloading';
    // 入口感知排序：先下入口同域子集，短访断网也先保同域可用。
    let orderedUrls: string[] | undefined;
    try {
      const manifest = await fetchManifest();
      const wanted = tiers.flatMap((tier) => manifest.tiers[tier]);
      orderedUrls = orderOfflineUrls(wanted, matchEntryRoute(window.location.hash).name);
    } catch {
      orderedUrls = undefined;
    }
    await new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = (event: MessageEvent) => {
        const data = event.data as { type?: string; done?: number; total?: number };
        if (data.type === 'offline-progress') {
          offlinePackState.done = data.done ?? offlinePackState.done;
          offlinePackState.total = data.total ?? offlinePackState.total;
        }
        if (data.type === 'offline-done') resolve();
      };
      worker.postMessage({ type: 'download-tiers', tiers, urls: orderedUrls }, [channel.port2]);
      // SW 异常时不无限等：2 分钟后按现状刷新状态。
      window.setTimeout(resolve, 120_000);
    });
    offlinePackState.status = 'idle';
    await refreshOfflinePackState();
  })().finally(() => {
    downloading = null;
  });
  return downloading;
}

let idleScheduled = false;

/** 入口可交互后空闲自动下载（只调度一次），并申请持久化存储降低回收概率。 */
export function scheduleIdleOfflineDownload(): void {
  if (idleScheduled || typeof window === 'undefined' || !import.meta.env.PROD) return;
  idleScheduled = true;
  const conn = (navigator as Navigator & { connection?: ConnectionLike }).connection;
  const tiers = autoDownloadTiers(conn);
  void navigator.storage?.persist?.().catch(() => false);
  if (tiers.length === 0) return;
  const run = () => {
    if (document.hidden) {
      window.setTimeout(run, 5000);
      return;
    }
    void downloadOfflinePack(tiers);
  };
  // 入口可交互 + 空闲即启动（不再固定延后 12s）：短访也先下入口同域子集；
  // 串行下载 + 同域排序避免与入口页后续资源抢带宽。
  const ric = window.requestIdleCallback;
  if (typeof ric === 'function') ric(run, { timeout: 5000 });
  else window.setTimeout(run, 5000);
}
