import { ref } from 'vue';
import { adminApi } from '../api/admin';
import { setUnauthorizedHandler } from '../api/client';

const loggedIn = ref(false);
const checking = ref(true);

setUnauthorizedHandler(() => {
  loggedIn.value = false;
});

/** 登录态单例：视图只读 loggedIn，登录/退出/失效都走这里 */
export function useSessionStore() {
  return {
    loggedIn,
    checking,
    async check() {
      checking.value = true;
      loggedIn.value = await adminApi.me();
      checking.value = false;
    },
    async login(username: string, password: string) {
      await adminApi.login(username, password);
      loggedIn.value = true;
    },
    async logout() {
      try {
        await adminApi.logout();
      } finally {
        loggedIn.value = false;
      }
    },
  };
}
