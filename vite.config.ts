import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vite-plus'

// Every folder in src is a module. A new one is built, exported and documented without a list to edit.
const modules = readdirSync('src', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)
const entries = (extension: string) => [
  ['webui', `src/webui.${extension}`],
  ...modules.map((name) => [name, `src/${name}/${name}.${extension}`]).filter(([, file]) => existsSync(file!)),
]

// CSS ships as it is written, without comments and indentation. No compiler rewrites it.
const compact = (css: string) =>
  css
    .replace(/\/\*[^]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ?([{};]) ?/g, '$1')
    .trim()
const inline = (css: string) => css.replace(/@import '\.\/(.+)';/g, (_, file) => readFileSync(`src/${file}`, 'utf8'))
function writeStyles() {
  for (const [name, file] of entries('css'))
    writeFileSync(`dist/${name}.css`, compact(inline(readFileSync(file!, 'utf8'))))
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
      entry: Object.fromEntries(entries('ts')),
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
      entry: { 'webui.min': 'src/webui.ts' },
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
