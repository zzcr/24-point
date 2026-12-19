// 把 public/favicon.svg 渲染成 PWA 所需 PNG 图标。
// 用法：pnpm exec node scripts/generate-pwa-icons.mjs
// 产物：public/icons/icon-192.png、icon-512.png、icon-maskable-512.png
// （maskable 为满幅 #0f1535 底色、图案居中占 80%，留安全区。）
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const webRoot = fileURLToPath(new URL('../packages/web', import.meta.url));
const svg = readFileSync(`${webRoot}/public/favicon.svg`, 'utf8');
mkdirSync(`${webRoot}/public/icons`, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });

// 常规图标：SVG 原样铺满（favicon 自带圆角底色）。
await page.setContent(`<div id="shot" style="width:512px;height:512px;line-height:0">${svg}</div>`);
await page.locator('#shot').screenshot({ path: `${webRoot}/public/icons/icon-512.png` });
await page.setViewportSize({ width: 192, height: 192 });
await page.setContent(`<div id="shot" style="width:192px;height:192px;line-height:0">${svg}</div>`);
await page.locator('#shot').screenshot({ path: `${webRoot}/public/icons/icon-192.png` });

// Maskable：满幅 #0f1535 底色，图案居中占 80%（留安全区）。
await page.setViewportSize({ width: 512, height: 512 });
await page.setContent(
  `<div id="shot" style="width:512px;height:512px;background:#0f1535;display:flex;align-items:center;justify-content:center;line-height:0"><div style="width:410px;height:410px">${svg}</div></div>`,
);
await page.locator('#shot').screenshot({ path: `${webRoot}/public/icons/icon-maskable-512.png` });

await browser.close();
console.log('icons written to packages/web/public/icons/');
