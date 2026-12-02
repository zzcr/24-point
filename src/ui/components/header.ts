import type { AppState } from '../../application/gameStore';
import { escapeHtml, renderAvatarSvg, renderBrandLogoSvg } from './icons';

export function renderHeader(state: AppState): string {
  const { profile, settings, view, reviewBank } = state;
  const unmasteredReview = reviewBank.filter((r) => !r.mastered).length;

  return `
    <header class="top-header">
      <button class="brand-btn" data-action="go-home" title="返回星际大厅">
        ${renderBrandLogoSvg()}
        <div>
          <div class="brand-title">星际24点 · Star24</div>
          <div class="brand-sub">小学生宇宙速算训练与比赛平台</div>
        </div>
      </button>

      <nav class="header-actions" aria-label="主导航">
        <button class="nav-pill ${view === 'home' ? 'active' : ''}" data-action="go-home">
          <span>🚀</span><span>星际大厅</span>
        </button>
        <button class="nav-pill ${view === 'archive' ? 'active' : ''}" data-action="go-archive">
          <span>📓</span><span>成长档案${unmasteredReview > 0 ? ` (${unmasteredReview})` : ''}</span>
        </button>
        <button class="icon-btn" data-action="open-tutorial" title="玩法说明" aria-label="玩法说明">❓</button>
        <button class="icon-btn" data-action="toggle-sound" title="${settings.soundEnabled ? '关闭音效' : '开启音效'}" aria-label="切换音效">
          ${settings.soundEnabled ? '🔊' : '🔇'}
        </button>
        <button class="icon-btn" data-action="open-settings" title="系统设置" aria-label="系统设置">⚙️</button>
        <button class="profile-chip" data-action="open-profile" title="编辑宇航员资料">
          <span class="profile-chip-avatar">${renderAvatarSvg(profile.avatarId, 32)}</span>
          <span class="profile-chip-name">${escapeHtml(profile.nickname)}</span>
          <span class="profile-chip-stars">⭐ ${profile.totalStars}</span>
        </button>
      </nav>
    </header>
  `;
}
