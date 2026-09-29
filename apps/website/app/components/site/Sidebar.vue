<script setup lang="ts">
// Documentation navigation. One element, two presentations (plan §7.1): a popover drawer below
// 64rem, opened by the header's menu button, and a sticky sidebar from 64rem, where CSS overrides
// the popover styles. Without popover support it simply stays in the page.
const { data: groups } = await useSiteNavigation()
const config = useAppConfig()
const route = useRoute()
const nav = useTemplateRef('nav')
const scroller = useTemplateRef('scroller')

function hide() {
  if (nav.value?.matches(':popover-open')) nav.value.hidePopover()
}

/** Keeps the current page's link in view without scrolling the page itself. */
function revealCurrent() {
  const link = scroller.value?.querySelector<HTMLElement>('[aria-current="page"]')
  const box = scroller.value
  if (!link || !box) return
  const top = link.offsetTop - box.offsetTop
  if (top < box.scrollTop || top + link.offsetHeight > box.scrollTop + box.clientHeight) {
    box.scrollTop = top - box.clientHeight / 3
  }
}

function onToggle(event: Event) {
  if ((event as ToggleEvent).newState !== 'open') return
  revealCurrent()
  // Focus the current page, so keyboard users continue from where they are.
  nextTick(() => nav.value?.querySelector<HTMLElement>('[aria-current="page"], a')?.focus())
}

watch(() => route.path, () => {
  hide()
  nextTick(revealCurrent)
})

onMounted(() => {
  revealCurrent()
  // From 64rem the drawer is the sidebar; a drawer left open while widening the window closes.
  const wide = matchMedia('(width >= 64rem)')
  wide.addEventListener('change', (event) => event.matches && hide())
})
</script>

<template>
  <nav id="site-nav" ref="nav" class="site-nav" popover aria-label="Documentation" @toggle="onToggle">
    <div class="site-nav-head">
      <NuxtLink to="/" class="site-logo" aria-label="webui.dev home">
        <span class="site-logo-mark" aria-hidden="true" />
        <span>webui</span>
      </NuxtLink>
      <button
        type="button"
        class="site-nav-close"
        data-variant="ghost"
        data-icon-only
        popovertarget="site-nav"
        popovertargetaction="hide"
        aria-label="Close menu"
      >
        <SiteIcon name="close" />
      </button>
    </div>
    <div ref="scroller" class="site-nav-scroller">
      <div v-for="group in groups" :key="group.title" class="nav-group">
        <p :id="`nav-${group.title.toLowerCase().replaceAll(' ', '-')}`" class="nav-group-title">{{ group.title }}</p>
        <template v-for="(section, index) in group.sections" :key="section.title ?? index">
          <p v-if="section.title" class="nav-section-title">{{ section.title }}</p>
          <ul role="list" :aria-labelledby="`nav-${group.title.toLowerCase().replaceAll(' ', '-')}`">
            <li v-for="item in section.items" :key="item.path">
              <NuxtLink :to="item.path" class="nav-link">
                <span>{{ item.title }}</span>
                <span v-if="item.badge" class="badge" data-size="sm" data-tone="accent">{{ item.badge }}</span>
              </NuxtLink>
            </li>
          </ul>
        </template>
      </div>
    </div>
    <div class="site-nav-footer">
      <SiteThemeSelect />
      <a :href="config.site.repository" class="site-nav-repository">
        <SiteIcon name="repository" />
        <span>GitHub</span>
      </a>
    </div>
  </nav>
</template>
