<script setup lang="ts">
// Any group of tokens as a table: name, CSS value and description.
import type { Token } from '~/composables/useTokens'

withDefaults(defineProps<{ tokens: Token[]; label?: string }>(), { label: 'Tokens' })
</script>

<template>
  <SiteScrollRegion :label="label">
    <table class="reference-table token-list">
      <thead>
        <tr>
          <th scope="col">Token</th>
          <th scope="col">Value</th>
          <th scope="col">Description</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="token in tokens" :key="token.name">
          <th scope="row"><code>{{ token.name }}</code></th>
          <td><code class="reference-type">{{ token.css.length > 60 ? `${token.css.slice(0, 57)}…` : token.css }}</code></td>
          <td class="reference-description">{{ token.description }}</td>
        </tr>
      </tbody>
    </table>
  </SiteScrollRegion>
</template>
