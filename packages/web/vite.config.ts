import { readdirSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig, type Plugin } from 'vite';
import { buildPrecacheManifest } from './src/infrastructure/pwa/precacheTiers';
import { ENTRY_ROUTES, SUBJECT_LABELS } from './src/router/entryRoute';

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


/**
 * 入口资源优先（任意页面首次直达优化 A）：构建期生成 route→chunk 映射，
 * 注入 index.html 内联脚本。浏览器解析 HTML 时即按 location.hash 并行
 * modulepreload 入口 chunk（及静态依赖/CSS），与主包同时下载，
 * 不再等主包执行后守卫才发现入口页；同时写骨架标签防假首页。
 */
function entryPreloadPlugin(): Plugin {
  return {
    name: 'starsprout-entry-preload',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
      const chunks = Object.values(bundle).filter((item) => item.type === 'chunk');
      const byFile = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
      const collect = (fileName: string, seen: Set<string>): void => {
        if (seen.has(fileName)) return;
        seen.add(fileName);
        const chunk = byFile.get(fileName);
        if (!chunk || chunk.type !== 'chunk') return;
        for (const dep of chunk.imports) collect(dep, seen);
        const css = (chunk as { viteMetadata?: { importedCss?: Set<string> } }).viteMetadata?.importedCss;
        css?.forEach((file) => seen.add(file));
      };
      const viewFiles: Record<string, string[]> = {};
      for (const chunk of chunks) {
        if (chunk.type !== 'chunk' || !chunk.facadeModuleId) continue;
        const base = chunk.facadeModuleId.split('/').pop()?.replace(/\.vue$/, '') ?? '';
        if (!ENTRY_ROUTES.some((route) => route.view === base) || viewFiles[base]) continue;
        const files = new Set<string>();
        collect(chunk.fileName, files);
        viewFiles[base] = [...files].filter((file) => !/(^|\/)index-[^/]+\.(js|css)$/.test(file));
      }
      const routes = ENTRY_ROUTES.map(({ pattern, view, label, name }) => ({ p: pattern, v: view, l: label, n: name }));
      const script = `<script>(function(){var R=${JSON.stringify(routes)},F=${JSON.stringify(viewFiles)},S=${JSON.stringify(SUBJECT_LABELS)};var path=(location.hash||'#/').replace(/^#/,'').split('?')[0]||'/';for(var i=0;i<R.length;i++){var m=new RegExp(R[i].p).exec(path);if(!m)continue;var label=R[i].l.replace('{subject}',m[1]?(S[m[1]]||'学科'):'');window.__starsproutEntry={name:R[i].n,label:label};document.documentElement.dataset.entryRoute=R[i].n;var files=F[R[i].v]||[];for(var j=0;j<files.length;j++){var link=document.createElement('link');link.href='./'+files[j];if(/\.css$/.test(files[j])){link.rel='preload';link.as='style';link.crossOrigin='anonymous';}else{link.rel='modulepreload';}document.head.appendChild(link);}break;}})();</script>`;
      const index = bundle['index.html'];
      if (index && index.type === 'asset') {
        index.source = String(index.source).replace('<!--starsprout-entry-preload-->', script);
      }
      },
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
  plugins: [vue(), precacheManifestPlugin(), entryPreloadPlugin()],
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
