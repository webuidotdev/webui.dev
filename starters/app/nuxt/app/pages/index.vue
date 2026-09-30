<script setup lang="ts">
useSeoMeta({
  title: 'Home · Example',
  description: 'Your projects at a glance.',
  ogTitle: 'Home · Example',
  ogDescription: 'Your projects at a glance.',
  ogUrl: 'https://example.com/',
})
useHead({ link: [{ rel: 'canonical', href: 'https://example.com/' }] })
</script>

<template>
  <main id="main" class="app-main" tabindex="-1">
    <div class="page-header">
      <h1>Home</h1>
      <button type="button" data-variant="solid" commandfor="new-project" command="show-modal">New project</button>
    </div>

    <dl class="stats">
      <div>
        <dt>Open tasks</dt>
        <dd>12</dd>
      </div>
      <div>
        <dt>Due this week</dt>
        <dd>4</dd>
      </div>
      <div>
        <dt>Done this month</dt>
        <dd>38</dd>
      </div>
    </dl>

    <section class="section">
      <h2>Recent projects</h2>
      <ul class="item-list" role="list">
        <li><NuxtLink to="/projects">Website refresh</NuxtLink><span class="item-meta">Updated today</span></li>
        <li><NuxtLink to="/projects">Mobile onboarding</NuxtLink><span class="item-meta">Updated yesterday</span></li>
        <li><NuxtLink to="/projects">Billing settings</NuxtLink><span class="item-meta">Updated 3 days ago</span></li>
      </ul>
    </section>

    <section class="section">
      <h2>Activity</h2>
      <ul class="item-list" role="list">
        <li><span>Ana finished “Audit the navigation”</span><span class="item-meta">2 hours ago</span></li>
        <li><span>Ben commented on “Pricing page copy”</span><span class="item-meta">5 hours ago</span></li>
        <li><span>You moved “Welcome email” to Done</span><span class="item-meta">Yesterday</span></li>
        <li><span>Chloé added “Invoice PDF layout”</span><span class="item-meta">Yesterday</span></li>
        <li><span>Dev reopened “Password reset flow”</span><span class="item-meta">2 days ago</span></li>
        <li><span>Emma archived “Holiday banner”</span><span class="item-meta">4 days ago</span></li>
      </ul>
    </section>
  </main>
</template>
