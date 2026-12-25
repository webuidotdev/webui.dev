import { attribute } from '../element/element.ts'

interface Tool {
  name: string
  description: string
  inputSchema: object
  execute(): Promise<string>
}

// WebMCP gives forms `toolname` and `tooldescription`. The same two attributes on a button or a link
// make it a tool as well: when an agent calls it, it is pressed, and the person sees it happen.
attribute('toolname', (element, name, signal) => {
  if (element instanceof HTMLFormElement || !document.modelContext) return
  const description = element.getAttribute('tooldescription') ?? element.innerText.trim()
  const execute = async () => {
    if (element.matches(':disabled, [aria-disabled="true"], [inert] *') || !element.checkVisibility()) {
      return `${name} is not available right now.`
    }
    element.click()
    return `${name}: done.`
  }
  document.modelContext
    .registerTool({ name, description, inputSchema: { type: 'object', properties: {} }, execute }, { signal })
    ?.catch(() => {})
})

declare global {
  interface Document {
    modelContext?: { registerTool(tool: Tool, options: { signal: AbortSignal }): Promise<void> | undefined }
  }
}
