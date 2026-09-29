// axe-core checks for browser-mode tests.
//
//   const { container } = render(markup)
//   await expectNoA11yViolations(container)
//
// Serious and critical violations fail the test; the message lists each rule, its help
// link, the offending nodes and how to fix them.
import axe from 'axe-core'
import type { ImpactValue, Result, RunOptions } from 'axe-core'

export interface A11yOptions {
  /** Impacts that fail the check. Default: serious and critical. */
  impacts?: ImpactValue[]
  /** axe run options, e.g. `{ rules: { 'color-contrast': { enabled: false } } }`. */
  run?: RunOptions
}

const failing: ImpactValue[] = ['serious', 'critical']

// axe refuses to run twice at the same time, so runs are queued.
let queue: Promise<unknown> = Promise.resolve()

/** Violations at the given impacts, for custom assertions. */
export async function a11yViolations(context: Element | Document = document, { impacts = failing, run }: A11yOptions = {}) {
  const next = queue.then(() => axe.run(context, { resultTypes: ['violations'], ...run }))
  queue = next.catch(() => {})
  const { violations } = await next
  return violations.filter((violation) => violation.impact != null && impacts.includes(violation.impact))
}

/** Fails with a readable report when axe finds serious or critical violations. */
export async function expectNoA11yViolations(context: Element | Document = document, options: A11yOptions = {}) {
  const violations = await a11yViolations(context, options)
  if (violations.length > 0) throw new Error(report(violations, options.impacts ?? failing))
}

function report(violations: Result[], impacts: ImpactValue[]) {
  const lines = [`Expected no ${impacts.join(' or ')} accessibility violations, found ${violations.length}:`]
  for (const violation of violations) {
    lines.push('', `  ${violation.id} (${violation.impact}): ${violation.help}`, `  ${violation.helpUrl}`)
    for (const node of violation.nodes) {
      lines.push(`    ${node.target.join(' ')}`, `      ${node.html}`)
      for (const summary of (node.failureSummary ?? '').split('\n')) {
        if (summary.trim()) lines.push(`        ${summary.trim()}`)
      }
    }
  }
  return lines.join('\n')
}
