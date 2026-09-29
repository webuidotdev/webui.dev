<template>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="site-header-inner">
      <NuxtLink class="site-name" to="/">Example</NuxtLink>
      <nav class="site-nav" aria-label="Main">
        <ul role="list">
          <li><NuxtLink to="/">Home</NuxtLink></li>
          <li><NuxtLink to="/about">About</NuxtLink></li>
        </ul>
      </nav>
      <search class="site-search">
        <form action="/search" method="get">
          <label class="visually-hidden" for="site-search">Search this site</label>
          <input id="site-search" type="search" name="q" placeholder="Search" enterkeyhint="search">
          <button type="submit">Search</button>
        </form>
      </search>
    </div>
  </header>

  <slot />

  <footer class="site-footer">
    <div class="site-footer-inner">
      <p>© Example</p>
      <button type="button" class="scheme-toggle" aria-pressed="false" hidden>Dark theme</button>
    </div>
  </footer>
</template>
