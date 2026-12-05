<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import AvatarSvg from '@/components/common/AvatarSvg.vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import type { AvatarId, UserSettings } from '@/core/game/types';
import { AVATAR_OPTIONS } from '@/data/site/avatars';
import { useMath24Store } from '@/stores/useMath24Store';

const router = useRouter();
const math24 = useMath24Store();

const draftNickname = ref(math24.profile.nickname);
const draftAvatarId = ref<AvatarId>(math24.profile.avatarId);
const confirmResetArmed = ref(false);

watch(
  () => math24.modal,
  (nextModal) => {
    confirmResetArmed.value = false;
    if (nextModal === 'profile') {
      draftNickname.value = math24.profile.nickname;
      draftAvatarId.value = math24.profile.avatarId;
    }
  },
);

function closeModal(): void {
  confirmResetArmed.value = false;
  math24.openModal('none');
}

function submitProfile(): void {
  void math24.updateProfile(draftNickname.value, draftAvatarId.value);
}

function toggleSetting(key: keyof Omit<UserSettings, 'id'>): void {
  const cur = math24.settings[key];
  void math24.updateSettings({ [key]: !cur });
}

async function handleResetAll(): Promise<void> {
  if (!confirmResetArmed.value) {
    confirmResetArmed.value = true;
    math24.showToast('请再次点击按钮以确认清空全部本地存档', 'warning');
    return;
  }
  confirmResetArmed.value = false;
  await math24.resetAllProgress();
  void router.push({ name: 'home' });
}
</script>

<template>
  <Teleport to="body">
    <div v-if="math24.modal === 'tutorial'" class="modal-backdrop" @click="closeModal">
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="玩法说明" @click.stop>
        <div style="display: flex; justify-content: space-between; align-items: center">
          <h2 class="modal-title">
            <ControlIconSvg name="user" :size="18" />
            星芽探知馆 · 探索与玩法指南
          </h2>
          <button class="icon-btn" aria-label="关闭" @click="closeModal">
            <ControlIconSvg name="close" :size="18" />
          </button>
        </div>

        <div
          style="
            display: flex;
            flex-direction: column;
            gap: 12px;
            font-size: 0.92rem;
            color: var(--text-secondary);
            line-height: 1.6;
          "
        >
          <div class="list-row" style="display: block">
            <strong style="color: #fbbf24">思维动画馆</strong>
            <div>
              顶部「思维动画」里有一到六年级的数图形、鸡兔同笼、植树、行程和工程题。点「播放讲解」会边画边讲，也可以自己圈长方形、拖滑块试腿数。
            </div>
          </div>
          <div class="list-row" style="display: block">
            <strong style="color: #38bdf8">第 1 步：两卡合一</strong>
            <div>
              每道题有 4 张数字能量卡，点击第 1 张卡片 → 点击运算符号（+ − × ÷）→ 点击第 2
              张卡片，两张卡就会神奇融合成新的结果卡！
            </div>
          </div>
          <div class="list-row" style="display: block">
            <strong style="color: #fde047">第 2 步：最终合成 24</strong>
            <div>
              每个数字必须且只能用一次，经过 3 次融合后，如果最后一张卡片刚好等于
              <strong>24</strong>，就闯关成功啦！
            </div>
          </div>
          <div class="list-row" style="display: block">
            <strong style="color: #a78bfa">第 3 步：专业级分数魔术</strong>
            <div>
              在「专业」黑洞星系中，有些经典名题（比如 3, 3, 8, 8）需要先算出分数
              <strong>8/3</strong>，再用 <strong>8 ÷ (3 − 8/3) = 24</strong
              >！卡片会自动以漂亮的分数形式呈现哦~
            </div>
          </div>
          <div class="list-row" style="display: block">
            <strong class="modal-setting-title" style="color: #34d399">
              <ControlIconSvg name="keyboard" :size="16" />
              键盘快捷键 & 自动存档
            </strong>
            <div>
              按 <code>1~4</code> 选卡片，按 <code>+ - * /</code> 选符号，<code>Z/Backspace</code>
              撤回，<code>R</code> 重置，<code>H</code> 提示。所有操作都会自动保存，
              刷新页面也不会丢失进度！
            </div>
          </div>
        </div>

        <button class="btn-cosmic" @click="closeModal">
          <ControlIconSvg name="rocket" :size="18" />
          明白啦，出发！
        </button>
      </div>
    </div>

    <div v-else-if="math24.modal === 'profile'" class="modal-backdrop" @click="closeModal">
      <div
        class="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="编辑宇航员资料"
        @click.stop
      >
        <div style="display: flex; justify-content: space-between; align-items: center">
          <h2 class="modal-title">
            <ControlIconSvg name="user" :size="18" />
            自定义宇航员档案
          </h2>
          <button class="icon-btn" aria-label="关闭" @click="closeModal">
            <ControlIconSvg name="close" :size="18" />
          </button>
        </div>

        <form style="display: flex; flex-direction: column; gap: 14px" @submit.prevent="submitProfile">
          <label style="display: flex; flex-direction: column; gap: 6px; font-weight: 800; font-size: 0.9rem">
            <span>宇航员昵称</span>
            <input
              v-model="draftNickname"
              class="text-input"
              type="text"
              maxlength="12"
              placeholder="输入昵称（默认：星际小船长）"
            />
          </label>

          <div>
            <div style="font-weight: 800; font-size: 0.9rem; margin-bottom: 8px">选择太空形象</div>
            <div class="avatar-picker">
              <label
                v-for="opt in AVATAR_OPTIONS"
                :key="opt.id"
                class="avatar-option"
                :class="{ selected: draftAvatarId === opt.id }"
              >
                <input
                  v-model="draftAvatarId"
                  type="radio"
                  name="avatarId"
                  :value="opt.id"
                  style="display: none"
                />
                <AvatarSvg :avatar-id="opt.id" :size="46" />
                <span>{{ opt.label }}</span>
              </label>
            </div>
          </div>

          <div style="display: flex; gap: 10px; justify-content: flex-end; margin-top: 4px">
            <button type="button" class="btn-soft" @click="closeModal">取消</button>
            <button type="submit" class="btn-cosmic">保存档案</button>
          </div>
        </form>
      </div>
    </div>

    <div v-else-if="math24.modal === 'settings'" class="modal-backdrop" @click="closeModal">
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="系统设置" @click.stop>
        <div style="display: flex; justify-content: space-between; align-items: center">
          <h2 class="modal-title">
            <ControlIconSvg name="settings" :size="18" />
            飞船控制设置
          </h2>
          <button class="icon-btn" aria-label="关闭" @click="closeModal">
            <ControlIconSvg name="close" :size="18" />
          </button>
        </div>

        <div style="display: flex; flex-direction: column; gap: 10px">
          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="leaf" :size="16" />
                护眼模式（低蓝光柔和豆沙绿）
              </div>
              <div style="font-size: 0.8rem; color: var(--text-muted)">
                采用温暖米绿护眼配色，减弱光晕并关闭闪烁星空，保护视力
              </div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.eyeCareMode }"
              @click="toggleSetting('eyeCareMode')"
            >
              {{ math24.settings.eyeCareMode ? '已开启' : '已关闭' }}
            </button>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="volume-on" :size="16" />
                星际音效
              </div>
              <div style="font-size: 0.8rem; color: var(--text-muted)">合成音符与答对欢呼音效</div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.soundEnabled }"
              @click="toggleSetting('soundEnabled')"
            >
              {{ math24.settings.soundEnabled ? '已开启' : '已关闭' }}
            </button>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="card" :size="16" />
                显示扑克角标 (A/J/Q/K)
              </div>
              <div style="font-size: 0.8rem; color: var(--text-muted)">
                在 1、11、12、13 卡片右上角显示扑克字母
              </div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.showPokerLabels }"
              @click="toggleSetting('showPokerLabels')"
            >
              {{ math24.settings.showPokerLabels ? '已开启' : '已关闭' }}
            </button>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="chevron-right" :size="16" />
                答对后自动进入下一题
              </div>
              <div style="font-size: 0.8rem; color: var(--text-muted)">
                关闭时可停留欣赏多种巧妙解法
              </div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.autoAdvance }"
              @click="toggleSetting('autoAdvance')"
            >
              {{ math24.settings.autoAdvance ? '已开启' : '已关闭' }}
            </button>
          </div>

          <div class="toggle-row">
            <div>
              <div class="modal-setting-title">
                <ControlIconSvg name="moon" :size="16" />
                省电 / 减弱动效
              </div>
              <div style="font-size: 0.8rem; color: var(--text-muted)">
                静止星空背景并减少粒子动画
              </div>
            </div>
            <button
              class="nav-pill"
              :class="{ active: math24.settings.reducedMotion }"
              @click="toggleSetting('reducedMotion')"
            >
              {{ math24.settings.reducedMotion ? '已开启' : '已关闭' }}
            </button>
          </div>
        </div>

        <div
          style="
            border-top: 1px solid var(--border-soft);
            padding-top: 12px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 10px;
          "
        >
          <span style="font-size: 0.8rem; color: var(--text-muted)">本地存档会保存在这台设备上</span>
          <button class="btn-soft danger" @click="handleResetAll">
            <ControlIconSvg :name="confirmResetArmed ? 'warning' : 'trash'" :size="16" />
            {{ confirmResetArmed ? '再点一次确认清空全部存档' : '清空所有存档数据' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
