// Small, pure helpers for the charts drawn at build time.

// A clean axis for values from 0 to `maxValue`: a step of 1, 2, 2.5 or 5 times a power of
// ten, and the first multiple of it at or above the largest value.
export function niceScale(maxValue: number, targetTicks = 4): { max: number; step: number } {
  if (maxValue <= 0) return { max: 1, step: 1 };
  const raw = maxValue / targetTicks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) as number;
  return { max: Math.ceil(maxValue / step) * step, step };
}

// Which shade a value gets, given the ascending lower bounds of the darker shades:
// 0 is below the first bound, steps.length is at or above the last.
export function shadeStep(value: number, steps: number[]): number {
  return steps.filter((s) => value >= s).length;
}
