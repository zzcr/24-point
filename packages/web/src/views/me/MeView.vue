<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AvatarSvg from '@/components/common/AvatarSvg.vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import AccountPanel from './AccountPanel.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { THEME_OPTIONS } from '@/composables/useTheme';
import { FONT_SIZE_OPTIONS } from '@/composables/useFontSize';
import type { AvatarId, UserSettings } from '@/core/game/types';
import { loadGuest, renameGuest } from '@/core/account/guest';
import { loadPlan, planProgress } from '@/core/account/plan';
import { useMath24Store } from '@/stores/useMath24Store';
import ArchiveView, { type ArchiveSection } from '@/views/archive/ArchiveView.vue';

type Section = 'home' | 'overview' | 'plan' | 'review' | 'records' | 'parent' | 'settings';
const route = useRoute();
const router = useRouter();
const math24 = useMath24Store();
const guest = ref(loadGuest());
const nickname = computed(() => guest.value?.profile.nickname || math24.profile.nickname);
const grade = computed(() => guest.value?.profile.grade ?? 3);
const plan = computed(() => loadPlan());
const planPct = computed(() => (plan.value ? planProgress(plan.value, math24.profile.totalSolved) : 0));
const section = computed<Section>(() => {
  const value = typeof route.query.section === 'string' ? route.query.section : 'home';
  return (['overview', 'plan', 'review', 'records', 'parent', 'settings'].includes(value) ? value : 'home') as Section;
});
const sectionTitle = computed(
  () =>
    ({
      home: '个人中心',
      overview: '学习总览',
      plan: '学期计划',
      review: '收藏与错题',
      records: '战绩与勋章',
      parent: '家长与账号',
      settings: '设置与帮助',
    })[section.value],
);

interface Entry {
  section: Section;
  icon: ControlIconId;
  title: string;
  desc: string;
}
const learningEntries: Entry[] = [
  { section: 'overview', icon: 'globe', title: '学习总览', desc: '各模块进度与星星' },
  { section: 'review', icon: 'book', title: '收藏与错题', desc: '收藏、待巩固与今日复习' },
  { section: 'records', icon: 'medal', title: '战绩与勋章', desc: '历史记录与已点亮勋章' },
  { section: 'plan', icon: 'clipboard', title: '学期计划', desc: '学期目标与每周安排' },
];
const parentEntries: Entry[] = [
  { section: 'parent', icon: 'chart', title: '家长报告与账号', desc: '报告、绑定同步、导出与退出' },
  { section: 'settings', icon: 'settings', title: '设置与帮助', desc: '主题、字号、声音与玩法指南' },
];

const editing = ref(false);
const draftNickname = ref(nickname.value);
const draftAvatarId = ref<AvatarId>(math24.profile.avatarId);
watch(nickname, (value) => {
  if (!editing.value) draftNickname.value = value;
});
async function saveProfile(): Promise<void> {
  const name = draftNickname.value.trim().slice(0, 12) || nickname.value;
  renameGuest(name);
  guest.value = loadGuest();
  await math24.updateProfile(name, draftAvatarId.value);
  editing.value = false;
}
function toggleSetting(key: 'soundEnabled' | 'narrationEnabled' | 'reducedMotion'): void {
  void math24.updateSettings({ [key]: !math24.settings[key] } as Partial<Omit<UserSettings, 'id'>>);
}
function openSection(next: Section): void {
  const tab =
    next === 'parent'
      ? 'report'
      : next === 'records'
        ? 'history'
        : next === 'home' || next === 'settings'
          ? undefined
          : next;
  void router.push({ name: 'me', query: tab ? { section: next, tab } : { section: next } });
}
function backHome(): void {
  void router.push({ name: 'me' });
}
</script>

<template>
  <section class="me-page" data-testid="me-center">
    <header class="glass-panel me-identity">
      <span class="me-avatar"><AvatarSvg :avatar-id="math24.profile.avatarId" :size="56" /></span>
      <div class="me-identity-text">
        <p class="me-eyebrow">个人中心</p>
        <h1>{{ nickname }}</h1>
        <p>{{ grade }} 年级 · 游客档案（只存本机）</p>
      </div>
      <span class="me-stars"><ControlIconSvg name="star" :size="16" /> {{ math24.profile.totalStars }}</span>
      <button type="button" class="btn-soft me-edit-btn" @click="editing = !editing">编辑资料</button>
    </header>
    <form v-if="editing" class="glass-panel me-edit" @submit.prevent="saveProfile">
      <label>昵称<input v-model="draftNickname" maxlength="12" autocomplete="nickname" /></label>
      <div class="me-avatar-options" role="radiogroup" aria-label="选择头像">
        <button
          v-for="avatar in contentCatalog.site.avatars"
          :key="avatar.id"
          type="button"
          role="radio"
          :aria-checked="draftAvatarId === avatar.id"
          :class="{ active: draftAvatarId === avatar.id }"
          @click="draftAvatarId = avatar.id"
        >
          <AvatarSvg :avatar-id="avatar.id" :size="36" />
        </button>
      </div>
      <p>年级不在这里改：换年级请在家长与账号区退出后重新选择。</p>
      <button type="submit" class="btn-cosmic">保存资料</button>
    </form>

    <template v-if="section === 'home'">
      <button
        type="button"
        class="glass-panel me-continue"
        @click="openSection(math24.dueReviewCount > 0 ? 'review' : plan ? 'plan' : 'overview')"
      >
        <span>
          <strong>{{ math24.dueReviewCount > 0 ? '今日错题复习' : '继续学习' }}</strong>
          <small v-if="math24.dueReviewCount > 0">
            有 {{ math24.dueReviewCount }} 道错题到了复习时间 · 点此去巩固
          </small>
          <small v-else-if="plan">学期计划已完成 {{ planPct }}% · 已破 {{ math24.profile.totalSolved }} 题</small>
          <small v-else>已破 {{ math24.profile.totalSolved }} 题 · 去看看学习总览</small>
        </span>
        <ControlIconSvg name="arrow-right" :size="18" />
      </button>

      <h2 class="me-group-title">学习档案</h2>
      <div class="me-entry-list">
        <button
          v-for="entry in learningEntries"
          :key="entry.section"
          type="button"
          class="me-entry"
          @click="openSection(entry.section)"
        >
          <ControlIconSvg :name="entry.icon" :size="20" />
          <span class="me-entry-body"
            ><strong>{{ entry.title }}</strong
            ><small>{{ entry.desc }}</small></span
          >
          <em v-if="entry.section === 'review' && math24.dueReviewCount > 0" class="me-entry-badge">
            待复习 {{ math24.dueReviewCount }}
          </em>
          <ControlIconSvg name="chevron-right" :size="18" />
        </button>
      </div>

      <h2 class="me-group-title">家长与账号</h2>
      <div class="me-entry-list">
        <button
          v-for="entry in parentEntries"
          :key="entry.section"
          type="button"
          class="me-entry"
          @click="openSection(entry.section)"
        >
          <ControlIconSvg :name="entry.icon" :size="20" />
          <span
            ><strong>{{ entry.title }}</strong
            ><small>{{ entry.desc }}</small></span
          >
          <ControlIconSvg name="chevron-right" :size="18" />
        </button>
      </div>
    </template>

    <template v-else>
      <div class="me-section-head">
        <button type="button" class="btn-soft me-back" @click="backHome">
          <ControlIconSvg name="arrow-left" :size="16" /> 个人中心
        </button>
        <h2>{{ sectionTitle }}</h2>
      </div>

      <div v-if="section === 'settings'" class="glass-panel me-settings">
        <h3>主题</h3>
        <div class="me-option-row">
          <button
            v-for="option in THEME_OPTIONS"
            :key="option.id"
            type="button"
            :class="{ active: math24.settings.themeId === option.id }"
            :aria-pressed="math24.settings.themeId === option.id"
            @click="math24.setTheme(option.id)"
          >
            {{ option.label }}
          </button>
        </div>
        <h3>字号</h3>
        <div class="me-option-row">
          <button
            v-for="option in FONT_SIZE_OPTIONS"
            :key="option.id"
            type="button"
            :class="{ active: math24.settings.fontSize === option.id }"
            :aria-pressed="math24.settings.fontSize === option.id"
            @click="math24.updateSettings({ fontSize: option.id })"
          >
            {{ option.label }} · {{ option.hint }}
          </button>
        </div>
        <h3>声音与动效</h3>
        <div class="me-option-row">
          <button type="button" :aria-pressed="math24.settings.soundEnabled" @click="toggleSetting('soundEnabled')">
            音效 {{ math24.settings.soundEnabled ? '已开启' : '已关闭' }}
          </button>
          <button
            type="button"
            :aria-pressed="math24.settings.narrationEnabled"
            @click="toggleSetting('narrationEnabled')"
          >
            朗读 {{ math24.settings.narrationEnabled ? '已开启' : '已关闭' }}
          </button>
          <button type="button" :aria-pressed="math24.settings.reducedMotion" @click="toggleSetting('reducedMotion')">
            减弱动效 {{ math24.settings.reducedMotion ? '已开启' : '已关闭' }}
          </button>
        </div>
        <div class="me-settings-actions">
          <button type="button" class="btn-soft" @click="math24.openModal('settings')">更多系统设置</button>
          <button type="button" class="btn-soft" @click="math24.openModal('tutorial')">玩法与平台指南</button>
          <button type="button" class="btn-soft" @click="router.push({ name: 'privacy' })">隐私与监护人同意</button>
        </div>
      </div>
      <template v-else>
        <ArchiveView :section="section as ArchiveSection" />
        <AccountPanel v-if="section === 'parent'" />
      </template>
    </template>
  </section>
</template>

<style scoped>
.me-page {
  display: grid;
  gap: var(--ss-space-5);
}
.me-identity {
  display: flex;
  align-items: center;
  gap: var(--ss-space-4);
}
.me-avatar {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  flex: none;
  border-radius: 50%;
  background: var(--surface-chip-avatar);
  overflow: hidden;
}
.me-identity-text {
  flex: 1;
  min-width: 0;
}
.me-eyebrow {
  margin: 0;
  color: var(--text-link);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-extrabold);
}
.me-identity h1 {
  margin: 0;
  font-size: var(--ss-font-size-display);
  line-height: var(--ss-leading-tight);
}
.me-identity p:last-child {
  margin: var(--ss-space-1) 0 0;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-base);
}
.me-stars {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  color: var(--accent-gold);
  font-weight: var(--ss-weight-black);
}
.me-edit-btn {
  min-height: 44px;
  flex: none;
}
.me-edit {
  display: grid;
  gap: var(--ss-space-3);
  color: var(--text-primary);
}
.me-edit label {
  display: grid;
  gap: var(--ss-space-2);
  font-weight: var(--ss-weight-bold);
}
.me-edit input {
  min-height: 48px;
  padding: 0 var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
}
.me-edit p {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
}
.me-avatar-options {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ss-space-2);
}
.me-avatar-options button {
  width: 52px;
  height: 52px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 2px solid var(--border-soft);
  background: var(--surface-sunken);
  cursor: pointer;
}
.me-avatar-options button.active {
  border-color: var(--border-focus);
  background: var(--surface-selected);
}
.me-option-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ss-space-2);
}
.me-option-row button {
  min-height: 44px;
  padding: 0 var(--ss-space-4);
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
  color: var(--text-primary);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
}
.me-option-row button.active {
  background: var(--surface-selected);
  border-color: var(--border-focus);
  color: var(--text-link);
}
.me-settings h3 {
  margin: 0;
}
.me-continue {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  width: 100%;
  min-height: 72px;
  text-align: left;
  color: var(--text-primary);
  cursor: pointer;
}
.me-continue strong,
.me-entry strong {
  display: block;
  font-size: var(--ss-font-size-lg);
}
.me-continue small,
.me-entry small {
  display: block;
  margin-top: var(--ss-space-1);
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
}
.me-group-title {
  margin: var(--ss-space-2) 0 0;
  font-size: var(--ss-font-size-lg);
}
.me-entry-list {
  display: grid;
  gap: var(--ss-space-2);
}
.me-entry {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  width: 100%;
  min-height: 64px;
  padding: var(--ss-space-3) var(--ss-space-4);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-lg);
  background: var(--surface-card);
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
}
.me-entry span {
  flex: 1;
  min-width: 0;
}
.me-entry-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  padding: var(--ss-space-1) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  background: var(--status-danger-bg);
  border: 1px solid var(--status-danger-border);
  color: var(--status-danger-text);
  font-style: normal;
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-extrabold);
  white-space: nowrap;
}
.me-section-head {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
}
.me-section-head h2 {
  margin: 0;
  font-size: var(--ss-font-size-xl);
}
.me-back {
  min-height: 44px;
}
.me-settings,
.me-account-actions {
  display: grid;
  gap: var(--ss-space-3);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-snug);
}
.me-settings p,
.me-account-actions p {
  margin: 0;
  color: var(--text-secondary);
}
.me-account-actions h3 {
  margin: 0;
}
.me-settings-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ss-space-2);
}
.me-settings-actions button {
  min-height: 44px;
}
@media (max-width: 640px) {
  .me-identity {
    padding: var(--ss-space-4);
  }
  .me-entry {
    min-height: 60px;
  }
  .me-stars {
    display: none;
  }
  .me-identity {
    gap: var(--ss-space-3);
  }
}
</style>
