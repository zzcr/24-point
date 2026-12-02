import type { AppState } from '../../application/gameStore';
import { ACHIEVEMENT_DEFS } from '../../core/game/achievements';
import { DIFFICULTY_MAP } from '../../core/math/difficulty';
import {
  COSMOS_QUESTION_BANK,
  COSMOS_QUIZ_TIER_MAP,
  type CosmosQuizStatsRecord,
} from '../../core/cosmos/cosmosQuizBank';
import {
  EARTH_QUIZ_TIER_MAP,
  type EarthQuizStatsRecord,
} from '../../core/science/earthQuizBank';
import {
  WORLD_QUESTION_BANK,
  WORLD_QUIZ_TIER_MAP,
  type WorldQuizStatsRecord,
} from '../../core/world/worldQuizBank';
import { escapeHtml, formatClock } from './icons';
import { renderMascotBar } from './mascot';

export function renderPortalHomeView(
  state: AppState,
  worldQuizStats: WorldQuizStatsRecord,
  earthQuizStats: EarthQuizStatsRecord,
  cosmosQuizStats: CosmosQuizStatsRecord,
): string {
  const { profile, activeSession, achievements, settings } = state;
  const activeWorldQuiz =
    worldQuizStats.activeSession?.status === 'playing'
      ? worldQuizStats.activeSession
      : null;
  const activeEarthQuiz =
    earthQuizStats.activeSession?.status === 'playing'
      ? earthQuizStats.activeSession
      : null;
  const activeCosmosQuiz =
    cosmosQuizStats.activeSession?.status === 'playing'
      ? cosmosQuizStats.activeSession
      : null;

  // Unified resume banners if user has unfinished 24-point or Geography quiz
  const resumeCards: string[] = [];
  if (activeSession && activeSession.status !== 'completed') {
    const cfg = DIFFICULTY_MAP[activeSession.difficulty];
    const modeLabel = activeSession.mode === 'competition' ? '🏆 24点速算赛' : '🎯 24点训练营';
    const progressText =
      activeSession.variant === 'endless' || activeSession.variant === 'blitz'
        ? `已挑战 ${activeSession.currentIndex + 1} 题`
        : `第 ${activeSession.currentIndex + 1} / ${activeSession.puzzles.length} 题`;
    resumeCards.push(`
      <div class="resume-banner">
        <div>
          <div class="resume-badge">💾 24点存档待续玩</div>
          <div style="font-size:1.02rem;font-weight:900;">${modeLabel} · ${cfg.label}（${cfg.planetName}）</div>
          <div style="font-size:0.83rem;color:var(--text-secondary);margin-top:3px;">
            ${progressText} ｜ 得分 ${activeSession.score} ｜ 用时 ${formatClock(activeSession.totalElapsedMs)}
          </div>
        </div>
        <div class="resume-actions">
          <button class="btn-cosmic btn-gold" data-action="resume-session">▶️ 继续24点</button>
          <button class="btn-soft danger" data-action="abandon-session">放弃</button>
        </div>
      </div>
    `);
  }

  if (activeWorldQuiz) {
    const cfg = WORLD_QUIZ_TIER_MAP[activeWorldQuiz.tier];
    resumeCards.push(`
      <div class="resume-banner" style="border-color:rgba(56,189,248,0.6);">
        <div>
          <div class="resume-badge" style="background:rgba(56,189,248,0.22);color:#7dd3fc;">💾 世界之最赛题待续答</div>
          <div style="font-size:1.02rem;font-weight:900;">
            ${activeWorldQuiz.mode === 'competition' ? '🏆 地理速答赛' : '🎯 地理训练营'} · ${cfg.label}
          </div>
          <div style="font-size:0.83rem;color:var(--text-secondary);margin-top:3px;">
            第 ${activeWorldQuiz.currentIndex + 1} / ${activeWorldQuiz.questions.length} 题 ｜ 得分 ${activeWorldQuiz.score}
          </div>
        </div>
        <div class="resume-actions">
          <button class="btn-cosmic" data-action="portal-go-world-arena">▶️ 继续地理赛题</button>
        </div>
      </div>
    `);
  }

  if (activeEarthQuiz) {
    const cfg = EARTH_QUIZ_TIER_MAP[activeEarthQuiz.tier];
    resumeCards.push(`
      <div class="resume-banner" style="border-color:rgba(52,211,153,0.6);">
        <div>
          <div class="resume-badge" style="background:rgba(52,211,153,0.22);color:#6ee7b7;">💾 地球课堂赛题待续答</div>
          <div style="font-size:1.02rem;font-weight:900;">
            ${activeEarthQuiz.mode === 'competition' ? '🏆 天文速答赛' : '🎯 天文训练营'} · ${cfg.label}
          </div>
          <div style="font-size:0.83rem;color:var(--text-secondary);margin-top:3px;">
            第 ${activeEarthQuiz.currentIndex + 1} / ${activeEarthQuiz.questions.length} 题 ｜ 得分 ${activeEarthQuiz.score}
          </div>
        </div>
        <div class="resume-actions">
          <button class="btn-cosmic btn-emerald" data-action="portal-go-science-arena">▶️ 继续天文赛题</button>
        </div>
      </div>
    `);
  }

  if (activeCosmosQuiz) {
    const cfg = COSMOS_QUIZ_TIER_MAP[activeCosmosQuiz.tier];
    resumeCards.push(`
      <div class="resume-banner" style="border-color:rgba(167,139,250,0.65);">
        <div>
          <div class="resume-badge" style="background:rgba(167,139,250,0.25);color:#ddd6fe;">💾 宇宙之最赛题待续答</div>
          <div style="font-size:1.02rem;font-weight:900;">
            ${activeCosmosQuiz.mode === 'competition' ? '🏆 宇宙之最速答赛' : '🎯 宇宙训练营'} · ${cfg.label}
          </div>
          <div style="font-size:0.83rem;color:var(--text-secondary);margin-top:3px;">
            第 ${activeCosmosQuiz.currentIndex + 1} / ${activeCosmosQuiz.questions.length} 题 ｜ 得分 ${activeCosmosQuiz.score}
          </div>
        </div>
        <div class="resume-actions">
          <button class="btn-cosmic" data-action="portal-go-cosmos-arena">▶️ 继续宇宙赛题</button>
        </div>
      </div>
    `);
  }

  return `
    ${resumeCards.join('')}

    <!-- Portal Hero Introduction -->
    <section class="glass-panel portal-hero">
      <div class="portal-hero-content">
        <div class="portal-kicker">✨ 少儿交互科普 × 趣味分级赛题综合平台</div>
        <h1 class="portal-headline">
          欢迎来到 <span class="portal-brand-highlight">星芽探知馆</span>，${escapeHtml(profile.nickname)}！
        </h1>
        <p class="portal-lead">
          在这里，你可以亲手转动 <strong>3D 地球</strong> 探索昼夜四季与全球实景奇观，还能挑战 <strong>速算 24 点</strong> 与 <strong>世界之最地理赛题</strong>，边玩边学、越学越聪明！
        </p>

        <div class="portal-quick-stats">
          <div class="portal-stat-pill"><span>⭐</span><strong>${profile.totalStars}</strong><span>探索星星</span></div>
          <div class="portal-stat-pill"><span>🧮</span><strong>${profile.totalSolved}</strong><span>24点破题</span></div>
          <div class="portal-stat-pill"><span>🌍</span><strong>${earthQuizStats.totalCorrect}</strong><span>天文答对</span></div>
          <div class="portal-stat-pill"><span>🏔️</span><strong>${worldQuizStats.totalCorrect}</strong><span>地理答对</span></div>
          <div class="portal-stat-pill"><span>🌌</span><strong>${cosmosQuizStats.totalCorrect}</strong><span>宇宙答对</span></div>
          <div class="portal-stat-pill"><span>🏅</span><strong>${achievements.length}/${ACHIEVEMENT_DEFS.length}</strong><span>宇宙勋章</span></div>
        </div>
      </div>
    </section>

    ${renderMascotBar(
      'idle',
      `嗨 ${profile.nickname}！今天想先去哪颗知识星球探险呢？点下面任意模块卡片马上出发，觉得屏幕太亮还可以点右上角 🌿 开启护眼模式哦~`,
      settings.eyeCareMode ? '🌿 护眼模式已开启' : '3 大探索模块已就绪',
    )}

    <!-- Core Modules Showcase Grid -->
    <section class="portal-modules-section" aria-label="全站核心互动模块">
      <div class="portal-section-head">
        <h2>🧭 四大精选好玩模块 · 选择你的探险方向</h2>
        <span>涵盖「速算24点」「3D 地球实验室」「世界之最」「宇宙科普与赛题」四大主题</span>
      </div>

      <div class="portal-modules-grid">
        <!-- Module 1: 24-Point Math Arena -->
        <article class="portal-module-card mod-math">
          <div class="portal-mod-banner mod-banner-math">
            <div class="mod-banner-visual">
              <span class="mod-float-chip c1">3</span>
              <span class="mod-float-op">×</span>
              <span class="mod-float-chip c2">8</span>
              <span class="mod-float-eq">= 24</span>
            </div>
            <span class="mod-cat-pill">🧮 少儿数学赛题</span>
          </div>
          <div class="portal-mod-body">
            <h3>速算 24 点竞技场</h3>
            <p>用 4 张数字能量卡与加减乘除合成 24！支持「上手 / 容易 / 中等 / 困难 / 专业」5 维度分级出题，涵盖元素能量融合动效与经典分数 24 点神题。</p>
            <div class="portal-mod-tags">
              <span>🎯 闯关与无限训练</span>
              <span>🏆 限时速算赛</span>
              <span>💡 3级分步提示</span>
            </div>
            <div class="portal-mod-actions">
              <button class="btn-cosmic" style="flex:1;padding:10px 14px;font-size:0.92rem;" data-action="go-math24">
                🚀 进入 24 点大厅
              </button>
              <button class="btn-soft" style="padding:10px 12px;font-size:0.84rem;" data-action="portal-quick-math-comp">
                🏆 去比赛
              </button>
            </div>
          </div>
        </article>

        <!-- Module 2: 3D Earth Day/Night & Four Seasons Lab -->
        <article class="portal-module-card mod-earth">
          <div class="portal-mod-banner mod-banner-earth">
            <div class="mod-banner-visual earth-visual">
              <span style="font-size:2.6rem;">☀️</span>
              <span style="font-size:1.3rem;opacity:0.85;">〰️〰️</span>
              <span style="font-size:3rem;">🌍</span>
              <span class="mod-pin-tag">📍 中国·深圳</span>
            </div>
            <span class="mod-cat-pill">🌍 3D 天文科普</span>
          </div>
          <div class="portal-mod-body">
            <h3>3D 地球昼夜与四季实验室</h3>
            <p>亲手旋转逼真 3D 蓝星、拖动公转轨道，看中国 8 座城市（默认深圳）如何迎来日出日落与春夏秋冬，还能把地轴摆正成 0° 亲自做科学实验！</p>
            <div class="portal-mod-tags">
              <span>☀️ 自转与昼夜</span>
              <span>🌸 公转与四季</span>
              <span>🏆 24道天文赛题</span>
            </div>
            <div class="portal-mod-actions">
              <button class="btn-cosmic btn-emerald" style="flex:1;padding:10px 14px;font-size:0.92rem;" data-action="portal-go-science-daynight">
                🌍 3D 地球实验
              </button>
              <button class="btn-soft" style="padding:10px 12px;font-size:0.84rem;" data-action="portal-go-science-arena">
                🏆 天文赛题
              </button>
            </div>
          </div>
        </article>

        <!-- Module 3: World Extremes 3D Globe + Real Photos + Geography Arena -->
        <article class="portal-module-card mod-world">
          <div class="portal-mod-banner mod-banner-world">
            <img src="./images/world/everest.jpg" alt="珠穆朗玛峰实景" class="mod-banner-photo" />
            <div class="mod-banner-photo-scrim"></div>
            <span class="mod-cat-pill">🏔️ 3D 地理科普 + 赛题</span>
            <span class="mod-photo-mini-label">🌐 12 大奇观实景 + ${WORLD_QUESTION_BANK.length} 道赛题</span>
          </div>
          <div class="portal-mod-body">
            <h3>世界之最 · 3D 地球仪与赛题</h3>
            <p>双轴自由拖拽 3D 地球仪，一键飞往珠峰、马里亚纳海沟、死海、太平洋、尼罗河与长江看高清实景大图，并在地理训练营和速答赛中巩固记忆！</p>
            <div class="portal-mod-tags">
              <span>🌐 3D 地球交互</span>
              <span>📸 12 张高清实景</span>
              <span>🏆 地理训练与比赛</span>
            </div>
            <div class="portal-mod-actions">
              <button class="btn-cosmic btn-gold" style="flex:1;padding:10px 14px;font-size:0.92rem;" data-action="portal-go-world-explore">
                🌐 逛 3D 图鉴
              </button>
              <button class="btn-soft" style="padding:10px 12px;font-size:0.84rem;" data-action="portal-go-world-arena">
                🏆 地理赛题
              </button>
            </div>
          </div>
        </article>

        <!-- Module 4: Cosmos Science (8 Planets, Solar System, Milky Way, Black Hole + Quiz) -->
        <article class="portal-module-card mod-cosmos">
          <div class="portal-mod-banner mod-banner-cosmos">
            <div class="mod-banner-visual">
              <span style="font-size:2.4rem;">☀️</span>
              <span style="font-size:2.8rem;">🪐</span>
              <span style="font-size:2.2rem;">🌌</span>
              <span class="mod-pin-tag" style="background:rgba(124,58,237,0.92);">🕳️ 黑洞探秘</span>
            </div>
            <span class="mod-cat-pill">🌌 宇宙科普 + 赛题</span>
          </div>
          <div class="portal-mod-body">
            <h3>宇宙科普 · 八大行星与黑洞</h3>
            <p>观察实时运行的 3D 太阳系八大行星公转，探索千亿恒星的银河系与神秘黑洞，挑战 ${COSMOS_QUESTION_BANK.length} 道「宇宙之最」分级训练与速答赛！</p>
            <div class="portal-mod-tags">
              <span>🪐 实时太阳系</span>
              <span>🌌 银河系与黑洞</span>
              <span>🏆 宇宙之最赛题</span>
            </div>
            <div class="portal-mod-actions">
              <button class="btn-cosmic" style="flex:1;padding:10px 14px;font-size:0.92rem;" data-action="portal-go-cosmos-explore">
                🪐 探索太阳系
              </button>
              <button class="btn-soft" style="padding:10px 12px;font-size:0.84rem;" data-action="portal-go-cosmos-arena">
                🏆 宇宙之最赛题
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- Platform Highlights Strip -->
    <section class="glass-panel portal-features-panel" aria-label="平台特色">
      <div class="portal-features-grid">
        <div class="portal-feat-item">
          <span class="portal-feat-icon">🖐️</span>
          <div>
            <strong>沉浸交互，边玩边懂</strong>
            <p>告别死记硬背，3D 地球可随意拖拽缩放、24 点卡片直观融合。</p>
          </div>
        </div>
        <div class="portal-feat-item">
          <span class="portal-feat-icon">🏆</span>
          <div>
            <strong>科学分级训练与赛题</strong>
            <p>数学与地理均支持分层训练、限时比赛、错题本与 S 级勋章激励。</p>
          </div>
        </div>
        <div class="portal-feat-item">
          <span class="portal-feat-icon">🌿</span>
          <div>
            <strong>低蓝光护眼防闪烁</strong>
            <p>专为小学生打造豆沙绿护眼模式，柔和色彩保护视力。</p>
          </div>
        </div>
        <div class="portal-feat-item">
          <span class="portal-feat-icon">💾</span>
          <div>
            <strong>IndexedDB 自动存档</strong>
            <p>全部学习进度、错题与最佳战绩自动保存在本地，刷新接着玩。</p>
          </div>
        </div>
      </div>
    </section>
  `;
}
