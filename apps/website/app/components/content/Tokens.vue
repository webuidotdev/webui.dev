<script setup lang="ts">
// ::tokens{kind="…"} — design tokens, drawn with their live CSS variables so they follow the
// theme and color scheme. Kinds: ramps, colors (prefix="--color-bg-"), roles, type, space, radius,
// shadow, easing, duration, list (prefix="--z-").
const props = withDefaults(defineProps<{ kind?: string; prefix?: string }>(), { kind: 'list', prefix: undefined })
const { data } = await useTokens()

const tokens = computed(() => data.value.tokens.filter((token) => !props.prefix || token.name.startsWith(props.prefix)))
</script>

<template>
  <aside v-if="!data.available" class="callout" data-tone="info" role="note">
    <SiteIcon name="info" />
    <p>The token catalog isn’t built yet. Run <code>node packages/tokens/scripts/build.mjs</code>, then reload.</p>
  </aside>
  <TokensRamps v-else-if="kind === 'ramps'" :tokens="data.tokens" />
  <TokensColors v-else-if="kind === 'colors'" :tokens="tokens" />
  <TokensRoles v-else-if="kind === 'roles'" :tokens="data.tokens" />
  <TokensType v-else-if="kind === 'type'" :tokens="data.tokens" />
  <TokensScale v-else-if="kind === 'space' || kind === 'radius' || kind === 'shadow'" :kind="kind" :tokens="data.tokens" />
  <TokensMotion v-else-if="kind === 'easing' || kind === 'duration'" :kind="kind" :tokens="data.tokens" />
  <TokensList v-else :tokens="tokens" :label="prefix ? `${prefix}* tokens` : 'Tokens'" />
</template>
