/**
 * 思维动画馆学习家族：21 个专题归入 3 个家族，列表折叠分组用。
 * 未知专题兜底生活应用，新增专题时在此补映射（单测覆盖全部题库）。
 */
export type PuzzleFamilyId = 'numbers' | 'shapes' | 'life';

export interface PuzzleFamily {
  id: PuzzleFamilyId;
  label: string;
  hint: string;
  topics: readonly string[];
}

export const PUZZLE_FAMILIES: readonly PuzzleFamily[] = [
  {
    id: 'numbers',
    label: '数与关系',
    hint: '和倍、差倍、平均数等数量关系',
    topics: [
      '和倍问题',
      '差倍问题',
      '和差问题',
      '等量代换',
      '平均数',
      '有余数除法',
      '周期规律',
      '移多补少',
      '盈亏问题',
      '假设法',
    ],
  },
  {
    id: 'shapes',
    label: '图形与空间',
    hint: '数图形、数三角形、组合图形面积',
    topics: ['数图形', '数三角形', '组合图形面积'],
  },
  {
    id: 'life',
    label: '生活应用',
    hint: '鸡兔同笼、植树、行程等生活场景',
    topics: ['鸡兔同笼', '植树间隔', '搭配问题', '排队问题', '工程问题', '相遇问题', '追及问题', '年龄问题'],
  },
];

const TOPIC_TO_FAMILY = new Map<string, PuzzleFamilyId>(
  PUZZLE_FAMILIES.flatMap((family) => family.topics.map((topic) => [topic, family.id] as const)),
);

export function familyOfTopic(topic: string): PuzzleFamilyId {
  return TOPIC_TO_FAMILY.get(topic) ?? 'life';
}

export function isKnownTopic(topic: string): boolean {
  return TOPIC_TO_FAMILY.has(topic);
}
