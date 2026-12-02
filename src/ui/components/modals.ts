import type { AppState } from '../../application/gameStore';
import { AVATAR_OPTIONS, escapeHtml, renderAvatarSvg } from './icons';

export function renderModal(state: AppState): string {
  if (state.modal === 'none') return '';

  if (state.modal === 'tutorial') {
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal-card" data-stop-propagation="true" role="dialog" aria-modal="true" aria-label="玩法说明">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h2 style="font-size:1.22rem;font-weight:900;">🧑‍🚀 星际24点 · 玩法指南</h2>
            <button class="icon-btn" data-action="close-modal" aria-label="关闭">✕</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;font-size:0.92rem;color:var(--text-secondary);line-height:1.6;">
            <div class="list-row" style="display:block;">
              <strong style="color:#38bdf8;">第 1 步：两卡合一</strong>
              <div>每道题有 4 张数字能量卡，点击第 1 张卡片 → 点击运算符号（+ − × ÷）→ 点击第 2 张卡片，两张卡就会神奇融合成新的结果卡！</div>
            </div>
            <div class="list-row" style="display:block;">
              <strong style="color:#fde047;">第 2 步：最终合成 24</strong>
              <div>每个数字必须且只能用一次，经过 3 次融合后，如果最后一张卡片刚好等于 <strong>24</strong>，就闯关成功啦！</div>
            </div>
            <div class="list-row" style="display:block;">
              <strong style="color:#a78bfa;">第 3 步：专业级分数魔术</strong>
              <div>在「专业」黑洞星系中，有些经典名题（比如 3, 3, 8, 8）需要先算出分数 <strong>8/3</strong>，再用 <strong>8 ÷ (3 − 8/3) = 24</strong>！卡片会自动以漂亮的分数形式呈现哦~</div>
            </div>
            <div class="list-row" style="display:block;">
              <strong style="color:#34d399;">⌨️ 键盘快捷键 & 自动存档</strong>
              <div>按 <code>1~4</code> 选卡片，按 <code>+ - * /</code> 选符号，<code>Z/Backspace</code> 撤回，<code>R</code> 重置，<code>H</code> 提示。所有操作自动存入 IndexedDB，刷新页面也不会丢失进度！</div>
            </div>
          </div>
          <button class="btn-cosmic" data-action="close-modal">明白啦，出发！🚀</button>
        </div>
      </div>
    `;
  }

  if (state.modal === 'profile') {
    const { profile } = state;
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal-card" data-stop-propagation="true" role="dialog" aria-modal="true" aria-label="编辑宇航员资料">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h2 style="font-size:1.2rem;font-weight:900;">🧑‍🚀 自定义宇航员档案</h2>
            <button class="icon-btn" data-action="close-modal" aria-label="关闭">✕</button>
          </div>
          <form id="profile-form" style="display:flex;flex-direction:column;gap:14px;">
            <label style="display:flex;flex-direction:column;gap:6px;font-weight:800;font-size:0.9rem;">
              <span>宇航员昵称</span>
              <input class="text-input" type="text" name="nickname" maxlength="12" value="${escapeHtml(profile.nickname)}" required />
            </label>
            <div>
              <div style="font-weight:800;font-size:0.9rem;margin-bottom:8px;">选择太空形象</div>
              <div class="avatar-picker">
                ${AVATAR_OPTIONS.map(
                  (opt) => `
                  <label class="avatar-option ${profile.avatarId === opt.id ? 'selected' : ''}">
                    <input type="radio" name="avatarId" value="${opt.id}" ${profile.avatarId === opt.id ? 'checked' : ''} style="display:none;" />
                    ${renderAvatarSvg(opt.id, 46)}
                    <span>${opt.label}</span>
                  </label>
                `,
                ).join('')}
              </div>
            </div>
            <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:4px;">
              <button type="button" class="btn-soft" data-action="close-modal">取消</button>
              <button type="submit" class="btn-cosmic">保存档案 ✨</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  if (state.modal === 'settings') {
    const { settings } = state;
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal-card" data-stop-propagation="true" role="dialog" aria-modal="true" aria-label="系统设置">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h2 style="font-size:1.2rem;font-weight:900;">⚙️ 飞船控制设置</h2>
            <button class="icon-btn" data-action="close-modal" aria-label="关闭">✕</button>
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;">
            <div class="toggle-row">
              <div>
                <div style="font-weight:800;">🌿 护眼模式（低蓝光柔和豆沙绿）</div>
                <div style="font-size:0.8rem;color:var(--text-muted);">采用温暖米绿护眼配色，减弱光晕并关闭闪烁星空，保护视力</div>
              </div>
              <button class="nav-pill ${settings.eyeCareMode ? 'active' : ''}" data-action="toggle-setting" data-key="eyeCareMode">
                ${settings.eyeCareMode ? '已开启' : '已关闭'}
              </button>
            </div>

            <div class="toggle-row">
              <div>
                <div style="font-weight:800;">🔊 星际音效</div>
                <div style="font-size:0.8rem;color:var(--text-muted);">合成音符与答对欢呼音效</div>
              </div>
              <button class="nav-pill ${settings.soundEnabled ? 'active' : ''}" data-action="toggle-setting" data-key="soundEnabled">
                ${settings.soundEnabled ? '已开启' : '已关闭'}
              </button>
            </div>

            <div class="toggle-row">
              <div>
                <div style="font-weight:800;">🃏 显示扑克角标 (A/J/Q/K)</div>
                <div style="font-size:0.8rem;color:var(--text-muted);">在 1、11、12、13 卡片右上角显示扑克字母</div>
              </div>
              <button class="nav-pill ${settings.showPokerLabels ? 'active' : ''}" data-action="toggle-setting" data-key="showPokerLabels">
                ${settings.showPokerLabels ? '已开启' : '已关闭'}
              </button>
            </div>

            <div class="toggle-row">
              <div>
                <div style="font-weight:800;">⏭️ 答对后自动进入下一题</div>
                <div style="font-size:0.8rem;color:var(--text-muted);">关闭时可停留欣赏多种巧妙解法</div>
              </div>
              <button class="nav-pill ${settings.autoAdvance ? 'active' : ''}" data-action="toggle-setting" data-key="autoAdvance">
                ${settings.autoAdvance ? '已开启' : '已关闭'}
              </button>
            </div>

            <div class="toggle-row">
              <div>
                <div style="font-weight:800;">🌙 省电 / 减弱动效</div>
                <div style="font-size:0.8rem;color:var(--text-muted);">静止星空背景并减少粒子动画</div>
              </div>
              <button class="nav-pill ${settings.reducedMotion ? 'active' : ''}" data-action="toggle-setting" data-key="reducedMotion">
                ${settings.reducedMotion ? '已开启' : '已关闭'}
              </button>
            </div>
          </div>

          <div style="border-top:1px solid var(--border-soft);padding-top:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <span style="font-size:0.8rem;color:var(--text-muted);">存储引擎：浏览器 IndexedDB</span>
            <button class="btn-soft danger" data-action="reset-all-data">🗑️ 清空所有存档数据</button>
          </div>
        </div>
      </div>
    `;
  }

  return '';
}
