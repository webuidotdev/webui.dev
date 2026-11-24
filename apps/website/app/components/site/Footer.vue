<script setup lang="ts">
const config = useAppConfig()
</script>

<template>
  <footer class="site-footer">
    <div class="site-footer-inner">
      <div class="site-footer-about">
        <NuxtLink to="/" class="site-logo" aria-label="webui.dev home">
          <span class="site-logo-mark" aria-hidden="true" />
          <span>webui</span>
        </NuxtLink>
        <p>Extended HTML and CSS. Headless custom elements and a design system on the web platform.</p>
      </div>
      <nav aria-label="Footer" class="site-footer-links">
        <div>
          <p class="site-footer-title">Docs</p>
          <ul role="list">
            <li><NuxtLink to="/getting-started">Get started</NuxtLink></li>
            <li><NuxtLink to="/method">Method</NuxtLink></li>
            <li><NuxtLink to="/guides/headless-and-styling">Guides</NuxtLink></li>
            <li><NuxtLink to="/design-system/tokens">Design system</NuxtLink></li>
            <li><NuxtLink to="/boilerplate">Boilerplate</NuxtLink></li>
          </ul>
        </div>
        <div>
          <p class="site-footer-title">Library</p>
          <ul role="list">
            <li><NuxtLink to="/elements">Elements</NuxtLink></li>
            <li><NuxtLink to="/patterns">Patterns</NuxtLink></li>
            <li><NuxtLink to="/guides/support-policy">Support policy</NuxtLink></li>
            <li><NuxtLink to="/guides/accessibility">Accessibility</NuxtLink></li>
          </ul>
        </div>
        <div>
          <p class="site-footer-title">Project</p>
          <ul role="list">
            <li><a :href="config.site.repository">GitHub</a></li>
            <li><a :href="config.site.npm">npm</a></li>
            <li><NuxtLink to="/roadmap">Roadmap</NuxtLink></li>
            <li><NuxtLink to="/bundle">Bundle map</NuxtLink></li>
            <li><NuxtLink to="/changelog">Changelog</NuxtLink></li>
            <li><NuxtLink to="/acknowledgements">Acknowledgements</NuxtLink></li>
          </ul>
        </div>
      </nav>
    </div>
    <p class="site-footer-legal">MIT license. Built with webui.dev, Nuxt and Nuxt Content.</p>
  </footer>
</template>
