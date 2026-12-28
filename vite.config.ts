import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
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
  // What lies deeper, like the polyfills, is a part of a module and has no look of its own.
  for (const address of new Set([...scripts, ...styles].filter((each) => each.split('/').length < 3))) {
    mkdirSync(dirname(`dist/${address}`), { recursive: true })
    writeFileSync(`dist/${address}.css`, styles.includes(address) ? compact(inline(`src/${address}.css`)) : '')
    if (scripts.includes(address)) continue
    for (const extension of ['js', 'd.ts']) writeFileSync(`dist/${address}.${extension}`, 'export {}\n')
  }
}

/** A recording is a script with its bytes, so every bundler can carry it and there is no address to get wrong. */
const recordings = {
  name: 'recordings',
  enforce: 'pre' as const,
  load: (file: string) => (file.endsWith('.mp3') ? `export default '${readFileSync(file, 'base64')}'` : undefined),
}

const browsers = (process.env.BROWSERS ?? 'chromium').split(',') as ('chromium' | 'firefox' | 'webkit')[]

export default defineConfig({
  pack: [
    // For bundlers: one readable file per module, no hashed chunks.
    {
      entry: Object.fromEntries(addresses('ts').map((address) => [address, `src/${address}.ts`])),
      inputOptions: { preserveEntrySignatures: 'allow-extension' },
      platform: 'browser',
      plugins: [recordings],
      target: 'esnext',
      fixedExtension: false,
      dts: false,
      deps: { onlyBundle: false },
      hooks: { 'build:done': writeStyles },
    },
    // For a <script> tag: everything in one file. Polyfills stay separate and load only when missing,
    // sound only when there is something to hear.
    {
      entry: { 'webui.min': 'src/index.ts' },
      inputOptions: { preserveEntrySignatures: 'allow-extension' },
      platform: 'browser',
      plugins: [recordings],
      target: 'esnext',
      fixedExtension: false,
      minify: true,
      dts: false,
      clean: false,
      deps: { onlyBundle: false },
      outputOptions: {
        chunkFileNames: ({ facadeModuleId }) =>
          `${relative('src', facadeModuleId!).replaceAll('\\', '/').slice(0, -3)}.min.js`,
      },
    },
  ],
  plugins: [recordings],
  optimizeDeps: { include: ['axe-core'] },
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
