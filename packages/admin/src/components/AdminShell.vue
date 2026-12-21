<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { NLayout, NLayoutContent, NLayoutSider, NMenu, NSpin, type MenuOption } from 'naive-ui';
import AppHeader from './AppHeader.vue';
import AuditDrawer from './AuditDrawer.vue';
import LoginView from '../views/LoginView.vue';
import DashboardView from '../views/DashboardView.vue';
import TaxonomyView from '../views/TaxonomyView.vue';
import QuestionsView from '../views/QuestionsView.vue';
import AuditView from '../views/AuditView.vue';
import { useQuestionsStore } from '../stores/questions';
import { useSessionStore } from '../stores/session';

type AdminTab = 'dashboard' | 'taxonomy' | 'questions' | 'audit';

const session = useSessionStore();
const questions = useQuestionsStore();
const auditShow = ref(false);
const activeTab = ref<AdminTab>('dashboard');
const collapsed = ref(false);

const menuOptions: MenuOption[] = [
  { label: '数据总览', key: 'dashboard' },
  { label: '学科与模块', key: 'taxonomy' },
  { label: '题库管理中心', key: 'questions' },
  { label: '操作审计日志', key: 'audit' },
];

onMounted(() => {
  void session.check();
});
</script>

<template>
  <div class="shell">
    <div class="header-wrap">
      <AppHeader
        :logged-in="session.loggedIn.value"
        :version="questions.version.value"
        @audit="activeTab = 'audit'"
        @logout="session.logout"
      />
    </div>

    <NSpin v-if="session.checking.value" class="checking" />
    <main v-else-if="!session.loggedIn.value" class="login-wrap">
      <LoginView />
    </main>

    <NLayout v-else has-sider class="workspace">
      <NLayoutSider
        bordered
        collapse-mode="width"
        :collapsed-width="56"
        :width="210"
        :collapsed="collapsed"
        show-trigger
        @collapse="collapsed = true"
        @expand="collapsed = false"
      >
        <NMenu
          :value="activeTab"
          :collapsed="collapsed"
          :collapsed-width="56"
          :options="menuOptions"
          @update:value="(v: string) => (activeTab = v as AdminTab)"
        />
      </NLayoutSider>
      <NLayoutContent class="content">
        <DashboardView v-if="activeTab === 'dashboard'" @navigate="(t) => (activeTab = t)" />
        <TaxonomyView v-else-if="activeTab === 'taxonomy'" />
        <QuestionsView v-else-if="activeTab === 'questions'" />
        <AuditView v-else />
      </NLayoutContent>
    </NLayout>

    <AuditDrawer v-model:show="auditShow" />
  </div>
</template>

<style scoped>
.shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.header-wrap {
  padding: 16px 24px 0;
  border-bottom: 1px solid rgba(128, 128, 128, 0.16);
}
.login-wrap {
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px;
}
.workspace {
  flex: 1;
  background: transparent;
}
.content {
  padding: 20px 24px 36px;
  background: transparent;
}
.checking {
  display: block;
  margin: 96px auto;
}
</style>
