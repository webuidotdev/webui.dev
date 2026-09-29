#!/usr/bin/env node
// Lints the packed package: publint (exports, files, fields), then attw (types for every entry,
// ESM only; ./css has no types). publint runs with --strict once there are elements: before the
// first one, the `./*` and `./elements/*` patterns have nothing to match, which it reports.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { packageDir } from './lib/entries.mjs'

const tags = JSON.parse(readFileSync(join(packageDir, 'dist/tags.json'), 'utf8'))
const run = (command, args) => spawnSync(command, args, { cwd: packageDir, stdio: 'inherit', shell: process.platform === 'win32' }).status === 0

if (tags.length === 0) console.log('webui.dev check: no elements yet, so publint runs without --strict (the element export patterns match nothing).')
const ok =
  run('publint', tags.length ? ['--strict'] : []) &&
  run('attw', ['--pack', '.', '--profile', 'esm-only', '--exclude-entrypoints', './css'])
process.exitCode = ok ? 0 : 1
