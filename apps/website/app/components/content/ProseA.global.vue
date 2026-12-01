<script setup lang="ts">
// Links in Markdown. A link to another page of the site shows a preview of it (its title and
// description) on hover or keyboard focus, through one shared hint (SiteLinkPreview).
const props = withDefaults(defineProps<{ href?: string; target?: string }>(), { href: '', target: undefined })
const route = useRoute()
const preview = computed(() => {
  const [path = ''] = props.href.split('#')
  const internal = /^\/(?!\/|r\/|ui\/|api\/|demos\/)/.test(path) && !/\.\w+$/.test(path)
  return internal && path.replace(/\/$/, '') !== route.path ? 'link-preview' : undefined
})
</script>

<template>
  <NuxtLink :href="href" :target="target" :interestfor="preview">
    <slot />
  </NuxtLink>
</template>
