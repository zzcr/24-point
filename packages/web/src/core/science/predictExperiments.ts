/**
 * 先猜后看变量实验（地球课堂深化）：先预测、再看动画验证、最后一句结论。
 * 内容自创、科学准确；猜错不惩罚，纠正常见误解（如「夏天离太阳近」）。
 */
export interface PredictExperiment {
  id: string;
  title: string;
  question: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  /** 揭晓动画类型：地轴竖直公转 / 地球不自转昼夜固定 */
  scene: 'upright-axis' | 'no-rotation';
  conclusion: string;
  misconception: string;
}

export const PREDICT_EXPERIMENTS: readonly PredictExperiment[] = [
  {
    id: 'upright-axis',
    title: '实验一 · 地轴不斜了',
    question: '如果地球的地轴不再倾斜，而是完全竖直地绕太阳转，会发生什么？',
    options: [
      '一年会变得更长',
      '没有明显的四季变化了',
      '白天会消失',
      '地球会停止转动',
    ],
    correctIndex: 1,
    scene: 'upright-axis',
    conclusion:
      '四季来自地轴倾斜：地轴竖直后，太阳直射点全年停在赤道附近，南北半球冷热差别变小，四季就不明显了。夏天热也不是因为离太阳近——北半球夏天时，地球其实离太阳稍远一点！',
    misconception: '很多人以为夏天是因为地球离太阳更近，其实是地轴倾斜让阳光照得更直、白天更长。',
  },
  {
    id: 'no-rotation',
    title: '实验二 · 地球不自转了',
    question: '如果地球突然停止自转（但还继续绕太阳公转），会发生什么？',
    options: [
      '一半地球永远白天，一半永远黑夜',
      '一天会变得更短',
      '四季会消失',
      '月亮会掉下来',
    ],
    correctIndex: 0,
    scene: 'no-rotation',
    conclusion:
      '昼夜交替来自地球自转：不自转后，朝向太阳的一半长期是白天，背向的一半长期是黑夜，晨昏线附近才会慢慢变化。',
    misconception: '太阳东升西落不是太阳在绕我们转，而是地球自己在自西向东旋转。',
  },
];

export function isCorrectPrediction(experiment: PredictExperiment, choice: number): boolean {
  return choice === experiment.correctIndex;
}
