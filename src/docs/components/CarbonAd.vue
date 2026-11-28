<template>
  <div ref="slot" class="carbon-slot" />
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

/**
 * Carbon Ads in the TOC rail (PLAN.md §10.2): same serve id as the former docs site,
 * refreshed on client-side navigation. Production only.
 */
const slot = ref<HTMLElement>();
const route = useRoute();

function load() {
  if (!import.meta.env.PROD || !slot.value) return;
  const w = window as any;
  if (document.getElementById('carbonads') && w._carbonads?.refresh) {
    w._carbonads.refresh();
    return;
  }
  if (slot.value.querySelector('#_carbonads_js')) return;
  const script = document.createElement('script');
  script.id = '_carbonads_js';
  script.async = true;
  script.src = '//cdn.carbonads.com/carbon.js?serve=CESDK2QN&placement=devmeteostatnet';
  slot.value.appendChild(script);
}

onMounted(load);
watch(() => route.path, load);
</script>

<style lang="scss">
.carbon-slot {
  margin-top: 2rem;
  font-size: 0.75rem;
  line-height: 1.4;

  &:empty {
    display: none;
  }

  #carbonads {
    padding: 0.75rem;
    border: 1px solid var(--ms-border);
    border-radius: var(--ms-radius);
    background: var(--ms-surface);

    a {
      color: var(--ms-muted);
    }
  }

  .carbon-img {
    display: block;
    margin-bottom: 0.5rem;

    img {
      border-radius: 6px;
    }
  }

  .carbon-poweredby {
    display: block;
    margin-top: 0.5rem;
    color: var(--ms-subtle);
    font-size: 0.65rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
}
</style>
