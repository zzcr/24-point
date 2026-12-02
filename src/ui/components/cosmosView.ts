import {
  COSMOS_QUESTION_BANK,
  DEEP_SPACE_TOPICS,
  SOLAR_BODIES,
  type CosmosQuizMode,
  type CosmosQuizStatsRecord,
  type CosmosQuizTier,
  type SolarBody,
} from '../../core/cosmos/cosmosQuizBank';
import { renderCosmosArenaSection } from './cosmosArena';
import { escapeHtml } from './icons';
import { renderMascotBar } from './mascot';

export type CosmosSubTab = 'explore' | 'arena';

export interface CosmosPageState {
  subTab: CosmosSubTab;
  selectedBodyId: string;
  playing: boolean;
  speed: number;
  topDown: boolean;
  quizMode: CosmosQuizMode;
  quizTier: CosmosQuizTier;
  quizStats: CosmosQuizStatsRecord;
}

export function getActiveSolarBody(id: string): SolarBody {
  return SOLAR_BODIES.find((b) => b.id === id) ?? SOLAR_BODIES[6]!; // Saturn default
}

function renderBodyVisualSvg(body: SolarBody): string {
  const uid = `cos_${body.id}`;
  const ringBack = body.hasRings
    ? `<ellipse cx="60" cy="60" rx="52" ry="15" fill="none" stroke="${body.ringColor ?? '#fde68a'}" stroke-width="${body.id === 'saturn' ? 7 : 3}" transform="rotate(${body.id === 'uranus' ? 78 : -18} 60 60)"/>`
    : '';
  const redSpot = body.hasRedSpot
    ? `<ellipse cx="70" cy="69" rx="9" ry="5.5" fill="#dc2626" opacity="0.9"/>`
    : '';
  return `
    <svg viewBox="0 0 120 120" width="92" height="92" aria-hidden="true">
      <defs>
        <radialGradient id="${uid}" cx="32%" cy="28%" r="72%">
          <stop offset="0%" stop-color="${body.accentColor}"/>
          <stop offset="58%" stop-color="${body.color}"/>
          <stop offset="100%" stop-color="#0b102c"/>
        </radialGradient>
      </defs>
      ${ringBack}
      <circle cx="60" cy="60" r="${body.id === 'sun' ? 36 : 31}" fill="url(#${uid})"/>
      ${redSpot}
    </svg>
  `;
}

export function renderCosmosSpotlightCard(body: SolarBody): string {
  const idx = SOLAR_BODIES.findIndex((b) => b.id === body.id);
  const prev = SOLAR_BODIES[(idx - 1 + SOLAR_BODIES.length) % SOLAR_BODIES.length]!;
  const next = SOLAR_BODIES[(idx + 1) % SOLAR_BODIES.length]!;

  const typeLabel =
    body.type === 'star'
      ? '⭐ 恒星'
      : body.type === 'terrestrial'
        ? '⛰️ 岩石行星'
        : body.type === 'gas'
          ? '💨 气态巨行星'
          : '🧊 冰巨星';

  return `
    <div class="cosmos-spot-header" style="border-bottom:1px solid var(--border-soft);">
      <div style="flex-shrink:0;">${renderBodyVisualSvg(body)}</div>
      <div style="flex:1;min-width:0;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="world-badge" style="background:${body.color};">${body.order === 0 ? '中心恒星' : `第 ${body.order} 颗行星`}</span>
          <span class="step-chip" style="padding:2px 8px;font-size:0.72rem;">${typeLabel}</span>
        </div>
        <h3 style="font-size:1.35rem;font-weight:900;margin-top:4px;">
          ${body.icon} ${escapeHtml(body.name)} <span style="font-size:0.84rem;color:var(--text-muted);font-weight:700;">${body.enName}</span>
        </h3>
        <div style="font-size:0.84rem;color:#fde047;font-weight:900;margin-top:3px;">
          🏆 ${escapeHtml(body.superlative)}
        </div>
      </div>
    </div>

    <div class="cosmos-metrics-grid">
      <div class="cosmos-metric-box">
        <span>直径规模</span>
        <strong>${escapeHtml(body.diameterVsEarth)}</strong>
      </div>
      <div class="cosmos-metric-box">
        <span>公转周期（1年）</span>
        <strong>${escapeHtml(body.orbitPeriod)}</strong>
      </div>
      <div class="cosmos-metric-box">
        <span>自转周期（1天）</span>
        <strong>${escapeHtml(body.dayLength)}</strong>
      </div>
      <div class="cosmos-metric-box">
        <span>表面温度</span>
        <strong>${escapeHtml(body.avgTemp)}</strong>
      </div>
    </div>

    <p style="font-size:0.88rem;color:var(--text-secondary);line-height:1.55;">
      ${escapeHtml(body.summary)}
    </p>

    <div class="world-detail-box metaphor">
      <strong>🌟 形象比一比：</strong>${escapeHtml(body.kidMetaphor)}
    </div>
    <div class="world-detail-box math">
      <strong>🔢 趣味宇宙冷知识：</strong>${escapeHtml(body.mathFunFact)}
    </div>

    <div class="world-spotlight-nav">
      <button class="btn-soft" data-action="cosmos-select-body" data-id="${prev.id}">
        ⬅️ ${prev.icon} ${escapeHtml(prev.name)}
      </button>
      <button class="btn-cosmic" style="padding:8px 16px;font-size:0.86rem;" data-action="cosmos-select-body" data-id="${next.id}">
        下一颗：${next.icon} ${escapeHtml(next.name)} →
      </button>
    </div>
  `;
}

export function renderCosmosFullscreenHud(state: CosmosPageState): string {
  const body = getActiveSolarBody(state.selectedBodyId);
  return `
    <div class="fs-top-hud">
      <div class="fs-top-left">
        <span style="font-weight:900;font-size:0.88rem;color:#fde047;padding:0 6px;">🪐 太阳系全屏影院</span>
        <div class="fs-city-strip">
          ${SOLAR_BODIES.map(
            (b) => `
            <button class="city-pill ${b.id === body.id ? 'active' : ''}" data-action="cosmos-select-body" data-id="${b.id}">
              ${b.icon} ${escapeHtml(b.name)}
            </button>
          `,
          ).join('')}
        </div>
      </div>
      <button class="canvas-fs-btn exit" data-action="cosmos-toggle-fullscreen" title="退出全屏 (Esc)">
        ✕ 退出全屏
      </button>
    </div>

    <div class="fs-bottom-hud">
      <div class="fs-telemetry">
        ${body.icon} ${escapeHtml(body.name)}（${escapeHtml(body.superlative)}）｜ 直径：${escapeHtml(body.diameterVsEarth)} ｜ 公转：${escapeHtml(body.orbitPeriod)}
      </div>
      <div class="fs-controls-row">
        <button class="btn-cosmic ${state.playing ? '' : 'btn-emerald'}" style="padding:6px 14px;font-size:0.84rem;" data-action="cosmos-toggle-play">
          ${state.playing ? '⏸️ 暂停' : '▶️ 播放'}
        </button>
        <button class="btn-soft" data-action="cosmos-toggle-view">${state.topDown ? '📐 切回3D倾斜' : '🔭 俯视全景'}</button>
        <button class="btn-soft ${state.speed === 0.5 ? 'active-chip' : ''}" data-action="cosmos-set-speed" data-value="0.5">🐢 慢速</button>
        <button class="btn-soft ${state.speed === 1 ? 'active-chip' : ''}" data-action="cosmos-set-speed" data-value="1">🚀 正常</button>
        <button class="btn-soft ${state.speed === 2.5 ? 'active-chip' : ''}" data-action="cosmos-set-speed" data-value="2.5">⚡ 加速</button>
      </div>
    </div>
  `;
}

export function renderCosmosFullscreenModal(state: CosmosPageState): string {
  return `
    <div class="earth-canvas-wrap is-fullscreen" id="cosmos-solar-wrap">
      <canvas id="cosmos-solar-canvas"></canvas>
      <div id="cosmos-fs-hud-layer">
        ${renderCosmosFullscreenHud(state)}
      </div>
    </div>
  `;
}

export function renderCosmosView(state: CosmosPageState, isFullscreen = false): string {
  const hasActiveQuiz = state.quizStats.activeSession?.status === 'playing';
  const subTabBarHtml = `
    <section class="glass-panel world-subtab-bar">
      <div>
        <h2 style="font-size:1.18rem;font-weight:900;">🌌 宇宙科普馆 · 八大行星、银河系与黑洞</h2>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-top:2px;">观察实时运行的 3D 太阳系八大行星，探索银河系与黑洞奥秘，再去「宇宙之最赛题集」赢取 S 级！</p>
      </div>
      <div class="tab-bar" role="tablist">
        <button class="nav-pill ${state.subTab === 'explore' ? 'active' : ''}" data-action="cosmos-set-subtab" data-subtab="explore">
          🪐 交互太阳系 & 宇宙百科
        </button>
        <button class="nav-pill ${state.subTab === 'arena' ? 'active' : ''}" data-action="cosmos-set-subtab" data-subtab="arena">
          🏆 宇宙之最赛题集（训练/比赛）${hasActiveQuiz ? ' ●' : ''}
        </button>
      </div>
    </section>
  `;

  if (state.subTab === 'arena') {
    return `
      ${subTabBarHtml}
      ${renderCosmosArenaSection({
        selectedMode: state.quizMode,
        selectedTier: state.quizTier,
        stats: state.quizStats,
      })}
    `;
  }

  const activeBody = getActiveSolarBody(state.selectedBodyId);
  const planetsOnly = SOLAR_BODIES.filter((b) => b.order > 0);
  const maxPlanetKm = Math.max(...planetsOnly.map((p) => p.diameterKm), 1);

  const solarStageHtml = isFullscreen
    ? `
      <div class="world-globe-box" style="display:flex;align-items:center;justify-content:center;color:var(--text-muted);font-weight:800;">
        🪐 太阳系八大行星正在全屏影院模式播放中...
      </div>
    `
    : `
      <div class="world-globe-box" id="cosmos-solar-wrap">
        <canvas id="cosmos-solar-canvas"></canvas>
        <div class="world-globe-controls">
          <button class="globe-mini-btn" id="cosmos-play-btn" data-action="cosmos-toggle-play">
            ${state.playing ? '⏸️ 暂停' : '▶️ 播放'}
          </button>
          <button class="globe-mini-btn" id="cosmos-view-btn" data-action="cosmos-toggle-view">
            ${state.topDown ? '📐 3D倾斜' : '🔭 俯视'}
          </button>
        </div>
        <button class="canvas-fs-btn" data-action="cosmos-toggle-fullscreen" title="全屏观看太阳系">
          ⛶ 全屏观看
        </button>
      </div>
    `;

  return `
    ${subTabBarHtml}

    ${renderMascotBar(
      'happy',
      `快记口诀「水金地火，木土天海」！点击太阳系动画里的任意行星，看看谁最热、谁最大、谁能浮在水面上吧！`,
      `共 ${COSMOS_QUESTION_BANK.length} 道宇宙之最赛题`,
    )}

    <!-- Section 1: Interactive Live 3D-Perspective Solar System + Planet Spotlight -->
    <section class="glass-panel" style="display:flex;flex-direction:column;gap:14px;">
      <div class="city-picker-bar" style="border-color:rgba(167,139,250,0.38);">
        <div class="city-picker-label">
          <span>🪐 选择太阳系天体（由近到远）：</span>
        </div>
        <div class="city-pills-row">
          ${SOLAR_BODIES.map(
            (b) => `
            <button
              class="city-pill ${b.id === activeBody.id ? 'active' : ''}"
              data-action="cosmos-select-body"
              data-id="${b.id}"
            >
              ${b.icon} ${escapeHtml(b.name)}
            </button>
          `,
          ).join('')}
        </div>
      </div>

      <div class="world-3d-hero-grid">
        ${solarStageHtml}
        <div class="cosmos-spotlight-card" id="cosmos-spotlight-card">
          ${renderCosmosSpotlightCard(activeBody)}
        </div>
      </div>

      <div class="science-toolbar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-soft ${state.speed === 0.5 ? 'active-chip' : ''}" data-action="cosmos-set-speed" data-value="0.5">🐢 慢速观察</button>
          <button class="btn-soft ${state.speed === 1 ? 'active-chip' : ''}" data-action="cosmos-set-speed" data-value="1">🚀 正常速度</button>
          <button class="btn-soft ${state.speed === 2.5 ? 'active-chip' : ''}" data-action="cosmos-set-speed" data-value="2.5">⚡ 极速公转</button>
        </div>
        <button class="btn-soft" style="border-color:var(--accent-gold);color:#fde047;" data-action="cosmos-set-subtab" data-subtab="arena">
          🏆 挑战「宇宙之最」赛题
        </button>
      </div>
    </section>

    <!-- Section 2: Deep Space Encyclopedia (Solar System -> Milky Way -> Black Hole -> Universe) -->
    <section class="glass-panel" style="display:flex;flex-direction:column;gap:14px;">
      <div>
        <h2 style="font-size:1.18rem;font-weight:900;">🔭 从太阳系飞向深空：银河系与神秘黑洞</h2>
        <p style="font-size:0.83rem;color:var(--text-muted);margin-top:2px;">跳出太阳系，认识千亿恒星组成的银河系和连光都逃不出去的宇宙黑洞！</p>
      </div>

      <div class="deep-space-grid">
        ${DEEP_SPACE_TOPICS.map(
          (t) => `
          <article class="deep-space-card" style="--ds-accent:${t.accent};">
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="deep-space-icon">${t.icon}</span>
              <div>
                <span class="world-badge" style="background:${t.accent};">${escapeHtml(t.badge)}</span>
                <h3 style="font-size:1.08rem;font-weight:900;margin-top:4px;">${escapeHtml(t.title)}</h3>
                <div style="font-size:0.76rem;color:#fde047;font-weight:800;">📏 ${escapeHtml(t.scaleText)}</div>
              </div>
            </div>
            <p style="font-size:0.86rem;color:var(--text-secondary);line-height:1.55;">${escapeHtml(t.summary)}</p>
            <ul class="deep-space-list">
              ${t.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
            </ul>
            <div class="science-math-link">
              ✨ <strong>星宝秘籍：</strong>${escapeHtml(t.funFact)}
            </div>
          </article>
        `,
        ).join('')}
      </div>
    </section>

    <!-- Section 3: Eight Planets Diameter Comparison Chart -->
    <section class="glass-panel" style="display:flex;flex-direction:column;gap:14px;">
      <div>
        <h2 style="font-size:1.15rem;font-weight:900;">📊 八大行星个头大 PK（真实直径比例）</h2>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-top:2px;">看一看气态巨行星（木星、土星）比岩石行星（地球、火星、水星）大多少倍！</p>
      </div>
      <div class="comparison-bars">
        ${[...planetsOnly]
          .sort((a, b) => b.diameterKm - a.diameterKm)
          .map((p) => {
            const pct = Math.max(5, Math.round((p.diameterKm / maxPlanetKm) * 100));
            return `
              <div class="comp-bar-item">
                <div class="comp-bar-head">
                  <span style="font-weight:${p.id === 'jupiter' || p.id === 'earth' ? 900 : 700};">${p.icon} ${escapeHtml(p.name)}（${escapeHtml(p.diameterVsEarth)}）</span>
                  <strong style="font-family:var(--font-number);color:${p.color};">${p.diameterKm.toLocaleString()} km</strong>
                </div>
                <div class="comp-bar-track">
                  <div class="comp-bar-fill" style="width:${pct}%;background:${p.color};"></div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    </section>

    <!-- Section 4: CTA Banner to Cosmic Extremes Training & Competition -->
    <section class="resume-banner" style="border-color:rgba(167,139,250,0.6);">
      <div>
        <div class="resume-badge" style="background:rgba(167,139,250,0.25);color:#ddd6fe;">🏆 宇宙之最赛题集 · ${COSMOS_QUESTION_BANK.length} 道分级赛题</div>
        <div style="font-size:1.12rem;font-weight:900;">准备好当小小天文学家了吗？来挑战「宇宙之最」训练与速答赛！</div>
        <div style="font-size:0.84rem;color:var(--text-secondary);margin-top:4px;">
          八大行星之最、银河系光年尺度、黑洞事件视界全覆盖，分星际启蒙 / 银河探险 / 黑洞大师三档！
        </div>
      </div>
      <div class="resume-actions">
        <button class="btn-cosmic btn-gold" data-action="cosmos-set-subtab" data-subtab="arena">
          🏆 进入宇宙之最赛题集
        </button>
      </div>
    </section>
  `;
}
