<script setup lang="ts">
import type { CSSProperties } from 'vue';

/**
 * 移动端探索面板通用壳（体验优化第 20b 项）。
 *
 * 世界 / 宇宙 / 地球三面板共用此壳：Teleport + 统一 mobile-sheet 过渡名 +
 * 容器 + header / default / footer 三个 slots。
 * 三面板的根类名（world-mobile-sheet / cosmos-mobile-sheet / earth-mobile-guide）
 * 与 open / expanded / fullscreen 语义保留，容器配色由 tokens.css 里的
 * --sheet-* 变量驱动；面板通过 :style 透传数据驱动的强调色变量
 *（--world-sheet-accent / --cosmos-sheet-accent）。
 */
withDefaults(
  defineProps<{
    /** 面板打开时渲染；地球面板无 open 入参，默认 true */
    open?: boolean;
    /** 保留三面板根类名 */
    rootClass: string;
    expanded?: boolean;
    fullscreen?: boolean;
    label: string;
    /** 面板通过 :style 透传数据驱动的强调色变量 */
    style?: CSSProperties;
  }>(),
  {
    open: true,
    expanded: false,
    fullscreen: false,
  },
);
</script>

<template>
  <Teleport to="body">
    <Transition name="mobile-sheet">
      <section
        v-if="open"
        :class="[rootClass, { expanded, fullscreen }]"
        :style="style"
        role="region"
        :aria-label="label"
      >
        <slot name="header" />
        <slot />
        <slot name="footer" />
      </section>
    </Transition>
  </Teleport>
</template>
