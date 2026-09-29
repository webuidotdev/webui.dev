<script setup lang="ts">
useSeoMeta({
  title: 'Projects · Example',
  description: 'Every project and its open tasks.',
  ogTitle: 'Projects · Example',
  ogDescription: 'Every project and its open tasks.',
  ogUrl: 'https://example.com/projects',
})
useHead({ link: [{ rel: 'canonical', href: 'https://example.com/projects' }] })
</script>

<template>
  <main id="main" class="app-main" tabindex="-1">
    <div class="page-header">
      <h1>Projects</h1>
      <button type="button" data-variant="solid" commandfor="new-project" command="show-modal">New project</button>
    </div>

    <ul class="item-list" role="list">
      <li><span>Website refresh</span><span class="item-meta">8 open tasks</span></li>
      <li><span>Mobile onboarding</span><span class="item-meta">3 open tasks</span></li>
      <li><span>Billing settings</span><span class="item-meta">1 open task</span></li>
      <li><span>Help center</span><span class="item-meta">No open tasks</span></li>
    </ul>
  </main>
</template>
