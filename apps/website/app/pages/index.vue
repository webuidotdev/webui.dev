<script setup lang="ts">
definePageMeta({ layout: 'home' })

const config = useRuntimeConfig()
useHead({ title: 'webui.dev: extended HTML and CSS', titleTemplate: '%s' })
useSeoMeta({
  description: 'A complete web-native UI library: design system, layouts, components, elements, patterns, forms, gestures and WebMCP, built on the latest web platform. Write the HTML you know; the platform does the heavy lifting.',
  ogTitle: 'webui.dev: extended HTML and CSS',
  ogDescription: 'A complete web-native UI library: design system, layouts, components, elements, patterns, forms, gestures and WebMCP, built on the latest web platform.',
  ogUrl: config.public.site.url,
})

const id = useId()

const surfaces = [
  {
    icon: 'layers',
    title: 'Design system',
    text: 'A reset, a classless base that makes native HTML look finished, tokens, depth, layouts and CSS-only components.',
    to: '/design-system/tokens',
  },
  {
    icon: 'package',
    title: 'Elements',
    text: 'Headless custom elements for sheets, popovers, tooltips, selects, carousels and more. Behavior and accessibility; no styles.',
    to: '/elements',
  },
  {
    icon: 'grid',
    title: 'Patterns',
    text: 'Recipes that compose HTML, CSS and elements into real interfaces. Copy them into your project with one command.',
    to: '/patterns',
  },
  {
    icon: 'book',
    title: 'Starters',
    text: 'The recommended HTML boilerplate, then a content site and an installable app shell, in plain HTML, Vite or Nuxt.',
    to: '/boilerplate/starters',
  },
] as const

const principles = [
  { title: 'Extended HTML', text: 'Elements behave like built-ins: attributes, properties, events, invoker commands and forms. They work in plain HTML, with no build.' },
  { title: 'Headless', text: 'Elements ship behavior, state, accessibility and gestures. Every visual node is markup you own, styled by CSS you can replace.' },
  { title: 'Native first', text: 'Popover, dialog, anchor positioning, scroll snap and view transitions do the heavy lifting. Script fills only the gaps.' },
  { title: 'Adaptive', text: 'Mouse, touch, keyboard, switch access and screen readers all come first. Popovers become sheets on phones.' },
  { title: 'Honest tiers', text: 'Every platform feature carries its Baseline status and fallback. A limited API never breaks a core task.' },
  { title: 'Fast', text: 'Elements define themselves lazily and share chunks. Nothing runs per frame, and animations stay on the compositor.' },
]

const layers = [
  { snippet: '/snippets/start-css', title: 'Only the CSS', text: 'Every native element looks finished; add components with a class or an attribute.' },
  { snippet: '/snippets/start-elements', title: 'Add the elements', text: 'The autoloader defines each element the first time its tag appears on the page.' },
  { snippet: '/snippets/start-pattern', title: 'Copy a pattern', text: 'The files land next to your code, ready to change.' },
  { snippet: '/snippets/start-project', title: 'Start a project', text: 'A boilerplate, a content site or an app shell, in plain HTML, Vite or Nuxt.' },
]

// What ships today, counted from the collections.
const { data: counts } = await useAsyncData(
  'home-counts',
  async () => {
    const [elements, patterns] = await Promise.all([queryCollection('elements').count(), queryCollection('patterns').count()])
    return { elements, patterns }
  },
  { default: () => ({ elements: 0, patterns: 0 }) },
)
const shipping = computed(() => {
  const { elements, patterns } = counts.value
  return elements ? `${elements} elements and ${patterns} patterns` : 'The design system is ready; the elements are on their way'
})

// Code highlighted at build time, like every page.
const { data: snippets } = await useAsyncData('home-snippets', () => queryCollection('snippets').all(), { default: () => [] })
const snippet = (path: string) => snippets.value.find((entry) => entry.path === path)
</script>

<template>
  <div class="home">
    <section class="home-hero" aria-labelledby="home-title">
      <div class="home-hero-text">
        <p class="home-eyebrow"><span class="badge" data-tone="accent">Preview</span> {{ shipping }}</p>
        <h1 id="home-title">Extended HTML and CSS</h1>
        <p class="home-lead">
          A complete web-native UI library: design system, layouts, components, elements, patterns, forms, gestures and WebMCP. Write the
          HTML you know; the platform does the heavy lifting, and script fills only the gaps.
        </p>
        <div class="home-actions">
          <NuxtLink to="/getting-started" data-variant="solid" data-size="lg">Get started</NuxtLink>
          <NuxtLink to="/patterns" data-variant="outline" data-size="lg">Browse patterns</NuxtLink>
        </div>
        <div class="home-install">
          <code>npm install webui.dev</code>
          <SiteCopyButton code="npm install webui.dev" label="Copy the install command" />
        </div>
      </div>

      <div class="home-hero-preview" aria-label="A settings panel built only with the design system" role="group">
        <article class="card home-panel" data-variant="floating">
          <header class="home-panel-header">
            <h2 class="home-panel-title">Notifications</h2>
            <span class="badge" data-tone="accent">3 new</span>
          </header>
          <label class="switch-row">Replies and mentions <input type="checkbox" role="switch" checked></label>
          <label class="switch-row">Product updates <input type="checkbox" role="switch"></label>
          <fieldset class="segmented-control">
            <legend>Summary</legend>
            <label><input type="radio" :name="`${id}-summary`" value="daily"> Daily</label>
            <label><input type="radio" :name="`${id}-summary`" value="weekly" checked> Weekly</label>
            <label><input type="radio" :name="`${id}-summary`" value="never"> Never</label>
          </fieldset>
          <div class="field">
            <label :for="`${id}-email`">Send to</label>
            <input :id="`${id}-email`" type="email" autocomplete="email" value="ada@example.com" :aria-describedby="`${id}-email-hint`">
            <small :id="`${id}-email-hint`" data-part="hint">We never share your address.</small>
          </div>
          <footer class="home-panel-actions">
            <button type="button">Cancel</button>
            <button type="button" data-variant="solid">Save</button>
          </footer>
        </article>
        <p class="home-hero-caption">Plain HTML and the design system. Change the accent or the type in the header.</p>
      </div>
    </section>

    <section v-if="counts.elements" class="home-section" aria-labelledby="home-showcase">
      <div class="home-section-head">
        <div>
          <h2 id="home-showcase" class="home-section-title">The elements, live</h2>
          <p class="home-section-lead">
            Native HTML that does more: a sheet you can drag, a popover that turns into a sheet on phones, toasts you can swipe away.
            Each one runs the first demo of its page.
          </p>
        </div>
        <NuxtLink to="/elements" class="home-more">All elements <SiteIcon name="arrow-right" /></NuxtLink>
      </div>
      <ElementShowcase />
    </section>

    <section class="home-section" aria-labelledby="home-surfaces">
      <h2 id="home-surfaces" class="home-section-title">Use one layer or all of them</h2>
      <p class="home-section-lead">One package, <code>webui.dev</code>, holds four independent layers.</p>
      <div class="home-surfaces">
        <article v-for="surface in surfaces" :key="surface.title" class="home-surface">
          <SiteIcon :name="surface.icon" class="home-surface-icon" />
          <h3><NuxtLink :to="surface.to">{{ surface.title }}</NuxtLink></h3>
          <p>{{ surface.text }}</p>
        </article>
      </div>
    </section>

    <section class="home-section" aria-labelledby="home-patterns">
      <div class="home-section-head">
        <div>
          <h2 id="home-patterns" class="home-section-title">Patterns you can copy</h2>
          <p class="home-section-lead">Live and accessible. Each one is a single command away.</p>
        </div>
        <NuxtLink to="/patterns" class="home-more">All patterns <SiteIcon name="arrow-right" /></NuxtLink>
      </div>
      <PatternGrid limit="6" />
    </section>

    <section class="home-section" aria-labelledby="home-principles">
      <h2 id="home-principles" class="home-section-title">Principles</h2>
      <p class="home-section-lead">The platform keeps getting better. The library gets smaller as it does.</p>
      <ul role="list" class="home-principles">
        <li v-for="principle in principles" :key="principle.title">
          <h3>{{ principle.title }}</h3>
          <p>{{ principle.text }}</p>
        </li>
      </ul>
    </section>

    <section class="home-section" aria-labelledby="home-layers">
      <h2 id="home-layers" class="home-section-title">Start small</h2>
      <p class="home-section-lead">Every step works on its own. Take the next one when you need it.</p>
      <ol role="list" class="home-layers">
        <li v-for="layer in layers" :key="layer.title" class="home-layer">
          <div class="home-layer-text">
            <h3>{{ layer.title }}</h3>
            <p>{{ layer.text }}</p>
          </div>
          <ContentRenderer v-if="snippet(layer.snippet)" :value="snippet(layer.snippet)!" class="home-layer-code" />
        </li>
      </ol>
    </section>

    <section class="home-section" aria-labelledby="home-tiers">
      <div class="home-section-head">
        <div>
          <h2 id="home-tiers" class="home-section-title">Honest about support</h2>
          <p class="home-section-lead">Every feature a page relies on shows its tier, its browser versions and its fallback.</p>
        </div>
        <NuxtLink to="/guides/support-policy" class="home-more">Support policy <SiteIcon name="arrow-right" /></NuxtLink>
      </div>
      <TierLegend />
    </section>

    <section class="home-cta" aria-labelledby="home-cta">
      <h2 id="home-cta">Build with the platform</h2>
      <p>Start with the CSS in a minute. Add elements when you need behavior.</p>
      <div class="home-actions">
        <NuxtLink to="/getting-started/installation" data-variant="solid" data-size="lg">Install</NuxtLink>
        <NuxtLink to="/boilerplate" data-variant="ghost" data-size="lg">Read the boilerplate</NuxtLink>
      </div>
    </section>
  </div>
</template>
