#!/usr/bin/env node
// Semver guard: compares the element API in tooling/generated/custom-elements.json (run
// `pnpm manifest` first) with the base branch's copy (`git show <base>:<file>`) and prints the
// smallest version bump the change needs.
//
//   major  an element, attribute, property, method, event, slot, part, state, CSS property,
//          command or timeline is gone; a type changed; an event stopped being cancelable or
//          bubbling; an anatomy part became required or matches other markup; form association
//          was dropped
//   minor  anything added, a default changed, an element changed status or role
//   patch  descriptions, platform data or the activation trigger only
//   none   no API change
//
// Breaking changes to an element that is `experimental` in the base count as minor: that is
// what the status promises. release-please turns breaking into minor before 1.0 (bump-minor-pre-major).
//
// Options:
//   --base <ref>        git ref to compare with. Default: origin/$GITHUB_BASE_REF, else origin/main, else main.
//   --base-file <path>  compare with this manifest file instead of git
//   --head <path>       the manifest to check. Default: tooling/generated/custom-elements.json
//   --commits <range>   also read the Conventional Commits in <range> (for example `main..HEAD`) and
//                       fail when they declare less than the API needs: a breaking change needs `!`
//                       or a `BREAKING CHANGE:` footer, an addition needs `feat`
//   --json              print the result as JSON
//
// Exit codes: 0 ok, 1 the commits declare too small a bump, 2 usage or git errors.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { generatedDir, root } from './lib/elements.mjs'

const { values: options } = parseArgs({
  options: {
    base: { type: 'string' },
    'base-file': { type: 'string' },
    head: { type: 'string', default: join(generatedDir, 'custom-elements.json') },
    commits: { type: 'string' },
    json: { type: 'boolean', default: false },
  },
})

const levels = ['none', 'patch', 'minor', 'major']
const rank = (level) => levels.indexOf(level)
const manifestPath = relative(root, join(generatedDir, 'custom-elements.json')).split('\\').join('/')
/** A path relative to the repository when it is inside it. */
const display = (path) => (relative(root, path).startsWith('..') ? path : relative(root, path))

function fail(message, code = 2) {
  console.error(`semver guard: ${message}`)
  process.exit(code)
}

function git(args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 })
}

function refExists(ref) {
  try {
    git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])
    return true
  } catch {
    return false
  }
}

function defaultBase() {
  const candidates = [process.env.GITHUB_BASE_REF && `origin/${process.env.GITHUB_BASE_REF}`, 'origin/main', 'main'].filter(Boolean)
  return candidates.find(refExists) ?? fail(`no base ref found (tried ${candidates.join(', ')}); pass --base <ref>`)
}

/** The base manifest; a base without a committed manifest counts as having no elements. */
function baseManifest() {
  if (options['base-file']) return { label: options['base-file'], manifest: JSON.parse(readFileSync(options['base-file'], 'utf8')) }
  const ref = options.base ?? defaultBase()
  if (!refExists(ref)) fail(`unknown base ref "${ref}"`)
  try {
    return { label: `${ref}:${manifestPath}`, manifest: JSON.parse(git(['show', `${ref}:${manifestPath}`])) }
  } catch (error) {
    if (/does not exist|exists on disk, but not in/.test(String(error.stderr ?? error.message))) {
      return { label: `${ref} (no committed ${manifestPath}: every element counts as new)`, manifest: { modules: [] } }
    }
    throw error
  }
}

/** Custom element declarations by tag. */
function elementsOf(manifest) {
  const elements = new Map()
  for (const module of manifest.modules ?? []) {
    for (const declaration of module.declarations ?? []) {
      if (declaration.customElement && declaration.tagName) elements.set(declaration.tagName, declaration)
    }
  }
  return elements
}

const byName = (list = [], key = (entry) => entry.name) => new Map(list.map((entry) => [key(entry), entry]))
const typeText = (entry) => entry?.type?.text
const bubbles = (event) => !/Does not bubble\./.test(event.description ?? '')

/** Every API difference between two declarations of the same element, with its level. */
function compareElement(tag, before, after) {
  const changes = []
  const change = (level, what) => changes.push({ level, tag, what })

  // Named lists where removing is breaking and adding is a feature.
  const lists = [
    ['slots', 'slot'],
    ['cssParts', 'part'],
    ['cssStates', 'state'],
    ['cssProperties', 'CSS property'],
    ['commands', 'command'],
    ['timelines', 'timeline'],
  ]
  for (const [field, label] of lists) {
    const old = byName(before[field])
    const next = byName(after[field])
    for (const name of old.keys()) if (!next.has(name)) change('major', `${label} "${name || '(default)'}" removed`)
    for (const name of next.keys()) if (!old.has(name)) change('minor', `${label} "${name || '(default)'}" added`)
    for (const [name, entry] of next) {
      if (old.has(name) && (old.get(name).description ?? '') !== (entry.description ?? '')) change('patch', `${label} "${name}" description changed`)
    }
  }

  // Attributes: name, type and default.
  const oldAttributes = byName(before.attributes)
  const newAttributes = byName(after.attributes)
  for (const [name, attribute] of oldAttributes) {
    const next = newAttributes.get(name)
    if (!next) {
      change('major', `attribute "${name}" removed`)
      continue
    }
    if (typeText(attribute) !== typeText(next)) change('major', `attribute "${name}" type changed: ${typeText(attribute)} → ${typeText(next)}`)
    if (attribute.fieldName !== next.fieldName) change('major', `attribute "${name}" now sets "${next.fieldName}" instead of "${attribute.fieldName}"`)
    if (attribute.default !== next.default) change('minor', `attribute "${name}" default changed: ${attribute.default} → ${next.default}`)
  }
  for (const name of newAttributes.keys()) if (!oldAttributes.has(name)) change('minor', `attribute "${name}" added`)

  // Properties and methods.
  const memberKey = (member) => `${member.kind}:${member.name}`
  const oldMembers = byName(before.members, memberKey)
  const newMembers = byName(after.members, memberKey)
  for (const [key, member] of oldMembers) {
    const label = `${member.kind === 'method' ? 'method' : 'property'} "${member.name}"`
    const next = newMembers.get(key)
    if (!next) {
      change('major', `${label} removed`)
      continue
    }
    if (member.kind === 'method') {
      if (!isDeepStrictEqual(member.parameters ?? [], next.parameters ?? []) || typeText(member.return) !== typeText(next.return)) {
        change('major', `${label} signature changed`)
      }
    } else {
      if (typeText(member) !== typeText(next)) change('major', `${label} type changed: ${typeText(member)} → ${typeText(next)}`)
      if (!member.readonly && next.readonly) change('major', `${label} became read-only`)
      if (member.attribute && member.attribute !== next.attribute) change('major', `${label} no longer maps to the "${member.attribute}" attribute`)
      if (member.reflects && !next.reflects) change('major', `${label} no longer reflects to its attribute`)
      if (!member.reflects && next.reflects) change('minor', `${label} now reflects to its attribute`)
      if (member.default !== next.default) change('minor', `${label} default changed: ${member.default} → ${next.default}`)
    }
    if ((member.description ?? '') !== (next.description ?? '')) change('patch', `${label} description changed`)
  }
  for (const [key, member] of newMembers) {
    if (!oldMembers.has(key)) change('minor', `${member.kind === 'method' ? 'method' : 'property'} "${member.name}" added`)
  }

  // Events: type (detail), cancelable, bubbling.
  const oldEvents = byName(before.events)
  const newEvents = byName(after.events)
  for (const [name, event] of oldEvents) {
    const next = newEvents.get(name)
    if (!next) {
      change('major', `event "${name}" removed`)
      continue
    }
    if (typeText(event) !== typeText(next)) change('major', `event "${name}" type changed: ${typeText(event)} → ${typeText(next)}`)
    if (event.cancelable && !next.cancelable) change('major', `event "${name}" is no longer cancelable`)
    if (!event.cancelable && next.cancelable) change('minor', `event "${name}" is now cancelable`)
    if (bubbles(event) && !bubbles(next)) change('major', `event "${name}" no longer bubbles`)
    else if ((event.description ?? '') !== (next.description ?? '')) change('patch', `event "${name}" description changed`)
  }
  for (const name of newEvents.keys()) if (!oldEvents.has(name)) change('minor', `event "${name}" added`)

  // Anatomy: the markup authors must write.
  const oldParts = byName(before.anatomy, (part) => part.part)
  const newParts = byName(after.anatomy, (part) => part.part)
  for (const [name, part] of oldParts) {
    const next = newParts.get(name)
    if (!next) change('minor', `anatomy part "${name}" is no longer used`)
    else if (!part.required && next.required) change('major', `anatomy part "${name}" is now required`)
    else if (part.selector !== next.selector) change(next.required ? 'major' : 'minor', `anatomy part "${name}" selector changed: ${part.selector} → ${next.selector}`)
    else if (part.required && !next.required) change('minor', `anatomy part "${name}" is now optional`)
  }
  for (const [name, part] of newParts) {
    if (!oldParts.has(name)) change(part.required ? 'major' : 'minor', `anatomy part "${name}" added${part.required ? ' as required' : ''}`)
  }

  // Element-level facts.
  if (before.formAssociated && !after.formAssociated) change('major', 'no longer form-associated')
  if (!before.formAssociated && after.formAssociated) change('minor', 'now form-associated')
  if ((before.role ?? '') !== (after.role ?? '')) change('minor', `default role changed: ${before.role ?? 'none'} → ${after.role ?? 'none'}`)
  if ((before.status ?? 'experimental') !== (after.status ?? 'experimental')) change('minor', `status changed: ${before.status ?? 'experimental'} → ${after.status ?? 'experimental'}`)
  if ((before.activate ?? 'connect') !== (after.activate ?? 'connect')) change('patch', `activation changed: ${before.activate ?? 'connect'} → ${after.activate ?? 'connect'}`)
  if ((before.description ?? '') !== (after.description ?? '')) change('patch', 'description changed')
  if (!isDeepStrictEqual(before.platform ?? [], after.platform ?? [])) change('patch', 'platform features changed')

  // Experimental elements may break in a minor release.
  if ((before.status ?? 'experimental') === 'experimental') {
    for (const entry of changes) {
      if (entry.level === 'major') Object.assign(entry, { level: 'minor', what: `${entry.what} (experimental)` })
    }
  }
  return changes
}

function compare(before, after) {
  const changes = []
  for (const [tag, declaration] of before) {
    if (after.has(tag)) changes.push(...compareElement(tag, declaration, after.get(tag)))
    else changes.push({ level: (declaration.status ?? 'experimental') === 'experimental' ? 'minor' : 'major', tag, what: `element removed${(declaration.status ?? 'experimental') === 'experimental' ? ' (experimental)' : ''}` })
  }
  for (const tag of after.keys()) if (!before.has(tag)) changes.push({ level: 'minor', tag, what: 'element added' })
  return changes.toSorted((a, b) => rank(b.level) - rank(a.level) || a.tag.localeCompare(b.tag))
}

/** The bump the Conventional Commits in a range declare. */
function declaredBump(range) {
  let log
  try {
    log = git(['log', '--no-merges', '--format=%B%x00', range])
  } catch (error) {
    fail(`can't read the commits in "${range}": ${String(error.stderr ?? error.message).split('\n')[0]}`)
  }
  const messages = log.split('\0').map((message) => message.trim()).filter(Boolean)
  let level = 'none'
  for (const message of messages) {
    const header = message.split('\n', 1)[0]
    const match = /^(\w+)(?:\([^)]*\))?(!)?:/.exec(header)
    const found = match?.[2] || /^BREAKING[ -]CHANGE:/m.test(message) ? 'major' : match?.[1] === 'feat' ? 'minor' : ['fix', 'perf'].includes(match?.[1]) ? 'patch' : 'none'
    if (rank(found) > rank(level)) level = found
  }
  return { level, count: messages.length }
}

if (!existsSync(options.head)) fail(`${display(options.head)} is missing: run \`pnpm manifest\` first.`)
const base = baseManifest()
const changes = compare(elementsOf(base.manifest), elementsOf(JSON.parse(readFileSync(options.head, 'utf8'))))
const bump = changes.reduce((level, change) => (rank(change.level) > rank(level) ? change.level : level), 'none')
const version = JSON.parse(readFileSync(join(root, 'packages/ui/package.json'), 'utf8')).version
const preMajor = Number(version.split('.')[0]) === 0
const commits = options.commits ? declaredBump(options.commits) : undefined
// Descriptions alone don't need a release commit; additions and breaking changes do.
const tooSmall = commits && rank(bump) >= rank('minor') && rank(commits.level) < rank(bump)

if (options.json) {
  console.log(JSON.stringify({ base: base.label, bump, version, changes, ...(commits ? { commits: commits.level, ok: !tooSmall } : {}) }, null, 2))
} else {
  console.log(`semver guard: ${display(options.head)} against ${base.label}`)
  if (changes.length === 0) console.log('  no element API changes')
  for (const { level, tag, what } of changes) console.log(`  ${level.padEnd(5)}  ${tag}: ${what}`)
  const note = preMajor && bump === 'major' ? ` (webui.dev ${version}: before 1.0, release-please releases breaking changes as a minor version)` : ''
  console.log(`Minimum bump: ${bump}${note}`)
  if (commits) {
    console.log(`Commits in ${options.commits}: ${commits.count}, declaring ${commits.level}.`)
    if (tooSmall) {
      console.error(
        bump === 'major'
          ? 'The element API has breaking changes, but no commit says so. Mark the commit with `!` (for example `feat(sheet-view)!: …`) or add a `BREAKING CHANGE:` footer.'
          : 'The element API has additions, but no commit is a `feat`. Use `feat(<tag>): …` for the commit that adds them.',
      )
    }
  }
}
if (tooSmall) process.exitCode = 1
