import type { AvatarId } from '../../core/game/types';

/** 宇航员可选头像配置 */
export const AVATAR_OPTIONS: readonly { id: AvatarId; label: string }[] = [
  { id: 'astronaut', label: '小宇航员' },
  { id: 'bunny', label: '太空兔' },
  { id: 'cat', label: '星际喵' },
  { id: 'bear', label: '火箭熊' },
];
