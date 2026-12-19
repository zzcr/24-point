/**
 * 首页入场动画在会话内只播一次：首次打开首页时播放 stagger 入场，
 * 之后再次挂载（含从 focusMode 页切回首页）直接呈现终态，不重复播。
 * 模块级状态，随页面刷新重置。
 */
let played = false;

export function shouldPlayHomeEntrance(): boolean {
  return !played;
}

export function markHomeEntrancePlayed(): void {
  played = true;
}
