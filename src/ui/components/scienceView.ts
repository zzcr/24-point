import { CHINA_CITIES } from '../canvas/earthData';
import {
  deriveEarthInfo,
  type EarthLabState,
} from '../canvas/earthLabCanvas';
import { escapeHtml } from './icons';
import { renderMascotBar } from './mascot';

export interface ScienceQuizQuestion {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

export const SCIENCE_QUIZ: readonly ScienceQuizQuestion[] = [
  {
    id: 'q_daynight',
    question: '1. 地球上为什么会每天交替出现白天和黑夜？',
    options: [
      'A. 太阳每天晚上会关灯睡觉',
      'B. 地球绕着地轴自西向东自转，朝向太阳是白天、背向太阳是黑夜',
      'C. 月亮把太阳挡住了',
    ],
    correctIndex: 1,
    explanation: '答对啦！地球自己不发光，绕着地轴自西向东自转一圈约 24 小时，所以每天都有白天和黑夜！',
  },
  {
    id: 'q_seasons',
    question: '2. 地球有春夏秋冬四季，最关键的原因是什么？',
    options: [
      'A. 地轴倾斜 23.5° 并绕太阳公转，导致阳光直射点南北移动',
      'B. 夏天地球离太阳近、冬天离太阳远',
      'C. 太阳夏天变热、冬天变冷',
    ],
    correctIndex: 0,
    explanation: '太棒了！并不是距离远近哦（北半球冬天地球反而更靠近太阳！），真正原因是地轴倾斜 23.5° + 公转！',
  },
  {
    id: 'q_tilt0',
    question: '3. 如果做实验把地球的地轴摆正成 0°（完全垂直），会发生什么？',
    options: [
      'A. 一年会有八个季节',
      'B. 太阳永远直射赤道，地球不再有春夏秋冬交替',
      'C. 地球会停止自转',
    ],
    correctIndex: 1,
    explanation: '完全正确！你可以拉动上面的「地轴倾角」滑块到 0° 亲自验证一下哦！',
  },
  {
    id: 'q_city_east_west',
    question: '4. 同样在北京时间早上 7:00，为什么上海比乌鲁木齐更早天亮？',
    options: [
      'A. 因为地球自西向东转，上海在东边更早转入太阳光照区',
      'B. 因为上海海拔更高',
      'C. 因为乌鲁木齐没有阳光',
    ],
    correctIndex: 0,
    explanation: '超厉害！你可以在上面分别切换「上海」「深圳」「乌鲁木齐」，亲眼看 3D 地球上不同经度的日出先后！',
  },
];

export function computeSkyStyle(localSolarHour: number): {
  bg: string;
  celestialIcon: string;
  leftPct: number;
  bottomPct: number;
} {
  const h = ((localSolarHour % 24) + 24) % 24;
  if (h >= 6 && h <= 18) {
    const p = (h - 6) / 12;
    const arc = Math.sin(p * Math.PI);
    const bg =
      h < 8 || h > 16.5
        ? 'linear-gradient(180deg, #3b2d7a 0%, #f97316 65%, #fde047 100%)'
        : 'linear-gradient(180deg, #0284c7 0%, #38bdf8 65%, #bae6fd 100%)';
    return {
      bg,
      celestialIcon: '☀️',
      leftPct: 12 + p * 76,
      bottomPct: 14 + arc * 64,
    };
  }
  const nightP = h > 18 ? (h - 18) / 12 : (h + 6) / 12;
  const arc = Math.sin(nightP * Math.PI);
  return {
    bg: 'linear-gradient(180deg, #070b24 0%, #172554 70%, #1e1b4b 100%)',
    celestialIcon: '🌙',
    leftPct: 12 + nightP * 76,
    bottomPct: 14 + arc * 62,
  };
}

export function renderScienceFullscreenHud(lab: EarthLabState): string {
  const info = deriveEarthInfo(lab);
  const city = info.city;
  const fsTelemetryText =
    lab.mode === 'daynight'
      ? `📍 中国·${city.name} ｜ ${info.timeIcon} ${info.timePhase} ｜ 北京时间 ${info.beijingTimeText} ｜ 当地太阳时 ${info.localSolarText}`
      : `📍 中国·${city.name} ｜ ${info.northIcon} ${info.northSeason}（约${info.cityTempC}°C · 白昼${info.cityDaylightHours}h）｜ ${info.monthLabel} · ${info.sunDirectLabel} ｜ 倾角 ${lab.tiltDeg.toFixed(1)}°`;

  return `
    <div class="fs-top-hud">
      <div class="fs-top-left">
        <button class="nav-pill ${lab.mode === 'daynight' ? 'active' : ''}" data-action="sci-set-mode" data-mode="daynight">
          ☀️ 昼夜自转
        </button>
        <button class="nav-pill ${lab.mode === 'seasons' ? 'active' : ''}" data-action="sci-set-mode" data-mode="seasons">
          🌸 四季公转
        </button>
        <div class="fs-city-strip">
          ${CHINA_CITIES.map(
            (c) => `
            <button class="city-pill ${c.id === city.id ? 'active' : ''}" data-action="sci-set-city" data-city="${c.id}">
              ${escapeHtml(c.name)}
            </button>
          `,
          ).join('')}
        </div>
      </div>
      <button class="canvas-fs-btn exit" data-action="sci-toggle-fullscreen" title="退出全屏 (Esc)">
        ✕ 退出全屏
      </button>
    </div>

    <div class="fs-bottom-hud">
      <div class="fs-telemetry" id="sci-fs-telemetry">${escapeHtml(fsTelemetryText)}</div>
      <div class="fs-controls-row">
        <button class="btn-cosmic ${lab.playing ? '' : 'btn-emerald'}" style="padding:7px 14px;font-size:0.84rem;" data-action="sci-toggle-play">
          ${lab.playing ? '⏸️ 暂停' : '▶️ 播放'}
        </button>
        ${
          lab.mode === 'daynight'
            ? `
              <input
                id="sci-fs-slider"
                class="cosmic-range fs-range"
                type="range"
                min="0"
                max="24"
                step="0.1"
                value="${lab.hour.toFixed(1)}"
                data-science-input="hour"
                aria-label="全屏时间滑块"
              />
              <div class="fs-quick-group">
                <button class="btn-soft" data-action="sci-set-hour" data-value="6">🌅 清晨</button>
                <button class="btn-soft" data-action="sci-set-hour" data-value="12">☀️ 正午</button>
                <button class="btn-soft" data-action="sci-set-hour" data-value="18">🌇 傍晚</button>
                <button class="btn-soft" data-action="sci-set-hour" data-value="0">🌙 午夜</button>
              </div>
            `
            : `
              <input
                id="sci-fs-slider"
                class="cosmic-range fs-range"
                type="range"
                min="0"
                max="360"
                step="1"
                value="${Math.round(lab.orbitDeg)}"
                data-science-input="orbitDeg"
                aria-label="全屏公转滑块"
              />
              <div class="fs-quick-group">
                <button class="btn-soft" data-action="sci-set-orbit" data-value="0">🌸 春分</button>
                <button class="btn-soft" data-action="sci-set-orbit" data-value="90">☀️ 夏至</button>
                <button class="btn-soft" data-action="sci-set-orbit" data-value="180">🍂 秋分</button>
                <button class="btn-soft" data-action="sci-set-orbit" data-value="270">❄️ 冬至</button>
                <button class="btn-soft" data-action="sci-set-tilt" data-value="${lab.tiltDeg < 2 ? '23.5' : '0'}" style="border-color:#a78bfa;">
                  ${lab.tiltDeg < 2 ? '🌍 恢复23.5°' : '🧪 摆正0°'}
                </button>
              </div>
            `
        }
      </div>
    </div>
  `;
}

export function renderScienceFullscreenModal(lab: EarthLabState): string {
  return `
    <div class="earth-canvas-wrap is-fullscreen" id="earth-canvas-wrap">
      <canvas id="earth-lab-canvas"></canvas>
      <div id="earth-fs-hud-layer">
        ${renderScienceFullscreenHud(lab)}
      </div>
    </div>
  `;
}

export function renderScienceView(
  lab: EarthLabState,
  quizAnswers: Readonly<Record<string, number>>,
  isFullscreen = false,
): string {
  const info = deriveEarthInfo(lab);
  const city = info.city;
  const sky = computeSkyStyle(info.localSolarHour);

  const cityPickerHtml = `
    <div class="city-picker-bar" aria-label="选择中国城市定位">
      <div class="city-picker-label">
        <span>📍 小朋友定位（中国）：</span>
        <strong style="color:#fde047;">${escapeHtml(city.name)}</strong>
        <span class="city-coord-tag">北纬 ${city.lat.toFixed(1)}° · 东经 ${city.lon.toFixed(1)}° · ${escapeHtml(city.tag)}</span>
      </div>
      <div class="city-pills-row">
        ${CHINA_CITIES.map(
          (c) => `
          <button
            class="city-pill ${c.id === city.id ? 'active' : ''}"
            data-action="sci-set-city"
            data-city="${c.id}"
            aria-pressed="${c.id === city.id}"
          >
            ${c.id === city.id ? '📍 ' : ''}${escapeHtml(c.name)}
          </button>
        `,
        ).join('')}
      </div>
    </div>
  `;

  const controlsHtml =
    lab.mode === 'daynight'
      ? `
        <div class="science-dashboard">
          <div class="sky-window" id="sci-sky-window" style="background:${sky.bg};">
            <div class="sky-badge" id="sci-sky-badge">${info.timeIcon} ${city.name}·${info.timePhase} · 当地太阳时 ${info.localSolarText}</div>
            <div class="sky-celestial" id="sci-sky-celestial" style="left:${sky.leftPct}%;bottom:${sky.bottomPct}%;">${sky.celestialIcon}</div>
            <div class="sky-ground">🏡 中国·${escapeHtml(city.name)}（北京时间 <span id="sci-bjt-inline">${info.beijingTimeText}</span>）</div>
          </div>

          <div class="science-controls-card">
            <div class="science-slider-row">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.86rem;font-weight:800;gap:8px;">
                <span>🕐 拨动北京时间（自转 1 圈 = 24 小时）</span>
                <span id="sci-hour-val" style="color:#fde047;font-family:var(--font-number);">${info.beijingTimeText}</span>
              </div>
              <input
                id="sci-hour-slider"
                class="cosmic-range"
                type="range"
                min="0"
                max="24"
                step="0.1"
                value="${lab.hour.toFixed(1)}"
                data-science-input="hour"
                aria-label="地球时间滑块"
              />
            </div>

            <div class="science-quick-pills">
              <button class="btn-soft" data-action="sci-set-hour" data-value="6">🌅 清晨 6:00</button>
              <button class="btn-soft" data-action="sci-set-hour" data-value="12">☀️ 正午 12:00</button>
              <button class="btn-soft" data-action="sci-set-hour" data-value="18">🌇 傍晚 18:00</button>
              <button class="btn-soft" data-action="sci-set-hour" data-value="0">🌙 午夜 0:00</button>
            </div>

            <div class="science-math-link">
              🎯 <strong>${escapeHtml(city.name)}天文小贴士：</strong>${escapeHtml(city.funFact)}
            </div>
          </div>
        </div>
      `
      : `
        <div class="science-dashboard">
          <div class="season-stats-panel">
            <div class="season-stat-row">
              <div class="season-hemi-card north">
                <div class="season-hemi-title">🇨🇳 中国·${escapeHtml(city.name)}</div>
                <div class="season-hemi-main" id="sci-north-season">${info.northIcon} ${info.northSeason}</div>
                <div class="season-hemi-sub" id="sci-north-meta">约 ${info.cityTempC}°C · 白昼 ${info.cityDaylightHours}h</div>
                <div class="season-hemi-sub" id="sci-sun-times" style="margin-top:2px;color:#fde68a;">日出 ${info.sunriseText} · 日落 ${info.sunsetText}</div>
              </div>
              <div class="season-hemi-card south">
                <div class="season-hemi-title">🦘 南半球（澳洲）</div>
                <div class="season-hemi-main" id="sci-south-season">${info.southIcon} ${info.southSeason}</div>
                <div class="season-hemi-sub">与北半球季节完全相反</div>
                <div class="season-hemi-sub" id="sci-elev-meta" style="margin-top:2px;color:#bae6fd;">${escapeHtml(city.name)}正午太阳高度 ${info.noonElevationDeg}°</div>
              </div>
            </div>
            <div class="season-direct-pill" id="sci-direct-pill">
              📅 <strong id="sci-month-val">${info.monthLabel}</strong>（<span id="sci-term-val">${info.solarTerm}</span>） · ☀️ <span id="sci-direct-val">${info.sunDirectLabel}</span>
            </div>
          </div>

          <div class="science-controls-card">
            <div class="science-slider-row">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.86rem;font-weight:800;">
                <span>🌍 拖动 3D 公转轨道（公转 1 圈 = 1 年）</span>
                <span id="sci-orbit-val" style="color:#38bdf8;">${info.monthLabel}</span>
              </div>
              <input
                id="sci-orbit-slider"
                class="cosmic-range"
                type="range"
                min="0"
                max="360"
                step="1"
                value="${Math.round(lab.orbitDeg)}"
                data-science-input="orbitDeg"
                aria-label="地球公转位置滑块"
              />
            </div>

            <div class="science-quick-pills">
              <button class="btn-soft" data-action="sci-set-orbit" data-value="0">🌸 春分</button>
              <button class="btn-soft" data-action="sci-set-orbit" data-value="90">☀️ 夏至</button>
              <button class="btn-soft" data-action="sci-set-orbit" data-value="180">🍂 秋分</button>
              <button class="btn-soft" data-action="sci-set-orbit" data-value="270">❄️ 冬至</button>
            </div>

            <div class="science-tilt-box">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:0.84rem;font-weight:800;">
                <span>🧪 趣味实验：地轴倾角 <strong id="sci-tilt-val" style="color:#fde047;">${lab.tiltDeg.toFixed(1)}°</strong></span>
                <div style="display:flex;gap:6px;">
                  <button class="btn-soft" style="padding:4px 9px;font-size:0.76rem;" data-action="sci-set-tilt" data-value="0">摆正成 0°</button>
                  <button class="btn-soft" style="padding:4px 9px;font-size:0.76rem;border-color:#38bdf8;" data-action="sci-set-tilt" data-value="23.5">真实 23.5°</button>
                </div>
              </div>
              <input
                id="sci-tilt-slider"
                class="cosmic-range"
                type="range"
                min="0"
                max="45"
                step="0.5"
                value="${lab.tiltDeg}"
                data-science-input="tiltDeg"
                aria-label="地轴倾角实验滑块"
              />
            </div>
          </div>
        </div>
      `;

  const quizHtml = SCIENCE_QUIZ.map((q) => {
    const picked = quizAnswers[q.id];
    const answered = picked !== undefined;
    const isCorrect = picked === q.correctIndex;
    return `
      <div class="quiz-card">
        <div style="font-weight:900;font-size:0.94rem;margin-bottom:8px;">${escapeHtml(q.question)}</div>
        <div class="quiz-options">
          ${q.options
            .map((opt, idx) => {
              let cls = 'quiz-opt';
              if (answered) {
                if (idx === q.correctIndex) cls += ' correct';
                else if (idx === picked) cls += ' wrong';
              }
              return `
                <button class="${cls}" data-action="sci-answer-quiz" data-qid="${q.id}" data-idx="${idx}">
                  ${escapeHtml(opt)}
                </button>
              `;
            })
            .join('')}
        </div>
        ${
          answered
            ? `<div class="quiz-feedback ${isCorrect ? 'ok' : 'retry'}">${isCorrect ? '🌟 ' : '💡 '}${escapeHtml(q.explanation)}</div>`
            : ''
        }
      </div>
    `;
  }).join('');

  const canvasAreaHtml = isFullscreen
    ? `
      <div class="earth-canvas-wrap" style="display:flex;align-items:center;justify-content:center;color:var(--text-muted);font-weight:800;">
        🌌 3D 地球实验室正在全屏影院模式播放中...
      </div>
    `
    : `
      <div class="earth-canvas-wrap" id="earth-canvas-wrap">
        <canvas id="earth-lab-canvas"></canvas>
        <button class="canvas-fs-btn" data-action="sci-toggle-fullscreen" title="全屏沉浸观看">
          ⛶ 全屏观看
        </button>
      </div>
    `;

  return `
    <section class="glass-panel science-header-card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div>
          <h2 style="font-size:1.2rem;font-weight:900;">🌍 3D 地球实验室 · 昼夜与四季</h2>
          <p style="font-size:0.83rem;color:var(--text-muted);margin-top:3px;">真实 3D 蓝星光影、晨昏霞光、城市夜灯与中国城市精准定位，动手探索宇宙规律！</p>
        </div>
        <div class="science-mode-switch" role="tablist">
          <button class="nav-pill ${lab.mode === 'daynight' ? 'active' : ''}" data-action="sci-set-mode" data-mode="daynight">
            ☀️ 白天与黑夜（自转）
          </button>
          <button class="nav-pill ${lab.mode === 'seasons' ? 'active' : ''}" data-action="sci-set-mode" data-mode="seasons">
            🌸 春夏秋冬（公转）
          </button>
        </div>
      </div>
    </section>

    <section class="glass-panel science-stage-panel">
      ${cityPickerHtml}

      ${canvasAreaHtml}

      <div class="science-toolbar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-cosmic ${lab.playing ? '' : 'btn-emerald'}" style="padding:8px 18px;font-size:0.9rem;" data-action="sci-toggle-play">
            ${lab.playing ? '⏸️ 暂停动画' : '▶️ 播放动画'}
          </button>
          <button class="btn-soft ${lab.speed === 0.5 ? 'active-chip' : ''}" data-action="sci-set-speed" data-value="0.5">🐢 慢速</button>
          <button class="btn-soft ${lab.speed === 1 ? 'active-chip' : ''}" data-action="sci-set-speed" data-value="1">🚀 正常</button>
          <button class="btn-soft ${lab.speed === 2 ? 'active-chip' : ''}" data-action="sci-set-speed" data-value="2">⚡ 加速</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-soft ${lab.showRays ? 'active-chip' : ''}" data-action="sci-toggle-rays">☀️ 太阳光线</button>
          <button class="btn-soft ${lab.showGuides ? 'active-chip' : ''}" data-action="sci-toggle-guides">📐 地轴标注</button>
          <button class="btn-soft" style="border-color:var(--accent-gold);color:#fde047;" data-action="sci-toggle-fullscreen">⛶ 全屏观看</button>
        </div>
      </div>

      ${controlsHtml}
    </section>

    <div id="sci-mascot-wrap">
      ${renderMascotBar(
        lab.tiltDeg < 2 && lab.mode === 'seasons' ? 'celebrate' : 'happy',
        lab.mode === 'daynight' ? info.dayNightTip : info.seasonTip,
        `📍 中国·${city.name}`,
      )}
    </div>

    <section class="glass-panel" style="display:flex;flex-direction:column;gap:12px;">
      <h3 style="font-size:1.08rem;font-weight:900;">🧠 星宝宇宙小问答（边玩边记牢！）</h3>
      <div class="quiz-grid">${quizHtml}</div>
    </section>
  `;
}
