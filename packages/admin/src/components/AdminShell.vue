<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { NSpin } from 'naive-ui';
import AppHeader from './AppHeader.vue';
import AuditDrawer from './AuditDrawer.vue';
import LoginView from '../views/LoginView.vue';
import QuestionsView from '../views/QuestionsView.vue';
import { useQuestionsStore } from '../stores/questions';
import { useSessionStore } from '../stores/session';

const session = useSessionStore();
const questions = useQuestionsStore();
const auditShow = ref(false);

onMounted(() => {
  void session.check();
});
</script>

<template>
  <main class="page">
    <AppHeader
      :logged-in="session.loggedIn.value"
      :version="questions.version.value"
      @audit="auditShow = true"
      @logout="session.logout"
    />
    <NSpin v-if="session.checking.value" class="checking" />
    <LoginView v-else-if="!session.loggedIn.value" />
    <QuestionsView v-else />
    <AuditDrawer v-model:show="auditShow" />
  </main>
</template>

<style scoped>
.page {
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px;
}
.checking {
  display: block;
  margin: 96px auto;
}
</style>
