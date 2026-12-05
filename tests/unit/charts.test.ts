import { describe, expect, test } from 'vitest';
import { niceScale, shadeStep } from '@/lib/charts';

describe('niceScale', () => {
  test('rounds the top up to a clean step', () => {
    expect(niceScale(6360)).toEqual({ max: 8000, step: 2000 });
    expect(niceScale(95)).toEqual({ max: 100, step: 25 });
    expect(niceScale(31)).toEqual({ max: 40, step: 10 });
  });

  test('keeps a value that already sits on a step', () => {
    expect(niceScale(8000)).toEqual({ max: 8000, step: 2000 });
  });

  test('handles all zeros', () => {
    expect(niceScale(0)).toEqual({ max: 1, step: 1 });
  });
});

describe('shadeStep', () => {
  const steps = [100, 300, 1000, 10000];

  test('puts a value in the step at or below it', () => {
    expect(shadeStep(10, steps)).toBe(0);
    expect(shadeStep(100, steps)).toBe(1);
    expect(shadeStep(999, steps)).toBe(2);
    expect(shadeStep(58710, steps)).toBe(4);
  });
});
