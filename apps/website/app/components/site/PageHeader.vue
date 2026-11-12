<script setup lang="ts">
// The top of a page: its section, title, lead, optional badges, and the page as Markdown: a
// copy button and a menu that opens it as Markdown, in an AI chat, or connects an editor to the
// docs' MCP server.
import { chatActions, mcpActions } from '#shared/page-actions'

const props = defineProps<{ eyebrow?: string; title: string; description?: string; markdown?: string }>()
const site = useRuntimeConfig().public.site.url
const menuId = useId()
const chats = computed(() => (props.markdown ? chatActions(`${site}${props.markdown}`) : []))
const editors = mcpActions('webui.dev', `${site}/mcp`)
</script>

<template>
  <header class="page-header">
    <div v-if="eyebrow || markdown" class="page-top">
      <p v-if="eyebrow" class="page-eyebrow">{{ eyebrow }}</p>
      <div v-if="markdown" class="page-actions">
        <SiteCopyButton :from="markdown" text="Copy page" />
        <button
          type="button"
          class="page-actions-more"
          data-variant="ghost"
          data-size="sm"
          data-icon-only
          aria-label="More page actions"
          data-hint="More page actions"
          :commandfor="menuId"
          command="toggle-popover"
        >
          <SiteIcon name="chevron-down" />
        </button>
        <dropdown-menu :id="menuId" popover class="page-actions-menu">
          <a role="menuitem" :href="markdown"><SiteIcon name="document" /><span>View as Markdown</span></a>
          <hr>
          <a v-for="action in chats" :key="action.id" role="menuitem" :href="action.href" target="_blank" rel="noopener">
            <SiteIcon name="sparkle" /><span>{{ action.label }}</span><SiteIcon name="external" class="page-actions-external" />
          </a>
          <hr>
          <a v-for="action in editors" :key="action.id" role="menuitem" :href="action.href">
            <SiteIcon name="code" /><span>{{ action.label }}</span>
          </a>
        </dropdown-menu>
      </div>
    </div>
    <h1>
      <slot name="title">{{ title }}</slot>
    </h1>
    <p v-if="description" class="page-lead">{{ description }}</p>
    <div v-if="$slots.default" class="page-meta">
      <slot />
    </div>
  </header>
</template>
