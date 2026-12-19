import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// 管理后台独立构建：自部署时由 Caddy 挂在 /admin，API 同源 /api。
// 本地开发代理到 server（默认 3000）。
export default defineConfig({
  base: process.env.VITE_ADMIN_BASE ?? '/admin/',
  plugins: [vue()],
  build: {
    // Naive UI 单独成 vendor chunk：后台升级时浏览器只重下业务代码
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'naive-vendor', test: /node_modules[\\/]naive-ui/ }],
        },
      },
    },
  },
  server: {
    port: 5174,
    proxy: { '/api': 'http://localhost:3000' },
  },
  preview: {
    port: 4174,
    proxy: { '/api': 'http://localhost:3000' },
  },
});
