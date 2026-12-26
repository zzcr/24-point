<script setup lang="ts">
import { useRouter } from 'vue-router';
const router = useRouter();
</script>
<template>
  <main class="privacy">
    <button type="button" class="back" @click="router.back()">返回</button>
    <h1>隐私与监护人同意</h1>
    <p class="ver">版本 2026-12-26-v2</p>
    <ul>
      <li>儿童不注册账号；家长/监护人是账号主体，注册时单独勾选确认监护人身份与同意，记录版本与时间。</li>
      <li>只收集：家长邮箱、孩子昵称、年级、学期计划、学习聚合计数与错题/收藏题目编号（只记编号与状态，不记作答内容）。不收集真名、学校、生日、手机号、定位。</li>
      <li>游客模式数据只存这台设备，永不联网；自部署版仅同步档案、计划、聚合与错题/收藏编号，单局进度只存本机。</li>
      <li>可在档案页导出与删除；删除账号会级联删除云端档案、计划、聚合与错题/收藏编号。找回密码首期请联系管理员协助。</li>
      <li>无广告、无内购、无社交分享，不做广告画像与第三方共享。</li>
    </ul>
  </main>
</template>
<style scoped>
.privacy { max-width: 720px; margin: 0 auto; padding: var(--ss-space-6) var(--ss-space-4) var(--ss-space-12); color: var(--text-primary); font-size: var(--ss-font-size-base); line-height: var(--ss-leading-relaxed); }
h1 { font-size: var(--ss-font-size-3xl); font-weight: var(--ss-weight-black); }
.ver { color: var(--text-muted); }
.back { min-height: 44px; padding: 0 var(--ss-space-4); border-radius: var(--ss-radius-pill); border: 1px solid var(--border-soft); background: var(--surface-sunken); color: var(--text-primary); font-size: var(--ss-font-size-base); font-weight: var(--ss-weight-bold); cursor: pointer; }
li { margin-bottom: var(--ss-space-2); }
</style>
