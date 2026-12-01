// The page actions menu: open the page's Markdown in an AI chat with a prompt that names it, or
// connect an editor to the docs' MCP server. Link formats as docs sites use them (Fumadocs,
// Nuxt UI, Cursor and VS Code install links), 2026-11.

export interface PageAction {
  id: string
  label: string
  href: string
}

/** The question an assistant starts from: read this page, then answer about it. */
export const pagePrompt = (markdownUrl: string) => `Read ${markdownUrl}, I want to ask questions about it.`

export function chatActions(markdownUrl: string): PageAction[] {
  const prompt = encodeURIComponent(pagePrompt(markdownUrl))
  return [
    { id: 'chatgpt', label: 'Open in ChatGPT', href: `https://chatgpt.com/?hints=search&prompt=${prompt}` },
    { id: 'claude', label: 'Open in Claude', href: `https://claude.ai/new?q=${prompt}` },
    { id: 'cursor', label: 'Open in Cursor', href: `https://cursor.com/link/prompt?text=${prompt}` },
  ]
}

/** Base64 of UTF-8 text, in the browser and in Node. */
const base64 = (text: string) => btoa(String.fromCodePoint(...new TextEncoder().encode(text)))

export function mcpActions(name: string, url: string): PageAction[] {
  return [
    {
      id: 'mcp-cursor',
      label: 'Connect to Cursor',
      href: `cursor://anysphere.cursor-deeplink/mcp/install?name=${encodeURIComponent(name)}&config=${encodeURIComponent(base64(JSON.stringify({ url })))}`,
    },
    { id: 'mcp-vscode', label: 'Connect to VS Code', href: `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name, type: 'http', url }))}` },
  ]
}
