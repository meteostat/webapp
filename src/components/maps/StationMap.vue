<template>
  <div ref="map" class="station-map" />
</template>

<script lang="ts">
import { defineComponent, type PropType } from 'vue';
import Supercluster from 'supercluster';
import useLeaflet, { TILE_URL, TILE_ATTRIBUTION, TILE_MAX_ZOOM } from '~/utils/leaflet';
import '../../../node_modules/leaflet/dist/leaflet.css';
import '~/style/weather-icons/css/weather-icons-meteostat.css';
import type { MapPoint } from './observations';
import { colorOf, formatValue, textColorOn, type MapParameter, type UnitSystem } from './parameters';
import { MIN_ZOOM, MAX_ZOOM, DEFAULT_VIEW, sameView, wrapLon, type MapView } from './view';
import { CONDITION_GROUPS, conditionGroup, conditionIcon } from '~/utils/conditions';

type Leaflet = typeof import('leaflet');

interface PointProps {
  index: number;
  value: number;
}

interface ClusterProps {
  sum: number;
  count: number;
  /** Categorical parameters: number of stations per group */
  groups: Record<string, number>;
}

/** How a cluster summarizes its stations (for its title) */
export type ClusterAggregate = 'average' | 'mostCommon';

/** Clusters are formed up to this zoom level; at the highest zoom level every station is shown */
const CLUSTER_MAX_ZOOM = MAX_ZOOM - 1;

interface Handles {
  leaflet: Leaflet | null;
  map: import('leaflet').Map | null;
  layer: import('leaflet').LayerGroup | null;
  index: Supercluster<PointProps, ClusterProps> | null;
  /** Points of the current index */
  points: MapPoint[];
  /** The map is moving to the `view` prop: don't report that move back */
  following: boolean;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value: string): string => value.replace(/[&<>"']/g, (c) => ESCAPES[c]);

export default defineComponent({
  name: 'StationMap',

  props: {
    /** Stations and their values at the selected time */
    points: {
      type: Array as PropType<MapPoint[]>,
      required: true
    },
    parameter: {
      type: Object as PropType<MapParameter>,
      required: true
    },
    units: {
      type: String as PropType<UnitSystem>,
      default: 'metric'
    },
    locale: {
      type: String,
      default: 'en'
    },
    /** Cluster radius in pixels (station density) */
    clusterRadius: {
      type: Number,
      default: 60
    },
    /** Center and zoom; the map follows changes (e.g. back/forward in the browser) */
    view: {
      type: Object as PropType<MapView>,
      default: () => DEFAULT_VIEW
    },
    /** Station ID that is highlighted */
    selected: {
      type: String as PropType<string | null>,
      default: null
    },
    /** Title of a cluster marker, e.g. "{count} weather stations (average)" */
    clusterTitle: {
      type: Function as PropType<(count: number, aggregate: ClusterAggregate) => string>,
      default: (count: number) => `${count}`
    }
  },

  emits: ['select', 'move'],

  setup() {
    // Leaflet and the cluster index stay out of Vue's reactivity (plain object, set in mounted)
    const h: Handles = { leaflet: null, map: null, layer: null, index: null, points: [], following: false };
    return { h };
  },

  watch: {
    points() {
      this.rebuild();
    },
    clusterRadius() {
      this.rebuild();
    },
    units() {
      this.render();
    },
    selected() {
      this.render();
    },
    view(view: MapView) {
      const current = this.currentView();
      if (!this.h.map || !current || sameView(view, current)) return;
      // Without animation: moveend fires once, at the new view (an animated move ends at an
      // intermediate view that would be written back to the URL)
      this.h.following = true;
      try {
        this.h.map.setView([view.lat, view.lon], view.zoom, { animate: false });
      } finally {
        this.h.following = false;
      }
    }
  },

  async mounted() {
    const L = await useLeaflet();
    // Unmounted while Leaflet was loading
    if (!this.$refs.map) return;
    this.h.leaflet = L;

    const map = L.map(this.$refs.map as HTMLElement, {
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      worldCopyJump: true,
      zoomControl: false,
      // Keep the poles out of view: there are no tiles beyond ±85°
      maxBounds: [
        [-85, -720],
        [85, 720]
      ],
      maxBoundsViscosity: 1
    }).setView([this.view.lat, this.view.lon], this.view.zoom);
    map.attributionControl.setPrefix(false);
    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer(TILE_URL, {
      maxZoom: TILE_MAX_ZOOM,
      attribution: TILE_ATTRIBUTION
    }).addTo(map);

    this.h.layer = L.layerGroup().addTo(map);
    this.h.map = map;
    map.on('moveend', () => {
      this.render();
      if (!this.h.following) this.$emit('move', this.currentView());
    });
    map.on('click', () => this.$emit('select', null));

    this.rebuild();
  },

  beforeUnmount() {
    this.h.map?.remove();
    this.h.map = null;
  },

  methods: {
    /** Rebuild the cluster index for the current points */
    rebuild() {
      this.h.points = this.points;
      const categorical = !!this.parameter.categorical;
      const index = new Supercluster<PointProps, ClusterProps>({
        radius: this.clusterRadius,
        // Leaflet's tiles are 256px (supercluster assumes 512px): radius in screen pixels
        extent: 256,
        maxZoom: CLUSTER_MAX_ZOOM,
        map: (props) => {
          const group = categorical ? conditionGroup(props.value)?.id : undefined;
          return { sum: props.value, count: 1, groups: group ? { [group]: 1 } : {} };
        },
        reduce: (accumulated, props) => {
          accumulated.sum += props.sum;
          accumulated.count += props.count;
          // Copy: the accumulated object may share `groups` with a mapped point
          accumulated.groups = { ...accumulated.groups };
          for (const [group, count] of Object.entries(props.groups)) {
            accumulated.groups[group] = (accumulated.groups[group] ?? 0) + count;
          }
        }
      });
      index.load(
        this.h.points.map((point, i) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [point.station.lon, point.station.lat] },
          properties: { index: i, value: point.value }
        }))
      );
      this.h.index = index;
      this.render();
    },

    /** Draw the clusters and stations in (and slightly around) the current view */
    render() {
      const { map, layer, index, leaflet: L } = this.h;
      if (!map || !layer || !index || !L) return;

      const bounds = map.getBounds().pad(0.25);
      const west = bounds.getWest();
      const east = bounds.getEast();
      const bbox: [number, number, number, number] =
        east - west >= 360
          ? [-180, Math.max(-85, bounds.getSouth()), 180, Math.min(85, bounds.getNorth())]
          : [wrapLon(west), Math.max(-85, bounds.getSouth()), wrapLon(east), Math.min(85, bounds.getNorth())];
      const zoom = Math.round(map.getZoom());
      const center = map.getCenter().lng;

      layer.clearLayers();
      for (const feature of index.getClusters(bbox, zoom)) {
        const [lon, lat] = feature.geometry.coordinates;
        // Place markers on the world copy that's in view
        const position = L.latLng(lat, lon + 360 * Math.round((center - lon) / 360));
        const props = feature.properties as Partial<ClusterProps & PointProps> & { cluster?: boolean };

        if (props.cluster) {
          const clusterId = (feature.properties as any).cluster_id as number;
          const marker = L.marker(position, {
            icon: this.clusterIcon(props as ClusterProps),
            title: this.clusterTitle(props.count!, this.parameter.categorical ? 'mostCommon' : 'average'),
            riseOnHover: true
          });
          marker.on('click', () => {
            map.setView(position, Math.min(index.getClusterExpansionZoom(clusterId), map.getMaxZoom()));
          });
          layer.addLayer(marker);
        } else {
          const point = this.h.points[props.index!];
          const station = point.station;
          const marker = L.marker(position, {
            icon: this.stationIcon(point),
            title: station.name,
            riseOnHover: true,
            zIndexOffset: station.id === this.selected ? 1000 : 0
          });
          marker.on('click', () => this.$emit('select', station));
          layer.addLayer(marker);
        }
      }
    },

    clusterIcon({ sum, count, groups }: ClusterProps) {
      let color: string;
      let label: string;
      if (this.parameter.categorical) {
        // Most common group; ties go to the more severe one (later in CONDITION_GROUPS)
        const group = CONDITION_GROUPS.reduce((best, item) =>
          (groups[item.id] ?? 0) >= (groups[best.id] ?? 0) ? item : best
        );
        color = group.color;
        label = `<i class="wi wi-${group.icon}"></i>`;
      } else {
        const mean = sum / count;
        color = colorOf(this.parameter, mean);
        label = formatValue(this.parameter, mean, this.units, this.locale);
      }
      // 34px for two stations, up to 50px for thousands
      const size = Math.round(Math.min(50, 30 + Math.log2(count) * 2));
      return this.h.leaflet!.divIcon({
        className: 'map-marker',
        iconSize: [0, 0],
        html:
          `<div class="map-cluster" style="--marker-bg:${color};--marker-fg:${textColorOn(color)};` +
          `--marker-size:${size}px"><span>${label}</span></div>`
      });
    },

    stationIcon({ station, value, wdir }: MapPoint) {
      const color = colorOf(this.parameter, value);
      const text = textColorOn(color);
      const label = this.parameter.categorical
        ? `<i class="wi wi-${conditionIcon(value)}"></i>`
        : formatValue(this.parameter, value, this.units, this.locale);
      // Arrow points where the wind blows to (wdir is where it comes from)
      const arrow =
        this.parameter.direction && wdir !== undefined && value > 0
          ? `<svg class="map-arrow" viewBox="0 0 10 10" style="transform:rotate(${(wdir + 180) % 360}deg)">` +
            `<path d="M5 0.5 L8.5 9 L5 7 L1.5 9 Z" fill="currentColor"/></svg>`
          : '';
      const selected = station.id === this.selected ? ' is-selected' : '';
      return this.h.leaflet!.divIcon({
        className: 'map-marker',
        iconSize: [0, 0],
        html:
          `<div class="map-station${selected}" style="--marker-bg:${color};--marker-fg:${text}" ` +
          `aria-label="${esc(station.name)}">${arrow}<span>${label}</span></div>`
      });
    },

    /** Center a station (e.g. after selecting it from a list) */
    focus(lat: number, lon: number, zoom = 9) {
      this.h.map?.setView([lat, lon], Math.max(zoom, this.h.map.getZoom()));
    },

    currentView(): MapView | null {
      const map = this.h.map;
      if (!map) return null;
      const center = map.getCenter();
      return { lat: center.lat, lon: wrapLon(center.lng), zoom: map.getZoom() };
    },

    invalidateSize() {
      this.h.map?.invalidateSize();
    }
  }
});
</script>

<style lang="scss" scoped>
.station-map {
  width: 100%;
  height: 100%;
  background: #e8eef3;
}
</style>

<style lang="scss">
/* Leaflet creates the markers outside of Vue: global, prefixed styles */
.map-marker {
  // Zero-size anchor at the coordinates; the content is centered on it
  .map-cluster,
  .map-station {
    position: absolute;
    top: 0;
    left: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    transform: translate(-50%, -50%);
    background: var(--marker-bg);
    color: var(--marker-fg);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    transition: transform 0.12s ease;
  }

  .map-cluster {
    width: var(--marker-size);
    height: var(--marker-size);
    border: 2px solid rgba(255, 255, 255, 0.95);
    border-radius: 50%;
    // Halo in the cluster's color: tells clusters and single stations apart
    box-shadow:
      0 0 0 4px color-mix(in srgb, var(--marker-bg) 35%, transparent),
      0 2px 6px rgba(15, 27, 45, 0.25);
    font-size: 0.8rem;

    &:hover {
      transform: translate(-50%, -50%) scale(1.08);
    }
  }

  .map-station {
    gap: 2px;
    min-width: 30px;
    height: 22px;
    padding: 0 6px;
    border: 1px solid rgba(255, 255, 255, 0.95);
    border-radius: 6px;
    box-shadow: 0 1px 4px rgba(15, 27, 45, 0.3);
    font-size: 0.72rem;

    &:hover {
      transform: translate(-50%, -50%) scale(1.12);
    }

    &.is-selected {
      border-color: var(--ms-ink, #0f1b2d);
      box-shadow:
        0 0 0 2px #fff,
        0 0 0 4px var(--ms-ink, #0f1b2d);
      transform: translate(-50%, -50%) scale(1.15);
    }
  }

  // Weather condition icons
  .wi {
    font-size: 0.95em;
  }

  .map-cluster .wi {
    font-size: 1.05rem;
  }

  .map-arrow {
    width: 9px;
    height: 9px;
    flex-shrink: 0;
  }
}

// Keyboard focus (Leaflet makes markers focusable)
.leaflet-marker-icon.map-marker:focus-visible {
  outline: none;

  .map-cluster,
  .map-station {
    outline: 2px solid var(--ms-primary, #0678be);
    outline-offset: 2px;
  }
}
</style>
