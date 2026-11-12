import { describe, expect, it } from 'vitest'
import { applyDemoState, demoAssetError, demoDocument, demoRuntime, type DemoDocumentOptions } from '#shared/demo'

const options = (overrides: Partial<DemoDocumentOptions> = {}): DemoDocumentOptions => ({
  title: 'Buttons',
  files: { html: '<button>Save</button>' },
  fit: 'content',
  dir: 'ltr',
  reducedMotion: false,
  ...overrides,
})

describe('demoDocument', () => {
  it('loads the design system, then the elements', () => {
    const html = demoDocument(options())
    const order = ['/ui/css/index.css', '/ui/cdn/polyfills.js', '/ui/cdn/autoloader.js']
    const positions = order.map((url) => html.indexOf(url))
    expect(positions.every((position) => position > 0)).toBe(true)
    expect(positions).toEqual(positions.toSorted((a, b) => a - b))
  })

  it('keeps author CSS and JavaScript inside their elements', () => {
    const html = demoDocument(
      options({ files: { html: '<p>Hi</p>', css: 'p::after { content: "</style><script>alert(1)</script>" }', js: 'console.log("</script><b>")' } }),
    )
    // A style element ends only at </style, and a script only at </script.
    expect(html.match(/<\/style>/g)).toHaveLength(2) // the frame's style and the author's
    expect(html).toContain('content: "<\\/style><script>alert(1)</script>"')
    const scripts = html.replace(/<style>[\s\S]*?<\/style>/g, '')
    expect(scripts.match(/<\/script>/g)).toHaveLength(4) // runtime, polyfills, autoloader, author module
    expect(html).toContain('console.log("<\\/script><b>")')
  })

  it('escapes the title and the origin', () => {
    const html = demoDocument(options({ title: '<b>"Tabs"</b>', origin: 'https://example.com"><x' }))
    expect(html).toContain('<title>&lt;b&gt;&quot;Tabs&quot;&lt;/b&gt;</title>')
    expect(html).toContain('<base href="https://example.com&quot;&gt;&lt;x/">')
  })

  it('writes the preview state on the root and in the color-scheme meta', () => {
    const html = demoDocument(options({ dir: 'rtl', scheme: 'dark', reducedMotion: true, center: true }))
    expect(html).toMatch(/<html lang="en" dir="rtl" data-reduced-motion data-fit="content">/)
    expect(html).toContain('<meta name="color-scheme" content="dark">')
    expect(html).toContain('<body data-center>')
    expect(demoDocument(options())).toContain('<meta name="color-scheme" content="light dark">')
  })

  it('adds no base without an origin', () => {
    expect(demoDocument(options())).not.toContain('<base')
  })

  it('centers the stage without taking the centering margins of dialogs and popovers', () => {
    const html = demoDocument(options({ center: true }))
    expect(html).toContain(':where(body[data-center] > :not(dialog, [popover])) { margin: 0; }')
    expect(html).not.toMatch(/body\[data-center\] > \* \{/)
  })

  it('marks the fit on the root, so a viewport-fit page fills its window', () => {
    expect(demoDocument(options({ fit: 'viewport' }))).toContain('data-fit="viewport"')
  })
})

describe('demoRuntime', () => {
  it('is a script that parses', () => {
    expect(() => new Function(demoRuntime)).not.toThrow()
  })

  it('keeps forms on the page after a submit nobody handled, except dialog forms', () => {
    expect(demoRuntime).toContain("addEventListener('submit'")
    expect(demoRuntime).toContain('event.defaultPrevented')
    expect(demoRuntime).toContain("method === 'dialog'")
    expect(demoRuntime).toContain('event.preventDefault()')
    expect(demoRuntime).toContain("setAttribute('role', 'status')")
  })

  it('reports assets that failed to load to the page around the frame', () => {
    expect(demoRuntime).toContain(`type: '${demoAssetError}'`)
    expect(demoRuntime).toContain("addEventListener('unhandledrejection'")
  })
})

describe('applyDemoState', () => {
  function fakeDocument() {
    const attributes = new Map<string, string>()
    const meta = new Map<string, string>()
    const frames: (() => void)[] = []
    const doc = {
      documentElement: {
        dir: 'ltr',
        setAttribute: (name: string, value: string) => void attributes.set(name, value),
        removeAttribute: (name: string) => void attributes.delete(name),
        toggleAttribute: (name: string, force?: boolean) => {
          if (force) attributes.set(name, '')
          else attributes.delete(name)
          return Boolean(force)
        },
      },
      defaultView: { requestAnimationFrame: (callback: () => void) => frames.push(callback) },
      querySelector: () => ({ setAttribute: (name: string, value: string) => void meta.set(name, value) }),
    }
    return { doc, attributes, meta, frames }
  }

  it('applies the direction, scheme and motion, and pauses transitions for two frames', () => {
    const { doc, attributes, meta, frames } = fakeDocument()
    applyDemoState(doc, { dir: 'rtl', scheme: 'dark', reducedMotion: true })
    expect(doc.documentElement.dir).toBe('rtl')
    expect(meta.get('content')).toBe('dark')
    expect(attributes.has('data-reduced-motion')).toBe(true)
    expect(attributes.get('data-transitions')).toBe('none')
    frames.shift()?.()
    expect(attributes.get('data-transitions')).toBe('none')
    frames.shift()?.()
    expect(attributes.has('data-transitions')).toBe(false)
  })

  it('follows the system scheme when none is picked', () => {
    const { doc, meta } = fakeDocument()
    applyDemoState(doc, { dir: 'ltr', reducedMotion: false })
    expect(meta.get('content')).toBe('light dark')
  })
})

describe('playgroundProject', () => {
  it('posts the files with the site assets, for CodePen and StackBlitz', async () => {
    const { playgroundProject } = await import('#shared/demo')
    const project = playgroundProject('Tones', { html: '<button>Save</button>\n', css: 'button { color: red }' }, 'https://webui.dev')
    const codepen = JSON.parse(project.codepen)
    expect(codepen).toMatchObject({ title: 'Tones', html: '<button>Save</button>', css: 'button { color: red }', js: '', editors: '110' })
    expect(codepen.head).toContain('<link rel="stylesheet" href="https://webui.dev/ui/css/index.css">')
    expect(codepen.head).toContain('<script type="module" src="https://webui.dev/ui/cdn/autoloader.js"></script>')
    expect(project.stackblitz['project[template]']).toBe('html')
    expect(project.stackblitz['project[files][index.html]']).toContain('<link rel="stylesheet" href="style.css">')
    expect(project.stackblitz['project[files][style.css]']).toBe('button { color: red }')
    expect(project.stackblitz).not.toHaveProperty('project[files][script.js]')
  })
})
