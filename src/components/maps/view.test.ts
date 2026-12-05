import { describe, expect, it } from 'vitest';
import { parseView, viewQuery, sameView, DEFAULT_VIEW, MAX_ZOOM, MIN_ZOOM } from './view';

describe('parseView', () => {
  it('reads center and zoom', () => {
    expect(parseView({ lat: '50.11', lon: '8.68', zoom: '7' })).toEqual({ lat: 50.11, lon: 8.68, zoom: 7 });
  });

  it('falls back to the default view', () => {
    expect(parseView({})).toEqual(DEFAULT_VIEW);
    expect(parseView({ lat: 'abc', lon: '8', zoom: '' })).toEqual(DEFAULT_VIEW);
    // A center needs both coordinates
    expect(parseView({ lat: '50', zoom: '6' })).toEqual({ ...DEFAULT_VIEW, zoom: 6 });
  });

  it('clamps and wraps out-of-range values', () => {
    expect(parseView({ lat: '89', lon: '190', zoom: '20' })).toEqual({ lat: 85, lon: -170, zoom: MAX_ZOOM });
    expect(parseView({ lat: '-89', lon: '-540', zoom: '0' })).toEqual({ lat: -85, lon: -180, zoom: MIN_ZOOM });
    expect(parseView({ lat: '10', lon: '20', zoom: '4.6' }).zoom).toBe(5);
  });

  it('uses the first value of repeated parameters', () => {
    expect(parseView({ lat: ['1', '2'], lon: ['3'], zoom: '4' })).toEqual({ lat: 1, lon: 3, zoom: 4 });
  });
});

describe('viewQuery', () => {
  it('rounds to the precision of the zoom level', () => {
    expect(viewQuery({ lat: 50.123456, lon: 8.654321, zoom: 3 })).toEqual({ lat: '50.1', lon: '8.7', zoom: '3' });
    expect(viewQuery({ lat: 50.123456, lon: 8.654321, zoom: 10 })).toEqual({
      lat: '50.1235',
      lon: '8.6543',
      zoom: '10'
    });
  });

  it('wraps the longitude of other world copies', () => {
    expect(viewQuery({ lat: 0, lon: 370.04, zoom: 4 }).lon).toBe('10.04');
  });

  it('round-trips through parseView', () => {
    const view = { lat: 45.3966, lon: -73.5951, zoom: 10 };
    expect(parseView(viewQuery(view))).toEqual(view);
    expect(sameView(view, { ...view, lat: 45.39661 })).toBe(true);
    expect(sameView(view, { ...view, zoom: 9 })).toBe(false);
  });
});
