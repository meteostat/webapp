<template>
  <!-- Categories (weather condition): a segment with icon per group -->
  <div v-if="parameter.categorical" class="map-legend map-legend-groups" role="list">
    <span
      v-for="group in groups"
      :key="group.id"
      role="listitem"
      class="map-legend-group"
      :style="{ background: group.color, color: group.text }"
      :title="group.label"
      :aria-label="group.label"
    >
      <i :class="`wi wi-${group.icon}`" aria-hidden="true" />
    </span>
  </div>
  <div v-else class="map-legend" :title="note || undefined">
    <span v-if="parameter.unit[units]" class="map-legend-unit">{{ parameter.unit[units] }}</span>
    <div class="map-legend-bar" :style="{ background: gradient }">
      <span
        v-for="tick in ticks"
        :key="tick.value"
        class="map-legend-tick"
        :style="{ '--position': tick.position, color: tick.color }"
      >
        {{ tick.label }}
      </span>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from 'vue';
import { convert, textColorOn, type MapParameter, type UnitSystem } from './parameters';
import { CONDITION_GROUPS } from '~/utils/conditions';

/** Color scale of a parameter: a slim bar with the values inside */
export default defineComponent({
  name: 'MapLegend',

  props: {
    parameter: {
      type: Object as PropType<MapParameter>,
      required: true
    },
    units: {
      type: String as PropType<UnitSystem>,
      default: 'metric'
    },
    /** Explanation, shown on hover */
    note: {
      type: String,
      default: ''
    },
    locale: {
      type: String,
      default: 'en'
    },
    /** Name of a condition group (categorical parameters) */
    groupLabel: {
      type: Function as PropType<(id: string) => string>,
      default: (id: string) => id
    }
  },

  computed: {
    groups(): Array<{ id: string; icon: string; color: string; text: string; label: string }> {
      return CONDITION_GROUPS.map((group) => ({
        id: group.id,
        icon: group.icon,
        color: group.color,
        text: textColorOn(group.color),
        label: this.groupLabel(group.id)
      }));
    },

    gradient(): string {
      return `linear-gradient(to right, ${this.parameter.colors.join(', ')})`;
    },

    ticks(): Array<{ value: number; position: number; label: string; color: string }> {
      const { min, max, ticks } = this.parameter;
      // At least one decimal place for ticks like 2.5 mm, but no trailing zeros
      const digits = Math.max(1, this.parameter.digits[this.units]);
      const { colors } = this.parameter;
      return ticks.map((value) => {
        const position = ((value - min) / (max - min)) * 100;
        return {
          value,
          position,
          label: (Number(convert(this.parameter, value, this.units).toFixed(digits)) || 0).toLocaleString(this.locale),
          // Readable on the gradient below the label
          color: textColorOn(colors[Math.round(((colors.length - 1) * position) / 100)])
        };
      });
    }
  }
});
</script>

<style lang="scss" scoped>
.map-legend {
  display: flex;
  align-items: stretch;
  overflow: hidden;
  height: 20px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 6px;
  box-shadow: var(--ms-shadow-sm);
  font-size: 0.7rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 18px;
  cursor: help;
}

.map-legend-unit {
  flex-shrink: 0;
  padding: 0 0.5rem;
  background: var(--ms-ink);
  color: #fff;
}

.map-legend-bar {
  position: relative;
  flex: 1;
}

.map-legend-tick {
  position: absolute;
  top: 0;
  // At its value, kept inside the bar at both ends
  left: calc(var(--position) * 1%);
  padding: 0 4px;
  transform: translateX(calc(var(--position) * -1%));
  white-space: nowrap;
}
.map-legend-groups {
  cursor: default;
}

.map-legend-group {
  display: grid;
  flex: 1;
  place-items: center;
  font-size: 0.8rem;

  .wi {
    line-height: 1;
  }
}
</style>
