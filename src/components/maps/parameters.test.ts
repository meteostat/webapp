import { describe, expect, it } from 'vitest';
import { clusterRadius, MAP_DENSITIES, DEFAULT_DENSITY } from './parameters';

describe('clusterRadius', () => {
  it('maps density levels to cluster radii, from fewer to more stations', () => {
    expect(clusterRadius(0)).toBe(MAP_DENSITIES[0]);
    expect(clusterRadius(MAP_DENSITIES.length - 1)).toBe(MAP_DENSITIES[MAP_DENSITIES.length - 1]);
    expect(MAP_DENSITIES[0]).toBeGreaterThan(MAP_DENSITIES[MAP_DENSITIES.length - 1]);
  });

  it('falls back to the default for invalid settings', () => {
    for (const level of [undefined, null, -1, 99, 1.5, '2']) {
      expect(clusterRadius(level)).toBe(MAP_DENSITIES[DEFAULT_DENSITY]);
    }
  });
});
