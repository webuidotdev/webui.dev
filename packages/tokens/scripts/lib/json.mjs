// Deterministic JSON printer that keeps short objects and arrays on one line,
// so generated token files stay as readable as hand-written ones.

const WIDTH = 100

export function formatJson(value) {
  return `${print(value, 0)}\n`
}

function print(value, depth) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)

  const indent = '  '.repeat(depth)
  const inner = '  '.repeat(depth + 1)
  const isArray = Array.isArray(value)
  // JS enumerates integer keys first; DTCG readers expect $type and friends up top.
  const keyed = isArray ? [] : Object.entries(value).toSorted(([a], [b]) => Number(!a.startsWith('$')) - Number(!b.startsWith('$')))
  const entries = isArray
    ? value.map((item) => print(item, depth + 1))
    : keyed.map(([key, item]) => `${JSON.stringify(key)}: ${print(item, depth + 1)}`)

  if (entries.length === 0) return isArray ? '[]' : '{}'

  const open = isArray ? '[' : '{ '
  const close = isArray ? ']' : ' }'
  const inline = `${open}${entries.join(', ')}${close}`
  if (!inline.includes('\n') && indent.length + inline.length <= WIDTH && !hasTokenChildren(value)) return inline

  return `${isArray ? '[' : '{'}\n${entries.map((entry) => inner + entry).join(',\n')}\n${indent}${isArray ? ']' : '}'}`
}

// Groups that hold several tokens always break, one token per line.
function hasTokenChildren(value) {
  if (Array.isArray(value)) return false
  return Object.values(value).filter((item) => item && typeof item === 'object' && '$value' in item).length > 1
}
