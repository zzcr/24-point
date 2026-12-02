import type {
  WorldQuizMode,
  WorldQuizStatsRecord,
  WorldQuizTier,
} from '../../core/world/worldQuizBank';
import { escapeHtml } from './icons';
import { renderMascotBar } from './mascot';
import { renderWorldArenaSection } from './worldArena';
import {
  COMPARISON_GROUPS,
  VERTICAL_MILESTONES,
  WORLD_EXTREMES,
  type ComparisonGroup,
  type WorldCategory,
  type WorldExtremeItem,
} from './worldData';

export type WorldSubTab = 'explore' | 'arena';

export interface WorldViewState {
  subTab: WorldSubTab;
  category: WorldCategory;
  activeMilestoneId: string;
  activeComparisonId: ComparisonGroup['id'];
  selectedCardId: string;
  exploredIds: string[];
  autoRotate: boolean;
  quizMode: WorldQuizMode;
  quizTier: WorldQuizTier;
  quizStats: WorldQuizStatsRecord;
}

function formatGps(lat: number, lon: number): string {
  const ns = lat >= 0 ? `北纬 ${lat.toFixed(1)}°` : `南纬 ${Math.abs(lat).toFixed(1)}°`;
  const ew = lon >= 0 ? `东经 ${lon.toFixed(1)}°` : `西经 ${Math.abs(lon).toFixed(1)}°`;
  return `${ns} · ${ew}`;
}

export function getActiveWorldItem(selectedId: string): WorldExtremeItem {
  return WORLD_EXTREMES.find((w) => w.id === selectedId) ?? WORLD_EXTREMES[0]!;
}

/**
 * Renders the live real-scenic-photo Spotlight Card next to the 3D globe.
 * Exported so app.ts can hot-swap it in-place while the 3D Earth smoothly flies!
 */
export function renderWorldSpotlightCard(item: WorldExtremeItem, exploredCount: number): string {
  const idx = WORLD_EXTREMES.findIndex((w) => w.id === item.id);
  const prevItem = WORLD_EXTREMES[(idx - 1 + WORLD_EXTREMES.length) % WORLD_EXTREMES.length]!;
  const nextItem = WORLD_EXTREMES[(idx + 1) % WORLD_EXTREMES.length]!;

  return `
    <div class="world-photo-frame">
      <img
        class="world-spotlight-img"
        src="${item.image}"
        alt="${escapeHtml(item.title)} 实景照片"
        loading="eager"
      />
      <div class="world-photo-overlay-top">
        <span class="world-badge" style="background:${item.accent};">${item.icon} ${escapeHtml(item.badge)}</span>
        ${item.isChinaRelated ? `<span class="world-china-tag solid">🇨🇳 中国骄傲</span>` : ''}
      </div>
      <div class="world-photo-caption">${escapeHtml(item.imageCaption)}</div>
    </div>

    <div class="world-spotlight-body">
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <h3 style="font-size:1.3rem;font-weight:900;">${item.icon} ${escapeHtml(item.title)}</h3>
        <span class="world-spotlight-metric">${escapeHtml(item.metric)}</span>
      </div>

      <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">
        📍 ${escapeHtml(item.location)} ｜ 🛰️ ${formatGps(item.lat, item.lon)}
      </div>

      <p style="font-size:0.88rem;color:var(--text-secondary);line-height:1.52;">
        ${escapeHtml(item.summary)}
      </p>

      <div class="world-detail-box metaphor">
        <strong>🌟 形象比一比：</strong>${escapeHtml(item.kidMetaphor)}
      </div>
      <div class="world-detail-box math">
        <strong>🔢 趣味数学冷知识：</strong>${escapeHtml(item.mathFunFact)}
      </div>

      <div class="world-spotlight-nav">
        <button class="btn-soft" data-action="world-fly-to" data-id="${prevItem.id}">
          ⬅️ ${escapeHtml(prevItem.title.replace(/（.*）/, ''))}
        </button>
        <span style="font-size:0.76rem;color:var(--text-muted);font-weight:800;">
          已探索 ${exploredCount}/${WORLD_EXTREMES.length}
        </span>
        <button class="btn-cosmic" style="padding:8px 16px;font-size:0.86rem;" data-action="world-fly-to" data-id="${nextItem.id}">
          ✈️ 飞往 ${escapeHtml(nextItem.title.replace(/（.*）/, ''))} →
        </button>
      </div>
    </div>
  `;
}

/**
 * Floating HUD rendered inside the Fullscreen 3D World Extremes Globe Theater!
 */
export function renderWorldFullscreenHud(state: WorldViewState): string {
  const item = getActiveWorldItem(state.selectedCardId);
  return `
    <div class="fs-top-hud">
      <div class="fs-top-left">
        <span style="font-weight:900;font-size:0.88rem;color:#fde047;padding:0 6px;">🌐 3D 世界之最</span>
        <div class="fs-city-strip">
          ${WORLD_EXTREMES.map(
            (w) => `
            <button class="city-pill ${w.id === item.id ? 'active' : ''}" data-action="world-fly-to" data-id="${w.id}">
              ${w.icon} ${escapeHtml(w.title.replace(/（.*）/, ''))}
            </button>
          `,
          ).join('')}
        </div>
      </div>
      <button class="canvas-fs-btn exit" data-action="world-toggle-fullscreen" title="退出全屏 (Esc)">
        ✕ 退出全屏
      </button>
    </div>

    <div class="world-fs-photo-card" id="world-fs-photo-card">
      <img src="${item.image}" alt="${escapeHtml(item.title)}" class="world-fs-thumb" />
      <div class="world-fs-card-info">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="world-badge" style="background:${item.accent};">${escapeHtml(item.badge)}</span>
          <strong style="font-size:1rem;">${item.icon} ${escapeHtml(item.title)}</strong>
          <span style="color:#fde047;font-weight:900;font-size:0.88rem;">${escapeHtml(item.metric)}</span>
        </div>
        <div style="font-size:0.78rem;color:#cbd5f5;margin-top:4px;line-height:1.45;">
          ${escapeHtml(item.kidMetaphor)}
        </div>
      </div>
    </div>
  `;
}

export function renderWorldFullscreenModal(state: WorldViewState): string {
  return `
    <div class="earth-canvas-wrap is-fullscreen" id="world-globe-wrap">
      <canvas id="world-globe-canvas"></canvas>
      <div id="world-fs-hud-layer">
        ${renderWorldFullscreenHud(state)}
      </div>
    </div>
  `;
}

function metersToSvgY(meters: number): number {
  const seaY = 152;
  if (meters >= 0) {
    const ratio = Math.pow(Math.min(1, meters / 10000), 0.72);
    return seaY - ratio * 116;
  }
  const ratio = Math.pow(Math.min(1, Math.abs(meters) / 11000), 0.72);
  return seaY + ratio * 124;
}

function renderVerticalExplorerSvg(activeMilestoneId: string): string {
  const active =
    VERTICAL_MILESTONES.find((m) => m.id === activeMilestoneId) ?? VERTICAL_MILESTONES[1]!;
  const activeY = metersToSvgY(active.meters);

  const dotsHtml = VERTICAL_MILESTONES.map((m) => {
    const y = metersToSvgY(m.meters);
    const isAct = m.id === active.id;
    const x =
      m.meters > 5000
        ? 112
        : m.meters > 0
          ? 162
          : m.meters === 0
            ? 200
            : m.meters > -1000
              ? 222
              : 252;
    return `
      <g class="v-dot ${isAct ? 'active' : ''}" data-action="world-set-milestone" data-id="${m.id}" style="cursor:pointer;">
        ${isAct ? `<circle cx="${x}" cy="${y}" r="14" fill="${m.color}" opacity="0.28"/>` : ''}
        <circle cx="${x}" cy="${y}" r="${isAct ? 8 : 5.5}" fill="${m.color}" stroke="#ffffff" stroke-width="${isAct ? 2.5 : 1.5}"/>
        <text x="${x + 13}" y="${y + 4}" font-size="11" font-weight="${isAct ? 900 : 700}" fill="${isAct ? '#fde047' : '#e2e8f0'}">
          ${m.icon} ${m.meters > 0 ? `+${m.meters}m` : `${m.meters}m`}
        </text>
      </g>
    `;
  }).join('');

  return `
    <svg class="vertical-cross-svg" viewBox="0 0 360 300" role="img" aria-label="地球从最高峰到最深海沟的垂直剖面图">
      <defs>
        <linearGradient id="skyLayer" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0b1540"/>
          <stop offset="55%" stop-color="#1d4ed8"/>
          <stop offset="100%" stop-color="#7dd3fc"/>
        </linearGradient>
        <linearGradient id="oceanLayer" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0284c7"/>
          <stop offset="45%" stop-color="#1e3a8a"/>
          <stop offset="100%" stop-color="#060b26"/>
        </linearGradient>
        <linearGradient id="peakGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="28%" stop-color="#cbd5e1"/>
          <stop offset="65%" stop-color="#475569"/>
          <stop offset="100%" stop-color="#1e293b"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="360" height="152" rx="16" fill="url(#skyLayer)"/>
      <rect x="0" y="152" width="360" height="148" fill="url(#oceanLayer)"/>
      <path d="M0 152 L48 135 L112 46 L168 138 L196 152 L212 152 L222 164 L232 152 L238 188 L252 276 L276 196 L325 182 L360 176 L360 300 L0 300 Z"
            fill="url(#peakGrad)" opacity="0.92"/>
      <path d="M112 46 L94 74 L106 70 L114 78 L124 68 L130 74 Z" fill="#ffffff"/>
      <line x1="0" y1="152" x2="360" y2="152" stroke="#67e8f9" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="10" y="146" font-size="10.5" font-weight="800" fill="#e0f2fe">海平面 0m</text>
      <line x1="0" y1="${activeY}" x2="360" y2="${activeY}" stroke="#fde047" stroke-width="1.6" stroke-dasharray="4 4" opacity="0.8"/>
      ${dotsHtml}
    </svg>
  `;
}

export function renderWorldView(state: WorldViewState, isFullscreen = false): string {
  const hasActiveQuiz = state.quizStats.activeSession?.status === 'playing';
  const subTabBarHtml = `
    <div class="glass-panel world-subtab-bar">
      <div>
        <h2 style="font-size:1.18rem;font-weight:900;">🏔️ 世界之最 · 3D 地理探险与赛题集</h2>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-top:2px;">先在 3D 地球仪看实景学知识，再到地理赛题集训练比赛冲 S 级！</p>
      </div>
      <div class="tab-bar" role="tablist">
        <button class="nav-pill ${state.subTab === 'explore' ? 'active' : ''}" data-action="world-set-subtab" data-subtab="explore">
          🌐 3D 地球与实景图鉴
        </button>
        <button class="nav-pill ${state.subTab === 'arena' ? 'active' : ''}" data-action="world-set-subtab" data-subtab="arena">
          🏆 地理赛题集（训练/比赛）${hasActiveQuiz ? ' ●' : ''}
        </button>
      </div>
    </div>
  `;

  if (state.subTab === 'arena') {
    return `
      ${subTabBarHtml}
      ${renderWorldArenaSection({
        selectedMode: state.quizMode,
        selectedTier: state.quizTier,
        stats: state.quizStats,
      })}
    `;
  }

  const exploredSet = new Set(state.exploredIds);
  const activeItem = getActiveWorldItem(state.selectedCardId);
  const activeMilestone =
    VERTICAL_MILESTONES.find((m) => m.id === state.activeMilestoneId) ?? VERTICAL_MILESTONES[1]!;
  const activeComp =
    COMPARISON_GROUPS.find((g) => g.id === state.activeComparisonId) ?? COMPARISON_GROUPS[0]!;

  const filteredCards = WORLD_EXTREMES.filter((item) => {
    if (state.category === 'all') return true;
    if (state.category === 'china') return item.isChinaRelated;
    return item.category === state.category;
  });

  const maxCompVal = Math.max(...activeComp.items.map((i) => i.value), 1);

  const globeStageHtml = isFullscreen
    ? `
      <div class="world-globe-box" style="display:flex;align-items:center;justify-content:center;color:var(--text-muted);font-weight:800;">
        🌐 3D 世界之最地球仪正在全屏探索中...
      </div>
    `
    : `
      <div class="world-globe-box" id="world-globe-wrap">
        <canvas id="world-globe-canvas"></canvas>
        <div class="world-globe-controls">
          <button class="globe-mini-btn ${state.autoRotate ? 'active' : ''}" id="world-auto-btn" data-action="world-toggle-rotate" title="自动缓慢自转">
            ${state.autoRotate ? '⏸️ 停转' : '🔄 自转'}
          </button>
          <button class="globe-mini-btn" data-action="world-zoom-in" title="放大地球">➕</button>
          <button class="globe-mini-btn" data-action="world-zoom-out" title="缩小地球">➖</button>
        </div>
        <button class="canvas-fs-btn" data-action="world-toggle-fullscreen" title="全屏探索 3D 地球">
          ⛶ 全屏3D地球
        </button>
      </div>
    `;

  const cardsHtml = filteredCards
    .map((item) => {
      const isSelected = state.selectedCardId === item.id;
      const isExplored = exploredSet.has(item.id);
      return `
        <article class="world-card ${isSelected ? 'expanded' : ''}" data-world-card-id="${item.id}" style="--world-accent:${item.accent};">
          <button class="world-card-trigger" data-action="world-fly-to" data-id="${item.id}">
            <div class="world-card-thumb-wrap">
              <img class="world-card-thumb" src="${item.image}" alt="${escapeHtml(item.title)}" loading="lazy" />
              <span class="world-badge thumb-badge" style="background:${item.accent};">${item.icon} ${escapeHtml(item.badge)}</span>
              ${isExplored ? `<span class="world-explored-pill">✓ 已探索</span>` : ''}
            </div>
            <div class="world-card-content">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <h4 class="world-card-title">${escapeHtml(item.title)}</h4>
                <span class="world-card-metric">${escapeHtml(item.metric)}</span>
              </div>
              <div class="world-card-loc">📍 ${escapeHtml(item.location)}</div>
              <p class="world-card-summary">${escapeHtml(item.summary)}</p>
            </div>
          </button>
        </article>
      `;
    })
    .join('');

  return `
    ${subTabBarHtml}

    ${renderMascotBar(
      'happy',
      `快用手任意转动这颗 3D 地球仪！点一点地球上的发光图标，飞往全球 12 大「世界之最」欣赏真实风光照片，学完还能去「🏆 地理赛题集」训练和比赛！`,
      `已探索 ${exploredSet.size}/${WORLD_EXTREMES.length}`,
    )}

    <!-- Section 1: Hero 3D Interactive Globe + Real Scenic Photo Spotlight -->
    <section class="glass-panel" style="display:flex;flex-direction:column;gap:14px;">
      <div class="world-3d-hero-grid">
        ${globeStageHtml}
        <div class="world-spotlight-card" id="world-spotlight-card">
          ${renderWorldSpotlightCard(activeItem, exploredSet.size)}
        </div>
      </div>
    </section>

    <!-- Section 2: 12 Scenic Photo Cards Gallery -->
    <section class="glass-panel" style="display:flex;flex-direction:column;gap:14px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div>
          <h2 style="font-size:1.15rem;font-weight:900;">📸 12 大「世界之最」实景图鉴（点击即刻起飞定位！）</h2>
          <p style="font-size:0.82rem;color:var(--text-muted);margin-top:2px;">点击下方任意实景卡片，上方 3D 地球仪会自动飞向它的真实经纬度！</p>
        </div>
        <div class="tab-bar" role="tablist">
          <button class="nav-pill ${state.category === 'all' ? 'active' : ''}" data-action="world-set-cat" data-cat="all">✨ 全部 (${WORLD_EXTREMES.length})</button>
          <button class="nav-pill ${state.category === 'peaks' ? 'active' : ''}" data-action="world-set-cat" data-cat="peaks">🏔️ 高山极点</button>
          <button class="nav-pill ${state.category === 'water' ? 'active' : ''}" data-action="world-set-cat" data-cat="water">🌊 江河湖海</button>
          <button class="nav-pill ${state.category === 'land' ? 'active' : ''}" data-action="world-set-cat" data-cat="land">🏜️ 沙漠奇观</button>
          <button class="nav-pill ${state.category === 'china' ? 'active' : ''}" data-action="world-set-cat" data-cat="china">🇨🇳 中国骄傲</button>
        </div>
      </div>

      <div class="world-cards-grid">
        ${cardsHtml}
      </div>
    </section>

    <!-- Section 3: Vertical Altitude & Abyss Scale Explorer -->
    <section class="glass-panel" style="display:flex;flex-direction:column;gap:14px;">
      <div>
        <h2 style="font-size:1.15rem;font-weight:900;">📏 地球垂直探险尺：从最高点到最深点</h2>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-top:2px;">点击剖面图圆点或地标，直观对比 +8,849 米珠峰与 −10,984 米马里亚纳海沟！</p>
      </div>

      <div class="vertical-explorer-grid">
        <div class="vertical-svg-card">
          ${renderVerticalExplorerSvg(activeMilestone.id)}
        </div>

        <div class="vertical-info-col">
          <div class="vertical-pills">
            ${VERTICAL_MILESTONES.map(
              (m) => `
              <button
                class="city-pill ${m.id === activeMilestone.id ? 'active' : ''}"
                data-action="world-set-milestone"
                data-id="${m.id}"
              >
                ${m.icon} ${escapeHtml(m.name.replace(/（.*）/, ''))}
              </button>
            `,
            ).join('')}
          </div>

          <div class="vertical-detail-card" style="border-color:${activeMilestone.color};">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <div style="font-size:1.1rem;font-weight:900;">${activeMilestone.icon} ${escapeHtml(activeMilestone.name)}</div>
              <span class="vertical-meter-pill" style="background:${activeMilestone.color};">
                ${activeMilestone.meters > 0 ? `+${activeMilestone.meters.toLocaleString()} 米` : `${activeMilestone.meters.toLocaleString()} 米`}
              </span>
            </div>
            <div style="font-size:0.8rem;color:var(--text-muted);font-weight:700;">📍 ${escapeHtml(activeMilestone.location)}</div>
            <p style="font-size:0.88rem;color:var(--text-secondary);line-height:1.55;">${escapeHtml(activeMilestone.desc)}</p>
            <div class="science-math-link">
              🔢 <strong>尺度对比：</strong>${escapeHtml(activeMilestone.mathCompare)}
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Section 4: Proportional Bar Comparison -->
    <section class="glass-panel" style="display:flex;flex-direction:column;gap:14px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div>
          <h2 style="font-size:1.15rem;font-weight:900;">📊 趣味尺度大 PK（真实比例直观看！）</h2>
        </div>
        <div class="tab-bar">
          ${COMPARISON_GROUPS.map(
            (g) => `
            <button class="nav-pill ${g.id === activeComp.id ? 'active' : ''}" data-action="world-set-comp" data-comp="${g.id}">
              ${g.title}
            </button>
          `,
          ).join('')}
        </div>
      </div>

      <div class="comparison-bars">
        ${activeComp.items
          .map((row) => {
            const pct = Math.max(8, Math.round((row.value / maxCompVal) * 100));
            return `
              <div class="comp-bar-item">
                <div class="comp-bar-head">
                  <span style="font-weight:${row.highlight ? 900 : 700};">${escapeHtml(row.name)}</span>
                  <strong style="font-family:var(--font-number);color:${row.color};">${escapeHtml(row.label)}</strong>
                </div>
                <div class="comp-bar-track">
                  <div class="comp-bar-fill" style="width:${pct}%;background:${row.color};"></div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    </section>

    <!-- Section 5: Direct Launch Banner to World Extremes Training & Competition Arena -->
    <section class="resume-banner">
      <div>
        <div class="resume-badge">🏆 地理知识赛题集 · 28 道分级精选赛题</div>
        <div style="font-size:1.12rem;font-weight:900;">学完 3D 图鉴了吗？来场「世界之最」训练或限时速答赛！</div>
        <div style="font-size:0.84rem;color:var(--text-secondary);margin-top:4px;">
          包含实景看图猜地标、尺度对比与趣味原理，分为入门 / 进阶 / 大师三档，成绩自动保存！
        </div>
      </div>
      <div class="resume-actions">
        <button class="btn-cosmic btn-gold" data-action="world-set-subtab" data-subtab="arena">
          🏆 进入地理赛题集
        </button>
      </div>
    </section>
  `;
}
