/** 将毫秒格式化为 MM:SS 时钟字符串 */
export function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** 将毫秒格式化为保留一位小数的秒数 */
export function formatShortSec(ms: number): string {
  const sec = Math.max(0.1, ms / 1000);
  return `${sec.toFixed(1)}秒`;
}

/** 扑克牌特殊点数角标 */
export function formatPokerLabel(n: number): string | null {
  if (n === 1) return 'A';
  if (n === 11) return 'J';
  if (n === 12) return 'Q';
  if (n === 13) return 'K';
  return null;
}

/** 将经纬度格式化为中文可读坐标 */
export function formatGps(lat: number, lon: number): string {
  const ns = lat >= 0 ? `北纬 ${lat.toFixed(1)}°` : `南纬 ${Math.abs(lat).toFixed(1)}°`;
  const ew = lon >= 0 ? `东经 ${lon.toFixed(1)}°` : `西经 ${Math.abs(lon).toFixed(1)}°`;
  return `${ns} · ${ew}`;
}
