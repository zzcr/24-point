import { readdirSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig, type Plugin } from 'vite';
import { buildPrecacheManifest } from './src/infrastructure/pwa/precacheTiers';

const SHELL_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

/** 构建期生成全站离线清单 precache-manifest.json（自研，不引 Workbox）。 */
function precacheManifestPlugin(): Plugin {
  return {
    name: 'starsprout-precache-manifest',
    apply: 'build',
    generateBundle(_options, bundle) {
      const urls = Object.keys(bundle).map((file) => `./${file}`);
      // public/images 下的 WebP 原样拷贝不进 bundle，扫描补入（JPG 不进离线包）。
      const imagesRoot = fileURLToPath(new URL('./public/images', import.meta.url));
      const walk = (dir: string, prefix: string): void => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
          if (entry.isDirectory()) walk(`${dir}/${entry.name}`, `${prefix}/${entry.name}`);
          else if (entry.name.endsWith('.webp')) urls.push(`./images${prefix}/${entry.name}`);
        }
      };
      walk(imagesRoot, '');
      const manifest = buildPrecacheManifest(urls, SHELL_URLS);
      this.emitFile({
        type: 'asset',
        fileName: 'precache-manifest.json',
        source: JSON.stringify(manifest),
      });
    },
  };
}

function resolveBasePath(): string {
  if (process.env.VITE_BASE_PATH) {
    return process.env.VITE_BASE_PATH;
  }
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
  if (process.env.GITHUB_ACTIONS === 'true' && repo) {
    return `/${repo}/`;
  }
  return './';
}

export default defineConfig({
  base: resolveBasePath(),
  plugins: [vue(), precacheManifestPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    open: false,
    proxy: { '/api': 'http://localhost:3000' },
  },
  preview: {
    proxy: { '/api': 'http://localhost:3000' },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
