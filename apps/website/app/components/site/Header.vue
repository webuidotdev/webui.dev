<script setup lang="ts">
// The sticky header: the navigation drawer button (below 64rem), the name, primary sections,
// search (⌘K or Ctrl+K, and /), the accent and type, and the color scheme.
defineProps<{ drawer?: 'docs' | 'home' }>()

const route = useRoute()
const config = useAppConfig()

const sections = [
  { title: 'Docs', path: '/getting-started', match: ['/getting-started', '/guides', '/frameworks', '/boilerplate'] },
  { title: 'Method', path: '/method', match: ['/method'] },
  { title: 'Elements', path: '/elements', match: ['/elements'] },
  { title: 'Patterns', path: '/patterns', match: ['/patterns'] },
  { title: 'Design system', path: '/design-system', match: ['/design-system'] },
]
const current = (match: string[]) => match.some((base) => route.path === base || route.path.startsWith(`${base}/`))

const { keys, label } = useSearchShortcut()
</script>

<template>
  <header class="site-header navbar" data-sticky :data-drawer="drawer">
    <div class="site-header-bar">
      <button
        type="button"
        class="site-header-menu"
        data-variant="ghost"
        data-icon-only
        popovertarget="site-nav"
        aria-label="Menu"
      >
        <SiteIcon name="menu" />
      </button>

      <NuxtLink to="/" class="site-logo" aria-label="webui.dev home">
        <span class="site-logo-mark" aria-hidden="true" />
        <span>webui</span>
      </NuxtLink>

      <nav class="site-header-nav" aria-label="Sections">
        <ul role="list">
          <li v-for="section in sections" :key="section.path">
            <NuxtLink :to="section.path" :aria-current="current(section.match) ? 'page' : undefined">
              {{ section.title }}
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <div class="site-header-actions">
        <button
          type="button"
          class="search-trigger"
          commandfor="search"
          command="show-modal"
          aria-haspopup="dialog"
          :aria-keyshortcuts="keys"
          data-tool-name="open-search"
          data-tool-description="Open the documentation search"
        >
          <SiteIcon name="search" />
          <span class="search-trigger-label">Search</span>
          <kbd v-if="label" class="search-trigger-keys" aria-hidden="true">{{ label }}</kbd>
        </button>
        <SiteAccentPicker />
        <SiteSchemeToggle />
        <a
          :href="config.site.repository"
          class="site-header-link"
          data-variant="ghost"
          data-icon-only
          aria-label="Source code on GitHub"
          data-hint="Source code"
        >
          <SiteIcon name="repository" />
        </a>
      </div>
    </div>
  </header>
</template>
