/**
 * Weather overlays of the map, from public WMS services.
 *
 * - Clouds: EUMETSAT's global "Geostationary Ring" infrared image (several geostationary satellites,
 *   every 3 hours since mid-2021). The image is greyscale (cold cloud tops are bright, warm ground is
 *   dark): it's turned into clouds on a transparent background in the browser (see cloudPixels).
 *
 * The service allows cross-origin requests. The available times come from the layer's WMS
 * capabilities (a small document per layer).
 */

export type OverlayId = 'clouds';

export interface MapOverlay {
  id: OverlayId;
  /** WMS endpoint */
  url: string;
  layer: string;
  style: string;
  /** Capabilities of only this layer (GeoServer's layer endpoint) */
  capabilities: string;
  /** Time between images */
  step: number;
  /** Images this far from the selected time are shown */
  maxAge: number;
  attribution: string;
  opacity: number;
  /** Order of the overlays; Leaflet panes: tiles 200, markers 600 */
  zIndex: number;
  /** Greyscale infrared image: make it transparent clouds (cloudPixels) */
  clouds?: boolean;
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export const MAP_OVERLAYS: MapOverlay[] = [
  {
    id: 'clouds',
    url: 'https://view.eumetsat.int/geoserver/wms',
    layer: 'mumi:worldcloudmap_ir108',
    style: '',
    capabilities:
      'https://view.eumetsat.int/geoserver/mumi/worldcloudmap_ir108/ows?service=WMS&version=1.3.0&request=GetCapabilities',
    step: 3 * HOUR,
    // An image is published about 3 hours after its time: the latest one may be almost 6 hours old
    maxAge: 6 * HOUR,
    attribution: '<a href="https://view.eumetsat.int" target="_blank" rel="noopener noreferrer">&copy; EUMETSAT</a>',
    opacity: 1,
    zIndex: 300,
    clouds: true
  }
];

export const OVERLAY_IDS = MAP_OVERLAYS.map((overlay) => overlay.id);

export const findOverlay = (id: OverlayId): MapOverlay => MAP_OVERLAYS.find((overlay) => overlay.id === id)!;

/** Overlays from the URL query: ?layers=clouds (unknown ones are ignored) */
export function parseOverlays(query: Record<string, unknown>): OverlayId[] {
  const raw = Array.isArray(query.layers) ? query.layers[0] : query.layers;
  if (typeof raw !== 'string') return [];
  const ids = raw.split(',');
  return OVERLAY_IDS.filter((id) => ids.includes(id));
}

/** Query value of the overlays (undefined: none) */
export const overlaysQuery = (ids: OverlayId[]): string | undefined =>
  ids.length ? OVERLAY_IDS.filter((id) => ids.includes(id)).join(',') : undefined;

/** Times (ms since epoch) of the first and latest image */
export interface TimeRange {
  start: number;
  end: number;
}

/**
 * Time range of a layer from its WMS capabilities. The time dimension is a list of times and
 * intervals ("start/end/period").
 */
export function parseTimeRange(xml: string): TimeRange | null {
  const value = xml.match(/<Dimension\b[^>]*\bname="time"[^>]*>([^<]*)</i)?.[1].trim();
  if (!value) return null;
  const items = value.split(',');
  const start = Date.parse(items[0].split('/')[0]);
  const last = items[items.length - 1].split('/');
  const end = Date.parse(last.length > 1 ? last[1] : last[0]);
  return Number.isFinite(start) && Number.isFinite(end) && end >= start ? { start, end } : null;
}

/**
 * Time of the image to show for a time: the closest one up to the latest image, if it's within
 * the overlay's maxAge. Null: no image for the time.
 */
export function overlayTime(
  overlay: Pick<MapOverlay, 'step' | 'maxAge'>,
  range: TimeRange,
  time: number
): number | null {
  if (time < range.start - overlay.maxAge) return null;
  const steps = Math.round((Math.min(time, range.end) - range.start) / overlay.step);
  const image = range.start + Math.max(0, steps) * overlay.step;
  return Math.abs(time - image) <= overlay.maxAge ? image : null;
}

/** Capabilities are fetched again after this time (new images) */
const RANGE_TTL = 5 * MINUTE;

const ranges = new Map<OverlayId, { fetched: number; range: Promise<TimeRange | null> }>();

/** Time range of an overlay (cached for a few minutes) */
export function loadTimeRange(overlay: MapOverlay, now = Date.now()): Promise<TimeRange | null> {
  const cached = ranges.get(overlay.id);
  if (cached && now - cached.fetched < RANGE_TTL) return cached.range;
  const range = fetch(overlay.capabilities)
    .then((response) => {
      if (!response.ok) throw new Error(`${overlay.id}: HTTP ${response.status}`);
      return response.text();
    })
    .then(parseTimeRange)
    .catch((error) => {
      console.error(error);
      // Try again with the next request
      ranges.delete(overlay.id);
      return null;
    });
  ranges.set(overlay.id, { fetched: now, range });
  return range;
}

/** WMS time parameter, e.g. 2026-12-07T06:00:00Z */
export const wmsTime = (time: number): string => new Date(time).toISOString().replace('.000Z', 'Z');

/** Infrared brightness of warm ground (below: transparent) and of the coldest clouds (opaque) */
const CLOUD_LOW = 90;
const CLOUD_HIGH = 200;
/** Opacity of the densest clouds: the map stays visible underneath */
const CLOUD_MAX_ALPHA = 0.8;
/** Color of the clouds: grey-blue (white clouds would vanish on the light base map), dense ones darker */
const CLOUD_THIN = [176, 186, 200];
const CLOUD_DENSE = [86, 100, 122];

/**
 * Turn the pixels of a greyscale infrared image (RGBA) into clouds on a transparent background,
 * in place: the brighter (colder) a pixel, the more opaque and darker its cloud.
 */
export function cloudPixels(data: Uint8ClampedArray): void {
  for (let i = 0; i < data.length; i += 4) {
    const level = (data[i] - CLOUD_LOW) / (CLOUD_HIGH - CLOUD_LOW);
    if (level <= 0 || data[i + 3] === 0) {
      data[i + 3] = 0;
      continue;
    }
    const v = Math.min(1, level);
    data[i] = CLOUD_THIN[0] + (CLOUD_DENSE[0] - CLOUD_THIN[0]) * v;
    data[i + 1] = CLOUD_THIN[1] + (CLOUD_DENSE[1] - CLOUD_THIN[1]) * v;
    data[i + 2] = CLOUD_THIN[2] + (CLOUD_DENSE[2] - CLOUD_THIN[2]) * v;
    // Thin clouds fade in: no hard edge at the threshold
    data[i + 3] = (data[i + 3] * CLOUD_MAX_ALPHA * v ** 0.6) | 0;
  }
}
