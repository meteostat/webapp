<template>
  <div>
    <!-- Navbar -->
    <nav class="navbar navbar-expand-lg navbar-light bg-white">
      <div class="container-fluid">
        <router-link class="navbar-brand d-flex align-items-center p-0" :to="$lp('/')">
          <img
            src="/assets/images/logo.svg"
            class="logo d-inline-block align-text-top"
            width="36"
            height="36"
          />
          <span class="d-none d-lg-inline-block mb-0 ms-2 h4">Meteostat</span>
        </router-link>
        <div class="input-group search ms-lg-3">
          <span class="input-group-text pe-1 border-0">
            <div v-if="loadingResults" class="spinner-border spinner-border-sm" role="status" />
            <icon v-else icon="search" />
          </span>
          <input
            id="search"
            ref="search"
            v-model="term"
            type="text"
            class="search-input form-control border-0"
            :placeholder="t('$searchPlaceholder')"
            autocomplete="off"
            @input="debounce(search, 500, 'search')"
            @keyup.enter="search"
          />
          <span class="input-group-text d-none d-lg-flex border-0">
            <img src="/assets/images/search-hotkey.svg" />
          </span>
          <div v-if="results.places || results.stations" ref="results" class="search-results list-group">
            <div v-if="results.places" class="search-category list-group-item fw-bold">
              {{ t('places') }}
            </div>
            <router-link
              v-for="place in results.places"
              :key="place.id"
              class="search-result list-group-item list-group-item-action"
              :to="$lp(`/place/${place.country.toLowerCase()}/${place.id}`)"
            >
              <img
                :src="flagUrl(place.country)"
                class="country-flag me-2"
              />
              <span class="text-truncate">
                <span>{{ place.name }}</span>
                <small v-if="place.region && (place.country == 'US' || place.country == 'CA')" class="text-muted"
                  >, {{ place.region }}</small
                >
              </span>
            </router-link>
            <div v-if="results.stations" class="search-category list-group-item fw-bold">
              {{ t('stations') }}
            </div>
            <router-link
              v-for="station in results.stations"
              :key="station.id"
              class="search-result list-group-item list-group-item-action"
              :to="$lp(`/station/${station.id}`)"
            >
              <img
                :src="flagUrl(station.country)"
                class="country-flag me-2"
              />
              <span class="text-truncate me-1">
                <span>{{ station.name }}</span>
                <small v-if="station.region" class="text-muted">, {{ station.region }}</small>
              </span>
              <span class="ms-auto text-nowrap">
                <span v-if="!station.active" class="badge bg-secondary me-1">{{ t('archive') }}</span>
                <code class="badge bg-light text-dark border ms-auto">
                  {{ station.id }}
                </code>
              </span>
            </router-link>
          </div>
        </div>
        <button
          class="navbar-toggler ms-2 px-1 border-0"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarNav"
          aria-controls="navbarNav"
          aria-expanded="false"
        >
          <span class="navbar-toggler-icon" />
        </button>
        <div id="navbarNav" ref="navbar-collapse" class="collapse navbar-collapse ms-3 mt-2 mt-lg-0">
          <ul class="navbar-nav">
            <!-- The home route is the empty child of /:locale, so it would count as active on every app page -->
            <router-link class="nav-item" :to="$lp('/')" active-class="" exact-active-class="router-link-active">
              <span class="nav-link">{{ t('home') }}</span>
            </router-link>
            <router-link class="nav-item" :to="$lp('/patrons')">
              <span class="nav-link">{{ t('patrons') }}</span>
            </router-link>
            <router-link class="nav-item" to="/docs">
              <span class="nav-link">{{ t('documentation') }}</span>
            </router-link>
          </ul>
          <div class="d-flex ms-auto mt-2 mt-lg-0">
            <router-link
              :class="{
                'btn-light': $route.name !== 'Donate',
                'btn-danger': $route.name === 'Donate'
              }"
              class="btn me-2"
              :to="$lp('/donate')"
            >
              <icon :icon="['fas', 'heart']" class="me-1" :class="{ 'text-danger': $route.name !== 'Donate' }" />
              {{ t('donation') }}
            </router-link>
            <a
              v-if="!englishOnly"
              class="btn btn-light"
              data-bs-toggle="offcanvas"
              data-bs-target="#settingsSidebar"
              aria-controls="settingsSidebar"
              tabindex="0"
            >
              <icon :icon="['fas', 'cog']" class="text-secondary me-1" />
              {{ t('settings') }}
            </a>
          </div>
        </div>
      </div>
    </nav>

    <!-- Settings -->
    <div id="settingsSidebar" class="offcanvas offcanvas-end" tabindex="-1">
      <Settings v-if="showSettings" @change="settingsChanged = true" />
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, defineAsyncComponent, computed } from 'vue';
import { useRoute } from 'vue-router';
import { isEnglishOnlyPath } from '~/i18n/path';
import { flagUrl } from '~/utils/flags';
import { useI18n } from 'vue-i18n';
import DebounceMixin from './Debounce.mixin';

/**
 * Async Components
 */
const Settings = defineAsyncComponent(() => import('./Settings.vue'));

export default defineComponent({
  name: 'Navbar',

  components: {
    Settings
  },

  mixins: [DebounceMixin],

  setup(): Record<string, any> {
    const { t } = useI18n();
    const route = useRoute();
    const englishOnly = computed(() => isEnglishOnlyPath(route.path));

    return { t, englishOnly, flagUrl };
  },

  data(): Record<string, any> {
    return {
      term: null,
      loadingResults: false,
      results: {},
      activeResult: null,
      showSettings: false,
      settingsChanged: false
    };
  },

  watch: {
    $route(): void {
      this.clearSearch();
    }
  },

  mounted(this: any): void {
    // Close navbar on router navigation
    this.$router.beforeEach(() => {
      const navbar = this.$refs['navbar-collapse'] as HTMLElement;
      const collapse = this.$bs.Collapse.default.getInstance(navbar);
      collapse?.hide();
    });
    // Show settings sidebar
    document.getElementById('settingsSidebar')?.addEventListener('show.bs.offcanvas', () => {
      this.showSettings = true;
    });
    // Reload content after change in settings
    document.getElementById('settingsSidebar')?.addEventListener('hide.bs.offcanvas', () => {
      if (this.settingsChanged) {
        this.$router.go(0);
      }
    });
    // Register search hot key
    document.addEventListener('keydown', (e) => {
      if (e.key === '/') {
        e.preventDefault();
        (this.$refs as any).search.focus();
      }
    });
    // Clear search on click
    document.addEventListener('click', (event) =>
      (event?.target as HTMLElement).id === 'search' ? null : this.clearSearch()
    );
    // Handle search results focus
    document.addEventListener('keydown', (e) => {
      if (
        (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
        ['search-result', 'search-input'].some((r) => document.activeElement?.classList.contains(r))
      ) {
        e.preventDefault();
        const results = (this.$refs as any).results.getElementsByTagName('a');
        if (e.key === 'ArrowDown' && document.activeElement?.classList.contains('search-input')) {
          results[0].focus();
        } else if (e.key === 'ArrowDown') {
          const activeIndex = Array.from(results).findIndex((item) => item === document.activeElement);
          if (activeIndex === results.length - 1) {
            results[0].focus();
          } else {
            results[activeIndex + 1].focus();
          }
        } else if (e.key === 'ArrowUp') {
          const activeIndex = Array.from(results).findIndex((item) => item === document.activeElement);
          if (activeIndex === 0) {
            results[results.length - 1].focus();
          } else {
            results[activeIndex - 1].focus();
          }
        }
      }
    });
  },

  methods: {
    async search(this: any): Promise<void> {
      if (this.term.length > 2) {
        this.loadingResults = true;
        await fetch(`${this.$api}/app/autocomplete?q=${this.term}&lang=${this.$locale}`)
          .then((response) => response.json())
          .then((data) => (this.results = data.data))
          .then(() => (this.loadingResults = false));
        window._paq?.push(['trackSiteSearch', this.term, false, false]);
      } else {
        this.results = {};
      }
    },

    clearSearch(this: any): void {
      this.term = null;
      this.results = {};
    }
  }
});
</script>

<style lang="scss" scoped>
@import '~/style/variables';
@import 'bootstrap/scss/functions';
@import 'bootstrap/scss/variables';
@import 'bootstrap/scss/mixins';

.navbar {
  border-bottom: 1px solid $gray-200;

  .search {
    flex: 1;
    max-width: 420px;
    border-radius: 0.25rem;

    @include media-breakpoint-down(md) {
      position: static;
    }

    @include media-breakpoint-up(sm) {
      min-width: 320px;
    }

    &:focus-within {
      box-shadow: 0 0 0 0.25rem rgb(6 120 190 / 25%);

      .input-group-text,
      .form-control,
      .form-control:focus {
        background: $white;
        box-shadow: none;
      }
    }

    .input-group-text,
    .form-control {
      background: $gray-200;

      @include media-breakpoint-down(lg) {
        border-top-right-radius: 0.25rem !important;
        border-bottom-right-radius: 0.25rem !important;
      }
    }

    .search-results {
      width: 100%;
      position: absolute;
      top: 42px;
      left: 0;
      z-index: 9999;

      @include media-breakpoint-down(md) {
        top: 55px;
        margin-left: 0 !important;
        border-radius: 0 !important;

        .list-group-item {
          border-left: 0;
          border-right: 0;
        }
      }

      @include media-breakpoint-up(lg) {
        border-radius: $border-radius-lg !important;
      }

      .search-category {
        font-size: 75%;
        text-transform: uppercase;
        background: $light;
      }

      .search-result {
        color: $dark;
        width: 100%;
        padding: 7px 10px;
        display: flex;
        align-items: center;

        .country-flag {
          width: 16px;
        }
      }
    }
  }

  .nav-item.router-link-active {
    @include media-breakpoint-down(md) {
      margin-left: calc(-1.7rem - 1px);
      padding-left: calc(1.7rem - 2px);
      border-left: 2px solid $primary;
    }

    @include media-breakpoint-up(lg) {
      margin-bottom: calc(-0.5rem - 1px);
      border-bottom: 2px solid $primary;
    }
  }
}
</style>

<i18n>
{
  "en": {
    "$searchPlaceholder": "Station or Place",
    "places": "Places",
    "stations": "Weather Stations"
  },
  "de": {
    "$searchPlaceholder": "Wetterstation oder Ort",
    "places": "Orte",
    "stations": "Wetterstationen"
  },
  "it": {
    "$searchPlaceholder": "Stazione o luogo",
    "places": "Luoghi",
    "stations": "Stazioni meteo"
  },
  "es": {
    "$searchPlaceholder": "Estación o lugar",
    "places": "Lugares",
    "stations": "Estaciones meteorológicas"
  },
  "nl": {
    "$searchPlaceholder": "Station of plaats",
    "places": "Plaatsen",
    "stations": "Weerstations"
  },
  "fr": {
    "$searchPlaceholder": "Station ou lieu",
    "places": "Lieux",
    "stations": "Stations météo"
  },
  "pt": {
    "$searchPlaceholder": "Estação ou local",
    "places": "Locais",
    "stations": "Estações meteorológicas"
  },
  "ru": {
    "$searchPlaceholder": "Станция или место",
    "places": "Места",
    "stations": "Метеостанции"
  }
}
</i18n>
