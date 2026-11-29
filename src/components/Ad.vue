<template>
  <ins
    class="adsbygoogle"
    data-ad-client="ca-pub-6830849181977374"
    :data-ad-slot="slotId"
    data-ad-format="auto"
    data-full-width-responsive="true"
  />
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { useSettingsStore } from '~/stores/settings';

export default defineComponent({
  name: 'Ad',

  props: {
    slotId: {
      type: String,
      required: true
    }
  },

  setup() {
    const settings = useSettingsStore();

    return { settings };
  },

  mounted() {
    const w = window as any;
    w.adsbygoogle = w.adsbygoogle || [];
    w.adsbygoogle.requestNonPersonalizedAds = this.settings.personalizedAds === true ? 0 : 1;
    w.adsbygoogle.push({});
  }
});
</script>

<style lang="scss" scoped>
ins.adsbygoogle {
  display: block;

  &[data-ad-status='unfilled'] {
    display: none !important;
  }
}
</style>
