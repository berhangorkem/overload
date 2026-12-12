import { describe, expect, it } from 'vitest';
import { dedupeLabels, labelIndices, linearScale, nearestPoint2D, nearestIndex, niceStep, niceTicks, yDomain } from './chartScale';

describe('niceStep', () => {
  it('rounds up to nice values', () => {
    expect(niceStep(0.7)).toBe(1);
    expect(niceStep(3)).toBe(5);
    expect(niceStep(12)).toBe(20);
    expect(niceStep(0)).toBe(1);
  });
});

describe('niceTicks', () => {
  it('covers the range with round ticks', () => {
    const d = niceTicks(62, 103, 4);
    expect(d.min).toBeLessThanOrEqual(62);
    expect(d.max).toBeGreaterThanOrEqual(103);
    expect(d.ticks[0]).toBe(d.min);
    expect(d.ticks[d.ticks.length - 1]).toBe(d.max);
  });
  it('handles a flat range', () => {
    const d = niceTicks(5, 5);
    expect(d.min).toBeLessThan(5);
    expect(d.max).toBeGreaterThan(5);
  });
});

describe('yDomain', () => {
  it('does not go below 0 for non-negative data', () => {
    expect(yDomain([1, 2, 3]).min).toBe(0);
  });
  it('goes below 0 when data does', () => {
    expect(yDomain([-5, 3]).min).toBeLessThan(0);
  });
  it('handles empty and single values', () => {
    expect(yDomain([]).ticks.length).toBeGreaterThan(1);
    const d = yDomain([80]);
    expect(d.min).toBeLessThan(80);
    expect(d.max).toBeGreaterThan(80);
  });
  it('contains all values', () => {
    const v = [60, 82.5, 70];
    const d = yDomain(v);
    expect(d.min).toBeLessThanOrEqual(60);
    expect(d.max).toBeGreaterThanOrEqual(82.5);
  });
});

describe('linearScale', () => {
  it('maps domain to range', () => {
    const s = linearScale(0, 10, 100, 200);
    expect(s(0)).toBe(100);
    expect(s(5)).toBe(150);
    expect(s(10)).toBe(200);
  });
  it('inverted range', () => {
    expect(linearScale(0, 10, 200, 100)(10)).toBe(100);
  });
  it('degenerate domain maps to midpoint', () => {
    expect(linearScale(3, 3, 0, 10)(3)).toBe(5);
  });
});

describe('nearestIndex', () => {
  it('finds the nearest', () => {
    const xs = [0, 10, 20, 100];
    expect(nearestIndex(xs, -5)).toBe(0);
    expect(nearestIndex(xs, 6)).toBe(1);
    expect(nearestIndex(xs, 14)).toBe(1);
    expect(nearestIndex(xs, 16)).toBe(2);
    expect(nearestIndex(xs, 70)).toBe(3);
    expect(nearestIndex(xs, 1000)).toBe(3);
  });
  it('empty and single', () => {
    expect(nearestIndex([], 1)).toBe(-1);
    expect(nearestIndex([5], 100)).toBe(0);
  });
});

describe('labelIndices', () => {
  it('limits to max and includes the ends', () => {
    const r = labelIndices(100, 4);
    expect(r).toHaveLength(4);
    expect(r[0]).toBe(0);
    expect(r[3]).toBe(99);
  });
  it('small n', () => {
    expect(labelIndices(0)).toEqual([]);
    expect(labelIndices(1)).toEqual([0]);
    expect(labelIndices(2)).toEqual([0, 1]);
    expect(labelIndices(3)).toEqual([0, 1, 2]);
  });
});

describe('dedupeLabels', () => {
  it('drops repeated label text', () => {
    expect(dedupeLabels([0, 1, 2], ['12 Ara', '12 Ara', '14 Ara'], [0, 0, 100], 40)).toEqual([0, 2]);
  });
  it('drops labels that would overlap', () => {
    expect(dedupeLabels([0, 1, 2], ['a', 'b', 'c'], [0, 10, 100], 40)).toEqual([0, 2]);
  });
  it('keeps well-spaced distinct labels', () => {
    expect(dedupeLabels([0, 1], ['a', 'b'], [0, 100], 40)).toEqual([0, 1]);
  });
});

describe('nearestPoint2D', () => {
  it('distinguishes points sharing the same x by y', () => {
    const px = [50, 50];
    const py = [150, 40];
    expect(nearestPoint2D(px, py, 50, 45)).toBe(1);
    expect(nearestPoint2D(px, py, 52, 140)).toBe(0);
  });
  it('empty', () => {
    expect(nearestPoint2D([], [], 0, 0)).toBe(-1);
  });
});
