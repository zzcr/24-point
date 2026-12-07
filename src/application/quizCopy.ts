import type { BaseQuizQuestion } from '../core/quiz/quizEngine';
import type { EarthQuestion } from '../data/science/types';
import type { WorldQuestion } from '../data/world/quizTiers';
import type { CosmosQuestion } from '../data/cosmos/quizTiers';
import { contentCatalog } from './contentCatalog';

export interface QuizArenaCopy {
  mascotIntro: string;
  totalLabel: string;
  totalColor: string;
  trainingTitle: string;
  trainingDesc: string;
  compTitle: string;
  compDesc: string;
  tierStepTitle: string;
  startCompText: (tierLabel: string) => string;
  startTrainText: (tierLabel: string) => string;
  startTrainBtnClass?: string;
  defaultKindLabel: string;
  hintBannerTitle: string;
  inspectAnswerLabel: string;
  inspectSummaryLabel: string;
  summaryCompBadge: string;
  summaryTrainBadge: string;
  summarySubtitle: string;
  summaryReviewTitle: string;
  backExploreLabel: string;
}

export const SCIENCE_QUIZ_KIND_LABELS: Record<string, string> = {
  daynight: '昼夜自转题',
  seasons: '四季公转题',
  experiment: '地轴实验题',
  city: '中国城市天文题',
};

export const WORLD_QUIZ_KIND_LABELS: Record<string, string> = {
  photo: '实景识图题',
  fact: '核心知识题',
  compare: '尺度对比题',
  reason: '科学原理题',
};

export const COSMOS_QUIZ_KIND_LABELS: Record<string, string> = {
  planets: '八大行星题',
  extremes: '宇宙之最题',
  galaxy: '银河与光年题',
  blackhole: '神秘黑洞题',
};

export function getScienceQuizCopy(): QuizArenaCopy {
  const count = contentCatalog.science.questionBank.length;
  return {
    mascotIntro: `欢迎来到「地球课堂」天文赛题集！共收录 ${count} 道昼夜自转、四季公转、0° 地轴实验与中国城市时差赛题，每道题都能一键跳转 3D 实验室亲眼验证！`,
    totalLabel: '天文赛题总数',
    totalColor: '#38bdf8',
    trainingTitle: '天文训练营',
    trainingDesc: '轻松无倒计时压力，支持提示、详细科学解析，还能一键进入 3D 地球实验室亲眼验证答案！',
    compTitle: '天文速答赛',
    compDesc: '倒计时竞速闯关 + 连击加分 + 速度加成，冲击 S 级小小天文学家奖章与最高分纪录！',
    tierStepTitle: '第二步：选择天文赛题等级',
    startCompText: (label) => `开启「${label}」天文速答赛`,
    startTrainText: (label) => `进入「${label}」天文训练营`,
    startTrainBtnClass: 'btn-emerald',
    defaultKindLabel: '天文问答',
    hintBannerTitle: '星宝天文线索',
    inspectAnswerLabel: '去 3D 实验室验证',
    inspectSummaryLabel: '3D 验证',
    summaryCompBadge: '天文速答赛',
    summaryTrainBadge: '天文训练营',
    summarySubtitle: '地球课堂天文评级',
    summaryReviewTitle: '本局天文题目复盘',
    backExploreLabel: '回 3D 实验室',
  };
}

export function getWorldQuizCopy(): QuizArenaCopy {
  const count = contentCatalog.world.questionBank.length;
  return {
    mascotIntro: `欢迎来到「世界之最」地理赛题集！共收录 ${count} 道精选实景识图、尺度对比与趣味原理题，训练拿稳、比赛冲 S 级！所有成绩会自动保存~`,
    totalLabel: '地理赛题总数',
    totalColor: '#38bdf8',
    trainingTitle: '地理训练营',
    trainingDesc: '无倒计时压力，支持提示与详细科普解析，错题自动进入巩固本，轻松记住每个世界之最！',
    compTitle: '地理速答赛',
    compDesc: '限时竞速闯关 + 连击加成 + 速度加分，冲击 S 级地理小博士奖章与各档最高纪录！',
    tierStepTitle: '第二步：选择赛题难度等级',
    startCompText: (label) => `开启「${label}」地理速答赛`,
    startTrainText: (label) => `进入「${label}」地理训练营`,
    defaultKindLabel: '地理问答',
    hintBannerTitle: '星宝地理线索',
    inspectAnswerLabel: '去 3D 地球看这里',
    inspectSummaryLabel: '3D 定位',
    summaryCompBadge: '地理速答赛',
    summaryTrainBadge: '地理训练营',
    summarySubtitle: '世界之最地理评级',
    summaryReviewTitle: '本局地理题目复盘',
    backExploreLabel: '回 3D 地球图鉴',
  };
}

export function getCosmosQuizCopy(): QuizArenaCopy {
  const count = contentCatalog.cosmos.questionBank.length;
  return {
    mascotIntro: `欢迎挑战「宇宙之最」赛题集！共收录 ${count} 道太阳系八大行星、银河系与黑洞精选赛题，来测测你是哪一级的宇宙小博士吧！`,
    totalLabel: '宇宙赛题总数',
    totalColor: '#a78bfa',
    trainingTitle: '宇宙训练营',
    trainingDesc: '轻松无倒计时压力，支持线索提示与趣味科学解析，错题自动收入巩固本！',
    compTitle: '宇宙之最速答赛',
    compDesc: '限时竞速 + 连击加成 + 速度加分，冲击 S 级银河小船长勋章与最高分纪录！',
    tierStepTitle: '第二步：选择宇宙赛题等级',
    startCompText: (label) => `开启「${label}」宇宙速答赛`,
    startTrainText: (label) => `进入「${label}」宇宙训练营`,
    defaultKindLabel: '宇宙问答',
    hintBannerTitle: '星宝宇宙线索',
    inspectAnswerLabel: '去太阳系看它',
    inspectSummaryLabel: '去太阳系看',
    summaryCompBadge: '宇宙之最速答赛',
    summaryTrainBadge: '宇宙训练营',
    summarySubtitle: '宇宙之最评级',
    summaryReviewTitle: '本局宇宙赛题复盘',
    backExploreLabel: '回太阳系图鉴',
  };
}

export function resolveScienceInspectTarget(q: EarthQuestion): string | undefined {
  return q.id;
}

export function resolveWorldInspectTarget(q: WorldQuestion): string | undefined {
  return q.landmarkId;
}

export function resolveCosmosInspectTarget(q: CosmosQuestion): string | undefined {
  return q.focusBodyId;
}

export type { BaseQuizQuestion };
