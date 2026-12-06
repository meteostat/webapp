<template>
  <div class="maps-page">
    <h1 class="visually-hidden">
      {{ t('title') }}
    </h1>

    <div class="maps-stage">
      <StationMap
        :points="points"
        :parameter="parameter"
        :units="units"
        :locale="locale"
        :view="view"
        :marker="marker"
        :cluster-radius="clusterRadius"
        :selected="selected?.id ?? null"
        :cluster-title="
          (count: number, aggregate: string) =>
            t(aggregate === 'mostCommon' ? 'clusterTitleCommon' : 'clusterTitle', { count }, count)
        "
        :condition-name="(code: number) => t(`conditions.${code}`)"
        :group-name="(id: string) => t(`conditionGroups.${id}`)"
        @select="selected = $event"
        @move="setView"
      />

      <!-- Display options (station density), under the zoom control -->
      <MapOptions
        class="maps-options"
        :density="density"
        :levels="densityLevels"
        :labels="optionLabels"
        @update:density="settings.mapDensity = $event"
      />

      <!-- Selected station -->
      <section v-if="selected" class="maps-station" :aria-label="selected.name">
        <header class="maps-station-head">
          <img :src="flagUrl(selected.country)" class="maps-station-flag" alt="" width="20" height="15" />
          <div class="maps-station-name">
            <h2>{{ selected.name }}</h2>
            <span>
              <code>{{ selected.id }}</code>
              <template v-if="selected.elevation !== null"> · {{ selected.elevation }} m</template>
            </span>
          </div>
          <button type="button" class="btn-close" :aria-label="t('close')" @click="selected = null" />
        </header>
        <dl v-if="stationValues.length" class="maps-station-values">
          <div
            v-for="item in stationValues"
            :key="item.id"
            class="maps-station-value"
            :class="{ active: item.id === parameter.id }"
            :title="t(`params.${item.id}`)"
          >
            <dt :class="{ active: item.id === parameter.id }">
              <icon :icon="['fas', item.icon]" class="maps-station-icon" />
              <span class="maps-station-label">{{ t(`params.${item.id}`) }}</span>
            </dt>
            <dd :class="{ active: item.id === parameter.id }">
              {{ item.value }}
              <small>{{ item.unit }}</small>
            </dd>
          </div>
        </dl>
        <p v-else class="maps-station-empty">
          {{ t('noData') }}
        </p>
        <footer class="maps-station-foot">
          <span v-if="selectedTime && loaded?.mode === 'observations'">
            {{ t('observed', { time: formatTime(selectedTime) }) }}
          </span>
          <router-link :to="$lp(`/station/${selected.id}`)" class="maps-station-link">
            {{ t('viewStation') }}
            <icon :icon="['fas', 'arrow-right']" />
          </router-link>
        </footer>
      </section>

      <!-- Parameter, timeline and legend -->
      <div class="maps-controls">
        <div class="maps-controls-pickers">
          <MapPicker
            :model-value="mode"
            :options="modeOptions"
            :label="t('dataset')"
            icon-only
            @update:model-value="setMode"
          />
          <MapPicker
            :model-value="parameter.id"
            :options="parameterOptions"
            :label="t('parameter')"
            icon-only
            @update:model-value="setParameter"
          />
          <MapDate
            v-if="mode === 'hourly'"
            :model-value="date"
            :min="minDate"
            :max="maxDate"
            :locale="locale"
            :labels="dateLabels"
            @update:model-value="setDate"
          />
        </div>
        <MapTimeline
          v-if="steps.length"
          v-model="step"
          class="maps-controls-timeline"
          :steps="steps"
          :live="loaded?.mode === 'observations'"
          :locale="locale"
          :labels="timelineLabels"
          :info="t('stationCount', { count: points.length.toLocaleString(locale) }, points.length)"
        >
          <MapLegend
            :parameter="parameter"
            :units="units"
            :locale="locale"
            :note="t('legendNote')"
            :group-label="(id: string) => t(`conditionGroups.${id}`)"
          />
        </MapTimeline>
      </div>

      <!-- Loading / error / empty -->
      <div v-if="loading || (!data && !error)" class="maps-overlay" role="status">
        <span class="spinner-border spinner-border-sm text-primary me-2" aria-hidden="true" />
        {{ t(mode === 'hourly' ? 'loadingHourly' : 'loadingData') }}
      </div>
      <div v-else-if="error && !data" class="maps-overlay maps-overlay-error">
        <LoadError @retry="load()" />
      </div>
      <div v-else-if="data && points.length === 0" class="maps-overlay">
        {{ t(loaded?.mode === 'hourly' ? 'noHourlyData' : 'noData') }}
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed, markRaw } from 'vue';
import { useI18n } from 'vue-i18n';
import { useHead } from '@unhead/vue';
import { useSettingsStore } from '~/stores/settings';
import { mapsTitle, mapsDescription, localizedUrl } from '~/seo/meta';
import { flagUrl } from '~/utils/flags';
import LoadError from '~/components/alerts/LoadError.vue';
import StationMap from '~/components/maps/StationMap.vue';
import MapLegend from '~/components/maps/MapLegend.vue';
import MapTimeline, { type TimelineLabels } from '~/components/maps/MapTimeline.vue';
import MapPicker, { type MapPickerOption } from '~/components/maps/MapPicker.vue';
import MapOptions, { type MapOptionsLabels } from '~/components/maps/MapOptions.vue';
import MapDate, { type MapDateLabels } from '~/components/maps/MapDate.vue';
import type { HourlyLoader } from '~/components/maps/loadHourly';
import { dayRange, firstDate, formatHour, hourlySelection, hourlySteps, lastDate } from '~/components/maps/hourly';
import {
  valueAt,
  MAX_AGE,
  timelineSteps,
  type MapPoint,
  type MapStation,
  type ObservationData
} from '~/components/maps/observations';
import {
  MAP_MODES,
  DEFAULT_PARAMETER,
  MAP_DENSITIES,
  DEFAULT_DENSITY,
  clusterRadius,
  parametersFor,
  findParameter,
  formatValue,
  type MapMode,
  type MapParameter,
  type UnitSystem
} from '~/components/maps/parameters';
import { parseMarker, parseView, sameView, viewQuery, type MapMarker, type MapView } from '~/components/maps/view';

/** observations.parquet is regenerated every few minutes */
const REFRESH_INTERVAL = 10 * 60 * 1000;

/**
 * The selected hour goes to the URL after this time without changes: follows playback (a step
 * every 700 ms), but not every position while dragging the slider
 */
const TIME_DELAY = 250;

export default defineComponent({
  name: 'WeatherMaps',

  components: {
    StationMap,
    MapLegend,
    MapTimeline,
    MapPicker,
    MapOptions,
    MapDate,
    LoadError
  },

  setup() {
    const { t, locale } = useI18n();
    const settings = useSettingsStore();

    useHead({
      title: computed(() => mapsTitle(locale.value)),
      meta: computed(() => [{ name: 'description', content: mapsDescription(locale.value) }]),
      link: computed(() => [{ rel: 'canonical', href: localizedUrl(locale.value, '/maps') }])
    });

    return { t, locale, settings, flagUrl };
  },

  data() {
    return {
      data: null as ObservationData | null,
      /** What `data` contains: the mode and, for hourly data, the day [from, to) */
      loaded: null as { mode: MapMode; from: number; to: number } | null,
      /** A (non-background) load is in progress */
      loading: false,
      /** Number of the latest load: older ones that finish later are ignored */
      request: 0,
      hourlyLoader: null as HourlyLoader | null,
      error: false,
      selected: null as MapStation | null,
      /** Index of the selected timeline step (the last one: latest observations) */
      step: 0,
      refreshTimer: undefined as ReturnType<typeof setInterval> | undefined,
      /** Writes the selected hour to the URL once the timeline rests for a moment */
      timeTimer: undefined as ReturnType<typeof setTimeout> | undefined
    };
  },

  computed: {
    mode(): MapMode {
      const mode = MAP_MODES.find((item) => item.id === this.$route.query.mode && item.available);
      return mode?.id ?? 'observations';
    },

    parameters(): MapParameter[] {
      return parametersFor(this.mode);
    },

    modeOptions(): MapPickerOption[] {
      return MAP_MODES.map((item) => ({
        id: item.id,
        icon: item.icon,
        label: this.t(`modes.${item.id}`),
        disabled: !item.available,
        badge: !item.available ? this.t('soon') : item.beta ? this.t('beta') : undefined,
        title: !item.available ? this.t('comingSoon') : item.beta ? this.t(`betaNotes.${item.id}`) : undefined
      }));
    },

    parameterOptions(): MapPickerOption[] {
      return this.parameters.map((item) => ({ id: item.id, icon: item.icon, label: this.t(`params.${item.id}`) }));
    },

    parameter(): MapParameter {
      const parameter = findParameter(this.$route.query.parameter);
      return parameter && parameter.modes.includes(this.mode) ? parameter : findParameter(DEFAULT_PARAMETER)!;
    },

    /**
     * Day and hour of the hourly data. URL: ?time=YYYY-MM-DDTHHZ (UTC: the same moment in every
     * time zone; the day is its local day), else ?date=YYYY-MM-DD, else yesterday
     */
    hourly(): { date: string; time: number | null } {
      return hourlySelection(this.$route.query);
    },

    date(): string {
      return this.hourly.date;
    },

    /** Hour from the URL (hourly data only) */
    urlTime(): number | null {
      return this.mode === 'hourly' ? this.hourly.time : null;
    },

    minDate(): string {
      return firstDate();
    },

    maxDate(): string {
      return lastDate();
    },

    /** What to load: changes reload the data */
    source(): string {
      return this.mode === 'hourly' ? `hourly:${this.date}` : this.mode;
    },

    dateLabels(): MapDateLabels {
      return { date: this.t('date'), previous: this.t('previousDay'), next: this.t('nextDay') };
    },

    /** Observations are shown for a while; hourly data only at its hour */
    maxAge(): number {
      return this.loaded?.mode === 'hourly' ? 0 : MAX_AGE;
    },

    /** Map center and zoom (URL: ?lat=…&lon=…&zoom=…) */
    view(): MapView {
      return parseView(this.$route.query);
    },

    /** Highlighted location (URL: ?marker=lat,lon), e.g. from a station or place page */
    marker(): MapMarker | null {
      return parseMarker(this.$route.query);
    },

    /** Station density level (user setting) and its cluster radius */
    density(): number {
      const level = this.settings.mapDensity;
      return Number.isInteger(level) && level >= 0 && level < MAP_DENSITIES.length ? level : DEFAULT_DENSITY;
    },

    densityLevels(): number {
      return MAP_DENSITIES.length;
    },

    clusterRadius(): number {
      return clusterRadius(this.density);
    },

    optionLabels(): MapOptionsLabels {
      return {
        options: this.t('options.title'),
        density: this.t('options.density'),
        fewer: this.t('options.fewer'),
        more: this.t('options.more')
      };
    },

    units(): UnitSystem {
      return this.settings.imperial ? 'imperial' : 'metric';
    },

    steps(): number[] {
      const { data, loaded } = this;
      if (!data || !loaded) return [];
      return loaded.mode === 'hourly' ? hourlySteps(loaded.from, loaded.to, data.updated) : timelineSteps(data);
    },

    /** Selected time (ms since epoch) */
    time(): number | null {
      return this.steps[this.step] ?? null;
    },

    /** Stations with a value of the current parameter at the selected time */
    points(): MapPoint[] {
      const { data, time, parameter } = this;
      if (!data || time === null) return [];
      const series = data.series[parameter.id];
      const points: MapPoint[] = [];
      for (const station of data.stations) {
        const observed = valueAt(data, series, station.index, time, this.maxAge);
        if (!observed) continue;
        points.push({
          station,
          value: observed[0],
          time: observed[1],
          wdir: parameter.direction ? valueAt(data, data.series.wdir, station.index, time, this.maxAge)?.[0] : undefined
        });
      }
      // Thousands of objects: don't make them reactive
      return markRaw(points);
    },

    /** Values of the selected station at the selected time, current parameter first */
    stationValues(): Array<{ id: string; icon: string; value: string; unit: string }> {
      const { data, time, selected } = this;
      if (!data || time === null || !selected) return [];
      return [...this.parameters]
        .sort((a, b) => Number(b.id === this.parameter.id) - Number(a.id === this.parameter.id))
        .flatMap((item) => {
          const observed = valueAt(data, data.series[item.id], selected.index, time, this.maxAge);
          return observed
            ? [
                {
                  id: item.id,
                  icon: item.icon,
                  // Weather condition: its name
                  value: item.categorical
                    ? this.t(`conditions.${Math.round(observed[0])}`)
                    : formatValue(item, observed[0], this.units, this.locale),
                  unit: item.unit[this.units]
                }
              ]
            : [];
        });
    },

    selectedTime(): number | null {
      const { data, time, selected } = this;
      if (!data || time === null || !selected) return null;
      return valueAt(data, data.series[this.parameter.id], selected.index, time, this.maxAge)?.[1] ?? null;
    },

    timelineLabels(): TimelineLabels {
      const keys = ['time', 'first', 'previous', 'next', 'play', 'pause', 'latest', 'now', 'localTime'] as const;
      return Object.fromEntries(keys.map((key) => [key, this.t(`timeline.${key}`)])) as unknown as TimelineLabels;
    }
  },

  watch: {
    source() {
      this.load();
    },

    step() {
      if (this.loaded?.mode !== 'hourly') return;
      clearTimeout(this.timeTimer);
      this.timeTimer = setTimeout(() => this.writeTime(), TIME_DELAY);
    },

    /** Other hour of the same day in the URL (e.g. back/forward in the browser) */
    urlTime(time: number | null) {
      if (time === null || this.loaded?.mode !== 'hourly') return;
      const index = this.steps.indexOf(time);
      if (index >= 0) this.step = index;
    }
  },

  mounted() {
    this.load();
    this.refreshTimer = setInterval(() => {
      // Only the observations change every few minutes
      if (document.visibilityState === 'visible' && this.mode === 'observations') this.load(true);
    }, REFRESH_INTERVAL);
  },

  beforeUnmount() {
    clearInterval(this.refreshTimer);
    clearTimeout(this.timeTimer);
    this.hourlyLoader?.dispose();
  },

  methods: {
    /**
     * Load the observations
     * @param background Keep showing the current data while refreshing, ignore failures
     */
    async load(background = false) {
      const request = ++this.request;
      const mode = this.mode;
      clearTimeout(this.timeTimer);
      this.error = false;
      if (!background) {
        this.loading = true;
        this.$loading('maps');
      }
      try {
        let data: ObservationData;
        let range: [number, number] = [0, 0];
        if (mode === 'hourly') {
          range = dayRange(this.date);
          if (!this.hourlyLoader) {
            const { createHourlyLoader } = await import('~/components/maps/loadHourly');
            this.hourlyLoader ??= markRaw(createHourlyLoader());
          }
          data = await this.hourlyLoader.load(range[0], range[1], this.locale);
        } else {
          const { loadObservations } = await import('~/components/maps/loadObservations');
          data = await loadObservations(this.locale);
        }
        // A newer load (other mode or day) was started meanwhile
        if (request !== this.request) return;
        const previous = this.loaded?.mode;
        const latest = this.step >= this.steps.length - 1;
        const time = this.time;
        this.data = markRaw(data);
        this.loaded = { mode, from: range[0], to: range[1] };
        this.step = this.initialStep(previous, latest, time);
        // After `loading` is reset (finally)
        if (mode === 'hourly') this.$nextTick(() => this.writeTime());
        // Point the selection to the refreshed station
        if (this.selected) {
          this.selected = data.stations.find((station) => station.id === this.selected!.id) ?? null;
        }
      } catch (error) {
        console.error(error);
        if (!background && request === this.request) this.error = true;
      } finally {
        if (!background && request === this.request) {
          this.loading = false;
          this.$loaded('maps');
        }
      }
    },

    /**
     * Timeline step after loading new data
     * @param previous Mode of the data before
     * @param latest   Whether the last step was selected
     * @param time     Time selected before
     */
    initialStep(previous: MapMode | undefined, latest: boolean, time: number | null): number {
      const steps = this.steps;
      const last = steps.length - 1;
      // Hour from the URL (e.g. a shared link)
      if (this.loaded?.mode === 'hourly' && this.urlTime !== null && steps.includes(this.urlTime)) {
        return steps.indexOf(this.urlTime);
      }
      if (time === null) return Math.max(0, last);
      if (this.loaded?.mode === 'observations') {
        // Refreshed observations: the same time, unless the latest observations were selected
        return previous === 'observations' && !latest ? Math.max(0, steps.indexOf(time)) : Math.max(0, last);
      }
      // Hourly data of another day: the same hour of the day, to compare days
      const hour = new Date(time).getHours();
      const index = steps.findIndex((step) => new Date(step).getHours() === hour);
      return index >= 0 ? index : Math.max(0, last);
    },

    setMode(mode: string) {
      if (mode === this.mode || !MAP_MODES.find((item) => item.id === mode)?.available) return;
      const query = {
        ...this.$route.query,
        mode: mode === 'observations' ? undefined : mode,
        // Day and hour only apply to the hourly data
        date: mode === 'hourly' ? this.$route.query.date : undefined,
        time: mode === 'hourly' ? this.$route.query.time : undefined
      };
      this.$router.replace({ query });
    },

    /** Other day: the hour is set once its data is loaded (the same hour of the day, if available) */
    setDate(date: string) {
      clearTimeout(this.timeTimer);
      this.$router.replace({ query: { ...this.$route.query, date, time: undefined } });
    },

    /** Selected hour of the hourly data → URL (replaces ?date, which it implies) */
    writeTime() {
      const { loaded, time } = this;
      // Only for the loaded day: not while another day is loading
      if (this.mode !== 'hourly' || loaded?.mode !== 'hourly' || time === null || this.loading) return;
      if (loaded.from !== dayRange(this.date)[0]) return;
      const value = formatHour(time);
      if (this.$route.query.time === value && this.$route.query.date === undefined) return;
      this.$router.replace({ query: { ...this.$route.query, time: value, date: undefined } });
    },

    /** Keep the URL in sync with the map, so it can be shared (replace: no history entry per move) */
    setView(view: MapView) {
      if (sameView(view, this.view) && this.$route.query.zoom !== undefined) return;
      this.$router.replace({ query: { ...this.$route.query, ...viewQuery(view) } });
    },

    setParameter(id: string) {
      this.$router.replace({ query: { ...this.$route.query, parameter: id === DEFAULT_PARAMETER ? undefined : id } });
    },

    formatTime(time: number): string {
      return new Date(time).toLocaleString(this.locale, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
  }
});
</script>

<style lang="scss" scoped>
@import '~/style/variables';
@import 'bootstrap/scss/functions';
@import 'bootstrap/scss/variables';
@import 'bootstrap/scss/mixins';

$navbar-height: 61px;

/* Map fills the viewport below the navbar */
.maps-stage {
  position: relative;
  height: calc(100vh - #{$navbar-height});
  height: calc(100dvh - #{$navbar-height});
  min-height: 420px;
  // Leaflet panes use z-index up to 1000: keep them below the overlays and the navbar dropdowns
  isolation: isolate;
}

.maps-station,
.maps-controls,
.maps-overlay {
  position: absolute;
  z-index: 1001;
}

/* Under Leaflet's zoom control (top right); in its place on small screens */
.maps-options {
  position: absolute;
  top: 88px;
  right: 10px;
  z-index: 1001;

  @include media-breakpoint-down(md) {
    top: 0.6rem;
    right: 0.6rem;
  }
}

/* Parameter picker (left) and timeline (centered), at the bottom */
.maps-controls {
  right: 0.75rem;
  bottom: 1.6rem;
  left: 0.75rem;
  display: grid;
  grid-template-columns: 1fr minmax(0, 720px) 1fr;
  align-items: end;
  gap: 0.75rem;
  // The map stays draggable between the controls
  pointer-events: none;

  > * {
    pointer-events: auto;
  }

  // Picker above the full-width timeline
  @include media-breakpoint-down(lg) {
    grid-template-columns: minmax(0, 1fr);
    right: 0.6rem;
    left: 0.6rem;
    gap: 3.25rem;
  }

  // Phones: the pickers and the play button in a row, the legend below
  @include media-breakpoint-down(md) {
    bottom: 1.4rem;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'pickers play'
      'legend legend';
    gap: 0.5rem 0.4rem;

    .maps-controls-pickers {
      grid-area: pickers;
    }

    // Parts of the timeline (its own box is dissolved on phones)
    :deep(.map-timeline-bar) {
      grid-area: play;
      pointer-events: auto;
    }

    :deep(.map-legend) {
      grid-area: legend;
      pointer-events: auto;
    }
  }
}

.maps-controls-pickers {
  display: flex;
  flex-direction: column;
  // Same width for both buttons
  align-items: stretch;
  gap: 0.5rem;
  justify-self: start;
  min-width: 0;

  // Side by side above the timeline
  :deep(.map-picker-button) {
    width: 100%;
  }

  @include media-breakpoint-down(lg) {
    flex-direction: row;
    // Date (hourly data) wraps to a second row on narrow screens
    flex-wrap: wrap;
    align-items: flex-end;
    max-width: 100%;

    :deep(.map-picker-button) {
      width: auto;
    }
  }

  // Phones: one row of compact buttons
  @include media-breakpoint-down(md) {
    flex-wrap: nowrap;
    align-items: center;
    gap: 0.4rem;

    > :deep(*) {
      min-width: 0;
    }
  }
}

.maps-controls-timeline {
  // Room for the time bubble above the bar
  margin-top: 2.75rem;

  @include media-breakpoint-down(lg) {
    margin-top: 0;
  }
}

.maps-station {
  top: 0.75rem;
  left: 0.75rem;
  width: 320px;
  max-width: 100%;
  padding: 0.75rem 0.9rem;
  border: 1px solid var(--ms-border);
  border-radius: var(--ms-radius-lg);
  background: #fff;
  box-shadow: var(--ms-shadow);

  @include media-breakpoint-down(md) {
    // Room for the options button on the right
    right: calc(0.6rem + 42px);
    left: 0.6rem;
    top: 0.6rem;
    width: auto;
    padding: 0.6rem 0.75rem;
  }
}

.maps-station-head {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;

  .btn-close {
    flex-shrink: 0;
    margin-left: auto;
    font-size: 0.7rem;
  }
}

.maps-station-flag {
  flex-shrink: 0;
  margin-top: 0.2rem;
  border-radius: 2px;
  box-shadow: 0 0 0 1px rgb(0 0 0 / 8%);
  object-fit: cover;
}

.maps-station-name {
  min-width: 0;

  h2 {
    margin: 0;
    overflow: hidden;
    color: var(--ms-ink);
    font-size: 1rem;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    color: var(--ms-muted);
    font-size: 0.75rem;
  }

  code {
    color: var(--ms-muted);
    font-family: var(--ms-mono);
  }
}

.maps-station-values {
  display: grid;
  grid-template-columns: 1fr auto;
  // No column gap: the line under the current parameter runs through
  gap: 0.15rem 0;
  margin: 0.65rem 0;
  font-size: 0.85rem;

  dt {
    color: var(--ms-muted);
    font-weight: 400;
  }

  dd {
    margin: 0;
    padding-left: 1rem;
    color: var(--ms-ink);
    font-variant-numeric: tabular-nums;
    font-weight: 500;
    text-align: right;

    small {
      color: var(--ms-subtle);
      font-weight: 400;
    }
  }

  // The parameter shown on the map
  dt.active,
  dd.active {
    padding-bottom: 0.3rem;
    margin-bottom: 0.2rem;
    border-bottom: 1px solid var(--ms-border);
    color: var(--ms-ink);
    font-weight: 600;
  }

  dd.active {
    font-size: 1.15rem;
  }

  // Desktop: the pairs are rows of the grid
  .maps-station-value {
    display: contents;
  }

  // Phones: the current parameter as a row, the others as a compact grid (icon and value)
  @include media-breakpoint-down(md) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.35rem 0.5rem;
    margin: 0.5rem 0;

    .maps-station-value {
      display: flex;
      align-items: baseline;
      min-width: 0;
      white-space: nowrap;

      &.active {
        grid-column: 1 / -1;
        justify-content: space-between;
        padding-bottom: 0.3rem;
        margin-bottom: 0.1rem;
        border-bottom: 1px solid var(--ms-border);
      }

      &:not(.active) {
        font-size: 0.8rem;

        // The tooltip and screen readers still name the parameter
        .maps-station-label {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }

        dd {
          overflow: hidden;
          padding-left: 0;
          text-overflow: ellipsis;
          text-align: left;
        }
      }
    }

    // The row carries the line
    dt.active,
    dd.active {
      padding-bottom: 0;
      margin-bottom: 0;
      border-bottom: 0;
    }
  }
}

.maps-station-icon {
  width: 1rem;
  margin-right: 0.3rem;
  color: var(--ms-subtle);
}

.maps-station-empty {
  margin: 0.65rem 0;
  color: var(--ms-muted);
  font-size: 0.85rem;
}

.maps-station-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  color: var(--ms-subtle);
  font-size: 0.75rem;
}

.maps-station-link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
}

/* Loading, error and empty state */
.maps-overlay {
  top: 50%;
  left: 50%;
  display: flex;
  align-items: center;
  padding: 0.75rem 1.1rem;
  border: 1px solid var(--ms-border);
  border-radius: var(--ms-radius);
  background: rgba(255, 255, 255, 0.96);
  box-shadow: var(--ms-shadow);
  color: var(--ms-text);
  font-size: 0.9rem;
  transform: translate(-50%, -50%);
}

.maps-overlay-error {
  // Centered with left: 50%, so it would only use half of the width
  width: min(420px, calc(100% - 2rem));
}

/* Pinch to zoom on touch screens */
@include media-breakpoint-down(md) {
  :deep(.leaflet-control-zoom) {
    display: none;
  }
}

:deep(.leaflet-top.leaflet-right) {
  margin-top: 0.1rem;
}

// Above the timeline
:deep(.leaflet-bottom.leaflet-right) {
  z-index: 1002;
}
</style>

<i18n>
{
  "en": {
    "title": "Weather Maps",
    "modes": {
      "observations": "Live",
      "hourly": "Hourly",
      "daily": "Daily",
      "monthly": "Monthly"
    },
    "soon": "Soon",
    "beta": "Beta",
    "betaNotes": {
      "observations": "Beta: still in development",
      "hourly": "Beta: from 2026 on"
    },
    "date": "Date",
    "previousDay": "Previous day",
    "nextDay": "Next day",
    "loadingHourly": "Loading hourly data…",
    "noHourlyData": "No hourly data for this parameter",
    "comingSoon": "Coming soon",
    "parameter": "Parameter",
    "params": {
      "temp": "Temperature",
      "rhum": "Humidity",
      "prcp": "Precipitation",
      "snwd": "Snow Depth",
      "wspd": "Wind Speed",
      "wpgt": "Wind Gust",
      "pres": "Pressure",
      "cldc": "Cloud Cover",
      "coco": "Weather Condition"
    },
    "observed": "Observed {time}",
    "stationCount": "{count} station | {count} stations",
    "clusterTitle": "{count} weather station | {count} weather stations (average)",
    "viewStation": "Weather station",
    "loadingData": "Loading the latest observations…",
    "noData": "No current observations for this parameter",
    "close": "Close",
    "timeline": {
      "time": "Time",
      "first": "Earliest",
      "previous": "Previous hour",
      "next": "Next hour",
      "play": "Play",
      "pause": "Pause",
      "latest": "Latest observations",
      "now": "Now",
      "localTime": "Local time"
    },
    "legendNote": "Colors of groups of stations show their average. Zoom in for single stations.",
    "dataset": "Dataset",
    "clusterTitleCommon": "{count} weather station | {count} weather stations (most common)",
    "conditionGroups": {
      "clear": "Clear",
      "fair": "Fair",
      "cloudy": "Cloudy",
      "fog": "Fog",
      "rain": "Rain",
      "sleet": "Freezing rain & sleet",
      "snow": "Snow",
      "thunderstorm": "Thunderstorm & hail",
      "storm": "Storm"
    },
    "conditions": {
      "1": "Clear",
      "2": "Fair",
      "3": "Cloudy",
      "4": "Overcast",
      "5": "Fog",
      "6": "Freezing Fog",
      "7": "Light Rain",
      "8": "Rain",
      "9": "Heavy Rain",
      "10": "Freezing Rain",
      "11": "Heavy Freezing Rain",
      "12": "Sleet",
      "13": "Heavy Sleet",
      "14": "Light Snowfall",
      "15": "Snowfall",
      "16": "Heavy Snowfall",
      "17": "Rain Shower",
      "18": "Heavy Rain Shower",
      "19": "Sleet Shower",
      "20": "Heavy Sleet Shower",
      "21": "Snow Shower",
      "22": "Heavy Snow Shower",
      "23": "Lightning",
      "24": "Hail",
      "25": "Thunderstorm",
      "26": "Heavy Thunderstorm",
      "27": "Storm"
    },
    "options": {
      "title": "Map options",
      "density": "Station density",
      "fewer": "Fewer",
      "more": "More"
    }
  },
  "de": {
    "title": "Wetterkarten",
    "modes": {
      "observations": "Live",
      "hourly": "Stündlich",
      "daily": "Täglich",
      "monthly": "Monatlich"
    },
    "soon": "Bald",
    "beta": "Beta",
    "betaNotes": {
      "observations": "Beta: noch in Entwicklung",
      "hourly": "Beta: ab 2026"
    },
    "date": "Datum",
    "previousDay": "Vorheriger Tag",
    "nextDay": "Nächster Tag",
    "loadingHourly": "Stündliche Daten werden geladen…",
    "noHourlyData": "Keine stündlichen Daten für diesen Parameter",
    "comingSoon": "Demnächst verfügbar",
    "parameter": "Parameter",
    "params": {
      "temp": "Temperatur",
      "rhum": "Luftfeuchte",
      "prcp": "Niederschlag",
      "snwd": "Schneehöhe",
      "wspd": "Windgeschwindigkeit",
      "wpgt": "Windböen",
      "pres": "Luftdruck",
      "cldc": "Bewölkung",
      "coco": "Wetterlage"
    },
    "observed": "Beobachtet {time}",
    "stationCount": "{count} Station | {count} Stationen",
    "clusterTitle": "{count} Wetterstation | {count} Wetterstationen (Durchschnitt)",
    "viewStation": "Wetterstation",
    "loadingData": "Aktuelle Beobachtungen werden geladen…",
    "noData": "Keine aktuellen Beobachtungen für diesen Parameter",
    "close": "Schließen",
    "timeline": {
      "time": "Zeitpunkt",
      "first": "Frühester Zeitpunkt",
      "previous": "Vorherige Stunde",
      "next": "Nächste Stunde",
      "play": "Abspielen",
      "pause": "Pausieren",
      "latest": "Aktuelle Beobachtungen",
      "now": "Jetzt",
      "localTime": "Ortszeit"
    },
    "legendNote": "Gruppen von Stationen zeigen ihren Durchschnitt. Für einzelne Stationen hineinzoomen.",
    "dataset": "Datensatz",
    "clusterTitleCommon": "{count} Wetterstation | {count} Wetterstationen (häufigster Wert)",
    "conditionGroups": {
      "clear": "Klar",
      "fair": "Heiter",
      "cloudy": "Bewölkt",
      "fog": "Nebel",
      "rain": "Regen",
      "sleet": "Gefrierender Regen & Schneeregen",
      "snow": "Schnee",
      "thunderstorm": "Gewitter & Hagel",
      "storm": "Sturm"
    },
    "conditions": {
      "1": "Klar",
      "2": "Heiter",
      "3": "Bewölkt",
      "4": "Bedeckt",
      "5": "Nebel",
      "6": "Gefrierender Nebel",
      "7": "Leichter Regen",
      "8": "Regen",
      "9": "Starker Regen",
      "10": "Gefrierender Regen",
      "11": "Starker gefrierender Regen",
      "12": "Schneeregen",
      "13": "Starker Schneeregen",
      "14": "Leichter Schneefall",
      "15": "Schneefall",
      "16": "Starker Schneefall",
      "17": "Regenschauer",
      "18": "Starker Regenschauer",
      "19": "Schneeregenschauer",
      "20": "Starker Schneeregenschauer",
      "21": "Schneeschauer",
      "22": "Starker Schneeschauer",
      "23": "Blitz",
      "24": "Hagel",
      "25": "Gewitter",
      "26": "Schweres Gewitter",
      "27": "Sturm"
    },
    "options": {
      "title": "Kartenoptionen",
      "density": "Stationsdichte",
      "fewer": "Weniger",
      "more": "Mehr"
    }
  },
  "it": {
    "title": "Mappe meteo",
    "modes": {
      "observations": "Live",
      "hourly": "Orario",
      "daily": "Giornaliero",
      "monthly": "Mensile"
    },
    "soon": "Presto",
    "beta": "Beta",
    "betaNotes": {
      "observations": "Beta: ancora in fase di sviluppo",
      "hourly": "Beta: dal 2026"
    },
    "date": "Data",
    "previousDay": "Giorno precedente",
    "nextDay": "Giorno successivo",
    "loadingHourly": "Caricamento dei dati orari…",
    "noHourlyData": "Nessun dato orario per questo parametro",
    "comingSoon": "Prossimamente",
    "parameter": "Parametro",
    "params": {
      "temp": "Temperatura",
      "rhum": "Umidità",
      "prcp": "Precipitazioni",
      "snwd": "Neve al suolo",
      "wspd": "Velocità del vento",
      "wpgt": "Raffiche",
      "pres": "Pressione",
      "cldc": "Copertura nuvolosa",
      "coco": "Condizioni meteo"
    },
    "observed": "Osservato {time}",
    "stationCount": "{count} stazione | {count} stazioni",
    "clusterTitle": "{count} stazione meteo | {count} stazioni meteo (media)",
    "viewStation": "Stazione meteo",
    "loadingData": "Caricamento delle ultime osservazioni…",
    "noData": "Nessuna osservazione attuale per questo parametro",
    "close": "Chiudi",
    "timeline": {
      "time": "Ora",
      "first": "Il più vecchio",
      "previous": "Ora precedente",
      "next": "Ora successiva",
      "play": "Riproduci",
      "pause": "Pausa",
      "latest": "Ultime osservazioni",
      "now": "Ora",
      "localTime": "Ora locale"
    },
    "legendNote": "I gruppi di stazioni mostrano la loro media. Ingrandisci per le singole stazioni.",
    "dataset": "Dataset",
    "clusterTitleCommon": "{count} stazione meteo | {count} stazioni meteo (più frequente)",
    "conditionGroups": {
      "clear": "Sereno",
      "fair": "Poco nuvoloso",
      "cloudy": "Nuvoloso",
      "fog": "Nebbia",
      "rain": "Pioggia",
      "sleet": "Pioggia gelata e nevischio",
      "snow": "Neve",
      "thunderstorm": "Temporale e grandine",
      "storm": "Tempesta"
    },
    "conditions": {
      "1": "Sereno",
      "2": "Poco nuvoloso",
      "3": "Nuvoloso",
      "4": "Coperto",
      "5": "Nebbia",
      "6": "Nebbia gelata",
      "7": "Pioggia debole",
      "8": "Pioggia",
      "9": "Pioggia forte",
      "10": "Pioggia gelata",
      "11": "Pioggia gelata forte",
      "12": "Nevischio",
      "13": "Nevischio forte",
      "14": "Neve debole",
      "15": "Neve",
      "16": "Neve forte",
      "17": "Rovescio di pioggia",
      "18": "Forte rovescio di pioggia",
      "19": "Rovescio di nevischio",
      "20": "Forte rovescio di nevischio",
      "21": "Rovescio di neve",
      "22": "Forte rovescio di neve",
      "23": "Fulmini",
      "24": "Grandine",
      "25": "Temporale",
      "26": "Forte temporale",
      "27": "Tempesta"
    },
    "options": {
      "title": "Opzioni mappa",
      "density": "Densità delle stazioni",
      "fewer": "Meno",
      "more": "Più"
    }
  },
  "es": {
    "title": "Mapas meteorológicos",
    "modes": {
      "observations": "En vivo",
      "hourly": "Por hora",
      "daily": "Diario",
      "monthly": "Mensual"
    },
    "soon": "Pronto",
    "beta": "Beta",
    "betaNotes": {
      "observations": "Beta: todavía en desarrollo",
      "hourly": "Beta: desde 2026"
    },
    "date": "Fecha",
    "previousDay": "Día anterior",
    "nextDay": "Día siguiente",
    "loadingHourly": "Cargando datos por hora…",
    "noHourlyData": "No hay datos por hora para este parámetro",
    "comingSoon": "Próximamente",
    "parameter": "Parámetro",
    "params": {
      "temp": "Temperatura",
      "rhum": "Humedad",
      "prcp": "Precipitación",
      "snwd": "Espesor de nieve",
      "wspd": "Velocidad del viento",
      "wpgt": "Ráfagas",
      "pres": "Presión",
      "cldc": "Nubosidad",
      "coco": "Estado del tiempo"
    },
    "observed": "Observado {time}",
    "stationCount": "{count} estación | {count} estaciones",
    "clusterTitle": "{count} estación meteorológica | {count} estaciones meteorológicas (promedio)",
    "viewStation": "Estación meteorológica",
    "loadingData": "Cargando las últimas observaciones…",
    "noData": "No hay observaciones actuales para este parámetro",
    "close": "Cerrar",
    "timeline": {
      "time": "Hora",
      "first": "Más antiguo",
      "previous": "Hora anterior",
      "next": "Hora siguiente",
      "play": "Reproducir",
      "pause": "Pausa",
      "latest": "Últimas observaciones",
      "now": "Ahora",
      "localTime": "Hora local"
    },
    "legendNote": "Los grupos de estaciones muestran su promedio. Acerca el mapa para ver estaciones individuales.",
    "dataset": "Conjunto de datos",
    "clusterTitleCommon": "{count} estación meteorológica | {count} estaciones meteorológicas (más frecuente)",
    "conditionGroups": {
      "clear": "Despejado",
      "fair": "Poco nuboso",
      "cloudy": "Nublado",
      "fog": "Niebla",
      "rain": "Lluvia",
      "sleet": "Lluvia helada y aguanieve",
      "snow": "Nieve",
      "thunderstorm": "Tormenta y granizo",
      "storm": "Temporal"
    },
    "conditions": {
      "1": "Despejado",
      "2": "Poco nuboso",
      "3": "Nublado",
      "4": "Cubierto",
      "5": "Niebla",
      "6": "Niebla helada",
      "7": "Lluvia débil",
      "8": "Lluvia",
      "9": "Lluvia fuerte",
      "10": "Lluvia helada",
      "11": "Lluvia helada fuerte",
      "12": "Aguanieve",
      "13": "Aguanieve fuerte",
      "14": "Nevada débil",
      "15": "Nevada",
      "16": "Nevada fuerte",
      "17": "Chubasco",
      "18": "Chubasco fuerte",
      "19": "Chubasco de aguanieve",
      "20": "Chubasco fuerte de aguanieve",
      "21": "Chubasco de nieve",
      "22": "Chubasco fuerte de nieve",
      "23": "Relámpagos",
      "24": "Granizo",
      "25": "Tormenta",
      "26": "Tormenta fuerte",
      "27": "Temporal"
    },
    "options": {
      "title": "Opciones del mapa",
      "density": "Densidad de estaciones",
      "fewer": "Menos",
      "more": "Más"
    }
  },
  "nl": {
    "title": "Weerkaarten",
    "modes": {
      "observations": "Live",
      "hourly": "Per uur",
      "daily": "Dagelijks",
      "monthly": "Maandelijks"
    },
    "soon": "Binnenkort",
    "beta": "Bèta",
    "betaNotes": {
      "observations": "Bèta: nog in ontwikkeling",
      "hourly": "Bèta: vanaf 2026"
    },
    "date": "Datum",
    "previousDay": "Vorige dag",
    "nextDay": "Volgende dag",
    "loadingHourly": "Uurgegevens laden…",
    "noHourlyData": "Geen uurgegevens voor deze parameter",
    "comingSoon": "Binnenkort beschikbaar",
    "parameter": "Parameter",
    "params": {
      "temp": "Temperatuur",
      "rhum": "Luchtvochtigheid",
      "prcp": "Neerslag",
      "snwd": "Sneeuwhoogte",
      "wspd": "Windsnelheid",
      "wpgt": "Windstoten",
      "pres": "Luchtdruk",
      "cldc": "Bewolking",
      "coco": "Weersgesteldheid"
    },
    "observed": "Waargenomen {time}",
    "stationCount": "{count} station | {count} stations",
    "clusterTitle": "{count} weerstation | {count} weerstations (gemiddelde)",
    "viewStation": "Weerstation",
    "loadingData": "Nieuwste waarnemingen laden…",
    "noData": "Geen actuele waarnemingen voor deze parameter",
    "close": "Sluiten",
    "timeline": {
      "time": "Tijdstip",
      "first": "Vroegste",
      "previous": "Vorig uur",
      "next": "Volgend uur",
      "play": "Afspelen",
      "pause": "Pauzeren",
      "latest": "Nieuwste waarnemingen",
      "now": "Nu",
      "localTime": "Lokale tijd"
    },
    "legendNote": "Groepen stations tonen hun gemiddelde. Zoom in voor afzonderlijke stations.",
    "dataset": "Dataset",
    "clusterTitleCommon": "{count} weerstation | {count} weerstations (meest voorkomend)",
    "conditionGroups": {
      "clear": "Helder",
      "fair": "Licht bewolkt",
      "cloudy": "Bewolkt",
      "fog": "Mist",
      "rain": "Regen",
      "sleet": "IJzel en natte sneeuw",
      "snow": "Sneeuw",
      "thunderstorm": "Onweer en hagel",
      "storm": "Storm"
    },
    "conditions": {
      "1": "Helder",
      "2": "Licht bewolkt",
      "3": "Bewolkt",
      "4": "Zwaar bewolkt",
      "5": "Mist",
      "6": "Aanvriezende mist",
      "7": "Lichte regen",
      "8": "Regen",
      "9": "Zware regen",
      "10": "IJzel",
      "11": "Zware ijzel",
      "12": "Natte sneeuw",
      "13": "Zware natte sneeuw",
      "14": "Lichte sneeuwval",
      "15": "Sneeuwval",
      "16": "Zware sneeuwval",
      "17": "Regenbui",
      "18": "Zware regenbui",
      "19": "Natte-sneeuwbui",
      "20": "Zware natte-sneeuwbui",
      "21": "Sneeuwbui",
      "22": "Zware sneeuwbui",
      "23": "Bliksem",
      "24": "Hagel",
      "25": "Onweer",
      "26": "Zwaar onweer",
      "27": "Storm"
    },
    "options": {
      "title": "Kaartopties",
      "density": "Stationsdichtheid",
      "fewer": "Minder",
      "more": "Meer"
    }
  },
  "fr": {
    "title": "Cartes météo",
    "modes": {
      "observations": "En direct",
      "hourly": "Horaire",
      "daily": "Quotidien",
      "monthly": "Mensuel"
    },
    "soon": "Bientôt",
    "beta": "Bêta",
    "betaNotes": {
      "observations": "Bêta : encore en développement",
      "hourly": "Bêta : à partir de 2026"
    },
    "date": "Date",
    "previousDay": "Jour précédent",
    "nextDay": "Jour suivant",
    "loadingHourly": "Chargement des données horaires…",
    "noHourlyData": "Aucune donnée horaire pour ce paramètre",
    "comingSoon": "Bientôt disponible",
    "parameter": "Paramètre",
    "params": {
      "temp": "Température",
      "rhum": "Humidité",
      "prcp": "Précipitations",
      "snwd": "Hauteur de neige",
      "wspd": "Vitesse du vent",
      "wpgt": "Rafales",
      "pres": "Pression",
      "cldc": "Couverture nuageuse",
      "coco": "Conditions météo"
    },
    "observed": "Observé {time}",
    "stationCount": "{count} station | {count} stations",
    "clusterTitle": "{count} station météo | {count} stations météo (moyenne)",
    "viewStation": "Station météo",
    "loadingData": "Chargement des dernières observations…",
    "noData": "Aucune observation actuelle pour ce paramètre",
    "close": "Fermer",
    "timeline": {
      "time": "Heure",
      "first": "Le plus ancien",
      "previous": "Heure précédente",
      "next": "Heure suivante",
      "play": "Lecture",
      "pause": "Pause",
      "latest": "Dernières observations",
      "now": "Maintenant",
      "localTime": "Heure locale"
    },
    "legendNote": "Les groupes de stations affichent leur moyenne. Zoomez pour voir chaque station.",
    "dataset": "Jeu de données",
    "clusterTitleCommon": "{count} station météo | {count} stations météo (le plus fréquent)",
    "conditionGroups": {
      "clear": "Dégagé",
      "fair": "Peu nuageux",
      "cloudy": "Nuageux",
      "fog": "Brouillard",
      "rain": "Pluie",
      "sleet": "Pluie verglaçante et neige fondue",
      "snow": "Neige",
      "thunderstorm": "Orage et grêle",
      "storm": "Tempête"
    },
    "conditions": {
      "1": "Dégagé",
      "2": "Peu nuageux",
      "3": "Nuageux",
      "4": "Couvert",
      "5": "Brouillard",
      "6": "Brouillard givrant",
      "7": "Pluie faible",
      "8": "Pluie",
      "9": "Forte pluie",
      "10": "Pluie verglaçante",
      "11": "Forte pluie verglaçante",
      "12": "Neige fondue",
      "13": "Forte neige fondue",
      "14": "Faibles chutes de neige",
      "15": "Chutes de neige",
      "16": "Fortes chutes de neige",
      "17": "Averse de pluie",
      "18": "Forte averse de pluie",
      "19": "Averse de neige fondue",
      "20": "Forte averse de neige fondue",
      "21": "Averse de neige",
      "22": "Forte averse de neige",
      "23": "Éclairs",
      "24": "Grêle",
      "25": "Orage",
      "26": "Orage violent",
      "27": "Tempête"
    },
    "options": {
      "title": "Options de la carte",
      "density": "Densité des stations",
      "fewer": "Moins",
      "more": "Plus"
    }
  },
  "pt": {
    "title": "Mapas meteorológicos",
    "modes": {
      "observations": "Ao vivo",
      "hourly": "Por hora",
      "daily": "Diário",
      "monthly": "Mensal"
    },
    "soon": "Em breve",
    "beta": "Beta",
    "betaNotes": {
      "observations": "Beta: ainda em desenvolvimento",
      "hourly": "Beta: a partir de 2026"
    },
    "date": "Data",
    "previousDay": "Dia anterior",
    "nextDay": "Dia seguinte",
    "loadingHourly": "A carregar dados horários…",
    "noHourlyData": "Sem dados horários para este parâmetro",
    "comingSoon": "Em breve",
    "parameter": "Parâmetro",
    "params": {
      "temp": "Temperatura",
      "rhum": "Umidade",
      "prcp": "Precipitação",
      "snwd": "Altura da neve",
      "wspd": "Velocidade do vento",
      "wpgt": "Rajadas",
      "pres": "Pressão",
      "cldc": "Nebulosidade",
      "coco": "Condições do tempo"
    },
    "observed": "Observado {time}",
    "stationCount": "{count} estação | {count} estações",
    "clusterTitle": "{count} estação meteorológica | {count} estações meteorológicas (média)",
    "viewStation": "Estação meteorológica",
    "loadingData": "A carregar as últimas observações…",
    "noData": "Sem observações atuais para este parâmetro",
    "close": "Fechar",
    "timeline": {
      "time": "Hora",
      "first": "Mais antigo",
      "previous": "Hora anterior",
      "next": "Hora seguinte",
      "play": "Reproduzir",
      "pause": "Pausar",
      "latest": "Últimas observações",
      "now": "Agora",
      "localTime": "Hora local"
    },
    "legendNote": "Grupos de estações mostram a sua média. Amplie para ver estações individuais.",
    "dataset": "Conjunto de dados",
    "clusterTitleCommon": "{count} estação meteorológica | {count} estações meteorológicas (mais frequente)",
    "conditionGroups": {
      "clear": "Limpo",
      "fair": "Pouco nublado",
      "cloudy": "Nublado",
      "fog": "Nevoeiro",
      "rain": "Chuva",
      "sleet": "Chuva congelante e granizo miúdo",
      "snow": "Neve",
      "thunderstorm": "Trovoada e granizo",
      "storm": "Tempestade"
    },
    "conditions": {
      "1": "Limpo",
      "2": "Pouco nublado",
      "3": "Nublado",
      "4": "Encoberto",
      "5": "Nevoeiro",
      "6": "Nevoeiro gelado",
      "7": "Chuva fraca",
      "8": "Chuva",
      "9": "Chuva forte",
      "10": "Chuva congelante",
      "11": "Chuva congelante forte",
      "12": "Granizo miúdo",
      "13": "Granizo miúdo forte",
      "14": "Neve fraca",
      "15": "Neve",
      "16": "Neve forte",
      "17": "Aguaceiro",
      "18": "Aguaceiro forte",
      "19": "Aguaceiro de granizo miúdo",
      "20": "Aguaceiro forte de granizo miúdo",
      "21": "Aguaceiro de neve",
      "22": "Aguaceiro forte de neve",
      "23": "Relâmpagos",
      "24": "Granizo",
      "25": "Trovoada",
      "26": "Trovoada forte",
      "27": "Tempestade"
    },
    "options": {
      "title": "Opções do mapa",
      "density": "Densidade de estações",
      "fewer": "Menos",
      "more": "Mais"
    }
  },
  "ru": {
    "title": "Карты погоды",
    "modes": {
      "observations": "Сейчас",
      "hourly": "По часам",
      "daily": "По дням",
      "monthly": "По месяцам"
    },
    "soon": "Скоро",
    "beta": "Бета",
    "betaNotes": {
      "observations": "Бета: ещё в разработке",
      "hourly": "Бета: с 2026 года"
    },
    "date": "Дата",
    "previousDay": "Предыдущий день",
    "nextDay": "Следующий день",
    "loadingHourly": "Загрузка почасовых данных…",
    "noHourlyData": "Нет почасовых данных для этого параметра",
    "comingSoon": "Скоро появится",
    "parameter": "Параметр",
    "params": {
      "temp": "Температура",
      "rhum": "Влажность",
      "prcp": "Осадки",
      "snwd": "Высота снега",
      "wspd": "Скорость ветра",
      "wpgt": "Порывы ветра",
      "pres": "Давление",
      "cldc": "Облачность",
      "coco": "Погодные условия"
    },
    "observed": "Наблюдение {time}",
    "stationCount": "{count} станция | {count} станций",
    "clusterTitle": "{count} метеостанция | {count} метеостанций (среднее)",
    "viewStation": "Метеостанция",
    "loadingData": "Загрузка последних наблюдений…",
    "noData": "Нет текущих наблюдений для этого параметра",
    "close": "Закрыть",
    "timeline": {
      "time": "Время",
      "first": "Самое раннее",
      "previous": "Предыдущий час",
      "next": "Следующий час",
      "play": "Воспроизвести",
      "pause": "Пауза",
      "latest": "Последние наблюдения",
      "now": "Сейчас",
      "localTime": "Местное время"
    },
    "legendNote": "Группы станций показывают среднее значение. Приблизьте карту, чтобы увидеть отдельные станции.",
    "dataset": "Набор данных",
    "clusterTitleCommon": "{count} метеостанция | {count} метеостанций (чаще всего)",
    "conditionGroups": {
      "clear": "Ясно",
      "fair": "Малооблачно",
      "cloudy": "Облачно",
      "fog": "Туман",
      "rain": "Дождь",
      "sleet": "Ледяной дождь и мокрый снег",
      "snow": "Снег",
      "thunderstorm": "Гроза и град",
      "storm": "Шторм"
    },
    "conditions": {
      "1": "Ясно",
      "2": "Малооблачно",
      "3": "Облачно",
      "4": "Пасмурно",
      "5": "Туман",
      "6": "Переохлаждённый туман",
      "7": "Небольшой дождь",
      "8": "Дождь",
      "9": "Сильный дождь",
      "10": "Ледяной дождь",
      "11": "Сильный ледяной дождь",
      "12": "Мокрый снег",
      "13": "Сильный мокрый снег",
      "14": "Небольшой снег",
      "15": "Снег",
      "16": "Сильный снег",
      "17": "Ливень",
      "18": "Сильный ливень",
      "19": "Ливневый мокрый снег",
      "20": "Сильный ливневый мокрый снег",
      "21": "Снежный заряд",
      "22": "Сильный снежный заряд",
      "23": "Молния",
      "24": "Град",
      "25": "Гроза",
      "26": "Сильная гроза",
      "27": "Шторм"
    },
    "options": {
      "title": "Настройки карты",
      "density": "Плотность станций",
      "fewer": "Меньше",
      "more": "Больше"
    }
  }
}
</i18n>
