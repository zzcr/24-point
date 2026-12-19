import { describe, expect, it } from 'vitest';
import { PREDICT_EXPERIMENTS, isCorrectPrediction } from '../core/science/predictExperiments';

describe('predict experiments', () => {
  it('has at least the upright-axis and no-rotation experiments', () => {
    const ids = PREDICT_EXPERIMENTS.map((item) => item.id);
    expect(ids).toContain('upright-axis');
    expect(ids).toContain('no-rotation');
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every experiment is complete with a valid answer', () => {
    for (const experiment of PREDICT_EXPERIMENTS) {
      expect(experiment.options).toHaveLength(4);
      expect(new Set(experiment.options).size).toBe(4);
      expect(experiment.correctIndex).toBeGreaterThanOrEqual(0);
      expect(experiment.correctIndex).toBeLessThanOrEqual(3);
      expect(experiment.question.trim().length).toBeGreaterThan(0);
      expect(experiment.conclusion.trim().length).toBeGreaterThan(0);
      expect(experiment.misconception.trim().length).toBeGreaterThan(0);
      expect(isCorrectPrediction(experiment, experiment.correctIndex)).toBe(true);
      expect(isCorrectPrediction(experiment, (experiment.correctIndex + 1) % 4)).toBe(false);
    }
  });

  it('corrects the summer-distance misconception', () => {
    const upright = PREDICT_EXPERIMENTS.find((item) => item.id === 'upright-axis')!;
    expect(upright.options[upright.correctIndex]).toContain('四季');
    expect(upright.conclusion).toContain('离太阳');
  });
});
