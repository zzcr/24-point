import { describe, expect, it } from 'vitest';
import { planProgress, templatePlan } from '../core/account/plan';
describe('semester plan', () => {
  it('templates scale and progress caps', () => {
    expect(templatePlan('challenge',5).goals[0]!.targetCount).toBeGreaterThan(templatePlan('easy',1).goals[0]!.targetCount);
    expect(planProgress(templatePlan('standard',3), 99999)).toBe(100);
    expect(planProgress(templatePlan('standard',3), 0)).toBe(0);
  });
});
