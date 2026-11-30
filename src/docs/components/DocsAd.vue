<template>
  <div v-if="visible" class="docs-ad">
    <!-- A fresh ad per page view, like the app pages (which remount per route) -->
    <Ad :key="route.path" slot-id="3216865845" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import Ad from '~/components/Ad.vue';

/**
 * AdSense unit below the "On this page" rail (same unit as the station/place sidebar).
 * Only rendered where the rail is shown (xl and up): an ad in a hidden container has no
 * width, which AdSense rejects. Client-only, so pre-rendered pages and hydration agree.
 */
const route = useRoute();
const visible = ref(false);
let query: MediaQueryList | undefined;
const update = () => (visible.value = !!query?.matches);

onMounted(() => {
  query = window.matchMedia('(min-width: 1200px)');
  update();
  query.addEventListener('change', update);
});
onBeforeUnmount(() => query?.removeEventListener('change', update));
</script>

<style lang="scss">
.docs-ad {
  margin-top: 2rem;
}
</style>
