export type Edit = { kind: 'equal' | 'insert' | 'delete', line: string }

/** Line diff with the Myers O(ND) algorithm. */
export function diffLines(before: string, after: string): Edit[] {
  const a = splitLines(before)
  const b = splitLines(after)
  const max = a.length + b.length
  const offset = max + 1
  const v = new Int32Array(2 * max + 3)
  const trace: Int32Array[] = []

  outer: for (let d = 0; d <= max; d++) {
    trace.push(v.slice())
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[offset + k - 1]! < v[offset + k + 1]!)
        ? v[offset + k + 1]!
        : v[offset + k - 1]! + 1
      let y = x - k
      while (x < a.length && y < b.length && a[x] === b[y]) {
        x++
        y++
      }
      v[offset + k] = x
      if (x >= a.length && y >= b.length) break outer
    }
  }

  const edits: Edit[] = []
  let x = a.length
  let y = b.length
  for (let d = trace.length - 1; d >= 0; d--) {
    const state = trace[d]!
    const k = x - y
    const previousK = k === -d || (k !== d && state[offset + k - 1]! < state[offset + k + 1]!) ? k + 1 : k - 1
    const previousX = state[offset + previousK]!
    const previousY = previousX - previousK
    while (x > previousX && y > previousY) {
      edits.push({ kind: 'equal', line: a[--x]! })
      y--
    }
    if (d > 0) {
      if (x === previousX) edits.push({ kind: 'insert', line: b[--y]! })
      else edits.push({ kind: 'delete', line: a[--x]! })
    }
  }
  return edits.toReversed()
}

/** Unified diff text (`---`/`+++` headers and `@@` hunks with 3 lines of context). */
export function unifiedDiff(before: string, after: string, { from = 'a', to = 'b', context = 3 } = {}) {
  const edits = diffLines(before, after)
  if (edits.every(edit => edit.kind === 'equal')) return ''

  const lines: string[] = [`--- ${from}`, `+++ ${to}`]
  let index = 0
  let oldLine = 1
  let newLine = 1
  const positions = edits.map((edit) => {
    const position = { edit, oldLine, newLine }
    if (edit.kind !== 'insert') oldLine++
    if (edit.kind !== 'delete') newLine++
    return position
  })

  while (index < positions.length) {
    const firstChange = positions.findIndex((p, i) => i >= index && p.edit.kind !== 'equal')
    if (firstChange === -1) break
    const start = Math.max(firstChange - context, index)
    let end = firstChange
    let quiet = 0
    for (let i = firstChange; i < positions.length; i++) {
      if (positions[i]!.edit.kind === 'equal') {
        quiet++
        if (quiet > context * 2) break
      } else {
        quiet = 0
        end = i
      }
    }
    const stop = Math.min(end + context + 1, positions.length)
    const hunk = positions.slice(start, stop)
    const oldCount = hunk.filter(p => p.edit.kind !== 'insert').length
    const newCount = hunk.filter(p => p.edit.kind !== 'delete').length
    lines.push(`@@ -${hunk[0]!.oldLine},${oldCount} +${hunk[0]!.newLine},${newCount} @@`)
    for (const { edit } of hunk) {
      lines.push(`${edit.kind === 'insert' ? '+' : edit.kind === 'delete' ? '-' : ' '}${edit.line}`)
    }
    index = stop
  }
  return `${lines.join('\n')}\n`
}

function splitLines(text: string) {
  if (text === '') return []
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  if (lines.at(-1) === '') lines.pop()
  return lines
}
