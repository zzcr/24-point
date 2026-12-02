import type { AppState } from '../../application/gameStore';
import { escapeHtml, renderAvatarSvg, renderBrandLogoSvg } from './icons';

export function renderHeader(state: AppState): string {
  const { profile, settings, view, reviewBank } = state;
  const unmasteredReview = reviewBank.filter((r) => !r.mastered).length;
  const isMathActive = view === 'math24' || view === 'game' || view === 'summary';

  return `
    <header class="top-header ${view === 'game' ? 'is-in-game' : ''}">
      <div class="header-top-row">
        <button class="brand-btn" data-action="go-home" title="返回星芽探知馆首页">
          ${renderBrandLogoSvg()}
          <div class="brand-text">
            <div class="brand-title">星芽探知馆<span class="brand-dot-en"> · StarSprout</span></div>
            <div class="brand-sub">少儿交互科普与趣味赛题综合平台</div>
          </div>
        </button>

        <div class="mobile-top-right">
          <button class="icon-btn ${settings.eyeCareMode ? 'eye-care-on' : ''}" data-action="toggle-eye-care" title="护眼模式" aria-label="切换护眼模式">🌿</button>
          <button class="icon-btn" data-action="toggle-sound" title="切换音效" aria-label="切换音效">${settings.soundEnabled ? '🔊' : '🔇'}</button>
          <button class="icon-btn" data-action="open-settings" title="设置" aria-label="系统设置">⚙️</button>
          <button class="profile-chip mobile-only-profile" data-action="open-profile" title="编辑小探险家资料">
            <span class="profile-chip-avatar">${renderAvatarSvg(profile.avatarId, 26)}</span>
            <span class="profile-chip-stars">⭐${profile.totalStars}</span>
          </button>
        </div>
      </div>

      <nav class="header-actions" aria-label="主导航">
        <div class="header-nav-tabs">
          <button class="nav-pill ${view === 'home' ? 'active' : ''}" data-action="go-home">
            <span>🏠</span><span class="nav-label-full">首页</span><span class="nav-label-short">首页</span>
          </button>
          <button class="nav-pill ${isMathActive ? 'active' : ''}" data-action="go-math24">
            <span>🧮</span><span class="nav-label-full">速算24点</span><span class="nav-label-short">24点</span>
          </button>
          <button class="nav-pill ${view === 'science' ? 'active' : ''}" data-action="go-science">
            <span>🌍</span><span class="nav-label-full">地球课堂</span><span class="nav-label-short">地球</span>
          </button>
          <button class="nav-pill ${view === 'world' ? 'active' : ''}" data-action="go-world">
            <span>🏔️</span><span class="nav-label-full">世界之最</span><span class="nav-label-short">世界</span>
          </button>
          <button class="nav-pill ${view === 'cosmos' ? 'active' : ''}" data-action="go-cosmos">
            <span>🌌</span><span class="nav-label-full">宇宙科普</span><span class="nav-label-short">宇宙</span>
          </button>
          <button class="nav-pill ${view === 'archive' ? 'active' : ''}" data-action="go-archive">
            <span>📓</span><span class="nav-label-full">成长档案${unmasteredReview > 0 ? ` (${unmasteredReview})` : ''}</span><span class="nav-label-short">档案</span>
          </button>
        </div>
        <div class="header-util-group desktop-util-group">
          <button class="icon-btn ${settings.eyeCareMode ? 'eye-care-on' : ''}" data-action="toggle-eye-care" title="${settings.eyeCareMode ? '关闭护眼模式（切回深空）' : '开启护眼模式（柔和低蓝光）'}" aria-label="切换护眼模式">
            🌿
          </button>
          <button class="icon-btn" data-action="open-tutorial" title="玩法与平台指南" aria-label="玩法说明">❓</button>
          <button class="icon-btn" data-action="toggle-sound" title="${settings.soundEnabled ? '关闭音效' : '开启音效'}" aria-label="切换音效">
            ${settings.soundEnabled ? '🔊' : '🔇'}
          </button>
          <button class="icon-btn" data-action="open-settings" title="系统设置" aria-label="系统设置">⚙️</button>
          <button class="profile-chip desktop-only-profile" data-action="open-profile" title="编辑小探险家资料">
            <span class="profile-chip-avatar">${renderAvatarSvg(profile.avatarId, 32)}</span>
            <span class="profile-chip-name">${escapeHtml(profile.nickname)}</span>
            <span class="profile-chip-stars">⭐ ${profile.totalStars}</span>
          </button>
        </div>
      </nav>
    </header>
  `;
}
