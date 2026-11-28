<template>
  <div class="docs-shell" :class="{ 'is-home': isHome }">
    <a class="skip-link" href="#docs-content">Skip to content</a>

    <DocsBar :active-section="section?.id" @menu="drawer = true" @search="openSearch" />

    <div class="docs-frame">
      <aside v-if="section" class="docs-sidebar" aria-label="Documentation">
        <DocsSidebar :section="section" />
      </aside>
      <div id="docs-content" class="docs-main">
        <router-view />
      </div>
    </div>

    <!-- Mobile navigation -->
    <Transition name="drawer">
      <div v-if="drawer" class="docs-drawer" role="dialog" aria-modal="true" aria-label="Documentation menu">
        <div class="docs-drawer-backdrop" @click="drawer = false" />
        <nav class="docs-drawer-panel">
          <div class="docs-drawer-header">
            <span class="fw-semibold">Documentation</span>
            <button type="button" class="btn-close" aria-label="Close menu" @click="drawer = false" />
          </div>
          <div class="docs-drawer-sections">
            <router-link to="/docs" class="docs-drawer-section" :class="{ active: isHome }">
              Documentation
            </router-link>
            <router-link
              v-for="s in manifest.sections"
              :key="s.id"
              :to="s.route"
              class="docs-drawer-section"
              :class="{ active: s.id === section?.id }"
            >
              {{ s.label }}
            </router-link>
          </div>
          <DocsSidebar v-if="section" :section="section" />
        </nav>
      </div>
    </Transition>

    <DocsSearch v-model:open="searchOpen" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import manifest from 'virtual:content/docs';
import DocsBar from './components/DocsBar.vue';
import DocsSidebar from './components/DocsSidebar.vue';
import DocsSearch from './components/DocsSearch.vue';
import { OPEN_SEARCH } from './components/search';
import './style/prose.scss';

const route = useRoute();
const drawer = ref(false);
const searchOpen = ref(false);

const isHome = computed(() => route.name === 'DocsHome');
const section = computed(() => {
  const doc = manifest.docs[route.path.replace(/\/+$/, '')];
  return doc ? manifest.sections.find((s) => s.id === doc.section) : undefined;
});

watch(
  () => route.path,
  () => (drawer.value = false)
);

const openSearch = () => (searchOpen.value = true);

function onKey(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    searchOpen.value = !searchOpen.value;
  }
  if (e.key === 'Escape') drawer.value = false;
}

/** Context7 widget (PLAN.md §10.2): only on docs pages */
function loadContext7() {
  if (document.getElementById('context7-widget')) return;
  const script = document.createElement('script');
  script.id = 'context7-widget';
  script.src = 'https://context7.com/widget.js';
  script.async = true;
  script.dataset.library = '/websites/dev_meteostat_net';
  script.dataset.color = '#0678be';
  script.dataset.position = 'bottom-right';
  document.body.appendChild(script);
}

onMounted(() => {
  window.addEventListener('keydown', onKey);
  window.addEventListener(OPEN_SEARCH, openSearch);
  if (import.meta.env.PROD) loadContext7();
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey);
  window.removeEventListener(OPEN_SEARCH, openSearch);
});
</script>

<style lang="scss">
@import '~/style/variables';
@import 'bootstrap/scss/functions';
@import 'bootstrap/scss/variables';
@import 'bootstrap/scss/mixins';

$bar-height: 52px;

.docs-shell {
  --docs-bar-height: var(--subbar-height);
  min-height: calc(100vh - 60px);
  background: #fff;

  .skip-link {
    position: absolute;
    left: -9999px;
    z-index: 1100;

    &:focus {
      left: 1rem;
      top: 1rem;
      padding: 0.5rem 1rem;
      border-radius: 6px;
      background: $primary;
      color: #fff;
    }
  }
}

.docs-frame {
  display: flex;
  max-width: 1480px;
  margin: 0 auto;

  // The docs home has no sidebar: its full-bleed hero spans the viewport, sections center themselves
  .is-home & {
    max-width: none;
  }
}

.docs-sidebar {
  position: sticky;
  top: $bar-height;
  display: none;
  width: 284px;
  height: calc(100vh - #{$bar-height});
  flex: none;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-right: 1px solid var(--ms-border);
  scrollbar-width: thin;
  scrollbar-color: var(--ms-border-strong) transparent;

  @include media-breakpoint-up(lg) {
    display: block;
  }
}

.docs-main {
  min-width: 0;
  flex: 1;
}

/* Mobile drawer ------------------------------------------------------------- */
.docs-drawer {
  position: fixed;
  inset: 0;
  z-index: 1060;

  &-backdrop {
    position: absolute;
    inset: 0;
    background: rgba(15, 27, 45, 0.35);
    backdrop-filter: blur(2px);
  }

  &-panel {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: min(320px, 86vw);
    overflow-y: auto;
    background: #fff;
    box-shadow: 0 0 40px rgba(15, 27, 45, 0.25);
  }

  &-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--ms-border);
  }

  &-sections {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--ms-border);
  }

  &-section {
    padding: 0.3rem 0.75rem;
    border: 1px solid var(--ms-border);
    border-radius: 999px;
    color: var(--ms-text);
    font-size: 0.85rem;
    font-weight: 500;

    &.active {
      border-color: $primary;
      background: rgba(var(--ms-primary-rgb), 0.08);
      color: $primary;
    }
  }
}

.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 0.2s;

  .docs-drawer-panel {
    transition: transform 0.2s ease-out;
  }
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;

  .docs-drawer-panel {
    transform: translateX(-100%);
  }
}
</style>
