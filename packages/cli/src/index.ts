#!/usr/bin/env node
import { run } from './cli'
import { processIo } from './lib/io'

process.on('SIGINT', () => {
  process.stdout.write('\n')
  process.exit(130)
})

process.exitCode = await run(process.argv.slice(2), processIo())
