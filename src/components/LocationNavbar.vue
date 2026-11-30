<template>
  <nav ref="navbar" class="subbar location-bar" :aria-label="name">
    <div class="subbar-inner">
      <!-- Location name: back to top -->
      <button type="button" class="location-bar-name" :title="name" @click="scrollTop()">
        <img :src="flagUrl(country)" class="location-bar-flag" alt="" width="20" height="15">
        <h1>{{ name }}</h1>
      </button>
      <!-- Sections, highlighted by the scrollspy -->
      <div ref="tabs" class="subbar-tabs location-bar-tabs">
        <template v-for="(item, index) in items" :key="item.id">
          <!-- Chart sections | climate -->
          <span
            v-if="dividerBefore(Number(index))"
            class="location-bar-divider"
            aria-hidden="true"
          />
          <a class="subbar-tab" :href="`#${item.id}`" @click="scrollTo(item.id, $event)">
            {{ item.title }}
          </a>
        </template>
      </div>
      <!-- Actions of the page (date range), rendered here by the dashboard -->
      <div id="location-bar-actions" class="location-bar-actions" />
    </div>
  </nav>
</template>
<script lang="ts">
import { defineComponent } from 'vue';
import { useI18n } from 'vue-i18n';
import { scrollToElement } from '~/utils/spy';
import { flagUrl } from '~/utils/flags';

export default defineComponent({
  name: 'LocationNavbar',

  props: {
    type: {
      type: String,
      required: true
    },
    id: {
      type: String,
      required: true
    },
    name: {
      type: String,
      required: true
    },
    country: {
      type: String,
      required: true
    }
  },

  setup(): Record<string, any> {
    const { t } = useI18n();

    return { t, flagUrl };
  },

  data(): Record<string, any> {
    return {
      items: [],
      scrollspy: null
    };
  },

  beforeUnmount(): void {
    document.body.removeEventListener('activate.bs.scrollspy', this.revealActiveTab);
    this.scrollspy?.dispose();
  },

  methods: {
    /** Divider between the chart sections and climate (chart view only) */
    dividerBefore(index: number): boolean {
      const items = this.items as Array<{ id: string }>;
      return items[index]?.id === 'climate' && index > 0 && items[index - 1].id !== 'details';
    },

        scrollTo(id: string, event?: Event): void {
      event?.preventDefault();
      scrollToElement(id);
    },

    /** Keep the active tab visible when the tabs scroll horizontally (small screens) */
    revealActiveTab(): void {
      const tabs = this.$refs.tabs as HTMLElement | undefined;
      const active = tabs?.querySelector<HTMLElement>('.active');
      if (!tabs || !active || tabs.scrollWidth <= tabs.clientWidth) return;
      const offset = active.getBoundingClientRect().left - tabs.getBoundingClientRect().left;
      const left = tabs.scrollLeft + offset - (tabs.clientWidth - active.offsetWidth) / 2;
      tabs.scrollTo({ left, behavior: 'smooth' });
    },

    updateItems(): void {
      // Get navbar element
      const navbar = (this.$refs as any)?.navbar;
      // Clear sections list
      this.items = [];
      // Populate sections list
      const sections = document.getElementsByTagName('section');
      Array.from(sections).forEach((section) => {
        if (section.offsetParent !== null) {
          const heading = section.querySelector('h2');
          this.items.push({
            id: section.id,
            title: heading?.innerText || section.dataset.sectionTitle
          });
        }
      });
      // Scrollspy
      if (this.items.length) {
        this.$nextTick(() => {
          this.scrollspy?.dispose();
          this.scrollspy = new this.$bs.ScrollSpy.default(document.body, {
            target: navbar,
            offset: 80
          });
          document.body.removeEventListener('activate.bs.scrollspy', this.revealActiveTab);
          document.body.addEventListener('activate.bs.scrollspy', this.revealActiveTab);
        });
      }
    },

    scrollTop(): void {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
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

// Shared bar styles: src/style/subbar.scss
.location-bar {
  z-index: 1021;

  .subbar-inner {
    gap: 0.75rem;
  }

  &-name {
    display: flex;
    flex-shrink: 1;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
    max-width: 40%;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ms-ink);

    @include media-breakpoint-up(lg) {
      flex-shrink: 0;
      max-width: 280px;
    }

    h1 {
      overflow: hidden;
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
      letter-spacing: -0.01em;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  &-flag {
    flex-shrink: 0;
    width: 20px;
    height: 15px;
    border-radius: 2px;
    box-shadow: 0 0 0 1px rgb(0 0 0 / 8%);
    object-fit: cover;
  }

  // Short divider between name and sections
  &-name::after {
    content: '';
    flex-shrink: 0;
    width: 1px;
    height: 20px;
    margin-left: 0.3rem;
    background: var(--ms-border-strong);
  }

  &-tabs {
    flex: 1;
    overflow-x: auto;
    scrollbar-width: none;
    // Fade out the tabs at the right edge when they overflow
    mask-image: linear-gradient(to right, #000 calc(100% - 1.5rem), transparent);

    &::-webkit-scrollbar {
      display: none;
    }

    @include media-breakpoint-up(lg) {
      mask-image: none;
    }

    // Overlap the bar's bottom border: the scroll container would clip an underline below it
    height: calc(100% + 1px);
    margin-bottom: -1px;

    .subbar-tab.active::after {
      bottom: 0;
    }
  }

  &-actions {
    display: flex;
    flex-shrink: 0;
    gap: 0.5rem;
    align-items: center;

    &:empty {
      display: none;
    }

    // Compact to fit the bar (same height as the docs search)
    :deep(.btn),
    :deep(.station-selector-btn) {
      display: inline-flex;
      align-items: center;
      height: 36px;
      padding: 0 0.75rem;
      font-size: 0.85rem;
    }

    // Place pages: the station picker comes first, whatever order the parts are rendered in
    :deep(.location-bar-station) {
      order: -1;
    }
  }

  &-divider {
    flex-shrink: 0;
    align-self: center;
    width: 1px;
    height: 18px;
    margin: 0 0.35rem;
    background: var(--ms-border-strong);
  }
}
</style>
