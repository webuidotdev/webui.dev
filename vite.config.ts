import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vite-plus'

/**
 * The address of a file is its path in src: src/swipe/sheet.ts is webui.dev/swipe/sheet. The same
 * address is the import, the page of the site and the name of the element or the attribute.
 */
export const addresses = (extension: string) =>
  globSync(`src/**/*.${extension}`)
    .map((file) => file.slice(4, -extension.length - 1).replaceAll('\\', '/'))
    .filter((address) => !address.includes('.'))
    .toSorted()

// CSS ships as it is written, without comments and indentation. No compiler rewrites it.
const compact = (css: string) =>
  css
    .replace(/\/\*[^]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ?([{};]) ?/g, '$1')
    .trim()
const inline = (file: string): string =>
  readFileSync(file, 'utf8').replace(/@import '(.+)';/g, (_, other) => inline(join(dirname(file), other)))

/** Every address answers a script and a stylesheet, even when it has only one of the two. */
function writeStyles() {
  const [scripts, styles] = [addresses('ts'), addresses('css')]
  for (const address of new Set([...scripts, ...styles])) {
    mkdirSync(dirname(`dist/${address}`), { recursive: true })
    writeFileSync(`dist/${address}.css`, styles.includes(address) ? compact(inline(`src/${address}.css`)) : '')
    if (scripts.includes(address)) continue
    for (const extension of ['js', 'd.ts']) writeFileSync(`dist/${address}.${extension}`, 'export {}\n')
  }
}

/** One small file for each API, named after it. */
const apis: Record<string, string> = {
  'invokers-polyfill': 'command',
  'dialog-closedby-polyfill': 'closedby',
  'index-shadowless': 'focusgroup',
  'interestfor.min': 'interestfor',
}
const polyfill = (end: string) => ({
  chunkFileNames: ({ name }: { name: string }) => `polyfills/${apis[name] ?? name}${end}`,
})
/** Their licenses travel with them. */
function writeLicenses() {
  const { devDependencies } = JSON.parse(readFileSync('package.json', 'utf8'))
  const texts = Object.keys(devDependencies)
    .filter((name) => /polyfill|interestfor/.test(name))
    .map((name) => {
      const { version, license, author } = JSON.parse(readFileSync(`node_modules/${name}/package.json`, 'utf8'))
      const file = `node_modules/${name}/LICENSE`
      const text = existsSync(file) ? readFileSync(file, 'utf8') : `${license}, ${author?.name ?? author}`
      return `${name} ${version}\n\n${text.trim()}\n`
    })
  writeFileSync('dist/polyfills/LICENSES.txt', texts.join('\n---\n\n'))
}

const browsers = (process.env.BROWSERS ?? 'chromium').split(',') as ('chromium' | 'firefox' | 'webkit')[]

export default defineConfig({
  pack: [
    // For bundlers: one readable file per module, no hashed chunks.
    {
      entry: Object.fromEntries(addresses('ts').map((address) => [address, `src/${address}.ts`])),
      inputOptions: { preserveEntrySignatures: 'allow-extension' },
      platform: 'browser',
      target: 'esnext',
      fixedExtension: false,
      dts: true,
      deps: { onlyBundle: false },
      outputOptions: polyfill('.js'),
      hooks: { 'build:done': () => (writeStyles(), writeLicenses()) },
    },
    // For a <script> tag: everything in one file. Polyfills stay separate and load only when missing.
    {
      entry: { 'webui.min': 'src/index.ts' },
      platform: 'browser',
      target: 'esnext',
      fixedExtension: false,
      minify: true,
      dts: false,
      clean: false,
      deps: { onlyBundle: false },
      outputOptions: polyfill('.min.js'),
    },
  ],
  optimizeDeps: {
    include: [
      'axe-core',
      'invokers-polyfill',
      'interestfor',
      'dialog-closedby-polyfill',
      '@microsoft/focusgroup-polyfill/shadowless',
    ],
  },
  test: {
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({
        launchOptions: {
          // A machine with its own browser names it here instead of downloading one.
          executablePath: process.env.CHROMIUM_PATH,
          args: browsers.includes('chromium') ? ['--enable-features=WebMCP'] : [],
        },
      }),
      instances: browsers.map((browser) => ({ browser })),
    },
  },
  lint: { options: { typeAware: true, typeCheck: true } },
  // Markdown is left alone: its examples are laid out by hand.
  fmt: {
    semi: false,
    singleQuote: true,
    printWidth: 120,
    ignorePatterns: ['.agents', '.claude', '**/*.md', 'dist', 'site/out'],
  },
})
