---
title: AI assistants and agents
navTitle: AI and agents
description: Every page is also Markdown, the whole site fits in one file, and an MCP server lets coding agents search the docs and fetch patterns.
order: 4
---

The documentation is written for people and readable by tools. Use whichever entry point your assistant supports.

## Pages as Markdown

- **Any page:** add `.md` to its address, such as [`/elements/sheet-view.md`](/elements/sheet-view.md), or press **Copy page** at the top of the page. Tables, keyboard maps, platform support and "When to use" are all in the text, and demos come as their code.
- **By request header:** an agent that sends `Accept: text/markdown` gets the Markdown at the page's own address.
- **Open in a chat:** the menu next to **Copy page** opens the page in ChatGPT, Claude or Cursor with a prompt that points at its Markdown.

## llms.txt

- [`/llms.txt`](/llms.txt) lists every page in reading order, each with its description and a link to its Markdown.
- [`/llms-full.txt`](/llms-full.txt) holds every page in one file, for tools that load documentation once.

## MCP server

`https://webui.dev/mcp` is a [Model Context Protocol](https://modelcontextprotocol.io) server over HTTP. It has four read-only tools:

| Tool | What it does |
| --- | --- |
| `list-pages` | The pages in reading order, optionally one section, with their Markdown addresses. |
| `search-docs` | The sections that best match a query, with an excerpt and their page. |
| `get-page` | One page as Markdown. |
| `get-pattern` | A pattern's files from the registry and the command that adds it. |

Connect it from the **Connect to Cursor** and **Connect to VS Code** items in any page's menu, or add it yourself.

::tabs
```sh [Claude Code]
claude mcp add --transport http webui https://webui.dev/mcp
```
```json [Other clients]
{
  "mcpServers": {
    "webui": { "url": "https://webui.dev/mcp" }
  }
}
```
::

## The registry with shadcn

The registry at [`/r/index.json`](/r/index.json) follows the shadcn registry schema, so the shadcn CLI and its MCP server can browse and install patterns too. Add the registry to `components.json`:

```json [components.json]
{
  "registries": {
    "@webui": "https://webui.dev/r/{name}.json"
  }
}
```

Then connect the shadcn MCP server to your assistant:

```sh
npx shadcn@latest mcp init --client claude
```

Use `--client cursor`, `vscode`, `codex` or `opencode` for other clients. [The CLI](/getting-started/cli) remains the shorter path: `npx webui.dev add <name>` writes the same files and records them in `ui.json`.
