<script setup lang="ts">
export type ControlIconId =
  | 'arrow-left'
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-up'
  | 'chevron-down'
  | 'menu'
  | 'more'
  | 'home'
  | 'leaf'
  | 'volume-on'
  | 'volume-off'
  | 'close'
  | 'help'
  | 'settings'
  | 'star'
  | 'sparkle'
  | 'rocket'
  | 'trophy'
  | 'target'
  | 'book'
  | 'clipboard'
  | 'save'
  | 'play'
  | 'pause'
  | 'refresh'
  | 'flag'
  | 'timer'
  | 'hourglass'
  | 'flame'
  | 'check'
  | 'x'
  | 'infinity'
  | 'bolt'
  | 'dice'
  | 'lightbulb'
  | 'map-pin'
  | 'globe'
  | 'camera'
  | 'lock'
  | 'unlock'
  | 'warning'
  | 'trash'
  | 'medal'
  | 'moon'
  | 'keyboard'
  | 'eye-off'
  | 'footprints'
  | 'slow'
  | 'expand'
  | 'rotate-device'
  | 'grid-3'
  | 'minus'
  | 'plus'
  | 'user'
  | 'card'
  | 'arrow-right'
  | 'mountain'
  | 'wave'
  | 'water-drop'
  | 'desert'
  | 'tree'
  | 'sun'
  | 'flower'
  | 'snowflake'
  | 'telescope'
  | 'ruler'
  | 'chart'
  | 'planet'
  | 'galaxy'
  | 'black-hole'
  | 'satellite'
  | 'plane'
  | 'building'
  | 'house'
  | 'flask'
  | 'clock'
  | 'compass'
  | 'scale'
  | 'search';

withDefaults(
  defineProps<{
    name: ControlIconId;
    size?: number;
  }>(),
  {
    size: 16,
  },
);
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.1"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-if="name === 'arrow-left'" d="M19 12H5m6-6-6 6 6 6" />
    <path v-else-if="name === 'arrow-right'" d="M5 12h14m-6-6 6 6-6 6" />
    <path v-else-if="name === 'chevron-left'" d="M15 6l-6 6 6 6" />
    <path v-else-if="name === 'chevron-right'" d="M9 6l6 6-6 6" />
    <path v-else-if="name === 'chevron-up'" d="M6 15l6-6 6 6" />
    <path v-else-if="name === 'chevron-down'" d="M6 9l6 6 6-6" />
    <g v-else-if="name === 'menu'">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </g>
    <g v-else-if="name === 'more'" fill="currentColor" stroke="none">
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </g>
    <g v-else-if="name === 'home'">
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.8 9.5V20h12.4V9.5" />
    </g>
    <g v-else-if="name === 'search'">
      <circle cx="11" cy="11" r="6.8" />
      <path d="m20 20-4.1-4.1" />
    </g>
    <g v-else-if="name === 'leaf'">
      <path d="M4.5 19.5c0-8.5 5.5-14 15-15 .5 9.5-4.5 15-13 15h-2Z" />
      <path d="M5.5 19.5c4-5 7-8.5 11-11.5" />
    </g>
    <g v-else-if="name === 'volume-on'">
      <path d="M4.5 9.5H8L12 5.5v13L8 14.5H4.5z" />
      <path d="M15.5 9.2a4.3 4.3 0 0 1 0 5.6" />
      <path d="M18.2 6.8a7.6 7.6 0 0 1 0 10.4" />
    </g>
    <g v-else-if="name === 'volume-off'">
      <path d="M4.5 9.5H8L12 5.5v13L8 14.5H4.5z" />
      <path d="M16 9.5l4 5m0-5-4 5" />
    </g>
    <g v-else-if="name === 'close'">
      <path d="M6 6l12 12M18 6L6 18" />
    </g>
    <g v-else-if="name === 'help'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.5 9.5A2.5 2.5 0 1 1 12 12.5v1.5" />
      <path d="M12 17.5h.01" />
    </g>
    <g v-else-if="name === 'settings'">
      <circle cx="12" cy="12" r="3" />
      <path
        d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
      />
    </g>
    <g v-else-if="name === 'star'">
      <path d="M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8L12 4z" />
    </g>
    <g v-else-if="name === 'sparkle'">
      <path d="M12 3.5l1.8 5 5 1.8-5 1.8-1.8 5-1.8-5-5-1.8 5-1.8L12 3.5z" />
      <path d="M18.8 15.6l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8.8-2.1z" />
    </g>
    <g v-else-if="name === 'rocket'">
      <path d="M13.5 5c3.5 0 5.5 2 5.5 5.5 0 4-3.5 7-6 8.5l-2.5-2.5C11.5 14 14.5 10.5 13.5 5z" />
      <path d="M10.5 16.5l-3-3L4 17.5l3 3 3.5-4z" />
      <path d="M8.2 12.2C5.7 12 4 10.5 4 8c2.5 0 4 1.7 4.2 4.2z" />
    </g>
    <g v-else-if="name === 'trophy'">
      <path d="M7 4h10v4a5 5 0 0 1-10 0V4z" />
      <path d="M7 5.5H4.5V8A3.5 3.5 0 0 0 8 11.5M17 5.5h2.5V8A3.5 3.5 0 0 1 16 11.5" />
      <path d="M10.5 13v3h3v-3M8 20h8M9.5 16h5l.5 4h-6l.5-4z" />
    </g>
    <g v-else-if="name === 'target'">
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </g>
    <g v-else-if="name === 'book'">
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v18H7.5A2.5 2.5 0 0 1 5 18.5v-13z" />
      <path d="M5 16.5h14" />
      <path d="M9 8.5h6" />
    </g>
    <g v-else-if="name === 'clipboard'">
      <rect x="6" y="4.5" width="12" height="16" rx="2.5" />
      <path d="M9.5 4.5V3h5v1.5" />
      <path d="M9 10h6M9 14h4" />
    </g>
    <g v-else-if="name === 'save'">
      <path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H16l4 4v11a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 5 19V5.5z" />
      <path d="M8 4v5h7V4M8 20v-6h8v6" />
    </g>
    <g v-else-if="name === 'play'">
      <path d="M8.5 5.5l10 6.5-10 6.5v-13z" />
    </g>
    <g v-else-if="name === 'pause'">
      <path d="M9.5 5.5v13M14.5 5.5v13" />
    </g>
    <g v-else-if="name === 'refresh'">
      <path d="M4 12a8 8 0 1 0 2.8-6.1L4 8.5" />
      <path d="M4 3.5v5h5" />
    </g>
    <g v-else-if="name === 'flag'">
      <path d="M6 21V4.5h11l-2 3.5 2 3.5H6" />
    </g>
    <g v-else-if="name === 'timer'">
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 10v3.5l2.5 2M9 3.5h6M12 3.5V6" />
    </g>
    <g v-else-if="name === 'hourglass'">
      <path d="M7 3.5h10M7 20.5h10" />
      <path d="M7 3.5h10v4.5L12 12l5 4v4.5H7v-4.5l5-4-5-4V3.5z" />
    </g>
    <g v-else-if="name === 'flame'">
      <path d="M12 3.5c4 4.5 6 7 6 10a6 6 0 0 1-12 0c0-3 2-5.5 6-10z" />
      <path d="M12 17.5c1.5-1 2-2 1.5-3.5.8 1 .8 3.5-1.5 3.5z" />
    </g>
    <g v-else-if="name === 'check'">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </g>
    <g v-else-if="name === 'x'">
      <path d="M6 6l12 12M18 6L6 18" />
    </g>
    <g v-else-if="name === 'infinity'">
      <path d="M7 8.5c3.5 0 3 7 5 7s-1.5-7 5-7a3.5 3.5 0 0 1 0 7c-3.5 0-3-7-5-7s1.5 7-5 7a3.5 3.5 0 0 1 0-7z" />
    </g>
    <g v-else-if="name === 'bolt'">
      <path d="M13 3.5L6 13.5h5l-1 7 7-10h-5l1-7z" />
    </g>
    <g v-else-if="name === 'dice'">
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" />
      <path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" />
    </g>
    <g v-else-if="name === 'lightbulb'">
      <path d="M9 15.5a5.5 5.5 0 1 1 6 0v2H9v-2z" />
      <path d="M10 20.5h4" />
    </g>
    <g v-else-if="name === 'map-pin'">
      <path d="M12 21s6.5-5.5 6.5-10.5a6.5 6.5 0 0 0-13 0C5.5 15.5 12 21 12 21z" />
      <circle cx="12" cy="10.5" r="2.5" />
    </g>
    <g v-else-if="name === 'globe'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17" />
      <path d="M12 3.5c3 2.8 3 14.2 0 17-3-2.8-3-14.2 0-17z" />
    </g>
    <g v-else-if="name === 'camera'">
      <path d="M4.5 8.5h3l1.5-2h6l1.5 2h3v10h-15v-10z" />
      <circle cx="12" cy="13" r="3.2" />
    </g>
    <g v-else-if="name === 'lock'">
      <rect x="5.5" y="10.5" width="13" height="10" rx="2.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </g>
    <g v-else-if="name === 'unlock'">
      <rect x="5.5" y="10.5" width="13" height="10" rx="2.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.8-1.2" />
    </g>
    <g v-else-if="name === 'warning'">
      <path d="M12 4l8.5 16h-17L12 4z" />
      <path d="M12 10v4M12 17h.01" />
    </g>
    <g v-else-if="name === 'trash'">
      <path d="M5 7h14M10 7V5h4v2M7 7l.8 13h8.4L17 7" />
      <path d="M10.5 11v6M13.5 11v6" />
    </g>
    <g v-else-if="name === 'medal'">
      <circle cx="12" cy="15" r="5.5" />
      <path d="M9 10V3h6v7M12 13.5l.8 1.5h1.7l-1.3 1 .5 1.5-1.7-1-1.7 1 .5-1.5-1.3-1h1.7l.8-1.5z" />
    </g>
    <g v-else-if="name === 'moon'">
      <path d="M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5z" />
      <path d="M16.8 6.2l.4 1.2 1.2.4-1.2.4-.4 1.2-.4-1.2-1.2-.4 1.2-.4.4-1.2z" />
    </g>
    <g v-else-if="name === 'keyboard'">
      <rect x="3" y="7" width="18" height="10" rx="2.5" />
      <path d="M7 10.5h.01M11 10.5h.01M15 10.5h.01M8.5 14h7" />
    </g>
    <g v-else-if="name === 'eye-off'">
      <path d="M4 4l16 16" />
      <path d="M9.5 5.2A8.8 8.8 0 0 1 12 4.8c4.2 0 7.2 2.9 8.5 7.2-.5 1.4-1.2 2.6-2 3.6" />
      <path d="M7.2 7.4C5.5 8.6 4.2 10.4 3.5 12c1.3 4.3 4.3 7.2 8.5 7.2 1.2 0 2.3-.2 3.3-.6" />
      <path d="M10 10.2a2.5 2.5 0 0 0 3.7 3.4" />
    </g>
    <g v-else-if="name === 'footprints'">
      <path
        d="M8 20.5c-2 0-3-1.2-3-3 0-1.8 1.3-3 1.3-5.5C6.3 9.5 5.4 8.5 5.5 6.8 5.6 4.8 7 3.5 8.8 3.5c2 0 3.3 1.6 3.2 4-.1 2.2-1.4 3.2-1.4 6 0 3.3 1.4 3.8 1.4 5.5 0 1.2-1.5 1.5-4 1.5z"
      />
      <path
        d="M16 20.5c2 0 3-1.2 3-3 0-1.8-1.3-3-1.3-5.5 0-2.5.9-3.5.8-5.2-.1-2-1.5-3.3-3.3-3.3-2 0-3.3 1.6-3.2 4 .1 2.2 1.4 3.2 1.4 6 0 3.3-1.4 3.8-1.4 5.5 0 1.2 1.5 1.5 4 1.5z"
      />
    </g>
    <g v-else-if="name === 'slow'">
      <path d="M5.5 12a6.5 6.5 0 1 1 13 0" />
      <path d="M16.5 16.5l2 3-4.5.5 2.5-3.5z" />
      <path d="M7.5 16.5l2 3-4.5.5 2.5-3.5z" />
    </g>
    <g v-else-if="name === 'expand'">
      <path d="M4.5 9.5v-5h5M19.5 14.5v5h-5M9.5 4.5h-5v5M14.5 19.5h5v-5" />
    </g>
    <g v-else-if="name === 'rotate-device'">
      <path d="M5 8.2a9 9 0 0 1 14 0" />
      <path d="M19.5 4.2v4.1h-4.1" />
      <rect x="6.4" y="10" width="11.2" height="7" rx="2.2" />
    </g>
    <g v-else-if="name === 'user'">
      <circle cx="12" cy="8.5" r="4" />
      <path d="M5.5 20c1.2-3.5 3.6-5.2 6.5-5.2s5.3 1.7 6.5 5.2" />
    </g>
    <g v-else-if="name === 'card'">
      <rect x="3.5" y="6" width="17" height="12" rx="3" />
      <path d="M3.5 10h17M7 14h4" />
    </g>
    <g v-else-if="name === 'mountain'">
      <path d="M3 19.5h18L15 5.5l-3.2 5.7" />
      <path d="M8.5 19.5 13 12l3.2 5.5" />
      <path d="M8.7 9.5 10.7 12.5" />
    </g>
    <g v-else-if="name === 'wave'">
      <path d="M3.5 15.5c1.8-3 3.7-3 5.5 0s3.7 3 5.5 0 3.7-3 5.5 0" />
      <path d="M3.5 9.5c1.8-3 3.7-3 5.5 0s3.7 3 5.5 0 3.7-3 5.5 0" />
      <path d="M5 19.5h14" />
    </g>
    <g v-else-if="name === 'water-drop'">
      <path d="M12 3.5c3.7 4 6 6.8 6 9.7a6 6 0 0 1-12 0c0-2.9 2.3-5.7 6-9.7z" />
      <path d="M9.5 13.5c.4 1.6 1.5 2.6 3 3" />
    </g>
    <g v-else-if="name === 'desert'">
      <path d="M3.5 18.5h17" />
      <path d="M5.5 18.5c1.2-5 2.7-8 4.5-8s2.6 3.5 3.2 8" />
      <path d="M15.5 18.5c.6-3 1.4-4.5 2.6-4.5 1.1 0 1.8 1.5 2.4 4.5" />
      <circle cx="17.5" cy="6" r="2.5" />
      <path d="M17.5 2.5v1M14.4 4.9l.7.7M20.6 4.9l-.7.7" />
    </g>
    <g v-else-if="name === 'tree'">
      <path d="M12 3.5 6.5 11h11L12 3.5z" />
      <path d="M12 9.5 7.5 16.5h9L12 9.5z" />
      <path d="M12 16.5v4" />
    </g>
    <g v-else-if="name === 'sun'">
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" />
    </g>
    <g v-else-if="name === 'flower'">
      <circle cx="12" cy="9" r="2.2" />
      <path d="M12 6.8c-1.5-2.4 1.5-4.5 3-2.3 1.5 2.2-.5 4.1-3 2.3z" />
      <path d="M14.2 10c2.4-1.5 4.5 1.5 2.3 3-2.2 1.5-4.1-.5-2.3-3z" />
      <path d="M12 11.2c1.5 2.4-1.5 4.5-3 2.3-1.5-2.2.5-4.1 3-2.3z" />
      <path d="M9.8 8c-2.4 1.5-4.5-1.5-2.3-3 2.2-1.5 4.1.5 2.3 3z" />
      <path d="M12 11.5V20" />
      <path d="M12 15.5c-1.6 0-2.8.7-3.5 2M12 17c1.5 0 2.6.7 3.2 2" />
    </g>
    <g v-else-if="name === 'snowflake'">
      <path d="M12 3.5v17M5 7l14 10M19 7 5 17" />
      <path d="M9.5 5.5 12 7l2.5-1.5M9.5 18.5 12 17l2.5 1.5M5.5 10 8 11.5v2.5M18.5 10 16 11.5v2.5" />
    </g>
    <g v-else-if="name === 'telescope'">
      <path d="M4 14.5l11-8.5 2.5 3.5-11 8.5L4 14.5z" />
      <path d="M15 6l2-3 3.5 2-2 3" />
      <path d="M8.5 17.5 7 21M13.5 13.5 12 17" />
      <path d="M4.5 18.5h9" />
    </g>
    <g v-else-if="name === 'ruler'">
      <rect x="3" y="8" width="18" height="8" rx="2" />
      <path d="M7 8v3M11 8v4M15 8v3M19 8v4" />
    </g>
    <g v-else-if="name === 'chart'">
      <path d="M4 4v16h16" />
      <path d="M8 16V11M12 16V7M16 16v-6" />
    </g>
    <g v-else-if="name === 'planet'">
      <circle cx="12" cy="12" r="6" />
      <path d="M7 8.5c3.5-1.2 8.7.1 11.2 1.8M7.5 16c3.2.8 8.5-.1 10.7-2.3" />
      <path d="M4.5 15.5c-.7 2.1 1.2 3 3.4 1.8" />
    </g>
    <g v-else-if="name === 'galaxy'">
      <path d="M12 12c-4.5-3.5-8-2.5-8.5 1.5C3.2 18.5 8 20.5 12 12z" />
      <path d="M12 12c4.5 3.5 8 2.5 8.5-1.5C20.8 5.5 16 3.5 12 12z" />
      <path d="M12 12c-2.8 2.2-2 5.5 1 5.5" />
      <path d="M12 12c2.8-2.2 2-5.5-1-5.5" />
    </g>
    <g v-else-if="name === 'black-hole'">
      <ellipse cx="12" cy="12" rx="5" ry="8" />
      <ellipse cx="12" cy="12" rx="8" ry="5" />
      <path d="M8.5 8.5c3 1 4.5 2.5 7 3.5" />
      <path d="M7 15.5c3.5-.8 6.5-.8 10-2" />
    </g>
    <g v-else-if="name === 'satellite'">
      <rect x="10" y="10" width="4" height="4" rx="1" />
      <path d="M9 9.5 5.5 6l1.5-1.5L10.5 8M15 14.5l3.5 3.5L17 19.5 13.5 16" />
      <rect x="3" y="12" width="6" height="6" rx="1.5" transform="rotate(-45 6 15)" />
      <rect x="15" y="6" width="6" height="6" rx="1.5" transform="rotate(-45 18 9)" />
    </g>
    <g v-else-if="name === 'plane'">
      <path d="M4 13.5l16-5-1.8 5.5L11 17l-2.2 3-1.1-4.4L4 13.5z" />
      <path d="M13 8.5l1.8-2.5 1.2 3" />
    </g>
    <g v-else-if="name === 'building'">
      <path d="M5.5 20.5V5l9-1.5v17" />
      <path d="M14.5 10.5h4v10" />
      <path d="M8.5 8h2M8.5 11h2M8.5 14h2M8.5 17h2M16 13h1M16 16h1" />
      <path d="M3.5 20.5h17" />
    </g>
    <g v-else-if="name === 'house'">
      <path d="M4 10.5 12 4l8 6.5" />
      <path d="M6 9v11h12V9" />
      <path d="M10.5 20v-5.5h3V20" />
    </g>
    <g v-else-if="name === 'flask'">
      <path d="M9.5 3.5h5v5l4.5 8a2.5 2.5 0 0 1-2.2 3.5H7.2A2.5 2.5 0 0 1 5 16.5l4.5-8v-5z" />
      <path d="M7.5 14.5h9" />
      <path d="M11 3.5v5.5" />
    </g>
    <g v-else-if="name === 'clock'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </g>
    <g v-else-if="name === 'compass'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.5 8.5 13.5 14l-5.5 2 2-5.5 5.5-2z" />
    </g>
    <g v-else-if="name === 'scale'">
      <path d="M12 4v15M8 20h8M6 8h12" />
      <path d="M6 8 3.5 14h5L6 8zM18 8l-2.5 6h5L18 8z" />
      <path d="M12 6.5 6 8M12 6.5 18 8" />
    </g>
    <g v-else-if="name === 'grid-3'">
      <rect x="3.5" y="3.5" width="5" height="5" rx="1" />
      <rect x="9.5" y="3.5" width="5" height="5" rx="1" />
      <rect x="15.5" y="3.5" width="5" height="5" rx="1" />
      <rect x="3.5" y="9.5" width="5" height="5" rx="1" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
      <rect x="15.5" y="9.5" width="5" height="5" rx="1" />
      <rect x="3.5" y="15.5" width="5" height="5" rx="1" />
      <rect x="9.5" y="15.5" width="5" height="5" rx="1" />
      <rect x="15.5" y="15.5" width="5" height="5" rx="1" />
    </g>
    <g v-else-if="name === 'minus'">
      <path d="M5 12h14" />
    </g>
    <g v-else>
      <path d="M12 5v14M5 12h14" />
    </g>
  </svg>
</template>
