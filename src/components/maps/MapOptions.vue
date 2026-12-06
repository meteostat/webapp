<template>
  <div ref="root" class="map-options" @keydown.esc="close(true)">
    <button
      ref="button"
      type="button"
      class="map-options-button"
      :class="{ open }"
      :title="labels.options"
      :aria-label="labels.options"
      aria-haspopup="dialog"
      :aria-expanded="open"
      :aria-controls="open ? panelId : undefined"
      @click="toggle()"
    >
      <icon :icon="['fas', 'sliders']" />
    </button>

    <div v-if="open" :id="panelId" class="map-options-panel" role="dialog" :aria-label="labels.options">
      <label :for="`${panelId}-density`" class="map-options-label">{{ labels.density }}</label>
      <input
        :id="`${panelId}-density`"
        ref="range"
        class="form-range"
        type="range"
        min="0"
        :max="levels - 1"
        step="1"
        :value="density"
        :aria-valuetext="valueText"
        @input="$emit('update:density', Number(($event.target as HTMLInputElement).value))"
      />
      <div class="map-options-scale" aria-hidden="true">
        <span>{{ labels.fewer }}</span>
        <span>{{ labels.more }}</span>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from 'vue';

export interface MapOptionsLabels {
  options: string;
  density: string;
  fewer: string;
  more: string;
}

let instances = 0;

/** Map display options (station density), opened from a button under the zoom control */
export default defineComponent({
  name: 'MapOptions',

  props: {
    /** Station density level, 0 (fewer) … levels - 1 (more) */
    density: {
      type: Number,
      required: true
    },
    levels: {
      type: Number,
      required: true
    },
    labels: {
      type: Object as PropType<MapOptionsLabels>,
      required: true
    }
  },

  emits: ['update:density'],

  data() {
    return {
      open: false,
      panelId: `map-options-${++instances}`
    };
  },

  computed: {
    valueText(): string {
      return `${this.density + 1} / ${this.levels}`;
    }
  },

  beforeUnmount() {
    document.removeEventListener('pointerdown', this.onOutside);
  },

  methods: {
    toggle() {
      if (this.open) {
        this.close();
        return;
      }
      this.open = true;
      document.addEventListener('pointerdown', this.onOutside);
      this.$nextTick(() => (this.$refs.range as HTMLElement | undefined)?.focus());
    },

    close(restoreFocus = false) {
      if (!this.open) return;
      this.open = false;
      document.removeEventListener('pointerdown', this.onOutside);
      if (restoreFocus) (this.$refs.button as HTMLElement).focus();
    },

    onOutside(event: Event) {
      if (!(this.$refs.root as HTMLElement).contains(event.target as Node)) this.close();
    }
  }
});
</script>

<style lang="scss" scoped>
.map-options {
  position: relative;
}

// Same look as Leaflet's zoom control
.map-options-button {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 2px solid rgba(0, 0, 0, 0.2);
  border-radius: 4px;
  background: #fff;
  background-clip: padding-box;
  color: var(--ms-ink);
  font-size: 0.85rem;

  &:hover,
  &.open {
    background-color: #f4f4f4;
  }

  &:focus-visible {
    outline: 2px solid var(--ms-primary);
    outline-offset: 1px;
  }
}

.map-options-panel {
  position: absolute;
  top: 0;
  right: calc(100% + 0.5rem);
  width: 220px;
  padding: 0.7rem 0.85rem 0.55rem;
  border: 1px solid var(--ms-border);
  border-radius: var(--ms-radius-lg);
  background: #fff;
  box-shadow:
    0 12px 32px -8px rgba(15, 27, 45, 0.22),
    0 4px 8px -4px rgba(15, 27, 45, 0.08);
}

.map-options-label {
  display: block;
  margin-bottom: 0.35rem;
  color: var(--ms-ink);
  font-size: 0.85rem;
  font-weight: 600;
}

.map-options-scale {
  display: flex;
  justify-content: space-between;
  color: var(--ms-subtle);
  font-size: 0.7rem;
}
</style>
