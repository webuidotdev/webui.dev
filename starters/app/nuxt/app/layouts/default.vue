<template>
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="app-shell">
    <header class="app-header">
      <button type="button" class="icon-button nav-toggle" commandfor="nav" command="toggle-popover" aria-label="Navigation">
        <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      </button>
      <NuxtLink class="app-name" to="/">Example</NuxtLink>
      <!-- Extension point: the command-palette pattern upgrades the dialog below to <combo-box inline> with groups and keywords. -->
      <search class="app-search">
        <button type="button" class="search-button" commandfor="command-palette" command="show-modal" aria-label="Search" aria-keyshortcuts="Meta+K Control+K">
          <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4 4"/></svg>
          <span>Search</span>
          <kbd>⌘K</kbd>
        </button>
      </search>
      <button type="button" class="icon-button settings-button" commandfor="settings" command="show-modal" aria-label="Settings">
        <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8h9m4 0h3M4 16h3m4 0h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/></svg>
      </button>
    </header>

    <!-- A drawer on phones and tablets, a sticky sidebar from 64rem. Without the popover API it stays in the page.
         Extension point: the drawer pattern moves it into <dialog><sheet-view side="start"> to swipe it closed. -->
    <nav id="nav" class="app-nav" popover aria-label="Main">
      <ul role="list">
        <li><NuxtLink to="/"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/></svg> Home</NuxtLink></li>
        <li><NuxtLink to="/projects"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg> Projects</NuxtLink></li>
      </ul>
    </nav>

    <slot />

    <!-- Phones only. Extension point: the minimizing-tab-bar pattern shrinks it while you scroll down. -->
    <nav class="tab-bar" aria-label="Tabs">
      <NuxtLink to="/"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/></svg><span>Home</span></NuxtLink>
      <NuxtLink to="/projects"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg><span>Projects</span></NuxtLink>
      <button type="button" commandfor="command-palette" command="show-modal"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4 4"/></svg><span>Search</span></button>
      <button type="button" commandfor="settings" command="show-modal"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8h9m4 0h3M4 16h3m4 0h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/></svg><span>Settings</span></button>
    </nav>
  </div>

  <dialog id="command-palette" class="command-palette" aria-label="Search" closedby="any">
    <search>
      <label class="visually-hidden" for="command-query">Search pages</label>
      <input id="command-query" type="search" placeholder="Search pages" autocomplete="off" enterkeyhint="go" autofocus>
    </search>
    <ul class="command-results" role="list">
      <li><NuxtLink to="/">Home</NuxtLink></li>
      <li><NuxtLink to="/projects">Projects</NuxtLink></li>
    </ul>
    <p class="command-empty" hidden>No page matches your search.</p>
  </dialog>

  <!-- Extension point: wrap the panel in <sheet-view detents="medium large"> to drag the sheet (the sheet pattern). -->
  <dialog id="settings" class="panel-dialog" aria-labelledby="settings-title" closedby="any">
    <div class="panel">
      <div class="panel-header">
        <h2 id="settings-title">Settings</h2>
        <button type="button" class="icon-button" commandfor="settings" command="close" aria-label="Close">
          <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <div class="setting">
        <div>
          <p class="setting-label">Appearance</p>
          <p class="setting-hint">Follows your device until you switch.</p>
        </div>
        <button type="button" class="scheme-toggle" aria-pressed="false" hidden>Dark theme</button>
      </div>
    </div>
  </dialog>

  <dialog id="new-project" class="panel-dialog" aria-labelledby="new-project-title">
    <form method="dialog" class="panel">
      <div class="panel-header">
        <h2 id="new-project-title">New project</h2>
        <button type="button" class="icon-button" commandfor="new-project" command="close" aria-label="Close">
          <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <div class="field">
        <label for="project-name">Name</label>
        <input id="project-name" name="name" required autocomplete="off" enterkeyhint="done">
      </div>
      <div class="panel-actions">
        <button type="button" commandfor="new-project" command="close">Cancel</button>
        <button type="submit" value="create" data-variant="solid">Create project</button>
      </div>
    </form>
  </dialog>

  <!-- Extension point: <toast-region> goes here to confirm actions such as "Project created" (the toast-stack pattern). -->
</template>
