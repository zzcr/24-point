export type EarthLabMode = 'daynight' | 'seasons';

export type EarthQuizTier = 'starter' | 'medium' | 'master';
export type EarthQuizMode = 'training' | 'competition';
export type EarthQuestionKind = 'daynight' | 'seasons' | 'experiment' | 'city';

export interface EarthDemoPreset {
  mode: EarthLabMode;
  cityId?: string;
  hour?: number;
  orbitDeg?: number;
  tiltDeg?: number;
}

export interface EarthQuestion {
  id: string;
  tier: EarthQuizTier;
  kind: EarthQuestionKind;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  hint: string;
  explanation: string;
  demoPreset: EarthDemoPreset;
}

export interface EarthQuizTierConfig {
  id: EarthQuizTier;
  label: string;
  badge: string;
  subtitle: string;
  color: string;
  trainingCount: number;
  competitionCount: number;
  competitionTimeSec: number;
  basePoints: number;
}
