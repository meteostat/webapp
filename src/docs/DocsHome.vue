<template>
  <div class="docs-home">
    <!-- Hero -->
    <section class="home-hero">
      <div class="home-hero-inner">
        <div class="home-hero-copy">
          <span class="home-eyebrow">Meteostat Documentation</span>
          <h1>Open weather and climate data, built for developers</h1>
          <p class="home-lead">
            Access decades of observations from thousands of weather stations worldwide. Analyse them with Pandas, query
            them from your terminal, download complete datasets or call a JSON API.
          </p>
          <div class="home-actions">
            <router-link to="/docs/overview" class="home-btn primary">
              Get started
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                stroke-width="2.25"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </router-link>
            <button type="button" class="home-btn ghost" @click="openSearch">
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              Search the docs
            </button>
          </div>
        </div>

        <div class="home-code" aria-label="Example: fetch daily data with Meteostat Python">
          <div class="home-code-bar">
            <span class="dot" /><span class="dot" /><span class="dot" />
            <span class="home-code-title">quickstart.py</span>
          </div>
          <pre><code><span class="c"># pip install meteostat</span>
<span class="k">from</span> datetime <span class="k">import</span> date
<span class="k">import</span> meteostat <span class="k">as</span> ms

<span class="c"># Frankfurt, Germany</span>
point = ms.<span class="f">Point</span>(<span class="n">50.1155</span>, <span class="n">8.6842</span>, <span class="n">113</span>)
stations = ms.stations.<span class="f">nearby</span>(point, limit=<span class="n">4</span>)

ts = ms.<span class="f">daily</span>(stations, <span class="f">date</span>(<span class="n">2024</span>, <span class="n">1</span>, <span class="n">1</span>), <span class="f">date</span>(<span class="n">2024</span>, <span class="n">12</span>, <span class="n">31</span>))
df = ms.<span class="f">interpolate</span>(ts, point).<span class="f">fetch</span>()

<span class="f">print</span>(df[[<span class="s">'tmin'</span>, <span class="s">'temp'</span>, <span class="s">'tmax'</span>]])</code></pre>
        </div>
      </div>
    </section>

    <!-- Products -->
    <section class="home-section">
      <div class="home-section-head">
        <h2>Choose your interface</h2>
        <p>Every interface is built on the same open datasets. Pick the one that fits your workflow.</p>
      </div>
      <div class="home-grid">
        <router-link v-for="card in cards" :key="card.to" :to="card.to" class="home-card">
          <span class="home-card-icon" :style="{ '--tint': card.tint }" v-html="card.icon" />
          <span class="home-card-title">{{ card.title }}</span>
          <span class="home-card-text">{{ card.text }}</span>
          <span class="home-card-link">
            {{ card.cta }}
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              stroke-width="2.25"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        </router-link>
      </div>
    </section>

    <!-- Architecture -->
    <section class="home-section home-stack">
      <div class="home-section-head">
        <h2>How it fits together</h2>
        <p>
          <router-link to="/docs/python">Meteostat Python</router-link> is the core: the
          <router-link to="/docs/api">API</router-link> and the <router-link to="/docs/cli">CLI</router-link> are built
          on top of it, and it reads the <router-link to="/docs/data">Datasets</router-link>, which you can also
          download directly.
        </p>
      </div>
      <div
        class="stack-diagram"
        role="img"
        aria-label="The API and the CLI are built on Meteostat Python, which reads the Meteostat Datasets"
      >
        <div class="stack-row">
          <router-link to="/docs/api" class="stack-node">
            <strong>JSON API</strong>
            <small>HTTP access via RapidAPI</small>
          </router-link>
          <router-link to="/docs/cli" class="stack-node">
            <strong>CLI</strong>
            <small>Query data from your terminal</small>
          </router-link>
        </div>
        <div class="stack-arrows" aria-hidden="true"><span /><span /></div>
        <router-link to="/docs/python" class="stack-node core">
          <strong>Meteostat Python</strong>
          <small>Analyse data with Pandas</small>
        </router-link>
        <div class="stack-arrows single" aria-hidden="true">
          <span />
        </div>
        <router-link to="/docs/data" class="stack-node data">
          <strong>Meteostat Datasets</strong>
          <small>Hourly, daily and monthly data dumps</small>
        </router-link>
      </div>
    </section>

    <!-- Examples -->
    <section v-if="examples.length" class="home-section">
      <div class="home-section-head with-link">
        <div>
          <h2>Learn by example</h2>
          <p>Complete, runnable guides that solve a real task with Meteostat.</p>
        </div>
        <router-link to="/docs/examples" class="home-more">
          All examples
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="2.25"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </router-link>
      </div>
      <div class="home-recipes">
        <router-link v-for="example in examples" :key="example.route" :to="example.route" class="home-recipe">
          <span class="home-recipe-meta">Example</span>
          <span class="home-recipe-title">{{ example.heading }}</span>
          <span class="home-recipe-text">{{ example.description }}</span>
        </router-link>
      </div>
    </section>

    <!-- Help -->
    <section class="home-section home-help">
      <div class="help-card">
        <div>
          <h2>Need a hand?</h2>
          <p>Ask the community on Stack Overflow, open an issue on GitHub, or get in touch with the Meteostat team.</p>
        </div>
        <div class="help-links">
          <a href="https://stackoverflow.com/questions/tagged/meteostat" target="_blank" rel="noopener noreferrer"
            >Stack Overflow</a
          >
          <a href="https://github.com/meteostat" target="_blank" rel="noopener noreferrer">GitHub</a>
          <router-link to="/docs/faq">FAQ</router-link>
          <router-link :to="$lp('/support')">Support</router-link>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import manifest from 'virtual:content/docs';
import { useContentHead } from './head';
import { OPEN_SEARCH } from './components/search';

const openSearch = () => window.dispatchEvent(new Event(OPEN_SEARCH));

const icon = (d: string) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const cards = [
  {
    title: 'Python Library',
    text: 'Fetch, interpolate and analyse time series with Pandas.',
    to: '/docs/python',
    cta: 'Read the guide',
    tint: '#0678be',
    icon: icon(
      '<path d="M12 3c-3 0-4 1.3-4 3v2h4M12 21c3 0 4-1.3 4-3v-2h-4"/><path d="M8 8H6c-1.7 0-3 1-3 4s1.3 4 3 4h2v-2.5C8 12 9 11 10.5 11h3c1.5 0 2.5-1 2.5-2.5V6"/><path d="M16 16h2c1.7 0 3-1 3-4s-1.3-4-3-4h-2"/>'
    )
  },
  {
    title: 'Command Line',
    text: 'Query stations and time series straight from your terminal.',
    to: '/docs/cli',
    cta: 'Install the CLI',
    tint: '#0f8a5f',
    icon: icon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M13 15h4"/>')
  },
  {
    title: 'Datasets',
    text: 'Download complete hourly, daily and monthly data dumps.',
    to: '/docs/data',
    cta: 'Browse datasets',
    tint: '#7c4dcc',
    icon: icon(
      '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>'
    )
  },
  {
    title: 'JSON API',
    text: 'Request station and point data over HTTP, incl. an MCP server.',
    to: '/docs/api',
    cta: 'Explore the API',
    tint: '#c2410c',
    icon: icon('<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 4l-4 16"/>')
  },
  {
    title: 'Examples',
    text: 'Complete guides, from provider-specific downloads to animated maps.',
    to: '/docs/examples',
    cta: 'Browse examples',
    tint: '#b26a00',
    icon: icon('<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>')
  },
  {
    title: 'AI & Agents',
    text: 'Use Meteostat from AI agents via the CLI skill, MCP or Context7.',
    to: '/docs/ai',
    cta: 'Connect your agent',
    tint: '#0e7490',
    icon: icon(
      '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 10h4v4h-4z"/>'
    )
  }
];

// Every example page (the section's landing page excluded), in sidebar order
const examples = computed(() => {
  const section = manifest.sections.find((s) => s.id === 'examplesSidebar');
  return Object.values(manifest.docs).filter((d) => d.section === 'examplesSidebar' && d.route !== section?.route);
});

useContentHead(
  computed(() => ({
    title: 'Documentation | Meteostat',
    description:
      'Documentation for Meteostat: open weather and climate data via Python, the command line, bulk datasets and a JSON API.',
    path: '/docs'
  }))
);
</script>

<style lang="scss">
@import '~/style/variables';
@import 'bootstrap/scss/functions';
@import 'bootstrap/scss/variables';
@import 'bootstrap/scss/mixins';

.docs-home {
  padding-bottom: 4rem;

  h2 {
    margin: 0;
    color: var(--ms-ink);
    font-size: 1.6rem;
    font-weight: 700;
    letter-spacing: -0.02em;
  }
}

/* Hero ---------------------------------------------------------------------- */
.home-hero {
  position: relative;
  overflow: hidden;
  border-bottom: 1px solid var(--ms-border);
  background:
    radial-gradient(1000px 420px at 85% -10%, rgba($primary, 0.13), transparent 60%),
    radial-gradient(700px 360px at -10% 110%, rgba(#7c4dcc, 0.07), transparent 60%),
    linear-gradient(180deg, #f7fafd, #fff);

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 1px 1px, rgba(15, 27, 45, 0.08) 1px, transparent 0) 0 0 / 22px 22px;
    mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.7), transparent 85%);
    pointer-events: none;
  }

  &-inner {
    position: relative;
    display: grid;
    gap: 3rem;
    align-items: center;
    max-width: 1200px;
    margin: 0 auto;
    padding: 4rem 1.5rem 4.5rem;

    @include media-breakpoint-up(lg) {
      grid-template-columns: 1.05fr 1fr;
      padding: 5.5rem 2rem 6rem;
    }
  }

  h1 {
    margin: 0.9rem 0 1.1rem;
    color: var(--ms-ink);
    font-size: clamp(2.1rem, 4.4vw, 3.1rem);
    font-weight: 700;
    letter-spacing: -0.022em;
    line-height: 1.12;
  }
}

.home-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.25rem 0.75rem;
  border: 1px solid rgba($primary, 0.25);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.7);
  color: $primary;
  font-size: 0.8rem;
  font-weight: 650;

  &::before {
    content: '';
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: $primary;
    box-shadow: 0 0 0 3px rgba($primary, 0.2);
  }
}

.home-lead {
  max-width: 34rem;
  margin: 0;
  color: var(--ms-muted);
  font-size: 1.125rem;
  line-height: 1.65;
}

.home-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 2rem;
}

.home-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  height: 44px;
  padding: 0 1.25rem;
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 0.95rem;
  font-weight: 600;
  transition: all 0.15s;

  &.primary {
    background: $primary;
    color: #fff;
    box-shadow: 0 8px 20px -8px rgba($primary, 0.7);

    &:hover {
      background: darken($primary, 6%);
      transform: translateY(-1px);
    }
  }

  &.ghost {
    border-color: var(--ms-border-strong);
    background: #fff;
    color: var(--ms-ink);

    &:hover {
      border-color: $primary;
      color: $primary;
    }
  }
}

.home-code {
  overflow: hidden;
  border: 1px solid #1f2c46;
  border-radius: 14px;
  background: var(--ms-code-bg);
  box-shadow:
    0 30px 60px -20px rgba(15, 27, 45, 0.45),
    0 0 0 1px rgba(255, 255, 255, 0.04) inset;
  transform: perspective(1400px) rotateY(-4deg) rotateX(2deg);

  @include media-breakpoint-down(lg) {
    transform: none;
  }

  &-bar {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.7rem 1rem;
    border-bottom: 1px solid #1f2c46;
    background: var(--ms-code-header);

    .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #33415c;
    }
  }

  &-title {
    margin-left: 0.5rem;
    color: #9fb0c8;
    font-family: var(--ms-mono);
    font-size: 0.75rem;
  }

  pre {
    margin: 0;
    padding: 1.25rem 1.4rem;
    overflow-x: auto;
    color: #e1e8f2;
    font-family: var(--ms-mono);
    font-size: 0.82rem;
    line-height: 1.75;
  }

  .c {
    color: #7d8ca3;
  }

  .k {
    color: #ff7b72;
  }

  .f {
    color: #d2a8ff;
  }

  .n {
    color: #79c0ff;
  }

  .s {
    color: #a5d6ff;
  }
}

/* Sections ------------------------------------------------------------------- */
.home-section {
  max-width: 1200px;
  margin: 0 auto;
  padding: 4rem 1.5rem 0;

  @include media-breakpoint-up(lg) {
    padding: 5rem 2rem 0;
  }

  &-head {
    max-width: 40rem;
    margin-bottom: 2rem;

    p {
      margin: 0.5rem 0 0;
      color: var(--ms-muted);
      font-size: 1.05rem;

      a {
        color: $primary;
        font-weight: 500;
      }
    }

    &.with-link {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;
      max-width: none;
    }
  }
}

.home-more {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: $primary;
  font-weight: 600;
  white-space: nowrap;
}

.home-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1rem;
}

.home-card {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 1.5rem;
  border: 1px solid var(--ms-border);
  border-radius: 16px;
  background: #fff;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;

  &:hover {
    border-color: rgba($primary, 0.4);
    box-shadow: 0 16px 32px -16px rgba(15, 27, 45, 0.22);
    transform: translateY(-2px);

    .home-card-link {
      gap: 0.55rem;
    }
  }

  &-icon {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin-bottom: 0.75rem;
    border-radius: 12px;
    background: color-mix(in srgb, var(--tint) 10%, white);
    color: var(--tint);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tint) 18%, transparent);
  }

  &-title {
    color: var(--ms-ink);
    font-size: 1.05rem;
    font-weight: 650;
  }

  &-text {
    color: var(--ms-muted);
    font-size: 0.92rem;
    line-height: 1.55;
  }

  &-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    margin-top: auto;
    padding-top: 0.9rem;
    color: $primary;
    font-size: 0.875rem;
    font-weight: 600;
    transition: gap 0.15s;
  }
}

/* Stack diagram ---------------------------------------------------------------- */
.stack-diagram {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 2.5rem 1rem;
  border: 1px solid var(--ms-border);
  border-radius: 18px;
  background:
    radial-gradient(circle at 1px 1px, rgba(15, 27, 45, 0.07) 1px, transparent 0) 0 0 / 18px 18px,
    #fbfcfe;
}

.stack-row {
  display: flex;
  gap: 1.5rem;

  @include media-breakpoint-up(md) {
    gap: 6rem;
  }

  // Phones: both nodes share the row instead of overflowing it
  @include media-breakpoint-down(sm) {
    gap: 0.75rem;
    width: 100%;

    .stack-node {
      flex: 1 1 0;
      min-width: 0;
      padding: 0.8rem 0.6rem;
    }
  }
}

.stack-node {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 190px;
  padding: 0.9rem 1.4rem;
  border: 1px solid var(--ms-border-strong);
  border-radius: 12px;
  background: #fff;
  box-shadow: var(--ms-shadow-sm);
  text-align: center;
  transition: all 0.15s;

  strong {
    color: var(--ms-ink);
    font-size: 0.95rem;
  }

  small {
    color: var(--ms-muted);
    font-size: 0.78rem;
  }

  &:hover {
    border-color: $primary;
    box-shadow: var(--ms-shadow);
  }

  &.core {
    min-width: 260px;
    border-color: rgba($primary, 0.5);
    background: linear-gradient(180deg, #f3f9fe, #fff);
    box-shadow: 0 10px 24px -12px rgba($primary, 0.45);

    strong {
      color: $primary;
    }
  }

  &.data {
    border-style: dashed;
  }
}

.stack-arrows {
  display: flex;
  gap: 9rem;
  height: 44px;

  @include media-breakpoint-down(md) {
    gap: 6rem;
  }

  // Phones: one arrow under the center of each node
  @include media-breakpoint-down(sm) {
    justify-content: space-around;
    gap: 0;
    width: 100%;

    &.single {
      justify-content: center;
    }
  }

  span {
    position: relative;
    width: 2px;
    background: linear-gradient(var(--ms-border-strong), $primary);

    &::after {
      content: '';
      position: absolute;
      bottom: -1px;
      left: 50%;
      width: 8px;
      height: 8px;
      border-right: 2px solid $primary;
      border-bottom: 2px solid $primary;
      transform: translateX(-50%) rotate(45deg);
    }
  }
}

/* Recipes ---------------------------------------------------------------------- */
.home-recipes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1rem;
}

.home-recipe {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 1.35rem 1.5rem;
  border: 1px solid var(--ms-border);
  border-radius: 16px;
  background: linear-gradient(180deg, #fffdf8, #fff);
  transition: all 0.15s;

  &:hover {
    border-color: rgba(#b26a00, 0.4);
    box-shadow: 0 16px 32px -16px rgba(15, 27, 45, 0.22);
    transform: translateY(-2px);
  }

  &-meta {
    color: #b26a00;
    font-size: 0.78rem;
    font-weight: 600;
  }

  &-title {
    color: var(--ms-ink);
    font-size: 1.05rem;
    font-weight: 650;
    line-height: 1.35;
  }

  &-text {
    display: -webkit-box;
    overflow: hidden;
    color: var(--ms-muted);
    font-size: 0.9rem;
    line-height: 1.55;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
}

/* Help ---------------------------------------------------------------------------- */
.help-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  padding: 2rem 2.25rem;
  border-radius: 18px;
  background: linear-gradient(135deg, #0b2a45, #0678be);
  color: #fff;

  h2 {
    color: #fff !important;
    font-size: 1.35rem !important;
  }

  p {
    max-width: 36rem;
    margin: 0.4rem 0 0;
    color: rgba(255, 255, 255, 0.8);
  }
}

.help-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;

  a {
    padding: 0.5rem 1rem;
    border: 1px solid rgba(255, 255, 255, 0.25);
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.08);
    color: #fff;
    font-size: 0.9rem;
    font-weight: 550;
    transition: background 0.15s;

    &:hover {
      background: rgba(255, 255, 255, 0.18);
    }
  }
}
</style>
