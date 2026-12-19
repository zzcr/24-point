<script setup lang="ts">
import { ref } from 'vue';
import { NButton, NCard, NForm, NFormItem, NInput, NText, useMessage } from 'naive-ui';
import { ApiError } from '../api/client';
import { useSessionStore } from '../stores/session';

const session = useSessionStore();
const message = useMessage();
const username = ref('admin');
const password = ref('');
const submitting = ref(false);

async function login() {
  const account = username.value.trim();
  if (!account || !password.value) {
    message.warning('请输入管理员账号和密码');
    return;
  }
  submitting.value = true;
  try {
    await session.login(account, password.value);
    password.value = '';
    message.success('登录成功');
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) {
      message.error('尝试过多，请稍后再试');
    } else {
      message.error('账号或密码不正确');
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <NCard title="管理员登录" class="login">
    <NText depth="3">仅运营者本人使用。儿童端无账号、进度只存本机。</NText>
    <NForm class="form" @submit.prevent="login">
      <NFormItem label="账号" path="username">
        <NInput v-model:value="username" autocomplete="username" placeholder="请输入管理员账号" @keyup.enter="login" />
      </NFormItem>
      <NFormItem label="密码" path="password">
        <NInput
          v-model:value="password"
          type="password"
          show-password-on="click"
          autocomplete="current-password"
          placeholder="请输入管理员密码"
          @keyup.enter="login"
        />
      </NFormItem>
      <NButton type="primary" block :loading="submitting" @click="login">登录</NButton>
    </NForm>
  </NCard>
</template>

<style scoped>
.login {
  max-width: 420px;
  margin: 64px auto;
}
.form {
  margin-top: 16px;
}
</style>
