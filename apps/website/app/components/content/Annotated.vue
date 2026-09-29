<script setup lang="ts">
// ::annotated — one line (or a few) of a file, with what it does, its support tier and where the
// practice comes from. The code goes in the #code slot:
//
//   ::annotated{tier="widely" source="HTML Living Standard" href="https://html.spec.whatwg.org/"}
//   #code
//   ```html
//   <!doctype html>
//   ```
//   #default
//   Puts the page in standards mode.
//   ::
withDefaults(defineProps<{ tier?: string; source?: string; href?: string; feature?: string }>(), {
  tier: undefined,
  source: undefined,
  href: undefined,
  feature: undefined,
})
</script>

<template>
  <section class="annotated">
    <div class="annotated-code"><slot name="code" /></div>
    <div class="annotated-note">
      <p v-if="tier || source" class="annotated-meta">
        <TierBadge v-if="tier" :tier="tier" />
        <a v-if="feature" :href="`https://webstatus.dev/features/${feature}`" class="annotated-feature">Browser support</a>
        <span v-if="source" class="annotated-source">
          From
          <a v-if="href" :href="href">{{ source }}</a>
          <template v-else>{{ source }}</template>
        </span>
      </p>
      <slot />
    </div>
  </section>
</template>
