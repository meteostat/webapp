import { describe, expect, it } from 'vitest';
import {
  cloudPixels,
  findOverlay,
  overlayTime,
  overlaysQuery,
  parseOverlays,
  parseTimeRange,
  wmsTime
} from './overlays';

const at = (iso: string): number => Date.parse(iso);

describe('parseTimeRange', () => {
  it('reads an interval', () => {
    const xml =
      '<Layer><Dimension name="time" default="2026-12-07T06:00:00Z" units="ISO8601" nearestValue="1">' +
      '2021-06-06T15:00:00.000Z/2026-12-07T06:00:00.000Z/PT3H</Dimension></Layer>';
    expect(parseTimeRange(xml)).toEqual({ start: at('2021-06-06T15:00:00Z'), end: at('2026-12-07T06:00:00Z') });
  });

  it('reads a list of times', () => {
    const xml = '<Dimension name="time">2026-12-07T00:00:00Z,2026-12-07T01:00:00Z,2026-12-07T02:00:00Z</Dimension>';
    expect(parseTimeRange(xml)).toEqual({ start: at('2026-12-07T00:00:00Z'), end: at('2026-12-07T02:00:00Z') });
  });

  it('returns null without a time dimension', () => {
    expect(parseTimeRange('<Layer><Name>x</Name></Layer>')).toBeNull();
    expect(parseTimeRange('<Dimension name="time">garbage</Dimension>')).toBeNull();
  });
});

describe('overlayTime', () => {
  const clouds = findOverlay('clouds');
  const range = { start: at('2021-06-06T15:00:00Z'), end: at('2026-12-07T06:00:00Z') };

  it('picks the closest image', () => {
    expect(overlayTime(clouds, range, at('2025-01-01T13:00:00Z'))).toBe(at('2025-01-01T12:00:00Z'));
    expect(overlayTime(clouds, range, at('2025-01-01T13:40:00Z'))).toBe(at('2025-01-01T15:00:00Z'));
  });

  it('shows the latest image for later times, within the maximum age', () => {
    expect(overlayTime(clouds, range, at('2026-12-07T09:00:00Z'))).toBe(range.end);
    expect(overlayTime(clouds, range, at('2026-12-07T12:00:00Z'))).toBe(range.end);
    expect(overlayTime(clouds, range, at('2026-12-07T12:01:00Z'))).toBeNull();
  });

  it('has no image before the first one', () => {
    expect(overlayTime(clouds, range, at('2020-01-01T00:00:00Z'))).toBeNull();
  });
});

describe('overlays in the URL', () => {
  it('parses known overlays', () => {
    expect(parseOverlays({ layers: 'radar,clouds,foo' })).toEqual(['clouds']);
    expect(parseOverlays({ layers: ['clouds'] })).toEqual(['clouds']);
    expect(parseOverlays({ layers: 'radar' })).toEqual([]);
    expect(parseOverlays({})).toEqual([]);
  });

  it('writes them', () => {
    expect(overlaysQuery(['clouds'])).toBe('clouds');
    expect(overlaysQuery([])).toBeUndefined();
  });
});

describe('wmsTime', () => {
  it('formats a time without milliseconds', () => {
    expect(wmsTime(at('2026-12-07T06:00:00Z'))).toBe('2026-12-07T06:00:00Z');
  });
});

describe('cloudPixels', () => {
  it('makes warm ground transparent and cold clouds opaque', () => {
    const data = new Uint8ClampedArray([
      // Ground
      40, 40, 40, 255,
      // Thin cloud
      130, 130, 130, 255,
      // Cold cloud top
      250, 250, 250, 255,
      // No data
      200, 200, 200, 0
    ]);
    cloudPixels(data);
    expect(data[3]).toBe(0);
    expect(data[7]).toBeGreaterThan(0);
    expect(data[11]).toBeGreaterThan(data[7]);
    expect(data[15]).toBe(0);
    // Denser clouds are darker
    expect(data[8]).toBeLessThan(data[4]);
  });
});
