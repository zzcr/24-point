import { loadGuest, saveGuest } from './guest';
export interface SemesterPlanLocal {
  id: string; studentId: string; termLabel: string; startDate: string; endDate: string;
  goals: { module: string; targetCount: number; targetMastered: number }[];
  weekly: { sessionsPerWeek: number; minutesPerSession: number; focusModules: string[] };
  createdAt: string; updatedAt: string; version: number;
}
export function loadPlan(): SemesterPlanLocal | null {
  const g = loadGuest(); return (g?.plan as SemesterPlanLocal) ?? null;
}
export function savePlan(plan: SemesterPlanLocal): void {
  const g = loadGuest(); if (!g) return;
  saveGuest({ ...g, plan: { ...plan, updatedAt: new Date().toISOString(), version: plan.version + 1 } });
}
export function templatePlan(level: 'easy'|'standard'|'challenge', grade: number): SemesterPlanLocal {
  const now = new Date(); const term = now.getMonth() >= 8 || now.getMonth() === 0 ? '秋季学期' : '春季学期';
  const mult = level === 'easy' ? 0.6 : level === 'challenge' ? 1.6 : 1;
  return {
    id: 'plan-local', studentId: 'guest-local', termLabel: `${now.getFullYear()} ${term}`,
    startDate: now.toISOString().slice(0,10), endDate: new Date(now.getTime()+120*864e5).toISOString().slice(0,10),
    goals: [
      { module: '速算 24 点', targetCount: Math.round(200*mult), targetMastered: Math.round(120*mult) },
      { module: '思维动画馆', targetCount: Math.round(60*mult), targetMastered: Math.round(40*mult) },
      { module: '科普赛题', targetCount: Math.round(90*mult), targetMastered: Math.round(50*mult) },
    ],
    weekly: { sessionsPerWeek: level==='easy'?2:level==='challenge'?5:3, minutesPerSession: grade<=2?15:20, focusModules: ['速算 24 点','思维动画馆'] },
    createdAt: now.toISOString(), updatedAt: now.toISOString(), version: 1,
  };
}
export function planProgress(plan: SemesterPlanLocal, done: number): number {
  const target = plan.goals.reduce((s,g)=>s+g.targetCount,0);
  return target ? Math.min(100, Math.round(done/target*100)) : 0;
}
