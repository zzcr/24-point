/**
 * 响应式图片：三张近 1MB 的世界之最大图（pacific / qinghai_tibet / everest）
 * 已转 WebP 并降分辨率（800w 供聚光图/大图查看，400w 供卡片/列表缩略图）。
 * 其余图片仍用原 JPG 直出；调用方用 :src + :srcset 接入。
 */

const WEBP_WIDTHS: Record<string, readonly number[]> = Object.fromEntries(
  [
    'pacific', 'qinghai_tibet', 'everest', 'amazon', 'nile', 'baikal', 'mariana',
    'greenland', 'sahara', 'yangtze', 'angel_falls', 'dead_sea',
  ].map((name) => [`./images/world/${name}.jpg`, [400, 800] as const]),
);

function webpPath(src: string, width: number): string {
  return src.replace(/\.jpg$/, `-${width}.webp`);
}

/** 有 WebP 变体时返回 800w 的 WebP 路径，否则返回原图。 */
export function preferredImageSrc(src: string): string {
  const widths = WEBP_WIDTHS[src];
  if (!widths) return src;
  return webpPath(src, widths[widths.length - 1]!);
}

/** 有 WebP 变体时返回 "…-400.webp 400w, …-800.webp 800w"，否则返回 undefined。 */
export function imageSrcSet(src: string): string | undefined {
  const widths = WEBP_WIDTHS[src];
  if (!widths) return undefined;
  return widths.map((width) => `${webpPath(src, width)} ${width}w`).join(', ');
}
