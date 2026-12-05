<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import AvatarSvg from '@/components/common/AvatarSvg.vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import type { AvatarId, ReviewPuzzleRecord } from '@/core/game/types';
import { AVATAR_OPTIONS } from '@/data/site/avatars';
import { DIFFICULTY_MAP } from '@/core/math/difficulty';
import { useMath24Store } from '@/stores/useMath24Store';

type ProfileCenterTab = 'favorites' | 'profile' | 'archive';

const emit = defineEmits<{ close: [] }>();
const router = useRouter();
const math24 = useMath24Store();

const activeTab = ref<ProfileCenterTab>('favorites');
const draftNickname = ref(math24.profile.nickname);
const draftAvatarId = ref<AvatarId>(math24.profile.avatarId);

const favoriteReviewRecords = computed(() =>
  math24.reviewBank.filter((item) => item.reason === 'bookmark'),
);
const favoriteCount = computed(() => favoriteReviewRecords.value.length);

watch(
  () => math24.modal,
  (nextModal) => {
    if (nextModal !== 'profile') return;
    activeTab.value = 'favorites';
    draftNickname.value = math24.profile.nickname;
    draftAvatarId.value = math24.profile.avatarId;
  },
);

function submitProfile(): void {
  void math24.updateProfile(draftNickname.value, draftAvatarId.value);
}

function goArchive(tab: string, filter?: string): void {
  emit('close');
  void router.push({
    name: 'archive',
    query: filter ? { tab, filter } : { tab },
  });
}

function goMath24(): void {
  emit('close');
  void router.push({ name: 'math24' });
}

async function practiceReview(item: ReviewPuzzleRecord): Promise<void> {
  emit('close');
  await math24.practiceReviewPuzzle(item);
  void router.push({ name: 'game' });
}
</script>

<template>
  <div class="modal-backdrop profile-center-backdrop" @click="emit('close')">
    <section
      class="modal-card profile-center-card"
      role="dialog"
      aria-modal="true"
      aria-label="个人中心"
      @click.stop
    >
      <header class="profile-center-head">
        <div class="profile-identity">
          <span class="profile-avatar-frame">
            <AvatarSvg :avatar-id="math24.profile.avatarId" :size="58" />
          </span>
          <div class="profile-identity-text">
            <p class="profile-center-eyebrow">个人中心</p>
            <h2 class="profile-center-name">{{ math24.profile.nickname }}</h2>
            <p class="profile-center-meta">资料、收藏与成长记录都在这里</p>
          </div>
        </div>
        <button class="icon-btn profile-close-btn" aria-label="关闭个人中心" @click="emit('close')">
          <ControlIconSvg name="close" :size="18" />
        </button>
      </header>

      <div class="profile-center-stats">
        <button type="button" @click="activeTab = 'favorites'">
          <ControlIconSvg name="star" :size="16" />
          <span>收藏</span>
          <strong>{{ favoriteCount }}</strong>
        </button>
        <button type="button" @click="activeTab = 'archive'">
          <ControlIconSvg name="clipboard" :size="16" />
          <span>破题</span>
          <strong>{{ math24.profile.totalSolved }}</strong>
        </button>
        <button type="button" @click="activeTab = 'archive'">
          <ControlIconSvg name="medal" :size="16" />
          <span>勋章</span>
          <strong>{{ math24.achievements.length }}</strong>
        </button>
      </div>

      <nav class="profile-center-tabs" role="tablist" aria-label="个人中心功能">
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'favorites'"
          :class="{ active: activeTab === 'favorites' }"
          @click="activeTab = 'favorites'"
        >
          <ControlIconSvg name="star" :size="15" />
          我的收藏
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'profile'"
          :class="{ active: activeTab === 'profile' }"
          @click="activeTab = 'profile'"
        >
          <ControlIconSvg name="user" :size="15" />
          资料与形象
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'archive'"
          :class="{ active: activeTab === 'archive' }"
          @click="activeTab = 'archive'"
        >
          <ControlIconSvg name="book" :size="15" />
          成长档案
        </button>
      </nav>

      <div class="profile-center-body">
        <section
          v-if="activeTab === 'favorites'"
          class="profile-center-panel"
          role="tabpanel"
          aria-label="我的收藏"
        >
          <div class="profile-panel-header">
            <h3>
              <ControlIconSvg name="star" :size="17" />
              我的收藏
            </h3>
            <span>{{ favoriteCount }} 道题</span>
          </div>
          <p class="profile-panel-helper">
            收藏的 24 点题目会一直保留；攻克后仍可回来复习或重新挑战。
          </p>

          <div v-if="favoriteCount === 0" class="profile-empty">
            <ControlIconSvg name="star" :size="24" />
            <p>还没有收藏题目</p>
            <button type="button" class="btn-cosmic" @click="goMath24">
              <ControlIconSvg name="rocket" :size="16" />
              去 24 点挑一道
            </button>
          </div>

          <ul v-else class="favorite-list">
            <li v-for="item in favoriteReviewRecords" :key="item.key" class="favorite-item">
              <div class="favorite-main">
                <span
                  class="planet-tier-pill"
                  :style="{ background: DIFFICULTY_MAP[item.difficulty].badgeGradient }"
                >
                  {{ DIFFICULTY_MAP[item.difficulty].label }}
                </span>
                <div class="mini-cards-row">
                  <span v-for="(n, idx) in item.numbers" :key="idx" class="mini-num-pill">
                    {{ n }}
                  </span>
                </div>
                <div class="favorite-meta">
                  <span class="favorite-status">
                    <ControlIconSvg :name="item.mastered ? 'check' : 'hourglass'" :size="13" />
                    {{ item.mastered ? '已攻克' : '待攻克' }}
                  </span>
                  <span v-if="item.requiresFraction" class="favorite-status is-fraction">
                    分数题
                  </span>
                  <span class="favorite-solution">{{ item.bestExpression }} = 24</span>
                </div>
              </div>
              <div class="favorite-actions">
                <button type="button" class="btn-soft" @click="practiceReview(item)">
                  <ControlIconSvg name="rocket" :size="15" />
                  挑战
                </button>
                <button
                  type="button"
                  class="btn-soft danger"
                  @click="math24.removeReviewPuzzle(item.key)"
                >
                  <ControlIconSvg name="trash" :size="15" />
                  移除
                </button>
              </div>
            </li>
          </ul>

          <button
            v-if="favoriteCount > 0"
            type="button"
            class="btn-soft profile-archive-link"
            @click="goArchive('review', 'favorites')"
          >
            <ControlIconSvg name="book" :size="16" />
            查看完整收藏与错题
          </button>
        </section>

        <section
          v-else-if="activeTab === 'profile'"
          class="profile-center-panel"
          role="tabpanel"
          aria-label="资料与形象"
        >
          <form class="profile-form" @submit.prevent="submitProfile">
            <label>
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
              <div class="avatar-picker-title">选择太空形象</div>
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
                    name="profileCenterAvatarId"
                    :value="opt.id"
                  />
                  <AvatarSvg :avatar-id="opt.id" :size="46" />
                  <span>{{ opt.label }}</span>
                </label>
              </div>
            </div>

            <div class="profile-form-actions">
              <button type="button" class="btn-soft" @click="emit('close')">取消</button>
              <button type="submit" class="btn-cosmic">
                <ControlIconSvg name="check" :size="16" />
                保存资料
              </button>
            </div>
          </form>
        </section>

        <section
          v-else
          class="profile-center-panel"
          role="tabpanel"
          aria-label="成长档案"
        >
          <div class="profile-panel-header">
            <h3>
              <ControlIconSvg name="book" :size="17" />
              成长档案
            </h3>
            <span>本地自动保存</span>
          </div>
          <p class="profile-panel-helper">
            这里先看关键进度；完整星系进度、历史战绩和勋章墙在成长档案页继续查看。
          </p>

          <div class="archive-summary-grid">
            <div class="archive-summary-item">
              <strong>{{ math24.profile.totalSolved }}</strong>
              <span>累计破题</span>
            </div>
            <div class="archive-summary-item">
              <strong>{{ math24.profile.totalStars }}</strong>
              <span>累计星星</span>
            </div>
            <div class="archive-summary-item">
              <strong>{{ math24.history.length }}</strong>
              <span>完成场次</span>
            </div>
            <div class="archive-summary-item">
              <strong>{{ math24.achievements.length }}</strong>
              <span>解锁勋章</span>
            </div>
          </div>

          <div class="archive-actions">
            <button
              type="button"
              class="btn-soft"
              @click="goArchive('review', 'favorites')"
            >
              <ControlIconSvg name="star" :size="16" />
              收藏与错题
            </button>
            <button type="button" class="btn-cosmic" @click="goArchive('overview')">
              <ControlIconSvg name="rocket" :size="16" />
              完整成长档案
            </button>
          </div>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped>
.profile-center-card {
  max-width: 620px;
  padding: 0;
  gap: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  border-radius: 28px;
}

.profile-center-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 20px 22px 16px;
  background: linear-gradient(135deg, rgba(56, 189, 248, 0.16), rgba(167, 139, 250, 0.14));
  border-bottom: 1px solid var(--border-soft);
}

.profile-identity {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
}

.profile-avatar-frame {
  width: 66px;
  height: 66px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(15, 23, 62, 0.72);
  border: 2px solid rgba(251, 191, 36, 0.48);
  box-shadow: 0 0 18px rgba(56, 189, 248, 0.22);
}

.profile-identity-text {
  min-width: 0;
}

.profile-center-eyebrow {
  margin: 0;
  color: var(--accent-cyan);
  font-size: 0.76rem;
  font-weight: 900;
  letter-spacing: 0.08em;
}

.profile-center-name {
  margin: 2px 0 0;
  color: var(--text-primary);
  font-size: 1.25rem;
  font-weight: 900;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.profile-center-meta {
  margin: 4px 0 0;
  color: var(--text-muted);
  font-size: 0.78rem;
  font-weight: 700;
}

.profile-close-btn {
  flex: none;
}

.profile-center-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding: 14px 18px 0;
}

.profile-center-stats button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 8px 6px;
  border-radius: 14px;
  border: 1px solid var(--border-soft);
  background: rgba(15, 23, 42, 0.42);
  color: var(--text-secondary);
  font-size: 0.78rem;
  font-weight: 800;
  cursor: pointer;
  transition: background var(--transition-fast), color var(--transition-fast);
}

.profile-center-stats button:hover,
.profile-center-stats button:focus-visible {
  background: rgba(56, 189, 248, 0.14);
  color: var(--text-primary);
}

.profile-center-stats strong {
  color: var(--text-primary);
  font-size: 0.94rem;
}

.profile-center-tabs {
  display: flex;
  gap: 5px;
  margin: 14px 18px 0;
  padding: 4px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-soft);
  background: rgba(15, 23, 42, 0.46);
  overflow-x: auto;
  scrollbar-width: none;
}

.profile-center-tabs::-webkit-scrollbar {
  display: none;
}

.profile-center-tabs button {
  flex: 1 1 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 36px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: 0.8rem;
  font-weight: 900;
  white-space: nowrap;
  cursor: pointer;
  transition: background var(--transition-fast), color var(--transition-fast);
}

.profile-center-tabs button.active {
  background: rgba(56, 189, 248, 0.22);
  color: #ffffff;
}

.profile-center-body {
  padding: 14px 18px 20px;
}

.profile-center-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.profile-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.profile-panel-header h3 {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  font-size: 1.02rem;
  font-weight: 900;
}

.profile-panel-header span {
  color: var(--text-muted);
  font-size: 0.78rem;
  font-weight: 800;
  white-space: nowrap;
}

.profile-panel-helper {
  margin: 0;
  color: var(--text-muted);
  font-size: 0.8rem;
  line-height: 1.5;
}

.profile-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 28px 16px;
  border-radius: var(--radius-md);
  border: 1px dashed var(--border-soft);
  color: var(--text-muted);
  text-align: center;
}

.profile-empty p {
  margin: 0;
  font-size: 0.88rem;
  font-weight: 800;
}

.favorite-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.favorite-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-soft);
  background: rgba(15, 23, 42, 0.36);
}

.favorite-main {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex-wrap: wrap;
}

.favorite-meta {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  min-width: 170px;
  flex: 1 1 170px;
}

.favorite-status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 24px;
  padding: 3px 8px;
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-secondary);
  font-size: 0.72rem;
  font-weight: 900;
  white-space: nowrap;
}

.favorite-status.is-fraction {
  background: rgba(167, 139, 250, 0.16);
  color: #c4b5fd;
}

.favorite-solution {
  color: var(--text-muted);
  font-size: 0.78rem;
  font-weight: 800;
}

.favorite-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 7px;
}

.profile-archive-link {
  align-self: stretch;
}

.profile-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.profile-form label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: var(--text-primary);
  font-size: 0.88rem;
  font-weight: 900;
}

.profile-form input[type='radio'] {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.avatar-picker-title {
  margin-bottom: 8px;
  color: var(--text-primary);
  font-size: 0.88rem;
  font-weight: 900;
}

.profile-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.archive-summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.archive-summary-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 11px 6px;
  border-radius: var(--radius-md);
  background: rgba(15, 23, 42, 0.38);
  border: 1px solid var(--border-soft);
}

.archive-summary-item strong {
  color: var(--text-primary);
  font-size: 1.05rem;
}

.archive-summary-item span {
  color: var(--text-muted);
  font-size: 0.72rem;
  font-weight: 800;
}

.archive-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

:global(body.eye-care-mode) .profile-center-head {
  background: rgba(226, 239, 221, 0.86);
}

:global(body.eye-care-mode) .profile-center-card,
:global(body.eye-care-mode) .favorite-item,
:global(body.eye-care-mode) .archive-summary-item,
:global(body.eye-care-mode) .profile-empty {
  background: rgba(235, 243, 229, 0.88);
  border-color: rgba(94, 132, 102, 0.28);
}

:global(body.eye-care-mode) .profile-center-stats button,
:global(body.eye-care-mode) .profile-center-tabs,
:global(body.eye-care-mode) .favorite-status {
  background: rgba(226, 239, 221, 0.86);
  border-color: rgba(94, 132, 102, 0.24);
  color: var(--text-primary);
}

:global(body.eye-care-mode) .profile-center-tabs button.active {
  background: rgba(47, 133, 90, 0.2);
  color: #17452e;
}

:global(body.eye-care-mode) .favorite-status.is-fraction {
  color: #6b5b95;
}

@media (max-width: 640px) {
  .profile-center-backdrop {
    align-items: flex-end;
    padding: 0;
  }

  .profile-center-card {
    max-width: none;
    max-height: 92dvh;
    border-radius: 26px 26px 0 0;
    border-bottom: 0;
  }

  .profile-center-head {
    padding: 16px 16px 13px;
  }

  .profile-avatar-frame {
    width: 56px;
    height: 56px;
  }

  .profile-center-name {
    font-size: 1.12rem;
  }

  .profile-center-stats,
  .profile-center-tabs,
  .profile-center-body {
    margin-right: 0;
    margin-left: 0;
  }

  .profile-center-stats {
    padding: 12px 14px 0;
  }

  .profile-center-tabs {
    margin: 12px 14px 0;
  }

  .profile-center-body {
    margin: 0 14px;
    padding: 12px 0 calc(16px + env(safe-area-inset-bottom, 0px));
  }

  .profile-center-tabs button {
    flex: 1 1 auto;
    font-size: 0.74rem;
  }

  .favorite-item {
    grid-template-columns: 1fr;
    align-items: stretch;
  }

  .favorite-actions {
    width: 100%;
  }

  .favorite-actions > button {
    flex: 1;
  }

  .archive-summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .archive-actions,
  .profile-form-actions {
    grid-template-columns: 1fr;
  }

  .profile-form-actions {
    display: grid;
  }
}
</style>
