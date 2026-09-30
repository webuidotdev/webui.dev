<template>
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="app-shell">
    <header class="app-header">
      <button type="button" class="icon-button nav-toggle" commandfor="drawer" command="show-modal" aria-label="Open navigation" interestfor="nav-toggle-hint">
        <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      </button>
      <NuxtLink class="app-name" to="/">Example</NuxtLink>
      <search class="app-search">
        <button type="button" class="search-button" commandfor="command-palette" command="show-modal" aria-label="Search" aria-keyshortcuts="Meta+K Control+K">
          <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4 4"/></svg>
          <span>Search</span>
          <kbd data-keys="Meta+K">⌘K</kbd>
        </button>
      </search>
      <button type="button" class="icon-button settings-button" commandfor="settings" command="show-modal" aria-label="Settings" interestfor="settings-hint">
        <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8h9m4 0h3M4 16h3m4 0h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/></svg>
      </button>
    </header>
    <hint-popover id="nav-toggle-hint">Open navigation</hint-popover>
    <hint-popover id="settings-hint">Settings</hint-popover>

    <!-- From 64rem the navigation is a sidebar; below it, the same links live in the drawer. -->
    <nav class="app-sidebar" aria-label="Main">
      <ul class="nav-list" role="list">
        <li><NuxtLink to="/"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/></svg> Home</NuxtLink></li>
        <li><NuxtLink to="/projects"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg> Projects</NuxtLink></li>
      </ul>
    </nav>

    <!-- The page scrolls here; its scroll direction minimizes the tab bar on phones. -->
    <scroll-area class="app-content" data-fade="none">
      <slot />
    </scroll-area>

    <!-- Phones only: tucks into its icons while the page scrolls down. -->
    <nav class="tab-bar" aria-label="Tabs">
      <NuxtLink class="tab-bar-item" to="/"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/></svg><span>Home</span></NuxtLink>
      <NuxtLink class="tab-bar-item" to="/projects"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg><span>Projects</span></NuxtLink>
      <button type="button" class="tab-bar-item" commandfor="command-palette" command="show-modal"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4 4"/></svg><span>Search</span></button>
      <button type="button" class="tab-bar-item" commandfor="settings" command="show-modal"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8h9m4 0h3M4 16h3m4 0h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/></svg><span>Settings</span></button>
    </nav>
  </div>

  <!-- Below 64rem: a drawer that slides in from the start edge and swipes back to close. -->
  <dialog id="drawer" class="app-drawer" closedby="any" aria-label="Navigation" autofocus>
    <sheet-view side="start" detents="content">
      <nav class="app-drawer-panel" aria-label="Main">
        <div class="app-drawer-header">
          <span class="app-drawer-name">Example</span>
          <button type="button" class="icon-button" commandfor="drawer" command="close" aria-label="Close navigation" interestfor="drawer-close-hint">
            <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </button>
          <hint-popover id="drawer-close-hint">Close navigation</hint-popover>
        </div>
        <ul class="nav-list" role="list">
          <li><NuxtLink to="/"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/></svg> Home</NuxtLink></li>
          <li><NuxtLink to="/projects"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg> Projects</NuxtLink></li>
        </ul>
      </nav>
    </sheet-view>
  </dialog>

  <!-- ⌘K or Ctrl+K: search pages and run actions. It opens and closes without animation. -->
  <dialog id="command-palette" class="command-palette" closedby="any" aria-label="Search">
    <combo-box inline>
      <div class="command-search">
        <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4 4"/></svg>
        <input aria-label="Search pages and actions" placeholder="Search pages and actions" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" autofocus>
      </div>
      <div data-part="listbox">
        <div role="group" aria-labelledby="command-pages">
          <div data-part="group-label" id="command-pages">Pages</div>
          <div role="option" data-value="home" data-href="/" data-keywords="dashboard overview start"><svg class="icon" data-part="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/></svg><span data-part="label">Home</span></div>
          <div role="option" data-value="projects" data-href="/projects" data-keywords="work tasks all"><svg class="icon" data-part="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg><span data-part="label">Projects</span></div>
        </div>
        <div role="group" aria-labelledby="command-actions">
          <div data-part="group-label" id="command-actions">Actions</div>
          <div role="option" data-value="new-project" data-dialog="new-project" data-keywords="create add start"><svg class="icon" data-part="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span data-part="label">New project</span></div>
          <div role="option" data-value="settings" data-dialog="settings" data-keywords="preferences options"><svg class="icon" data-part="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8h9m4 0h3M4 16h3m4 0h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/></svg><span data-part="label">Settings</span></div>
          <div role="option" data-value="theme" data-action="scheme" data-keywords="appearance dark light mode color scheme"><svg class="icon" data-part="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><path d="M12 4.5a7.5 7.5 0 0 1 0 15z" fill="currentColor"/></svg><span data-part="label">Switch theme</span></div>
        </div>
      </div>
      <p data-part="empty" hidden>Nothing matches. Try another word.</p>
    </combo-box>
  </dialog>

  <dialog id="settings" class="settings-sheet" closedby="any" aria-labelledby="settings-title" autofocus>
    <sheet-view detents="medium large">
      <article class="sheet-panel">
        <button type="button" data-part="handle" aria-label="Resize settings"></button>
        <div class="panel-header">
          <h2 id="settings-title">Settings</h2>
          <button type="button" class="icon-button" commandfor="settings" command="close" aria-label="Close settings" interestfor="settings-close-hint">
            <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </button>
          <hint-popover id="settings-close-hint">Close settings</hint-popover>
        </div>
        <div class="setting">
          <div>
            <p class="setting-label">Appearance</p>
            <p class="setting-hint">Follows your device until you switch.</p>
          </div>
          <button type="button" class="scheme-toggle" aria-pressed="false" hidden>Dark theme</button>
        </div>
        <section class="shortcuts" aria-labelledby="shortcuts-title">
          <h3 id="shortcuts-title" class="setting-label">Keyboard shortcuts</h3>
          <dl>
            <div><dt>Search</dt><dd><kbd data-keys="Meta+K">⌘K</kbd></dd></div>
            <div><dt>Jump to notifications</dt><dd><kbd data-keys="Alt+T">⌥T</kbd></dd></div>
          </dl>
        </section>
      </article>
    </sheet-view>
  </dialog>

  <dialog id="new-project" class="panel-dialog" aria-labelledby="new-project-title">
    <form method="dialog" class="panel">
      <div class="panel-header">
        <h2 id="new-project-title">New project</h2>
        <button type="button" class="icon-button" commandfor="new-project" command="close" aria-label="Close" interestfor="new-project-close-hint">
          <svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
        <hint-popover id="new-project-close-hint">Close</hint-popover>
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

  <!-- Confirms actions such as "Project created". Alt+T moves focus to it. -->
  <toast-region id="toasts" class="app-toasts" label="Notifications"></toast-region>
</template>
