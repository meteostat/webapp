<template>
  <div class="dropdown station-selector">
    <button
      class="btn btn-light d-flex align-items-center station-selector-btn"
      type="button"
      data-bs-toggle="dropdown"
      aria-expanded="false"
      :title="t('title')"
      :aria-label="`${t('title')}: ${selected?.name ?? ''}`"
    >
      <icon :icon="['fas', 'map-marker-alt']" />
      <span class="station-selector-name text-truncate ms-2">{{ selected?.name }}</span>
    </button>
    <ul class="dropdown-menu station-selector-list" :class="{ 'dropdown-menu-end': alignEnd }">
      <!-- Why pick a station on a place's page -->
      <li class="station-selector-help">
        <strong>{{ t('title') }}</strong>
        <span>{{ t('help', { place }) }}</span>
      </li>
      <li><hr class="dropdown-divider" /></li>
      <li v-for="s in stations" :key="s.id">
        <a
          class="dropdown-item d-flex align-items-center"
          :class="{ active: s.id === selected?.id }"
          @click="emit('change', s)"
        >
          <span class="d-inline-block text-truncate me-3" :class="{ 'text-muted': !s.active && s.id !== selected?.id }">
            {{ s.name }}
          </span>
          <span class="station-selector-distance ms-auto">{{ Math.round(s.distance / 1000) }} km</span>
        </a>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

/**
 * Picks the weather station whose data a place's page shows. Places have no measurements of
 * their own, so the menu explains that the data comes from one of the nearby stations.
 */
defineProps<{
  /** Name of the place, for the explanation */
  place: string;
  stations: Array<Record<string, any>>;
  selected: Record<string, any> | null;
  /** Open the menu towards the left (near the right edge of the page) */
  alignEnd?: boolean;
}>();
const emit = defineEmits<{ change: [station: Record<string, any>] }>();
const { t } = useI18n();
</script>

<style lang="scss" scoped>
@import 'bootstrap/scss/functions';
@import 'bootstrap/scss/variables';
@import 'bootstrap/scss/mixins';

.station-selector {
  min-width: 0;
}

.station-selector-btn {
  max-width: 100%;
  height: 38px;
  white-space: nowrap;
  // Generate the caret automatically
  @include caret();
}

.station-selector-name {
  display: inline-block;
  max-width: 160px;

  // Tablets: the sub-navbar also holds the tabs and the date range
  @include media-breakpoint-only(md) {
    max-width: 120px;
  }

  @include media-breakpoint-up(lg) {
    max-width: 200px;
  }
}

.station-selector-list {
  width: auto;
  min-width: 260px;
  max-width: min(320px, 90vw);
}

.station-selector-help {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.35rem 1rem 0.25rem;
  color: var(--ms-muted);
  font-size: 0.8rem;
  line-height: 1.45;
  white-space: normal;

  strong {
    color: var(--ms-ink);
    font-size: 0.85rem;
  }
}

.station-selector-distance {
  flex-shrink: 0;
  padding: 0.15rem 0.4rem;
  border-radius: 5px;
  background: var(--ms-surface-2);
  color: var(--ms-muted);
  font-size: 0.72rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.dropdown-item.active .station-selector-distance {
  background: rgba(var(--ms-primary-rgb), 0.12);
  color: inherit;
}
</style>

<i18n lang="json">
{
  "en": {
    "title": "Weather station",
    "help": "{place} has no measurements of its own. The data comes from a nearby weather station. Pick another one to compare."
  },
  "de": {
    "title": "Wetterstation",
    "help": "Für {place} selbst gibt es keine Messungen. Die Daten stammen von einer Wetterstation in der Nähe. Wählen Sie eine andere zum Vergleich."
  },
  "it": {
    "title": "Stazione meteo",
    "help": "{place} non ha misurazioni proprie. I dati provengono da una stazione meteo vicina. Scegline un'altra per confrontare."
  },
  "es": {
    "title": "Estación meteorológica",
    "help": "{place} no tiene mediciones propias. Los datos proceden de una estación meteorológica cercana. Elige otra para comparar."
  },
  "nl": {
    "title": "Weerstation",
    "help": "{place} heeft zelf geen metingen. De gegevens komen van een weerstation in de buurt. Kies een ander station om te vergelijken."
  },
  "fr": {
    "title": "Station météo",
    "help": "{place} n'a pas de mesures propres. Les données proviennent d'une station météo proche. Choisissez-en une autre pour comparer."
  },
  "pt": {
    "title": "Estação meteorológica",
    "help": "{place} não tem medições próprias. Os dados vêm de uma estação meteorológica próxima. Escolha outra para comparar."
  },
  "ru": {
    "title": "Метеостанция",
    "help": "Для {place} нет собственных измерений. Данные поступают с ближайшей метеостанции. Выберите другую для сравнения."
  }
}
</i18n>
