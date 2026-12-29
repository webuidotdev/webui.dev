import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { brotliCompressSync } from 'node:zlib'
import config from './vercel.json' with { type: 'json' }

// The site on this machine, by the same rules as on Vercel: a new address, a file, then the rewrites.
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}
const port = Number(process.env.PORT ?? 4000)

createServer(async ({ url, headers }, response) => {
  const { pathname } = new URL(url!, 'http://localhost')
  const moved = config.redirects.find(({ source }) => source === pathname)
  if (moved) {
    response.writeHead(307, { location: moved.destination }).end()
    return
  }
  const rule = config.rewrites.find(
    ({ source, has }) =>
      new RegExp(`^${source}$`).test(pathname) &&
      (has ?? []).every(({ key, value }) => new RegExp(`^${value}$`).test(String(headers[key] ?? ''))),
  )
  const rewritten = rule?.destination.replace('$1', pathname.slice(1)) ?? '/404.html'
  for (const { source, headers } of config.headers)
    if (new RegExp(`^${source}$`).test(pathname)) for (const { key, value } of headers) response.setHeader(key, value)
  for (const [status, file] of [
    [200, pathname],
    [200, rewritten],
    [404, '/404.html'],
  ] as const) {
    const body = await readFile(`site/out${file}`).catch(() => null)
    if (!body) continue
    const type = types[extname(file)] ?? 'application/octet-stream'
    const small = /^(text|image\/svg)/.test(type)
    if (small) response.setHeader('content-encoding', 'br')
    response.writeHead(status, { 'content-type': type }).end(small ? brotliCompressSync(body) : body)
    return
  }
}).listen(port, () => console.log(`http://localhost:${port}`))
