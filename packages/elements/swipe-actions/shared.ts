// Module-level helpers of <swipe-actions>, shared by every row. (Everything inside `<script setup>`
// runs once per mount, so state that is shared between rows, or outlives a mount, lives here.)

import type { SwipeSide } from './schema'

/** Where a row can rest, in scroll order: a full swipe, open, closed, open, a full swipe. */
export type Stop = 'full-leading' | 'leading' | 'content' | 'trailing' | 'full-trailing'

export const SIDES = ['leading', 'trailing'] as const

export const isSide = (value: unknown): value is SwipeSide => value === 'leading' || value === 'trailing'

export function sideOf(stop: Stop | undefined): '' | SwipeSide {
  if (stop === 'leading' || stop === 'full-leading') return 'leading'
  if (stop === 'trailing' || stop === 'full-trailing') return 'trailing'
  return ''
}

export const fullStop = (side: SwipeSide): Stop => (side === 'leading' ? 'full-leading' : 'full-trailing')

/** The least room (px) a full swipe needs beside its actions; a quarter of the row when that is more. */
export const MIN_ROOM = 48

/** Presses on these belong to a control, never to a mouse drag of the row. */
export const NO_DRAG =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [draggable="true"], video[controls], audio[controls]'

/** What takes focus when a row closes under the keyboard: the content, or the first control in it. */
export const FOCUSABLE =
  'a[href], area[href], button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])'

/** An action inside a group: what a click or a full swipe runs. */
export const ACTION = 'button, a[href], [role="button"], [data-action]'

/* ------------------------------------------------------------------ groups */

/** A row in a `name` group. */
export interface GroupMember {
  readonly host: HTMLElement
  /** Closes the row, if it is open. */
  close(): void
}

/** Groups per tree root, like `<details name>`: the same name in another document or shadow root is another group. */
const groups = new WeakMap<Node, Map<string, Set<GroupMember>>>()

export function joinGroup(root: Node, name: string, member: GroupMember) {
  let names = groups.get(root)
  if (!names) groups.set(root, (names = new Map()))
  let members = names.get(name)
  if (!members) names.set(name, (members = new Set()))
  members.add(member)
  const joined = members
  const list = names
  return () => {
    joined.delete(member)
    if (!joined.size) list.delete(name)
  }
}

/** Closes every other open row of the group. */
export function closeOthers(root: Node, name: string, member: GroupMember) {
  for (const other of groups.get(root)?.get(name) ?? []) if (other !== member) other.close()
}

/* ------------------------------------------------------------------ moves */

/**
 * A row removed and inserted again in one task (a framework reordering a list, a recipe moving a
 * row) keeps its behavior, but the browser resets its scroll position without any event, which
 * would show the leading actions. One MutationObserver per root serves every mounted row: it sees
 * the move in the microtask before the next frame, and the row goes back to where it rested.
 */
interface RootWatch {
  observer: MutationObserver
  rows: Map<Element, () => void>
}

const rootWatches = new WeakMap<Node, RootWatch>()

export function watchMoves(root: Document | ShadowRoot, host: HTMLElement, restore: () => void) {
  let entry = rootWatches.get(root)
  if (!entry) {
    const rows = new Map<Element, () => void>()
    const observer = new MutationObserver((records) => {
      const moved = new Set<() => void>()
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue
          const own = rows.get(node)
          if (own) moved.add(own)
          if (!node.firstElementChild) continue
          for (const row of node.querySelectorAll('swipe-actions')) {
            const restoreRow = rows.get(row)
            if (restoreRow) moved.add(restoreRow)
          }
        }
      }
      for (const run of moved) run()
    })
    observer.observe(root, { subtree: true, childList: true })
    entry = { observer, rows }
    rootWatches.set(root, entry)
  }
  const watched = entry
  watched.rows.set(host, restore)
  return () => {
    watched.rows.delete(host)
    if (watched.rows.size) return
    watched.observer.disconnect()
    rootWatches.delete(root)
  }
}

/* ------------------------------------------------------------------ haptics */

/** A light tick where the platform has one (Android): the full swipe is armed, or no longer is. */
export function tick() {
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation // explicit: not in every DOM typing
  if (typeof navigator.vibrate !== 'function' || activation?.hasBeenActive === false) return
  try {
    navigator.vibrate(8)
  } catch {
    // Blocked (no activation yet, or a permissions policy): the visual cue carries it.
  }
}
