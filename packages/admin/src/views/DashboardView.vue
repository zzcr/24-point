<script setup lang="ts">
import { onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NEmpty,
  NGrid,
  NGridItem,
  NProgress,
  NSpace,
  NSpin,
  NStatistic,
  NTag,
  NText,
  useMessage,
} from 'naive-ui';
import { gradeShortLabel, type AdminDashboard } from '@starsprout/shared';
import { adminApi } from '../api/admin';

const emit = defineEmits<{ navigate: [tab: 'taxonomy' | 'questions' | 'audit'] }>();

const message = useMessage();
const loading = ref(false);
const data = ref<AdminDashboard | null>(null);

async function load() {
  loading.value = true;
  try {
    data.value = await adminApi.loadDashboard();
  } catch {
    message.error('加载数据总览失败');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <NSpin :show="loading">
    <div v-if="data" class="dashboard-grid">
      <!-- 核心指标卡 -->
      <NGrid cols="1 s:2 m:4" responsive="screen" :x-gap="16" :y-gap="16">
        <NGridItem>
          <NCard size="small">
            <NStatistic label="总题量" :value="data.totalQuestions">
              <template #suffix>题</template>
            </NStatistic>
            <NText depth="3" class="stat-sub">
              已发布 {{ data.publishedQuestions }} · 草稿 {{ data.draftQuestions }}
            </NText>
          </NCard>
        </NGridItem>
        <NGridItem>
          <NCard size="small">
            <NStatistic label="内容版本" :value="data.contentVersion">
              <template #prefix>v</template>
            </NStatistic>
            <NText depth="3" class="stat-sub">改题或调整学科后自动递增</NText>
          </NCard>
        </NGridItem>
        <NGridItem>
          <NCard size="small">
            <NStatistic label="家长账号 / 孩子档案" :value="data.userStats.studentProfileCount">
              <template #suffix>份档案</template>
            </NStatistic>
            <NText depth="3" class="stat-sub">共 {{ data.userStats.parentAccountCount }} 个家长账号（脱敏统计）</NText>
          </NCard>
        </NGridItem>
        <NGridItem>
          <NCard size="small">
            <NStatistic label="累计学习聚合" :value="data.userStats.totalCompleted">
              <template #suffix>次练习</template>
            </NStatistic>
            <NText depth="3" class="stat-sub">累计约 {{ data.userStats.totalMinutes }} 分钟</NText>
          </NCard>
        </NGridItem>
      </NGrid>

      <!-- 学科分布 + 学段分布 -->
      <NGrid cols="1 m:2" responsive="screen" :x-gap="16" :y-gap="16">
        <NGridItem>
          <NCard title="各学科模块与题量分布" size="small">
            <template #header-extra>
              <NButton text type="primary" @click="emit('navigate', 'taxonomy')">管理学科 →</NButton>
            </template>
            <div class="dist-list">
              <div v-for="sub in data.subjectStats" :key="sub.code" class="dist-row">
                <div class="dist-head">
                  <NSpace align="center" :size="8">
                    <strong>{{ sub.name }}</strong>
                    <NTag size="small" :type="sub.enabled ? 'success' : 'default'" :bordered="false">
                      {{ sub.enabled ? '启用' : '已停用' }}
                    </NTag>
                    <NText depth="3">{{ sub.moduleCount }} 个模块</NText>
                  </NSpace>
                  <NText strong>{{ sub.questionCount }} 题</NText>
                </div>
                <NProgress
                  type="line"
                  :percentage="
                    data.totalQuestions > 0 ? Math.round((sub.questionCount / data.totalQuestions) * 100) : 0
                  "
                  :show-indicator="false"
                  :height="8"
                />
              </div>
            </div>
          </NCard>
        </NGridItem>

        <NGridItem>
          <NCard title="学段覆盖与学生年级分布" size="small">
            <template #header-extra>
              <NButton text type="primary" @click="emit('navigate', 'questions')">进入题库 →</NButton>
            </template>
            <div class="dist-list">
              <div v-for="b in data.gradeBandStats" :key="b.band" class="dist-row">
                <div class="dist-head">
                  <span>{{ b.label }}</span>
                  <NText strong>{{ b.questionCount }} 题可命中</NText>
                </div>
                <NProgress
                  type="line"
                  status="info"
                  :percentage="data.totalQuestions > 0 ? Math.round((b.questionCount / data.totalQuestions) * 100) : 0"
                  :show-indicator="false"
                  :height="8"
                />
              </div>
            </div>
            <div class="grade-dist-block">
              <NText depth="3" class="block-label">已同步学生档案年级分布：</NText>
              <NSpace v-if="data.userStats.gradeDistribution.length > 0" :size="8" wrap>
                <NTag v-for="g in data.userStats.gradeDistribution" :key="g.grade" :bordered="false" type="primary">
                  {{ gradeShortLabel(g.grade) }}：{{ g.count }} 人
                </NTag>
              </NSpace>
              <NText v-else depth="3">暂无云端同步的家长端学生档案</NText>
            </div>
          </NCard>
        </NGridItem>
      </NGrid>

      <!-- 最近审计动态 -->
      <NCard title="最近管理操作" size="small">
        <template #header-extra>
          <NSpace :size="8">
            <NButton size="small" @click="load">刷新</NButton>
            <NButton text type="primary" @click="emit('navigate', 'audit')">全部日志 →</NButton>
          </NSpace>
        </template>
        <div v-if="data.recentAudit.length > 0" class="audit-list">
          <div v-for="item in data.recentAudit" :key="item.id" class="audit-row">
            <NSpace align="center" :size="8">
              <NTag size="small" :bordered="false">{{ item.action }}</NTag>
              <span>{{ item.detail }}</span>
            </NSpace>
            <NText depth="3" class="audit-time">{{ new Date(item.createdAt).toLocaleString() }}</NText>
          </div>
        </div>
        <NEmpty v-else description="暂无操作记录" />
      </NCard>
    </div>
  </NSpin>
</template>

<style scoped>
.dashboard-grid {
  display: grid;
  gap: 16px;
}
.stat-sub {
  display: block;
  margin-top: 6px;
  font-size: 12px;
}
.dist-list {
  display: grid;
  gap: 12px;
}
.dist-row {
  display: grid;
  gap: 4px;
}
.dist-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
}
.grade-dist-block {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--admin-border, rgba(128, 128, 128, 0.2));
  display: grid;
  gap: 8px;
}
.block-label {
  font-size: 12px;
}
.audit-list {
  display: grid;
  gap: 10px;
}
.audit-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 13px;
}
.audit-time {
  font-size: 12px;
}
</style>
